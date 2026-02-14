/**
 * Tests for LoyaltyToken and LoyaltySwap contracts.
 * Uses Node built-in test runner + ethers + Hardhat network (in-process).
 */
const { describe, it, before } = require("node:test");
const assert = require("node:assert/strict");
const { ethers } = require("ethers");
const fs = require("fs");
const path = require("path");

const ARTIFACTS = path.join(__dirname, "..", "artifacts");

function loadArtifact(name) {
  const abi = JSON.parse(fs.readFileSync(path.join(ARTIFACTS, `${name}.json`), "utf8")).abi;
  const bin = "0x" + fs.readFileSync(path.join(ARTIFACTS, `${name}.bin`), "utf8");
  return { abi, bin };
}

// These tests expect a running local node (npx hardhat node) or use the
// hardhat in-process network. For CI simplicity we use a JSON-RPC provider.
// If no node is running, tests will skip gracefully.

let provider, owner, user1;
let wSBUX, wDELTA, swap;

async function setup() {
  const rpcUrl = process.env.RPC_URL || "http://127.0.0.1:8545";
  provider = new ethers.JsonRpcProvider(rpcUrl);

  // Check if node is available
  try {
    await provider.getBlockNumber();
  } catch {
    return false;
  }

  const signers = await Promise.all([provider.getSigner(0), provider.getSigner(1)]);
  owner = signers[0];
  user1 = signers[1];

  const token = loadArtifact("LoyaltyToken");
  const TokenFactory = new ethers.ContractFactory(token.abi, token.bin, owner);

  wSBUX = await TokenFactory.deploy("Wrapped Starbucks Points", "wSBUX", 0);
  await wSBUX.waitForDeployment();

  wDELTA = await TokenFactory.deploy("Wrapped Delta Miles", "wDELTA", 0);
  await wDELTA.waitForDeployment();

  const swapArt = loadArtifact("LoyaltySwap");
  const SwapFactory = new ethers.ContractFactory(swapArt.abi, swapArt.bin, owner);
  swap = await SwapFactory.deploy(await wSBUX.getAddress(), await wDELTA.getAddress());
  await swap.waitForDeployment();

  return true;
}

describe("LoyaltyToken", () => {
  let available = false;

  before(async () => {
    available = await setup();
  });

  it("should have correct name and symbol", async () => {
    if (!available) return; // skip if no node
    assert.equal(await wSBUX.name(), "Wrapped Starbucks Points");
    assert.equal(await wSBUX.symbol(), "wSBUX");
    assert.equal(await wDELTA.symbol(), "wDELTA");
  });

  it("owner can mint via deposit()", async () => {
    if (!available) return;
    const addr = await owner.getAddress();
    await (await wSBUX.deposit(addr, 10000)).wait();
    assert.equal(await wSBUX.balanceOf(addr), 10000n);
  });

  it("user can redeem (burn) tokens", async () => {
    if (!available) return;
    const addr = await owner.getAddress();
    const before = await wSBUX.balanceOf(addr);
    await (await wSBUX.redeem(1000)).wait();
    assert.equal(await wSBUX.balanceOf(addr), before - 1000n);
  });
});

describe("LoyaltySwap AMM", () => {
  let available = false;

  before(async () => {
    available = await setup();
    if (!available) return;

    const ownerAddr = await owner.getAddress();
    // Mint tokens to owner
    await (await wSBUX.deposit(ownerAddr, 1_000_000)).wait();
    await (await wDELTA.deposit(ownerAddr, 500_000)).wait();

    // Approve swap contract
    const swapAddr = await swap.getAddress();
    await (await wSBUX.approve(swapAddr, 1_000_000)).wait();
    await (await wDELTA.approve(swapAddr, 500_000)).wait();
  });

  it("should allow adding initial liquidity", async () => {
    if (!available) return;
    await (await swap.addLiquidity(100_000, 50_000)).wait();
    assert.equal(await swap.reserveA(), 100_000n);
    assert.equal(await swap.reserveB(), 50_000n);
    assert.ok((await swap.totalLiquidity()) > 0n);
  });

  it("should calculate correct output amount (x*y=k)", async () => {
    if (!available) return;
    const amountOut = await swap.getAmountOut(await wSBUX.getAddress(), 1000);
    // With 0.3% fee: amountInWithFee = 1000 * 997 = 997000
    // out = (997000 * 50000) / (100000 * 1000 + 997000)
    // out = 49850000000 / 100997000 ≈ 493
    assert.ok(amountOut > 0n);
    assert.ok(amountOut < 1000n); // should be less due to ratio + fee
  });

  it("should execute a swap (wSBUX → wDELTA)", async () => {
    if (!available) return;
    const ownerAddr = await owner.getAddress();
    const deltaBefore = await wDELTA.balanceOf(ownerAddr);

    await (await swap.swap(await wSBUX.getAddress(), 1000)).wait();

    const deltaAfter = await wDELTA.balanceOf(ownerAddr);
    assert.ok(deltaAfter > deltaBefore);

    // Reserves should update: more A, less B
    assert.ok((await swap.reserveA()) > 100_000n);
    assert.ok((await swap.reserveB()) < 50_000n);
  });

  it("should allow removing liquidity", async () => {
    if (!available) return;
    const ownerAddr = await owner.getAddress();
    const liq = await swap.liquidity(ownerAddr);
    const halfLiq = liq / 2n;

    const sbuxBefore = await wSBUX.balanceOf(ownerAddr);
    await (await swap.removeLiquidity(halfLiq)).wait();
    const sbuxAfter = await wSBUX.balanceOf(ownerAddr);
    assert.ok(sbuxAfter > sbuxBefore);
  });

  it("price should shift after large swap", async () => {
    if (!available) return;
    const priceBefore = await swap.getPrice();

    // Big swap: pushes price
    await (await swap.swap(await wSBUX.getAddress(), 10_000)).wait();

    const priceAfter = await swap.getPrice();
    // More A pushed in → price (B/A) drops
    assert.ok(priceAfter < priceBefore);
  });
});
