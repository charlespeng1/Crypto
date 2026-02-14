import React, { useState, useEffect } from "react";

function SwapPanel({ swapContract, wSBUX, wDELTA, contracts, onTx }) {
  const [amountIn, setAmountIn] = useState("");
  const [amountOut, setAmountOut] = useState("");
  const [direction, setDirection] = useState("AtoB"); // AtoB = SBUX→DELTA
  const [status, setStatus] = useState(null);
  const [loading, setLoading] = useState(false);

  const tokenInSymbol = direction === "AtoB" ? "wSBUX" : "wDELTA";
  const tokenOutSymbol = direction === "AtoB" ? "wDELTA" : "wSBUX";
  const tokenInAddr = direction === "AtoB" ? contracts.wSBUX : contracts.wDELTA;

  useEffect(() => {
    async function preview() {
      if (!amountIn || Number(amountIn) <= 0) {
        setAmountOut("");
        return;
      }
      try {
        const out = await swapContract.getAmountOut(tokenInAddr, BigInt(amountIn));
        setAmountOut(out.toString());
      } catch {
        setAmountOut("0");
      }
    }
    preview();
  }, [amountIn, direction, swapContract, tokenInAddr]);

  async function handleSwap() {
    if (!amountIn || Number(amountIn) <= 0) return;
    setLoading(true);
    setStatus(null);
    try {
      const tokenContract = direction === "AtoB" ? wSBUX : wDELTA;
      const amt = BigInt(amountIn);

      // Approve
      const tx1 = await tokenContract.approve(await swapContract.getAddress(), amt);
      await tx1.wait();

      // Swap
      const tx2 = await swapContract.swap(tokenInAddr, amt);
      await tx2.wait();

      setStatus({ type: "success", msg: `Swapped ${amountIn} ${tokenInSymbol} for ${amountOut} ${tokenOutSymbol}` });
      setAmountIn("");
      setAmountOut("");
      onTx();
    } catch (err) {
      setStatus({ type: "error", msg: err.reason || err.message || "Transaction failed" });
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="panel">
      <div className="direction-label">
        {tokenInSymbol} &rarr; {tokenOutSymbol}
      </div>

      <div className="input-group">
        <label>You pay ({tokenInSymbol})</label>
        <input
          type="number"
          min="0"
          placeholder="0"
          value={amountIn}
          onChange={(e) => setAmountIn(e.target.value)}
        />
      </div>

      <div className="swap-arrow" onClick={() => setDirection(d => d === "AtoB" ? "BtoA" : "AtoB")}>
        &#8693;
      </div>

      <div className="input-group">
        <label>You receive ({tokenOutSymbol})</label>
        <input type="text" readOnly value={amountOut} placeholder="0" />
      </div>

      {amountOut && amountIn && (
        <div className="preview">
          Rate: 1 {tokenInSymbol} &asymp; {(Number(amountOut) / Number(amountIn)).toFixed(4)} {tokenOutSymbol}
        </div>
      )}

      <button className="action-btn swap" onClick={handleSwap} disabled={loading || !amountIn}>
        {loading ? "Swapping..." : "Swap"}
      </button>

      {status && <div className={`status-msg ${status.type}`}>{status.msg}</div>}
    </div>
  );
}

export default SwapPanel;
