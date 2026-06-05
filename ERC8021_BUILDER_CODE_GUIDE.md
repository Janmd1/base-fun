# ERC-8021 Builder Code Implementation

This document explains how Base Builder Codes (ERC-8021) are integrated for on-chain attribution and tracking.

## What is ERC-8021?

ERC-8021 is the Base standard for appending attribution data to transaction calldata. It allows builders to claim credit for user transactions on-chain, enabling:

- ✅ On-chain attribution tracking
- ✅ Builder rewards and incentives
- ✅ Usage analytics via on-chain data
- ✅ Transparent builder revenue attribution

**Reference:** https://docs.base.org/builder-code

## How It Works

### Standard Flow

1. **Encode Function Call**
   ```typescript
   const data = encodeFunctionData({
     abi: FACTORY_ABI,
     functionName: 'createToken',
     args: [name, symbol, supply],
   })
   // Result: 0x5a4e7f2a... (function selector + encoded args)
   ```

2. **Append Builder Code**
   ```typescript
   const dataWithSuffix = appendBuilderCodeDataSuffix(data)
   // Result: 0x5a4e7f2a...594f55525f424... 
   // (original data + UTF-8 encoded "YOUR_BUILDER_CODE_HERE")
   ```

3. **Send Enhanced Transaction**
   ```typescript
   const txHash = await walletClient.sendTransaction({
     account: address,
     to: FACTORY_ADDRESS,
     data: dataWithSuffix,  // ← includes builder code
   })
   ```

### Implementation Details

**File:** `lib/erc8021.ts`

```typescript
export const BASE_BUILDER_CODE = 'YOUR_BUILDER_CODE_HERE'

export function formatBuilderCodeDataSuffix(code: string): `0x${string}` {
  const bytes = encodeUtf8(code)
  return `0x${bytes.map(b => b.toString(16).padStart(2, '0')).join('')}`
}

export function appendBuilderCodeDataSuffix(data: `0x${string}`): `0x${string}` {
  const suffix = formatBuilderCodeDataSuffix(BASE_BUILDER_CODE)
  return `${data}${suffix.slice(2)}`
}
```

## Customizing Your Builder Code

### Step 1: Register with Base

Visit [Base Builder Program](https://base.org/builder-program) to register and receive your unique builder code.

### Step 2: Update the Code

Edit `lib/erc8021.ts`:

```typescript
export const BASE_BUILDER_CODE = 'my-awesome-app'  // Your registered code
```

### Step 3: Rebuild

```bash
npm run build
```

All new deployments will use your code automatically.

## How to Verify Attribution On-Chain

### Option 1: BaseScan Web UI

1. Visit the deployment transaction on [BaseScan](https://basescan.org)
2. Expand **"Input Data"**
3. Scroll to the end of the calldata
4. You should see the builder code as hex bytes

Example transaction input data:
```
0x5a4e7f2a...7f2a594f55525f42554948444552434f4445...
                 └─ This part is your builder code in hex
```

### Option 2: Decode Hex

Convert the hex suffix back to UTF-8:

```javascript
// Hex to string
const hex = '594f55525f42554948444552434f4445'
const string = Buffer.from(hex, 'hex').toString('utf8')
console.log(string)  // Outputs: YOUR_BUILDER_CODE_HERE
```

### Option 3: On-Chain Query

Query all transactions using your builder code:

```typescript
import { publicClient } from 'wagmi'

const logs = await publicClient.getLogs({
  address: FACTORY_ADDRESS,
  event: tokenDeployedEvent,
  fromBlock: 'earliest',
})

// Filter by builder code in calldata
const myTransactions = logs.filter(log => 
  log.transactionHash.calldata?.endsWith(YOUR_BUILDER_CODE_HEX)
)
```

## Rewards & Incentives

Base offers rewards for verified builder code attribution:

1. **Register your code** at Base Builder Program
2. **Deploy tokens** using this DApp (builder code auto-appended)
3. **Claim rewards** based on transaction volume and user impact
4. **Track earnings** on the Base Builder Dashboard

**Track your stats:**
- Dashboard: https://base.org/builder-stats
- API: Query Base subgraph for transactions with your builder code

## Technical Notes

### Data Suffix Format

- **Encoding**: UTF-8 (standard text encoding)
- **Placement**: End of calldata (after function arguments)
- **Separator**: None (appended directly)
- **Max Length**: No strict limit, but keep under 32KB for efficiency

### Gas Impact

- **Minimal**: Each byte adds ~4 gas (standard calldata cost)
- **Example**: 20-character builder code ≈ 80 extra gas (~$0.000001 at normal fees)

### Smart Contract Behavior

The factory contract **ignores** the builder code suffix:
- It only processes the function call (first 4 bytes + arguments)
- Extra bytes are harmless and automatically skipped
- No contract modification needed

## Best Practices

1. **Unique Code** — Choose a memorable, unique builder code (no special chars)
2. **Consistent** — Use the same code across all your deployments
3. **Branding** — Use your app or company name for easy tracking
4. **Documentation** — Document your builder code in your app's README

## Example Codes

```typescript
// Good examples
'myapp'
'mycompany-token-factory'
'builder123'

// Avoid special characters
'my-app!'        // ✗ Special char
'app@builder'    // ✗ Special char
'my app'         // ✗ Space (use hyphens instead)
```

## FAQ

**Q: Can I change my builder code later?**  
A: Yes! Update `BASE_BUILDER_CODE` in `lib/erc8021.ts` and rebuild. New deployments will use the new code.

**Q: Do I lose attribution for old deployments?**  
A: No. Each transaction on the blockchain is immutable. Your old builder code remains visible on-chain forever.

**Q: What if two apps use the same builder code?**  
A: Avoid this! Register your unique code with Base to prevent conflicts and ensure proper attribution.

**Q: Can users bypass the builder code?**  
A: No. The code is appended at the application layer before transaction signing. Users cannot override it.

**Q: Do I need a smart contract change?**  
A: No. The builder code doesn't interact with the contract logic—it's purely informational and on-chain.

**Q: How do I track my builder code's usage?**  
A: Use BaseScan filters, The Graph subgraphs, or query the RPC directly for transactions containing your code.

## Resources

- [Base Builder Program](https://base.org/builder-program)
- [ERC-8021 Specification](https://docs.base.org/builder-code)
- [BaseScan](https://basescan.org)
- [Base Sepolia Testnet](https://sepoliascan.base.org)
