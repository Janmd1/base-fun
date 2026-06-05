const { ethers } = require("ethers");

async function main() {
  console.log("Starting deployment...");

  const provider = new ethers.JsonRpcProvider("https://mainnet.base.org");
  
  // Hardcoded key to avoid all .env and configuration issues
  const rawKey = "beccadb67bc0323a7336c90c3cbfd3cbfd597c9d1db250640c3ccc072671e55c9a";
  const privateKey = "0x" + rawKey.slice(-64);
  
  console.log("Key length:", privateKey.length);
  
  const wallet = new ethers.Wallet(privateKey, provider);
  console.log("Deploying from:", wallet.address);

  // If you have the compiled JSON file, update this path:
  // Ensure the file exists at: base dapps/artifacts/contracts/TokenFactory.sol/TokenFactory.json
  const artifactPath = "../artifacts/contracts/TokenFactory.sol/TokenFactory.json";
  
  try {
    const artifact = require(artifactPath);
    const TokenFactory = new ethers.ContractFactory(artifact.abi, artifact.bytecode, wallet);
    
    console.log("Deploying contract to Base Mainnet...");
    const factory = await TokenFactory.deploy();
    await factory.waitForDeployment();
    
    const address = await factory.getAddress();
    console.log("------------------------------------------");
    console.log("SUCCESS! Deployed Address:", address);
    console.log("------------------------------------------");
  } catch (err) {
    console.error("DEPLOYMENT ERROR:", err.message);
    console.error("Check if the file exists at:", artifactPath);
  }
}

main();