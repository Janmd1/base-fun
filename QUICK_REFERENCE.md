# Quick Reference

## Commands

```bash
# Development
npm run dev              # Start dev server at http://localhost:3000

# Production
npm run build            # Build for production
npm run start            # Run production server locally

# Deployment
vercel                   # Deploy to Vercel
vercel --prod           # Deploy to production environment
```

## Key Files to Edit

| Task | File | What to Change |
|------|------|---|
| Change builder code | `lib/erc8021.ts` | `BASE_BUILDER_CODE = '...'` |
| Update factory address | `.env.local` | `NEXT_PUBLIC_FACTORY_ADDRESS=0x...` |
| Customize UI colors | `lib/wagmi.ts` | `accentColor` in RainbowKitProvider |
| Add new form fields | `app/page.tsx` | Add state & input elements |
| Update contract ABI | `lib/constants.ts` | Replace `FACTORY_ABI` array |
| Modify token name | `app/page.tsx` | `tokenName` state |

## Environment Variables

```env
# Required
NEXT_PUBLIC_FACTORY_ADDRESS=0x...              # Factory contract address
NEXT_PUBLIC_WALLET_CONNECT_PROJECT_ID=...     # From cloud.walletconnect.com
```

## Key Libraries & Versions

```json
{
  "next": "14.2.5",
  "react": "18.3.1",
  "wagmi": "^2.11.0",
  "viem": "^2.11.0",
  "@rainbow-me/rainbowkit": "^2.2.11",
  "tailwindcss": "^3.4.4"
}
```

## Chain IDs

```typescript
// Base Sepolia (Testnet)
chainId: 84531
rpc: https://sepolia.base.org
explorer: https://sepoliascan.base.org

// Base Mainnet
chainId: 8453
rpc: https://mainnet.base.org
explorer: https://basescan.org
```

## Wagmi Hooks Used

```typescript
import { useAccount, useWalletClient, usePublicClient } from 'wagmi'

useAccount()            // Get connected wallet address & status
useWalletClient()       // Send transactions
usePublicClient()       // Read contract state, wait for receipts
```

## Viem Utilities Used

```typescript
import { encodeFunctionData, decodeEventLog, parseUnits } from 'viem'

encodeFunctionData()    // Encode function call to hex
decodeEventLog()        // Parse event logs from transaction receipt
parseUnits()            // Convert number to wei (18 decimals)
```

## Smart Contract Functions

```solidity
// Factory.sol
function createToken(
    string memory name,
    string memory symbol,
    uint256 initialSupply
) external returns (address token)

// Event
event TokenDeployed(
    address indexed owner,
    address token,
    string name,
    string symbol,
    uint256 supply
)
```

## Common Errors & Fixes

| Error | Fix |
|-------|-----|
| `Module not found: @rainbow-me/rainbowkit` | `npm install @rainbow-me/rainbowkit` |
| `Cannot find module './wagmi'` | Check path in import: `@/lib/wagmi` |
| `NEXT_PUBLIC_FACTORY_ADDRESS is undefined` | Add to `.env.local` |
| `Connect your wallet first` | Click "Connect Wallet" button |
| `Transaction failed on chain` | Check: wallet funded, correct network, factory exists |
| `useWalletClient returned undefined` | Ensure wallet is connected |

## Testing Checklist (Sepolia)

- [ ] Wallet connected to Base Sepolia
- [ ] Wallet has testnet ETH (~0.01)
- [ ] Factory address in `.env.local`
- [ ] WalletConnect Project ID in `.env.local`
- [ ] Form filled with valid values
- [ ] Transaction signed in MetaMask
- [ ] Wait for confirmation (~1-3 min)
- [ ] Verify on sepoliascan.base.org

## Mainnet Checklist

- [ ] Tested thoroughly on Sepolia
- [ ] Smart contract deployed to mainnet
- [ ] Builder code registered
- [ ] `.env.local` updated with mainnet address
- [ ] `npm run build` successful
- [ ] `npm run start` works locally
- [ ] Final test transaction on mainnet (small amount)
- [ ] Vercel environment variables set
- [ ] `vercel` deployment succeeds

## Builder Code Registration

1. Visit: https://base.org/builder-program
2. Register your builder code
3. Update `BASE_BUILDER_CODE` in `lib/erc8021.ts`
4. Rebuild: `npm run build`

## Vercel Deployment

```bash
# First time
vercel                          # Creates new project

# Update settings
vercel env add NEXT_PUBLIC_FACTORY_ADDRESS
vercel env add NEXT_PUBLIC_WALLET_CONNECT_PROJECT_ID

# Redeploy
vercel --prod
```

## Network Gas Estimator

```typescript
const { gasPrice } = await publicClient.getGasPrice()
const estimatedGas = 100000  // Token deployment ~100k gas
const gasCost = (estimatedGas * gasPrice) / 10n ** 18n  // in ETH
```

## Token Verification Link

```typescript
const tokenLink = `https://sepoliascan.base.org/token/${tokenAddress}`
// or mainnet
const tokenLink = `https://basescan.org/token/${tokenAddress}`
```

## Transaction Link

```typescript
const txLink = `https://sepoliascan.base.org/tx/${txHash}`
// or mainnet
const txLink = `https://basescan.org/tx/${txHash}`
```

## Useful RPC Calls

```typescript
// Get balance
const balance = await publicClient.getBalance({
  address: walletAddress
})

// Get transaction receipt
const receipt = await publicClient.getTransactionReceipt({
  hash: txHash
})

// Get logs
const logs = await publicClient.getLogs({
  address: FACTORY_ADDRESS,
  event: tokenDeployedEvent,
  fromBlock: 'earliest'
})
```

## Dark Mode Customization

Edit `app/providers.tsx`:

```typescript
<RainbowKitProvider theme={darkTheme({
  accentColor: '#0052ff',           // Main button color
  accentColorForeground: '#ffffff', // Text on button
  borderRadius: 'medium',
  fontStack: 'system',
  overlayBlur: 'small',
})}>
```

## Tailwind Color Palette

```css
/* Primary Blue (Base) */
bg-sky-500, text-sky-400, border-sky-600

/* Dark Background */
bg-slate-950, bg-slate-900

/* Text */
text-slate-100, text-slate-300, text-slate-400, text-slate-500

/* Status Colors */
text-red-300      /* Error */
text-green-300    /* Success */
text-yellow-300   /* Warning */
```

## File Size Optimization

```bash
# Analyze bundle
npm run build

# Check what's in .next
ls -lah .next/static/

# Minified output is normal (10-50KB typical)
```

## Common Next.js Issues

```typescript
// ✓ Correct: Client component
'use client'
import { useAccount } from 'wagmi'

// ✗ Wrong: Can't use hooks in server components
// import { useAccount } from 'wagmi'
// export default function Page() { ... }
```

## RainbowKit Wallet Support

Connected wallets (auto-configured):
- MetaMask
- Coinbase Wallet
- WalletConnect
- Ledger (via WalletConnect)
- Trezor (via WalletConnect)
- Argent
- Rabby
- And 30+ others

No extra config needed—RainbowKit auto-detects installed wallets.

---

**Need more help?**
- See [DEPLOYMENT_GUIDE.md](DEPLOYMENT_GUIDE.md) for detailed setup
- See [ERC8021_BUILDER_CODE_GUIDE.md](ERC8021_BUILDER_CODE_GUIDE.md) for builder codes
- See [ARCHITECTURE.md](ARCHITECTURE.md) for deep dive
