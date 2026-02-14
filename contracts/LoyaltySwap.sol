// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

/**
 * @title LoyaltySwap
 * @dev Constant-product AMM (x * y = k) for swapping wrapped loyalty tokens.
 *      Inspired by Uniswap V2 but simplified for an MVP.
 */
contract LoyaltySwap is ReentrancyGuard {
    using SafeERC20 for IERC20;

    IERC20 public immutable tokenA; // e.g. wSBUX
    IERC20 public immutable tokenB; // e.g. wDELTA

    uint256 public reserveA;
    uint256 public reserveB;

    uint256 public totalLiquidity;
    mapping(address => uint256) public liquidity;

    uint256 public constant FEE_NUMERATOR = 3;   // 0.3% fee
    uint256 public constant FEE_DENOMINATOR = 1000;

    event LiquidityAdded(address indexed provider, uint256 amountA, uint256 amountB, uint256 liquidityMinted);
    event LiquidityRemoved(address indexed provider, uint256 amountA, uint256 amountB, uint256 liquidityBurned);
    event Swap(address indexed user, address tokenIn, uint256 amountIn, address tokenOut, uint256 amountOut);

    constructor(address _tokenA, address _tokenB) {
        require(_tokenA != address(0) && _tokenB != address(0), "Invalid token");
        require(_tokenA != _tokenB, "Identical tokens");
        tokenA = IERC20(_tokenA);
        tokenB = IERC20(_tokenB);
    }

    // ─── Liquidity ───────────────────────────────────────────────────

    /// @notice Seed or add liquidity to the pool.
    function addLiquidity(uint256 amountA, uint256 amountB) external nonReentrant returns (uint256 liquidityMinted) {
        require(amountA > 0 && amountB > 0, "Amounts must be > 0");

        tokenA.safeTransferFrom(msg.sender, address(this), amountA);
        tokenB.safeTransferFrom(msg.sender, address(this), amountB);

        if (totalLiquidity == 0) {
            liquidityMinted = sqrt(amountA * amountB);
            require(liquidityMinted > 0, "Insufficient initial liquidity");
        } else {
            uint256 mintA = (amountA * totalLiquidity) / reserveA;
            uint256 mintB = (amountB * totalLiquidity) / reserveB;
            liquidityMinted = mintA < mintB ? mintA : mintB;
        }

        liquidity[msg.sender] += liquidityMinted;
        totalLiquidity += liquidityMinted;
        reserveA += amountA;
        reserveB += amountB;

        emit LiquidityAdded(msg.sender, amountA, amountB, liquidityMinted);
    }

    /// @notice Remove liquidity and receive proportional share of both tokens.
    function removeLiquidity(uint256 amount) external nonReentrant returns (uint256 amountA, uint256 amountB) {
        require(amount > 0 && liquidity[msg.sender] >= amount, "Insufficient liquidity");

        amountA = (amount * reserveA) / totalLiquidity;
        amountB = (amount * reserveB) / totalLiquidity;

        liquidity[msg.sender] -= amount;
        totalLiquidity -= amount;
        reserveA -= amountA;
        reserveB -= amountB;

        tokenA.safeTransfer(msg.sender, amountA);
        tokenB.safeTransfer(msg.sender, amountB);

        emit LiquidityRemoved(msg.sender, amountA, amountB, amount);
    }

    // ─── Swap ────────────────────────────────────────────────────────

    /// @notice Swap an exact amount of one token for the other.
    function swap(address tokenIn, uint256 amountIn) external nonReentrant returns (uint256 amountOut) {
        require(amountIn > 0, "Amount must be > 0");
        require(tokenIn == address(tokenA) || tokenIn == address(tokenB), "Invalid token");

        bool isAtoB = tokenIn == address(tokenA);
        (IERC20 inToken, IERC20 outToken, uint256 resIn, uint256 resOut) = isAtoB
            ? (tokenA, tokenB, reserveA, reserveB)
            : (tokenB, tokenA, reserveB, reserveA);

        inToken.safeTransferFrom(msg.sender, address(this), amountIn);

        uint256 amountInWithFee = amountIn * (FEE_DENOMINATOR - FEE_NUMERATOR);
        amountOut = (amountInWithFee * resOut) / (resIn * FEE_DENOMINATOR + amountInWithFee);

        require(amountOut > 0, "Insufficient output");

        outToken.safeTransfer(msg.sender, amountOut);

        if (isAtoB) {
            reserveA += amountIn;
            reserveB -= amountOut;
        } else {
            reserveB += amountIn;
            reserveA -= amountOut;
        }

        emit Swap(msg.sender, tokenIn, amountIn, address(outToken), amountOut);
    }

    // ─── View helpers ────────────────────────────────────────────────

    /// @notice Preview how much output you'd get for a given input.
    function getAmountOut(address tokenIn, uint256 amountIn) external view returns (uint256) {
        require(tokenIn == address(tokenA) || tokenIn == address(tokenB), "Invalid token");
        (uint256 resIn, uint256 resOut) = tokenIn == address(tokenA)
            ? (reserveA, reserveB)
            : (reserveB, reserveA);
        if (resIn == 0 || resOut == 0) return 0;
        uint256 amountInWithFee = amountIn * (FEE_DENOMINATOR - FEE_NUMERATOR);
        return (amountInWithFee * resOut) / (resIn * FEE_DENOMINATOR + amountInWithFee);
    }

    /// @notice Get current price of tokenA in terms of tokenB (scaled by 1e18).
    function getPrice() external view returns (uint256) {
        if (reserveA == 0) return 0;
        return (reserveB * 1e18) / reserveA;
    }

    // ─── Internal ────────────────────────────────────────────────────

    function sqrt(uint256 y) internal pure returns (uint256 z) {
        if (y > 3) {
            z = y;
            uint256 x = y / 2 + 1;
            while (x < z) {
                z = x;
                x = (y / x + x) / 2;
            }
        } else if (y != 0) {
            z = 1;
        }
    }
}
