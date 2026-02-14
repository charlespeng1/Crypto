const { execSync } = require("child_process");
const fs = require("fs");
const path = require("path");

const outDir = path.join(__dirname, "..", "artifacts");
fs.mkdirSync(outDir, { recursive: true });

const nodeModules = path.join(__dirname, "..", "node_modules");

// Compile with solcjs using import remapping via allow-paths
const contracts = ["LoyaltyToken.sol", "LoyaltySwap.sol"];

for (const contract of contracts) {
  const contractPath = path.join(__dirname, "..", "contracts", contract);
  console.log(`Compiling ${contract}...`);
  try {
    execSync(
      `npx solcjs --optimize --abi --bin --include-path "${nodeModules}" --base-path "${path.join(__dirname, "..")}" -o "${outDir}" "${contractPath}"`,
      { stdio: "inherit" }
    );
    console.log(`  ✓ ${contract} compiled`);
  } catch (err) {
    console.error(`  ✗ ${contract} failed`);
    process.exit(1);
  }
}

// Rename output files to cleaner names
const files = fs.readdirSync(outDir);
for (const file of files) {
  // solcjs output files look like: contracts_LoyaltyToken_sol_LoyaltyToken.abi
  const match = file.match(/contracts_(\w+)_sol_(\w+)\.(abi|bin)$/);
  if (match) {
    const newName = `${match[2]}.${match[3] === "abi" ? "json" : "bin"}`;
    const src = path.join(outDir, file);
    const dst = path.join(outDir, newName);
    // Read ABI and wrap in JSON for .json files
    if (match[3] === "abi") {
      const abi = JSON.parse(fs.readFileSync(src, "utf8"));
      fs.writeFileSync(dst, JSON.stringify({ abi, contractName: match[2] }, null, 2));
    } else {
      fs.renameSync(src, dst);
    }
    if (fs.existsSync(src)) fs.unlinkSync(src);
    console.log(`  → ${newName}`);
  }
}

console.log("\nDone. Artifacts written to artifacts/");
