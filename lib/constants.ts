import { type Address } from 'viem'

const ZERO_ADDRESS = '0x0000000000000000000000000000000000000000'

// Replace this fallback with your deployed Base Mainnet factory contract address if the env var isn't available.
const FALLBACK_FACTORY_ADDRESS = '0xf1a128F6aDD47E74d1a9AA9C7AAfe452A1780AEb' as const

const envFactoryAddress = process.env.NEXT_PUBLIC_FACTORY_ADDRESS?.trim()
export const FACTORY_ADDRESS = ((envFactoryAddress && envFactoryAddress !== ZERO_ADDRESS ? envFactoryAddress : FALLBACK_FACTORY_ADDRESS) || ZERO_ADDRESS) as Address

if (typeof window !== 'undefined') {
  const hasExplicitEnv = !!envFactoryAddress && envFactoryAddress !== ZERO_ADDRESS
  if (!hasExplicitEnv && FACTORY_ADDRESS === ZERO_ADDRESS) {
    // Only log when both env and hardcoded fallback are missing or invalid.
    // eslint-disable-next-line no-console
    console.error('CRITICAL: Factory contract address is missing from both configuration and env.')
  }
}

export function getFactoryAddressOrThrow(): Address {
  const addr = FACTORY_ADDRESS
  if (!addr || addr === ZERO_ADDRESS) {
    throw new Error('Factory contract address is not configured. Set NEXT_PUBLIC_FACTORY_ADDRESS or update the hardcoded fallback in lib/constants.ts.')
  }
  return addr
}

export const FACTORY_ABI = [
  {
    "inputs": [
      {
        "internalType": "string",
        "name": "name",
        "type": "string"
      },
      {
        "internalType": "string",
        "name": "symbol",
        "type": "string"
      },
      {
        "internalType": "uint256",
        "name": "initialSupply",
        "type": "uint256"
      }
    ],
    "name": "createToken",
    "outputs": [
      {
        "internalType": "address",
        "name": "token",
        "type": "address"
      }
    ],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "anonymous": false,
    "inputs": [
      {
        "indexed": true,
        "internalType": "address",
        "name": "owner",
        "type": "address"
      },
      {
        "indexed": false,
        "internalType": "address",
        "name": "token",
        "type": "address"
      },
      {
        "indexed": false,
        "internalType": "string",
        "name": "name",
        "type": "string"
      },
      {
        "indexed": false,
        "internalType": "string",
        "name": "symbol",
        "type": "string"
      },
      {
        "indexed": false,
        "internalType": "uint256",
        "name": "supply",
        "type": "uint256"
      }
    ],
    "name": "TokenDeployed",
    "type": "event"
  }
] as const
