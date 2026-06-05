// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";

contract BaseToken is ERC20 {
    constructor(
        string memory name,
        string memory symbol,
        uint256 initialSupply,
        address owner
    ) ERC20(name, symbol) {
        _mint(owner, initialSupply);
    }
}

contract TokenFactory {
    event TokenDeployed(address indexed owner, address token, string name, string symbol, uint256 supply);

    function createToken(
        string calldata name,
        string calldata symbol,
        uint256 initialSupply
    ) external returns (address) {
        BaseToken token = new BaseToken(name, symbol, initialSupply, msg.sender);
        emit TokenDeployed(msg.sender, address(token), name, symbol, initialSupply);
        return address(token);
    }
}
