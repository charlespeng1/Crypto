// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

/**
 * @title LoyaltyToken
 * @dev ERC-20 wrapper for loyalty program points.
 *      The platform owner mints tokens when users deposit verified loyalty points.
 *      Users burn tokens when they redeem back to the original loyalty program.
 */
contract LoyaltyToken is ERC20, Ownable {
    uint8 private _decimals;

    event PointsDeposited(address indexed user, uint256 amount);
    event PointsRedeemed(address indexed user, uint256 amount);

    constructor(
        string memory name_,
        string memory symbol_,
        uint8 decimals_
    ) ERC20(name_, symbol_) Ownable(msg.sender) {
        _decimals = decimals_;
    }

    function decimals() public view override returns (uint8) {
        return _decimals;
    }

    /// @notice Mint wrapped tokens when a user deposits loyalty points (owner-gated).
    function deposit(address to, uint256 amount) external onlyOwner {
        _mint(to, amount);
        emit PointsDeposited(to, amount);
    }

    /// @notice Burn wrapped tokens to redeem back to loyalty program points.
    function redeem(uint256 amount) external {
        _burn(msg.sender, amount);
        emit PointsRedeemed(msg.sender, amount);
    }
}
