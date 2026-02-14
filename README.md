# LoyaltySwap

A decentralized exchange (DEX) MVP for swapping tokenized loyalty points — trade Starbucks points (wSBUX) for Delta miles (wDELTA) using a constant-product AMM (x \* y = k).

## Architecture

```
contracts/
  LoyaltyToken.sol   - ERC-20 wrapper for loyalty points (deposit/redeem)
  LoyaltySwap.sol    - AMM with constant product formula, 0.3% fee
frontend/
  src/App.js          - Main app with wallet connect
  src/components/
    SwapPanel.js      - Token swap interface with live price preview
    LiquidityPanel.js - Add/remove liquidity
    PoolInfo.js       - Pool reserves and user balances
scripts/
  compile.cjs         - Compile contracts with solcjs
  deploy.cjs          - Deploy to local node and seed liquidity pool
test/
  LoyaltySwap.test.cjs - Contract tests (Node test runner + ethers)
```

## How It Works

1. **Wrapped Tokens**: Loyalty points are wrapped as ERC-20 tokens (wSBUX, wDELTA). The platform owner mints tokens when users deposit verified points and burns them on redemption.

2. **AMM (x \* y = k)**: The LoyaltySwap contract holds reserves of both tokens. Swap prices are determined by the constant product formula with a 0.3% fee — no order book needed.

3. **Liquidity Providers**: Anyone can add liquidity (both tokens) to earn LP shares. Removing liquidity returns a proportional share of both tokens.

## Quick Start

### 1. Compile contracts

```bash
npm install
npm run compile
```

### 2. Start a local blockchain

```bash
npx hardhat node
```

### 3. Deploy contracts and seed the pool

```bash
npm run deploy:local
```

This deploys wSBUX, wDELTA, and LoyaltySwap, then seeds the pool with 1M wSBUX and 500K wDELTA (2:1 ratio).

### 4. Run the frontend

```bash
cd frontend
npm install
npm start
```

Connect MetaMask to `localhost:8545` (chain ID 31337) and import a Hardhat test account.

### 5. Run tests

```bash
# Requires a running local node
npm test
```

## Key Contract Functions

| Function | Description |
|---|---|
| `LoyaltyToken.deposit(to, amount)` | Mint wrapped tokens (owner only) |
| `LoyaltyToken.redeem(amount)` | Burn tokens to reclaim points |
| `LoyaltySwap.swap(tokenIn, amountIn)` | Swap one token for the other |
| `LoyaltySwap.addLiquidity(amountA, amountB)` | Provide liquidity, receive LP shares |
| `LoyaltySwap.removeLiquidity(amount)` | Burn LP shares, receive both tokens |
| `LoyaltySwap.getAmountOut(tokenIn, amountIn)` | Preview swap output |
| `LoyaltySwap.getPrice()` | Current price of tokenA in tokenB |

## Tech Stack

- **Smart Contracts**: Solidity 0.8.20, OpenZeppelin
- **AMM Model**: Constant product (Uniswap V2-style)
- **Frontend**: React 18, ethers.js v6
- **Dev Tools**: Hardhat, solcjs, Node test runner
