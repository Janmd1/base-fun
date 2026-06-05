require("@nomicfoundation/hardhat-toolbox");

module.exports = {
  solidity: "0.8.24",
  networks: {
    base: {
      url: "https://mainnet.base.org",
      accounts: ["beccadb67bc0323a7336c90c3cbfd3cbfd597c9d1db250640c3ccc072671e55c9a"]
    }
  }
};