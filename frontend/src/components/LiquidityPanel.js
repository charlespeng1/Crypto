import React, { useState } from "react";

function LiquidityPanel({ swapContract, wSBUX, wDELTA, contracts, poolInfo, onTx }) {
  const [amountA, setAmountA] = useState("");
  const [amountB, setAmountB] = useState("");
  const [removeAmt, setRemoveAmt] = useState("");
  const [status, setStatus] = useState(null);
  const [loading, setLoading] = useState(false);

  async function handleAdd() {
    if (!amountA || !amountB) return;
    setLoading(true);
    setStatus(null);
    try {
      const a = BigInt(amountA);
      const b = BigInt(amountB);
      const swapAddr = await swapContract.getAddress();

      await (await wSBUX.approve(swapAddr, a)).wait();
      await (await wDELTA.approve(swapAddr, b)).wait();
      await (await swapContract.addLiquidity(a, b)).wait();

      setStatus({ type: "success", msg: `Added ${amountA} wSBUX + ${amountB} wDELTA` });
      setAmountA("");
      setAmountB("");
      onTx();
    } catch (err) {
      setStatus({ type: "error", msg: err.reason || err.message || "Failed" });
    } finally {
      setLoading(false);
    }
  }

  async function handleRemove() {
    if (!removeAmt) return;
    setLoading(true);
    setStatus(null);
    try {
      await (await swapContract.removeLiquidity(BigInt(removeAmt))).wait();
      setStatus({ type: "success", msg: `Removed ${removeAmt} LP shares` });
      setRemoveAmt("");
      onTx();
    } catch (err) {
      setStatus({ type: "error", msg: err.reason || err.message || "Failed" });
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="panel">
      <h3 style={{ marginBottom: "1rem", fontSize: "1rem" }}>Add Liquidity</h3>

      <div className="input-group">
        <label>wSBUX amount</label>
        <input
          type="number"
          min="0"
          placeholder="0"
          value={amountA}
          onChange={(e) => setAmountA(e.target.value)}
        />
      </div>

      <div className="input-group">
        <label>wDELTA amount</label>
        <input
          type="number"
          min="0"
          placeholder="0"
          value={amountB}
          onChange={(e) => setAmountB(e.target.value)}
        />
      </div>

      <button className="action-btn liquidity" onClick={handleAdd} disabled={loading || !amountA || !amountB}>
        {loading ? "Adding..." : "Add Liquidity"}
      </button>

      <hr style={{ border: "none", borderTop: "1px solid #30363d", margin: "1.5rem 0" }} />

      <h3 style={{ marginBottom: "1rem", fontSize: "1rem" }}>Remove Liquidity</h3>
      <p style={{ fontSize: "0.85rem", color: "#8b949e", marginBottom: "0.75rem" }}>
        Your LP shares: {poolInfo.liquidity.toString()}
      </p>

      <div className="input-group">
        <label>LP shares to remove</label>
        <input
          type="number"
          min="0"
          placeholder="0"
          value={removeAmt}
          onChange={(e) => setRemoveAmt(e.target.value)}
        />
      </div>

      <button className="action-btn remove" onClick={handleRemove} disabled={loading || !removeAmt}>
        {loading ? "Removing..." : "Remove Liquidity"}
      </button>

      {status && <div className={`status-msg ${status.type}`}>{status.msg}</div>}
    </div>
  );
}

export default LiquidityPanel;
