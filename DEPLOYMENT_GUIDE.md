# DEPLOYMENT & TESTING GUIDE

## Smart Contract Deployment

### Step 1: Compile & Deploy TokenFactory

1. Create a Foundry or Hardhat project:
   ```bash
   npm install --save-dev hardhat @nomicfoundation/hardhat-toolbox @openzeppelin/hardhat-upgrades
   npx hardhat init
   ```

2. Copy `contracts/TokenFactory.sol` to your `contracts/` folder.

3. Create a deployment script in `scripts/deploy.js`:
   ```javascript
   const hre = require("hardhat");

   async function main() {
     const TokenFactory = await hre.ethers.getContractFactory("TokenFactory");
     const factory = await TokenFactory.deploy();
     await factory.waitForDeployment();
     const address = await factory.getAddress();
     console.log("TokenFactory deployed to:", address);
   }

   main().catch(error => {
     console.error(error);
     process.exitCode = 1;
   });
   ```

4. Deploy to Base Sepolia:
   ```bash
   SEPOLIA_RPC_URL=https://sepolia.base.org \
   PRIVATE_KEY=YOUR_PRIVATE_KEY \
   npx hardhat run scripts/deploy.js --network sepolia
   ```

5. Copy the returned factory address and update `.env.local`:
   ```env
   NEXT_PUBLIC_FACTORY_ADDRESS=0xYourFactoryAddressHere
   ```

### Step 2: Get WalletConnect Project ID

1. Visit https://cloud.walletconnect.com
2. Create a new project
3. Copy your Project ID
4. Add to `.env.local`:
   ```env
   NEXT_PUBLIC_WALLET_CONNECT_PROJECT_ID=YOUR_PROJECT_ID
   ```

## Testing on Base Sepolia

### Test Environment Setup

1. Get Sepolia ETH from a faucet:
   - https://sepoliafaucet.com (requires Ethereum Sepolia ETH)
   - https://www.bfxfaucet.com (Base Sepolia faucet)
   - https://faucet.circle.com (requires verification)

2. Install MetaMask and add Base Sepolia network:
   - Network: Base Sepolia
   - RPC: https://sepolia.base.org
   - Chain ID: 84531
   - Currency: ETH

3. Run the development server:
   ```bash
   npm run dev
   ```

4. Open http://localhost:3000

### Token Deployment Test

1. Click "Connect Wallet" and authorize MetaMask
2. Ensure you're on Base Sepolia network
3. Fill in the form:
   - **Token Name**: My Test Token
   - **Token Symbol**: TEST
   - **Initial Supply**: 1000000
4. Click "Deploy Token"
5. Approve the transaction in MetaMask
6. Wait for confirmation (~2-3 minutes on Sepolia)
7. Check the returned token address on BaseSepoliaScan:
   - Visit https://sepoliascan.base.org/address/TOKEN_ADDRESS
   - Verify it's an ERC-20 token with your name, symbol, and supply

### Verify ERC-8021 Builder Code Attribution

To verify that the builder code attribution is properly appended:

1. Visit BaseSepoliaScan with your deployment transaction hash
2. Expand "Input Data"
3. At the end of the calldata, you should see your builder code as hex
4. Decode the hex suffix to verify it matches `YOUR_BUILDER_CODE_HERE`

## Production Deployment to Base Mainnet

### 1. Deploy Contract to Mainnet

```bash
MAINNET_RPC_URL=https://mainnet.base.org \
PRIVATE_KEY=YOUR_PRIVATE_KEY \
npx hardhat run scripts/deploy.js --network mainnet
```

### 2. Update Environment Variables

Update `.env.local` with the mainnet factory address.

### 3. Build and Test Locally

```bash
npm run build
npm run start
```

### 4. Deploy to Vercel

```bash
vercel
```

### 5. Set Environment Variables on Vercel

In your Vercel project settings:
- Add `NEXT_PUBLIC_FACTORY_ADDRESS` (mainnet address)
- Add `NEXT_PUBLIC_WALLET_CONNECT_PROJECT_ID`

## Customizing Builder Code

To replace `YOUR_BUILDER_CODE_HERE` with your own builder code:

1. Edit `lib/erc8021.ts`
2. Change the `BASE_BUILDER_CODE` constant:
   ```typescript
   export const BASE_BUILDER_CODE = 'MY_UNIQUE_CODE'
   ```
3. Rebuild and redeploy

The builder code is UTF-8 encoded to bytes and appended to the transaction data automatically.

## Monitoring & Analytics

To track on-chain deployments attributed to your app:

1. Monitor your builder code on BaseExplorer:
   - Search for transactions with your builder code suffix in the calldata
   - Filter by your factory contract address

2. Query via subgraph or RPC:
   ```javascript
   // Get all TokenDeployed events from your factory
   const events = await publicClient.getLogs({
     address: FACTORY_ADDRESS,
     event: ABI.events.TokenDeployed,
     fromBlock: 0,
   });
   ```

## Troubleshooting

### "Connect your wallet first"
- Ensure MetaMask is installed and connected
- Click "Connect Wallet" button at top-right

### "All fields are required"
- Verify all three fields (name, symbol, supply) are filled

### "Transaction failed on chain"
- Check your account has enough Base ETH for gas (~0.0005 ETH)
- Verify you're on the correct network (Base Sepolia for testing)

### Deployment takes too long
- Sepolia may be congested; wait 5-10 minutes
- Check the transaction hash on BaseSepoliaScan

### Factory event log not found
- Ensure the FACTORY_ADDRESS in `.env.local` matches the deployed contract
- Verify the ABI in `lib/constants.ts` matches your contract's interface
