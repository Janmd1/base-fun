# Implementation Checklist

Follow this checklist to get your Base Token Factory DApp from development to production.

## Phase 1: Local Development ✓

- [x] Clone repo and `npm install`
- [x] Build succeeds (`npm run build`)
- [x] Project structure created:
  - [x] Smart contract: `contracts/TokenFactory.sol`
  - [x] Frontend: `app/page.tsx` with form
  - [x] Web3 config: `lib/wagmi.ts`, `lib/erc8021.ts`
  - [x] ABI & types: `lib/constants.ts`

## Phase 2: Smart Contract Deployment

### 2.1 Prepare Deployment Environment

- [ ] Install Hardhat or Foundry
- [ ] Create `scripts/deploy.js` (or Foundry equivalent)
- [ ] Prepare a deployer wallet with ETH for gas fees
- [ ] Store private key securely (never commit to git)

### 2.2 Deploy to Base Sepolia (Testnet)

- [ ] Deploy `TokenFactory` to Base Sepolia
  ```bash
  npx hardhat run scripts/deploy.js --network sepolia
  ```
- [ ] Copy the deployed contract address
- [ ] Verify on [sepoliascan.base.org](https://sepoliascan.base.org)
- [ ] Create `.env.local`:
  ```env
  NEXT_PUBLIC_FACTORY_ADDRESS=0xYourSepoliaAddress
  NEXT_PUBLIC_WALLET_CONNECT_PROJECT_ID=YOUR_ID
  ```

### 2.3 Get WalletConnect Project ID

- [ ] Visit [cloud.walletconnect.com](https://cloud.walletconnect.com)
- [ ] Create a new project
- [ ] Copy Project ID
- [ ] Add to `.env.local`

## Phase 3: Local Testing on Sepolia

- [ ] Start dev server: `npm run dev`
- [ ] Open http://localhost:3000
- [ ] Connect MetaMask wallet
- [ ] Switch to Base Sepolia network
- [ ] Get Sepolia ETH from a faucet:
  - [ ] [bfxfaucet.com](https://www.bfxfaucet.com) (Base Sepolia)
  - [ ] [sepoliafaucet.com](https://sepoliafaucet.com) (requires Ethereum Sepolia ETH first)
- [ ] Deploy a test token:
  - [ ] Fill form: Name="Test", Symbol="TST", Supply="1000000"
  - [ ] Click "Deploy Token"
  - [ ] Confirm in MetaMask
  - [ ] Wait for confirmation
- [ ] Verify token on [sepoliascan.base.org](https://sepoliascan.base.org)
- [ ] Check ERC-8021 builder code in transaction input data
- [ ] Verify token balance in connected wallet

## Phase 4: Customize Builder Code

- [ ] Register builder code at [Base Builder Program](https://base.org/builder-program)
- [ ] Update `lib/erc8021.ts`:
  ```typescript
  export const BASE_BUILDER_CODE = 'your-registered-code'
  ```
- [ ] Rebuild: `npm run build`
- [ ] Re-test deployment on Sepolia
- [ ] Verify new builder code on BaseScan

## Phase 5: Production Deployment

### 5.1 Deploy to Base Mainnet

- [ ] Deploy `TokenFactory` to Base Mainnet
  ```bash
  npx hardhat run scripts/deploy.js --network mainnet
  ```
- [ ] Copy the mainnet factory address
- [ ] **DO NOT push mainnet address to git yet**

### 5.2 Update Environment for Mainnet

- [ ] Create separate `.env.production` (local only):
  ```env
  NEXT_PUBLIC_FACTORY_ADDRESS=0xYourMainnetAddress
  NEXT_PUBLIC_WALLET_CONNECT_PROJECT_ID=YOUR_ID
  ```

### 5.3 Build & Test Production Build

- [ ] `npm run build`
- [ ] `npm run start` (tests production server)
- [ ] Verify app loads and connects wallet
- [ ] **Test with small transaction on mainnet** before full launch

### 5.4 Deploy to Vercel

- [ ] Install Vercel CLI: `npm i -g vercel`
- [ ] Login: `vercel login`
- [ ] Deploy: `vercel`
- [ ] Choose project name and settings
- [ ] Vercel creates a deployment URL

### 5.5 Configure Vercel Environment Variables

In Vercel Dashboard → Project Settings → Environment Variables:

- [ ] Add `NEXT_PUBLIC_FACTORY_ADDRESS` = (mainnet address)
- [ ] Add `NEXT_PUBLIC_WALLET_CONNECT_PROJECT_ID` = (your ID)
- [ ] **Mark as Production** for the production deployment
- [ ] Trigger redeploy

### 5.6 Final Verification

- [ ] Visit your Vercel deployment URL
- [ ] Connect mainnet wallet (MetaMask → switch to Base mainnet)
- [ ] Deploy a token on mainnet
- [ ] Verify on [basescan.org](https://basescan.org)
- [ ] Check builder code attribution

## Phase 6: Post-Launch

- [ ] Monitor token deployments
- [ ] Track builder code rewards
- [ ] Set up alerts for deployment failures
- [ ] Collect user feedback
- [ ] Plan UI/UX improvements

## Phase 7: Advanced Features (Optional)

- [ ] Add token verification status
- [ ] Integrate with token listing services
- [ ] Add social sharing for deployed tokens
- [ ] Track deployment analytics
- [ ] Add multi-chain support (Arbitrum, Optimism, etc.)
- [ ] Allow custom token metadata (logo, website)
- [ ] Implement rate limiting or quotas
- [ ] Add gas price estimation display

## Troubleshooting Checklist

### Build Fails
- [ ] Check Node version: `node --version` (need 18+)
- [ ] Clear cache: `rm -rf .next node_modules && npm install`
- [ ] Check TypeScript: `npx tsc --noEmit`

### Wallet Won't Connect
- [ ] MetaMask installed and unlocked?
- [ ] WalletConnect Project ID set in `.env.local`?
- [ ] RainbowKit configured correctly?

### Deployment Fails
- [ ] Factory address correct in `.env.local`?
- [ ] Wallet has enough gas?
- [ ] Connected to correct network?
- [ ] Factory contract exists at that address?

### Transaction Hangs
- [ ] Network congestion? (Check BaseScan gas tracker)
- [ ] Wallet locked? (Unlock MetaMask)
- [ ] Transaction pending? (Check pending in MetaMask)

### Builder Code Not Appearing
- [ ] Rebuild app: `npm run build`
- [ ] Clear env cache: `npm run dev` (restart if hot-reload doesn't work)
- [ ] Check transaction input data on BaseScan (scroll to end)
- [ ] Verify `BASE_BUILDER_CODE` is set in `lib/erc8021.ts`

## File Checklist

Essential files for production:

- [ ] `contracts/TokenFactory.sol` (smart contract)
- [ ] `app/page.tsx` (main UI)
- [ ] `app/layout.tsx` (root layout)
- [ ] `app/providers.tsx` (client providers)
- [ ] `lib/wagmi.ts` (Web3 config)
- [ ] `lib/erc8021.ts` (builder code utilities)
- [ ] `lib/constants.ts` (ABI & factory address)
- [ ] `.env.local` (local environment)
- [ ] `package.json` (dependencies)
- [ ] `next.config.mjs` (Next.js config)
- [ ] `tailwind.config.ts` (Tailwind config)
- [ ] `tsconfig.json` (TypeScript config)
- [ ] `README.md` (documentation)
- [ ] `DEPLOYMENT_GUIDE.md` (deployment instructions)

## Security Checklist

- [ ] Private keys never committed to git
- [ ] `.env.local` added to `.gitignore`
- [ ] Use environment variables for all secrets
- [ ] Contract audit completed (recommended for mainnet)
- [ ] Test all error states and edge cases
- [ ] Validate all user inputs on frontend
- [ ] Use HTTPS everywhere
- [ ] Monitor contract for suspicious activity

## Performance Checklist

- [ ] `npm run build` completes without errors
- [ ] Homepage loads in < 3 seconds
- [ ] Form submission is responsive (< 100ms)
- [ ] Transaction confirmations display within 1 minute
- [ ] No console errors or warnings
- [ ] Mobile responsive design tested

## Documentation Checklist

- [ ] README.md complete and accurate
- [ ] DEPLOYMENT_GUIDE.md includes all steps
- [ ] ERC8021_BUILDER_CODE_GUIDE.md explains attribution
- [ ] Code comments for complex functions
- [ ] Environment variables documented in `.env.local.example`

---

**Status**: Ready for launch! 🚀

Once all items are checked, your Base Token Factory is production-ready.
