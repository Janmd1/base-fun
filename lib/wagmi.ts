import { createConfig, http } from 'wagmi'
import { getDefaultWallets } from '@rainbow-me/rainbowkit'
import { injected } from 'wagmi/connectors'
import { base, baseSepolia } from 'viem/chains'
import type { Chain } from 'viem/chains'

export const chains: readonly [Chain, ...Chain[]] = [baseSepolia, base]

const projectId = process.env.NEXT_PUBLIC_WALLET_CONNECT_PROJECT_ID || ''
if (!projectId) {
  // Warn explicitly so developer knows to set a valid WalletConnect/Reown project id
  // This prevents confusing 403 errors from the remote config endpoint.
  // NOTE: You'll need to set `NEXT_PUBLIC_WALLET_CONNECT_PROJECT_ID` in .env.local
  // and restart the dev server with a valid project id from the WalletConnect dashboard.
  // Leaving this empty will still allow injected wallets but may disable some WalletConnect features.
  // eslint-disable-next-line no-console
  console.warn('Missing NEXT_PUBLIC_WALLET_CONNECT_PROJECT_ID — WalletConnect remote config may return 403.')
}

let connectors = []
if (projectId) {
  try {
    // Preferred: use RainbowKit defaults when a WalletConnect projectId is configured
    // (this enables WalletConnect cloud + additional connectors)
    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
    const result = getDefaultWallets({
      appName: 'Base Token Factory',
      projectId: projectId,
    })
    // `result.connectors` is what createConfig expects
    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
    connectors = result.connectors
    } catch (err) {
      console.warn('getDefaultWallets failed, falling back to injected connector', err)
      connectors = [injected()]
  }
} else {
  // Local development fallback: only use injected connectors (MetaMask, Brave, etc.)
  // This avoids attempting to contact WalletConnect cloud with an invalid project id.
  // eslint-disable-next-line no-console
  console.info('No WalletConnect projectId provided — using injected connector fallback')
  connectors = [injected()]
}

export const config = createConfig({
  chains,
  connectors,
  transports: {
    [base.id]: http(),
    [baseSepolia.id]: http(),
  },
})

// Legacy export for template compatibility
export const wagmiConfig = config

