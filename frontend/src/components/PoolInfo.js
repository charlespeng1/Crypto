import React from "react";

function PoolInfo({ poolInfo, balances }) {
  const formatBig = (n) => Number(n).toLocaleString();

  return (
    <div className="pool-info">
      <div className="pool-stat">
        <div className="label">Your wSBUX</div>
        <div className="value green">{formatBig(balances.sbux)}</div>
      </div>
      <div className="pool-stat">
        <div className="label">Your wDELTA</div>
        <div className="value blue">{formatBig(balances.delta)}</div>
      </div>
      <div className="pool-stat">
        <div className="label">Pool wSBUX</div>
        <div className="value">{formatBig(poolInfo.reserveA)}</div>
      </div>
      <div className="pool-stat">
        <div className="label">Pool wDELTA</div>
        <div className="value">{formatBig(poolInfo.reserveB)}</div>
      </div>
    </div>
  );
}

export default PoolInfo;
