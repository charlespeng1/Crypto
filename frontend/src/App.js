import React, { useState, useEffect, useCallback } from "react";
import { ethers } from "ethers";
import SwapPanel from "./components/SwapPanel";
import LiquidityPanel from "./components/LiquidityPanel";
import PoolInfo from "./components/PoolInfo";
import contracts from "./contracts.json";
import LoyaltyTokenABI from "./abi/LoyaltyToken.json";
import LoyaltySwapABI from "./abi/LoyaltySwap.json";
import "./App.css";

function App() {
  const [provider, setProvider] = useState(null);
  const [signer, setSigner] = useState(null);
  const [account, setAccount] = useState(null);
  const [wSBUX, setWSBUX] = useState(null);
  const [wDELTA, setWDELTA] = useState(null);
  const [swapContract, setSwapContract] = useState(null);
  const [balances, setBalances] = useState({ sbux: 0n, delta: 0n });
  const [poolInfo, setPoolInfo] = useState({ reserveA: 0n, reserveB: 0n, price: 0n, liquidity: 0n });
  const [tab, setTab] = useState("swap");

  const refreshData = useCallback(async () => {
    if (!swapContract || !wSBUX || !wDELTA || !account) return;
    const [sbux, delta, resA, resB, price, liq] = await Promise.all([
      wSBUX.balanceOf(account),
      wDELTA.balanceOf(account),
      swapContract.reserveA(),
      swapContract.reserveB(),
      swapContract.getPrice(),
      swapContract.liquidity(account),
    ]);
    setBalances({ sbux, delta });
    setPoolInfo({ reserveA: resA, reserveB: resB, price, liquidity: liq });
  }, [swapContract, wSBUX, wDELTA, account]);

  useEffect(() => {
    if (swapContract) refreshData();
  }, [swapContract, refreshData]);

  async function connectWallet() {
    if (!window.ethereum) {
      alert("Please install MetaMask or another Web3 wallet.");
      return;
    }
    const p = new ethers.BrowserProvider(window.ethereum);
    const accounts = await p.send("eth_requestAccounts", []);
    const s = await p.getSigner();

    setProvider(p);
    setSigner(s);
    setAccount(accounts[0]);

    const sbux = new ethers.Contract(contracts.wSBUX, LoyaltyTokenABI.abi, s);
    const delta = new ethers.Contract(contracts.wDELTA, LoyaltyTokenABI.abi, s);
    const swap = new ethers.Contract(contracts.LoyaltySwap, LoyaltySwapABI.abi, s);

    setWSBUX(sbux);
    setWDELTA(delta);
    setSwapContract(swap);
  }

  return (
    <div className="app">
      <header className="header">
        <h1>LoyaltySwap</h1>
        <p className="subtitle">Swap Starbucks Points for Delta Miles</p>
        {account ? (
          <div className="wallet-info">
            {account.slice(0, 6)}...{account.slice(-4)}
          </div>
        ) : (
          <button className="connect-btn" onClick={connectWallet}>
            Connect Wallet
          </button>
        )}
      </header>

      {account && (
        <main className="main">
          <PoolInfo poolInfo={poolInfo} balances={balances} />

          <div className="tabs">
            <button className={tab === "swap" ? "active" : ""} onClick={() => setTab("swap")}>
              Swap
            </button>
            <button className={tab === "liquidity" ? "active" : ""} onClick={() => setTab("liquidity")}>
              Liquidity
            </button>
          </div>

          {tab === "swap" ? (
            <SwapPanel
              swapContract={swapContract}
              wSBUX={wSBUX}
              wDELTA={wDELTA}
              contracts={contracts}
              onTx={refreshData}
            />
          ) : (
            <LiquidityPanel
              swapContract={swapContract}
              wSBUX={wSBUX}
              wDELTA={wDELTA}
              contracts={contracts}
              poolInfo={poolInfo}
              onTx={refreshData}
            />
          )}
        </main>
      )}

      <footer className="footer">
        Powered by Constant Product AMM (x * y = k)
      </footer>
    </div>
  );
}

export default App;
