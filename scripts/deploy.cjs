/**
 * Deploy LoyaltyToken (wSBUX, wDELTA) and LoyaltySwap to a local Hardhat node.
 *
 * Usage:
 *   1. npx hardhat node          (in a separate terminal)
 *   2. node scripts/deploy.cjs
 */
const { ethers } = require("ethers");
const fs = require("fs");
const path = require("path");

const ARTIFACTS = path.join(__dirname, "..", "artifacts");

function loadArtifact(name) {
  const abi = JSON.parse(fs.readFileSync(path.join(ARTIFACTS, `${name}.json`), "utf8")).abi;
  const bin = "0x" + fs.readFileSync(path.join(ARTIFACTS, `${name}.bin`), "utf8");
  return { abi, bin };
}

async function main() {
  const rpcUrl = process.env.RPC_URL || "http://127.0.0.1:8545";
  const provider = new ethers.JsonRpcProvider(rpcUrl);
  const signer = await provider.getSigner(0);
  console.log("Deployer:", await signer.getAddress());

  // Deploy wSBUX
  const token = loadArtifact("LoyaltyToken");
  const TokenFactory = new ethers.ContractFactory(token.abi, token.bin, signer);

  const wSBUX = await TokenFactory.deploy("Wrapped Starbucks Points", "wSBUX", 0);
  await wSBUX.waitForDeployment();
  console.log("wSBUX deployed:", await wSBUX.getAddress());

  // Deploy wDELTA
  const wDELTA = await TokenFactory.deploy("Wrapped Delta Miles", "wDELTA", 0);
  await wDELTA.waitForDeployment();
  console.log("wDELTA deployed:", await wDELTA.getAddress());

  // Deploy LoyaltySwap
  const swap = loadArtifact("LoyaltySwap");
  const SwapFactory = new ethers.ContractFactory(swap.abi, swap.bin, signer);
  const loyaltySwap = await SwapFactory.deploy(await wSBUX.getAddress(), await wDELTA.getAddress());
  await loyaltySwap.waitForDeployment();
  console.log("LoyaltySwap deployed:", await loyaltySwap.getAddress());

  // Seed the pool: mint tokens, approve, add liquidity
  const SEED_SBUX = 1_000_000;
  const SEED_DELTA = 500_000; // initial ratio: 2 SBUX = 1 DELTA
  const deployer = await signer.getAddress();

  await (await wSBUX.deposit(deployer, SEED_SBUX)).wait();
  await (await wDELTA.deposit(deployer, SEED_DELTA)).wait();
  await (await wSBUX.approve(await loyaltySwap.getAddress(), SEED_SBUX)).wait();
  await (await wDELTA.approve(await loyaltySwap.getAddress(), SEED_DELTA)).wait();
  await (await loyaltySwap.addLiquidity(SEED_SBUX, SEED_DELTA)).wait();

  console.log("\nPool seeded:");
  console.log(`  reserveA (wSBUX):  ${await loyaltySwap.reserveA()}`);
  console.log(`  reserveB (wDELTA): ${await loyaltySwap.reserveB()}`);

  // Write addresses to a JSON file for the frontend
  const addresses = {
    wSBUX: await wSBUX.getAddress(),
    wDELTA: await wDELTA.getAddress(),
    LoyaltySwap: await loyaltySwap.getAddress(),
    chainId: (await provider.getNetwork()).chainId.toString(),
  };
  const outPath = path.join(__dirname, "..", "frontend", "src", "contracts.json");
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, JSON.stringify(addresses, null, 2));
  console.log("\nAddresses written to frontend/src/contracts.json");

  // Also copy ABIs for the frontend
  const abiDir = path.join(__dirname, "..", "frontend", "src", "abi");
  fs.mkdirSync(abiDir, { recursive: true });
  for (const name of ["LoyaltyToken", "LoyaltySwap"]) {
    const src = path.join(ARTIFACTS, `${name}.json`);
    fs.copyFileSync(src, path.join(abiDir, `${name}.json`));
  }
  console.log("ABIs copied to frontend/src/abi/");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
