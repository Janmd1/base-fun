import { type Address, type PublicClient, decodeEventLog, formatUnits, encodeEventTopics } from 'viem'
import { FACTORY_ABI, FACTORY_ADDRESS } from '@/lib/constants'

const ERC20_ABI = [
  {
    type: 'event',
    name: 'Transfer',
    inputs: [
      { indexed: true, internalType: 'address', name: 'from', type: 'address' },
      { indexed: true, internalType: 'address', name: 'to', type: 'address' },
      { indexed: false, internalType: 'uint256', name: 'value', type: 'uint256' },
    ],
  },
  {
    type: 'function',
    name: 'totalSupply',
    stateMutability: 'view',
    inputs: [],
    outputs: [{ internalType: 'uint256', name: '', type: 'uint256' }],
  },
  {
    type: 'function',
    name: 'name',
    stateMutability: 'view',
    inputs: [],
    outputs: [{ internalType: 'string', name: '', type: 'string' }],
  },
  {
    type: 'function',
    name: 'balanceOf',
    stateMutability: 'view',
    inputs: [{ internalType: 'address', name: 'account', type: 'address' }],
    outputs: [{ internalType: 'uint256', name: '', type: 'uint256' }],
  },
  {
    type: 'function',
    name: 'symbol',
    stateMutability: 'view',
    inputs: [],
    outputs: [{ internalType: 'string', name: '', type: 'string' }],
  },
] as const

export type DeployedTokenData = {
  tokenAddress: Address
  owner: Address
  name: string
  symbol: string
  supply: bigint
}

export type TokenPerformanceData = {
  tokenAddress: Address
  name: string
  symbol: string
  transferVolume: string
  transferCount: number
  totalSupply: string
  deploymentTxHash?: string
  poolStatus?: string
}

export type WalletTokenBalance = {
  tokenAddress: Address
  symbol: string
  balance: string
  name?: string
}

export async function fetchWalletTransactionCount(publicClient: PublicClient, walletAddress: Address) {
  return publicClient.getTransactionCount({ address: walletAddress, blockTag: 'latest' })
}

export async function fetchDeployedTokens(publicClient: PublicClient, owner: Address) {
  const topics = encodeEventTopics({ abi: FACTORY_ABI, eventName: 'TokenDeployed' })
  const filter: any = {
    address: FACTORY_ADDRESS,
    fromBlock: 0n,
    toBlock: 'latest',
    topics,
  }
  const logs = await (publicClient as any).getLogs(filter)

  const deployedTokens: DeployedTokenData[] = []

  for (const log of logs) {
    const decoded = decodeEventLog({
      abi: FACTORY_ABI,
      data: log.data,
      topics: log.topics,
      eventName: 'TokenDeployed',
    })

    const ownerAddress = decoded.args.owner.toLowerCase()
    if (ownerAddress !== owner.toLowerCase()) continue

    deployedTokens.push({
      tokenAddress: decoded.args.token,
      owner: decoded.args.owner,
      name: decoded.args.name,
      symbol: decoded.args.symbol,
      supply: decoded.args.supply,
    })
  }

  return deployedTokens
}

export async function fetchTokenPerformance(publicClient: PublicClient, token: DeployedTokenData): Promise<TokenPerformanceData> {
  const transferTopics = encodeEventTopics({ abi: ERC20_ABI, eventName: 'Transfer' })
  const filter: any = {
    address: token.tokenAddress,
    fromBlock: 0n,
    toBlock: 'latest',
    topics: transferTopics,
  }
  const transferLogs = await (publicClient as any).getLogs(filter)

  let totalTransferVolume = 0n
  for (const log of transferLogs) {
    const decoded = decodeEventLog({
      abi: ERC20_ABI,
      data: log.data,
      topics: log.topics,
      eventName: 'Transfer',
    })
    totalTransferVolume += decoded.args.value
  }

  const totalSupply = await publicClient.readContract({
    abi: ERC20_ABI,
    address: token.tokenAddress,
    functionName: 'totalSupply',
  })

  return {
    tokenAddress: token.tokenAddress,
    name: token.name,
    symbol: token.symbol,
    transferVolume: formatUnits(totalTransferVolume, 18),
    transferCount: transferLogs.length,
    totalSupply: formatUnits(totalSupply, 18),
    deploymentTxHash: undefined,
    poolStatus: undefined,
  }
}

export async function fetchWalletTokenBalances(
  publicClient: PublicClient,
  walletAddress: Address,
  tokenAddresses: Address[],
) {
  if (tokenAddresses.length === 0) {
    return [] as WalletTokenBalance[]
  }

  const balances = await Promise.all(
    tokenAddresses.map(async tokenAddress => {
      const rawBalance = await publicClient.readContract({
        abi: ERC20_ABI,
        address: tokenAddress,
        functionName: 'balanceOf',
        args: [walletAddress],
      })

      const symbol = await publicClient.readContract({
        abi: ERC20_ABI,
        address: tokenAddress,
        functionName: 'symbol',
      })

      const name = await publicClient.readContract({
        abi: ERC20_ABI,
        address: tokenAddress,
        functionName: 'name',
      }).catch(() => undefined)

      return {
        tokenAddress,
        symbol,
        balance: formatUnits(rawBalance, 18),
        name,
      }
    }),
  )

  return balances.filter(item => item.balance !== '0.0' && item.balance !== '0')
}

export async function fetchNativeBalance(publicClient: PublicClient, walletAddress: Address) {
  const balance = await publicClient.getBalance({ address: walletAddress })
  return formatUnits(balance, 18)
}
