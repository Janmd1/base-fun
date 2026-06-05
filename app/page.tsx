'use client'

import { useEffect, useState, useRef } from 'react'
import Image from 'next/image'
import { ConnectButton } from '@rainbow-me/rainbowkit'
import { useAccount, usePublicClient, useWalletClient } from 'wagmi'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { encodeFunctionData, decodeEventLog, parseUnits, encodeEventTopics, type Address } from 'viem'
import { FACTORY_ABI, FACTORY_ADDRESS } from '@/lib/constants'
import { appendBuilderCodeDataSuffix } from '@/lib/erc8021'
import { Toast } from '@/app/components/Toast'
import {
  fetchDeployedTokens,
  fetchNativeBalance,
  fetchTokenPerformance,
  fetchWalletTokenBalances,
  fetchWalletTransactionCount,
} from '@/lib/dashboard'

const statusMessages = {
  ideal: 'Ready to deploy your token.',
  loading: 'Waiting for your wallet confirmation and network inclusion...',
  success: 'Token deployed successfully.',
  error: 'Deployment failed. Please verify the form values and wallet connection.',
}

type Status = 'ideal' | 'loading' | 'success' | 'error'

export default function HomePage() {
  const { address, isConnected } = useAccount()
  const { data: walletClient } = useWalletClient()
  const publicClient = usePublicClient()
  const queryClient = useQueryClient()

  const [activeView, setActiveView] = useState<'deploy' | 'dashboard' | 'wallet_stats' | 'history'>('deploy')
  const [tokenName, setTokenName] = useState('My Base Token')
  const [tokenSymbol, setTokenSymbol] = useState('MBT')
  const [initialSupply, setInitialSupply] = useState('1000000')
  const [status, setStatus] = useState<Status>('ideal')
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [deployedTokenAddress, setDeployedTokenAddress] = useState<string | null>(null)
  const [highlightedToken, setHighlightedToken] = useState<string | null>(null)
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' | 'info' } | null>(null)
  const rowRefs = useRef<Record<string, HTMLTableRowElement | null>>({})

  const walletTransactionCountQuery = useQuery({
    queryKey: ['walletTransactionCount', address],
    queryFn: async () => {
      if (!publicClient || !address) return 0n
      return fetchWalletTransactionCount(publicClient, address as Address)
    },
    enabled: !!publicClient && !!address,
  })

  const deployedTokensQuery = useQuery({
    queryKey: ['deployedTokens', address],
    queryFn: async () => {
      if (!publicClient || !address) return []
      return fetchDeployedTokens(publicClient, address as Address)
    },
    enabled: !!publicClient && !!address,
  })

  const tokenPerformanceQuery = useQuery({
    queryKey: ['tokenPerformance', address],
    queryFn: async () => {
      if (!publicClient || !address) return []
      return Promise.all(deployedTokensQuery.data?.map(token => fetchTokenPerformance(publicClient, token)) ?? [])
    },
    enabled: !!publicClient && !!address && Boolean(deployedTokensQuery.data?.length),
  })

  const walletTokenBalancesQuery = useQuery({
    queryKey: ['walletTokenBalances', address],
    queryFn: async () => {
      if (!publicClient || !address) return []
      return fetchWalletTokenBalances(publicClient, address as Address, deployedTokensQuery.data?.map(item => item.tokenAddress) ?? [])
    },
    enabled: !!publicClient && !!address,
  })

  const nativeBalanceQuery = useQuery({
    queryKey: ['nativeBalance', address],
    queryFn: async () => {
      if (!publicClient || !address) return '0.0'
      return fetchNativeBalance(publicClient, address as Address)
    },
    enabled: !!publicClient && !!address,
  })

  useEffect(() => {
    if (!publicClient || !address) return

    let mounted = true
    let lastBlock = 0n

    const start = async () => {
      try {
        lastBlock = await publicClient.getBlockNumber()
      } catch (e) {
        console.error('Failed to read initial block number for event polling', e)
      }

      const poll = async () => {
        if (!mounted) return
        try {
          const latest = await publicClient.getBlockNumber()
          const from = lastBlock || (latest - 100n)
          const topics = encodeEventTopics({ abi: FACTORY_ABI, eventName: 'TokenDeployed' })
          const filter: any = {
            address: FACTORY_ADDRESS,
            fromBlock: from,
            toBlock: latest,
            topics,
          }
          const logs = await (publicClient as any).getLogs(filter)

          if (logs?.length) {
            queryClient.invalidateQueries({ queryKey: ['deployedTokens', address] })
            queryClient.invalidateQueries({ queryKey: ['tokenPerformance', address] })
            queryClient.invalidateQueries({ queryKey: ['walletTokenBalances', address] })
          }

          lastBlock = latest + 1n
        } catch (err) {
          // fallback log
          console.error('Event polling failed', err)
        }
      }

      // poll immediately, then every 12s
      await poll()
      const id = setInterval(poll, 12_000)
      return () => clearInterval(id)
    }

    let stop: (() => void) | undefined
    start().then((cleanup) => {
      // start returns a cleanup function only via returned clearInterval; nothing to capture here
    }).catch(console.error)

    return () => {
      mounted = false
    }
  }, [address, publicClient, queryClient])

  const handleDeploy = async () => {
    setErrorMessage(null)
    setDeployedTokenAddress(null)

    if (!isConnected || !address || !walletClient) {
      setErrorMessage('Connect your wallet first.')
      setStatus('error')
      return
    }

    if (!publicClient) {
      setErrorMessage('Public client not initialized.')
      setStatus('error')
      return
    }

    if (!tokenName.trim() || !tokenSymbol.trim() || !initialSupply.trim()) {
      setErrorMessage('All fields are required.')
      setStatus('error')
      return
    }

    try {
      setStatus('loading')
      const supply = parseUnits(initialSupply, 18)
      const data = encodeFunctionData({
        abi: FACTORY_ABI,
        functionName: 'createToken',
        args: [tokenName.trim(), tokenSymbol.trim(), supply],
      })
      const dataWithSuffix = appendBuilderCodeDataSuffix(data)

        // Validate factory address before sending transaction to avoid sending to zero address.
        const factoryAddr = FACTORY_ADDRESS
        if (!factoryAddr || factoryAddr === '0x0000000000000000000000000000000000000000') {
          setStatus('error')
          setErrorMessage('CRITICAL: Factory address is not configured. Set NEXT_PUBLIC_FACTORY_ADDRESS or update the fallback in lib/constants.ts and restart the dev server.')
          return
        }

        const txHash = await walletClient.sendTransaction({
          account: address,
          to: factoryAddr,
          data: dataWithSuffix,
        })

      // Get chain info for debugging
      let chainId: number | null = null
      let chainName = 'unknown'
      try {
        chainId = await publicClient.getChainId()
        chainName = chainId === 8453 ? 'Base Mainnet' : chainId === 84532 ? 'Base Sepolia' : `Chain ${chainId}`
      } catch (e) {
        console.warn('Failed to fetch chain ID:', e)
      }

      const receipt = await publicClient.waitForTransactionReceipt({ hash: txHash })
      
      // FULL DEBUG OUTPUT - Check this in browser console (F12)
      console.log('=== FULL TRANSACTION RECEIPT ===')
      console.log('Raw Receipt:', receipt)
      console.log('Chain Context:', { chainId, chainName, factoryAddress: factoryAddr })
      console.log('Receipt Status:', receipt?.status)
      console.log('Receipt Logs Count:', receipt?.logs?.length ?? 0)
      console.log('Transaction Hash:', txHash)
      console.log('Block Number:', receipt?.blockNumber)
      console.log('Gas Used:', receipt?.gasUsed)
      console.log('================================')
      
      if (!receipt) {
        setErrorMessage('No transaction receipt returned from RPC. Check network connection.')
        throw new Error('No transaction receipt returned.')
      }

      // Check for explicit revert status
      if (receipt.status === 'reverted') {
        const revertMsg = 'Transaction Reverted on-chain. Out of gas, or contract require statement failed.'
        console.error('❌ TRANSACTION REVERTED', {
          status: receipt.status,
          gasUsed: receipt.gasUsed,
          receipt: receipt
        })
        setErrorMessage(revertMsg)
        throw new Error(revertMsg)
      }

      if (receipt.status !== 'success') {
        const statusMsg = `Unexpected transaction status: ${receipt.status}`
        console.error('❌ UNEXPECTED STATUS', { status: receipt.status, receipt })
        setErrorMessage(statusMsg)
        throw new Error(statusMsg)
      }

      // If we got here, transaction succeeded but has 0 logs - investigate why
      if ((receipt.logs?.length ?? 0) === 0) {
        console.warn('⚠️ WARNING: Transaction succeeded but returned 0 logs')
        console.warn('This could indicate:', {
          reasons: [
            '1. Factory contract not deployed at address',
            '2. Wrong RPC endpoint (different chain)',
            '3. Event emission code path not reached',
            '4. Contract address mismatch'
          ],
          factoryAddress: factoryAddr,
          chainContext: { chainId, chainName },
          txHash: txHash
        })
      }

      const factoryAddress = FACTORY_ADDRESS.toLowerCase()

      let decoded: any | null = null
      const logs = receipt.logs ?? []

      for (const log of logs) {
        try {
          // Attempt to decode this log as the factory TokenDeployed event.
          const candidate = decodeEventLog({
            abi: FACTORY_ABI,
            data: log.data,
            topics: log.topics,
            eventName: 'TokenDeployed',
          })

          // If decode succeeded and contains the token address, accept it.
          if (candidate?.args?.token) {
            // Prefer logs emitted by the configured factory address, but accept any matched event.
            const logAddr = (log.address ?? '').toLowerCase()
            if (logAddr && logAddr !== factoryAddress) {
              console.warn('TokenDeployed decoded from unexpected address', logAddr, 'expected', factoryAddress)
            }
            decoded = candidate
            break
          }
        } catch (err) {
          // not a TokenDeployed event — continue scanning other logs
          continue
        }
      }

      if (!decoded) {
        // Provide extra context to assist debugging (number of logs, factory address)
        const logsCount = receipt.logs?.length ?? 0
        const debugMsg = `Factory event log not found. Logs: ${logsCount}, factory: ${factoryAddress}, chain: ${chainName} (${chainId})`
        console.error('❌ EVENT PARSING FAILED', {
          message: debugMsg,
          allLogs: receipt.logs,
          receipt: receipt
        })
        setErrorMessage(debugMsg)
        throw new Error(debugMsg)
      }

      setStatus('success')
      // show the deployed token and switch to dashboard for immediate visibility
      const tokenAddr = String(decoded.args.token)
      setDeployedTokenAddress(tokenAddr)
      setActiveView('dashboard')
      // set highlight (cleared automatically by effect)
      setHighlightedToken(tokenAddr)
      // refresh queries so dashboard and wallet stats pick up new token
      queryClient.invalidateQueries({ queryKey: ['walletTransactionCount', address] })
      queryClient.invalidateQueries({ queryKey: ['deployedTokens', address] })
      queryClient.invalidateQueries({ queryKey: ['tokenPerformance', address] })
      queryClient.invalidateQueries({ queryKey: ['walletTokenBalances', address] })
    } catch (error) {
      setStatus('error')
      setErrorMessage(error instanceof Error ? error.message : 'Unknown error')
    }
  }

  // Auto-clear highlighted token after a short delay and scroll into view when set
  useEffect(() => {
    if (!highlightedToken) return
    const id = setTimeout(() => setHighlightedToken(null), 10_000)
    // attempt to scroll the row into view
    const el = rowRefs.current[highlightedToken]
    if (el) {
      try { el.scrollIntoView({ behavior: 'smooth', block: 'center' }) } catch (e) {}
    }
    return () => clearTimeout(id)
  }, [highlightedToken])

  return (
    <main className="mx-auto flex min-h-screen max-w-6xl flex-col px-6 py-8 sm:px-8 lg:px-12">
      <nav className="mb-10 flex flex-col gap-6 rounded-3xl border border-slate-800 bg-slate-950/80 p-6 shadow-glow sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-sky-500/15 ring-1 ring-sky-500/20 overflow-hidden">
            <Image 
              src="/images/ChatGPT Image May 25, 2026, 09_40_32 PM.png" 
              alt="Base.fun Logo" 
              width={40} 
              height={40}
              className="w-full h-full object-cover"
            />
          </div>
          <div>
            <p className="text-sm font-semibold text-white">Base.fun</p>
            <p className="text-xs text-slate-500">Token launch studio</p>
          </div>
        </div>
        <div className="hidden items-center gap-8 text-sm text-slate-400 md:flex">
          <a href="#deploy" className="glow-nav-link">Deploy Token</a>
          <a href="#dashboard" className="glow-nav-link">My Dashboard</a>
          <a href="#wallet" className="glow-nav-link">Wallet Stats</a>
        </div>
        <ConnectButton showBalance={false} />
      </nav>

      { !isConnected ? (
        <section className="space-y-10">
          <div className="relative overflow-hidden rounded-[2rem] border border-slate-800 bg-slate-950/95 p-8 shadow-[0_40px_120px_-60px_rgba(14,165,233,0.35)] sm:p-10">
            <div className="pointer-events-none absolute inset-x-0 top-0 h-40 bg-gradient-to-b from-sky-500/20 to-transparent blur-3xl" />
            <div className="relative grid gap-10 lg:grid-cols-[1.8fr_1fr] lg:items-start lg:gap-10">
              <div className="space-y-8">
                <span className="inline-flex items-center rounded-full bg-slate-900/80 px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.28em] text-sky-300 ring-1 ring-sky-500/20">Base Mainnet Live</span>
                <div className="space-y-6">
                  <h1 className={`text-4xl font-semibold tracking-tight text-white sm:text-5xl max-w-3xl`}>
                    Empower Your Ideas on Base Mainnet
                  </h1>
                  <p className="max-w-3xl text-base leading-7 text-slate-400">Launch secure, standard ERC-20 tokens in seconds. Built for visionaries, developers, and creators alike.</p>
                </div>

                <div className="rounded-[2rem] border border-slate-800 bg-slate-900/90 p-8 shadow-inner">
                  <p className="text-base leading-8 text-slate-300">
                    Welcome to the ultimate Token Factory on Base Mainnet. Our platform simplifies the entire blockchain deployment process, turning complex smart contract engineering into a secure, one-click experience.
                  </p>
                </div>

                <div className="grid gap-4 sm:grid-cols-3">
                  <div className="rounded-[1.75rem] border border-slate-800 bg-slate-900/85 p-6 shadow-glow">
                    <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-sky-500/10 text-sky-300 ring-1 ring-sky-500/20">
                      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M4 7H20M7 7V5a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v2"/><path d="M7 11h10v6a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2v-6Z"/></svg>
                    </div>
                    <h3 className="mt-5 text-lg font-semibold text-white">Connect & Authenticate</h3>
                    <p className="mt-3 text-sm leading-6 text-slate-400">Securely link your preferred Web3 wallet via a premium interface.</p>
                  </div>
                  <div className="rounded-[1.75rem] border border-slate-800 bg-slate-900/85 p-6 shadow-glow">
                    <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-sky-500/10 text-sky-300 ring-1 ring-sky-500/20">
                      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M9 11 12 2l3 9m4 9H5"/></svg>
                    </div>
                    <h3 className="mt-5 text-lg font-semibold text-white">Deploy Custom Tokens</h3>
                    <p className="mt-3 text-sm leading-6 text-slate-400">Define your token and deploy on Base network.</p>
                  </div>
                  <div className="rounded-[1.75rem] border border-slate-800 bg-slate-900/85 p-6 shadow-glow">
                    <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-sky-500/10 text-sky-300 ring-1 ring-sky-500/20">
                      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M3 17h4v4H3zM10 7h4v14h-4zM17 11h4v10h-4z"/></svg>
                    </div>
                    <h3 className="mt-5 text-lg font-semibold text-white">Track & Manage</h3>
                    <p className="mt-3 text-sm leading-6 text-slate-400">Monitor deployments, transactions, and token performance.</p>
                  </div>
                </div>
              </div>

              <div className="rounded-[2rem] border border-slate-800 bg-slate-900/95 p-8 shadow-inner transition-all duration-700 ease-out">
                <div className="space-y-6 text-center">
                  <p className="text-sm uppercase tracking-[0.24em] text-sky-300">Get started</p>
                  <h2 className="text-2xl font-semibold text-white">Connect Wallet to Start</h2>
                  <p className="text-sm leading-6 text-slate-400">Securely authorise your wallet and unlock the full token factory experience.</p>
                  <div className="mx-auto w-full max-w-xs">
                    <ConnectButton showBalance={false} />
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            <div className="rounded-[1.75rem] border border-slate-800 bg-slate-950/95 p-6 text-slate-300 shadow-glow">
              <p className="text-sm uppercase tracking-[0.24em] text-sky-300">Builder Code</p>
              <h3 className="mt-4 text-xl font-semibold text-white">ERC-8021 attribution</h3>
              <p className="mt-3 text-sm leading-6 text-slate-400">Every deploy includes an encoded builder code suffix so your app can be credited on-chain.</p>
            </div>
            <div className="rounded-[1.75rem] border border-slate-800 bg-slate-950/95 p-6 text-slate-300 shadow-glow">
              <p className="text-sm uppercase tracking-[0.24em] text-sky-300">Security</p>
              <h3 className="mt-4 text-xl font-semibold text-white">Minimal exploit surface</h3>
              <p className="mt-3 text-sm leading-6 text-slate-400">A compact factory pattern and token deployment flow keep the attack surface low while preserving flexibility.</p>
            </div>
            <div className="rounded-[1.75rem] border border-slate-800 bg-slate-950/95 p-6 text-slate-300 shadow-glow">
              <p className="text-sm uppercase tracking-[0.24em] text-sky-300">Wallet Ready</p>
              <h3 className="mt-4 text-xl font-semibold text-white">Connect and deploy</h3>
              <p className="mt-3 text-sm leading-6 text-slate-400">RainbowKit handles wallet providers so users can launch tokens with MetaMask, Coinbase Wallet, and more.</p>
            </div>
          </div>
        </section>
      ) : (
        <section id="deploy" className="mx-auto w-full max-w-3xl">
          <div className="rounded-[2rem] border border-slate-800 bg-slate-900/95 p-8 shadow-glow" role="main">
            <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
              <div>
                <p className="text-sm uppercase tracking-[0.24em] text-sky-300">Deploy your token</p>
                <h2 className="mt-2 text-3xl font-semibold text-white">Quick Deploy Workspace</h2>
              </div>
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => setActiveView('deploy')}
                  className={`rounded-2xl px-7 py-4 text-sm font-semibold transition ${
                    activeView === 'deploy'
                      ? 'border border-sky-500 bg-sky-500/15 text-white tab-button-active'
                      : 'border border-slate-800 bg-slate-900/85 text-slate-200 hover:border-sky-400 tab-button-inactive'
                  }`}
                >
                  Deploy Token
                </button>
                <button
                  type="button"
                  onClick={() => setActiveView('dashboard')}
                  className={`rounded-2xl px-7 py-4 text-sm font-semibold transition ${
                    activeView === 'dashboard'
                      ? 'border border-sky-500 bg-sky-500/15 text-white tab-button-active'
                      : 'border border-slate-800 bg-slate-900/85 text-slate-200 hover:border-sky-400 tab-button-inactive'
                  }`}
                >
                  Dashboard
                </button>
                <button
                  type="button"
                  onClick={() => setActiveView('wallet_stats')}
                  className={`rounded-2xl px-7 py-4 text-sm font-semibold transition ${
                    activeView === 'wallet_stats'
                      ? 'border border-sky-500 bg-sky-500/15 text-white tab-button-active'
                      : 'border border-slate-800 bg-slate-900/85 text-slate-200 hover:border-sky-400 tab-button-inactive'
                  }`}
                >
                  Wallet Stats
                </button>
                <button
                  type="button"
                  onClick={() => setActiveView('history')}
                  className={`rounded-2xl px-7 py-4 text-sm font-semibold transition ${
                    activeView === 'history'
                      ? 'border border-sky-500 bg-sky-500/15 text-white tab-button-active'
                      : 'border border-slate-800 bg-slate-900/85 text-slate-200 hover:border-sky-400 tab-button-inactive'
                  }`}
                >
                  History
                </button>
              </div>
            </div>

            <div className="mt-8">
              {activeView === 'deploy' && (
                <div className="grid gap-4 lg:grid-cols-[1.2fr_0.8fr]">
                  <div className="rounded-[1.75rem] border border-slate-800 bg-slate-950/90 p-6">
                    <p className="text-sm uppercase tracking-[0.24em] text-slate-400">Quick deploy</p>
                    <div className="mt-6 grid gap-4">
                      <label className="space-y-2 text-sm text-slate-300">
                        <span>Token Name</span>
                        <input
                          value={tokenName}
                          onChange={e => setTokenName(e.target.value)}
                          className="w-full rounded-2xl border border-slate-800 bg-slate-950 px-4 py-3 text-sm text-white outline-none transition focus:border-sky-400 focus:ring-2 focus:ring-sky-500/20"
                          placeholder="My Base Token"
                        />
                      </label>
                      <label className="space-y-2 text-sm text-slate-300">
                        <span>Symbol</span>
                        <input
                          value={tokenSymbol}
                          onChange={e => setTokenSymbol(e.target.value.toUpperCase())}
                          className="w-full rounded-2xl border border-slate-800 bg-slate-950 px-4 py-3 text-sm text-white outline-none transition focus:border-sky-400 focus:ring-2 focus:ring-sky-500/20"
                          placeholder="MBT"
                          maxLength={5}
                        />
                      </label>
                      <label className="space-y-2 text-sm text-slate-300">
                        <span>Supply</span>
                        <input
                          type="number"
                          min={1}
                          value={initialSupply}
                          onChange={e => setInitialSupply(e.target.value)}
                          className="w-full rounded-2xl border border-slate-800 bg-slate-950 px-4 py-3 text-sm text-white outline-none transition focus:border-sky-400 focus:ring-2 focus:ring-sky-500/20"
                          placeholder="1000000"
                        />
                        <p className="text-xs text-slate-500">Whole tokens, 18 decimals.</p>
                      </label>
                    </div>
                    <div className="mt-6">
                      <button
                        onClick={handleDeploy}
                        className="deploy-button-glow rounded-2xl bg-sky-500 px-8 py-4 text-sm font-semibold text-slate-950 transition hover:bg-sky-400 disabled:cursor-not-allowed disabled:opacity-70"
                        disabled={status === 'loading'}
                      >
                        {status === 'loading' ? 'Submitting...' : 'Deploy Token'}
                      </button>
                    </div>
                  </div>
                  <div className="rounded-[1.75rem] border border-slate-800 bg-slate-950/80 p-6 text-sm text-slate-300">
                    <p className="font-semibold text-white">Live status</p>
                    <p className="mt-2 text-slate-400">{status === 'success' ? 'Ready for the next token' : statusMessages[status]}</p>
                    {deployedTokenAddress ? (
                      <div className="mt-2 flex items-center gap-2 flex-wrap">
                        <p className="text-sky-300 break-all font-mono text-xs">{deployedTokenAddress}</p>
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              await navigator.clipboard.writeText(deployedTokenAddress)
                              setToast({ message: 'Address copied to clipboard!', type: 'success' })
                            } catch (e) {
                              setToast({ message: 'Failed to copy address', type: 'error' })
                            }
                          }}
                          className="whitespace-nowrap rounded-md bg-slate-800 px-3 py-1 text-xs font-medium text-slate-200 hover:bg-slate-700 transition"
                        >
                          Copy
                        </button>
                        <a
                          href={`https://basescan.org/address/${deployedTokenAddress}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="whitespace-nowrap rounded-md bg-sky-500/15 px-3 py-1 text-xs font-medium text-sky-300 border border-sky-500/30 hover:bg-sky-500/25 hover:border-sky-500/50 transition"
                        >
                          View on Basescan ↗
                        </a>
                      </div>
                    ) : null}
                    {errorMessage ? <p className="mt-3 text-red-400">{errorMessage}</p> : null}
                  </div>
                </div>
              )}

              {activeView === 'dashboard' && (
                <section id="dashboard" className="rounded-[2rem] border border-slate-800 bg-slate-950/95 p-6 mt-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm uppercase tracking-[0.24em] text-sky-300">My Dashboard</p>
                      <h3 className="mt-2 text-2xl font-semibold text-white">Connected Wallet Dashboard</h3>
                    </div>
                    <div className="text-sm text-slate-400">Last synced automatically after events</div>
                  </div>

                  <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                    <div className="rounded-2xl border border-slate-800 bg-slate-900/85 p-4">
                      <p className="text-sm uppercase text-slate-400">Total transactions</p>
                      <p className="mt-3 text-2xl font-semibold text-white">{walletTransactionCountQuery.isLoading ? '...' : String(walletTransactionCountQuery.data ?? 0n)}</p>
                    </div>
                    <div className="rounded-2xl border border-slate-800 bg-slate-900/85 p-4">
                      <p className="text-sm uppercase text-slate-400">Tokens deployed</p>
                      <p className="mt-3 text-2xl font-semibold text-white">{deployedTokensQuery.isLoading ? '...' : deployedTokensQuery.data?.length ?? 0}</p>
                    </div>
                    <div className="rounded-2xl border border-slate-800 bg-slate-900/85 p-4">
                      <p className="text-sm uppercase text-slate-400">Native balance</p>
                      <p className="mt-3 text-2xl font-semibold text-white">{nativeBalanceQuery.isLoading ? '...' : nativeBalanceQuery.data}</p>
                    </div>
                    <div className="rounded-2xl border border-slate-800 bg-slate-900/85 p-4">
                      <p className="text-sm uppercase text-slate-400">Active view</p>
                      <p className="mt-3 text-2xl font-semibold text-white">Dashboard</p>
                    </div>
                  </div>

                  <div className="mt-6 rounded-2xl border border-slate-800 bg-slate-950/90 p-4">
                    <p className="text-sm uppercase text-slate-400">Deployed tokens</p>
                    {deployedTokensQuery.isLoading ? (
                      <p className="mt-4 text-slate-400">Loading deployed tokens...</p>
                    ) : deployedTokensQuery.data?.length ? (
                      <div className="mt-4 w-full overflow-x-auto">
                        <table className="w-full table-auto text-sm">
                          <thead className="text-slate-400 text-left">
                            <tr>
                              <th className="px-3 py-2">Name</th>
                              <th className="px-3 py-2">Symbol</th>
                              <th className="px-3 py-2">Deployed Tx</th>
                              <th className="px-3 py-2">Volume</th>
                              <th className="px-3 py-2">Pool</th>
                            </tr>
                          </thead>
                          <tbody>
                            {tokenPerformanceQuery.isLoading ? (
                              <tr><td colSpan={5} className="px-3 py-4 text-slate-400">Loading metrics...</td></tr>
                            ) : (
                              tokenPerformanceQuery.data?.map(perf => {
                                const isNew = highlightedToken && perf.tokenAddress.toLowerCase() === highlightedToken.toLowerCase()
                                return (
                                  <tr
                                    key={perf.tokenAddress}
                                    ref={el => {
                                      if (el) rowRefs.current[perf.tokenAddress] = el
                                      else delete rowRefs.current[perf.tokenAddress]
                                    }}
                                    className={`border-t border-slate-800 ${isNew ? 'bg-sky-500/8 ring-2 ring-sky-400/30 animate-pulse' : ''}`}
                                  >
                                    <td className="px-3 py-3 text-white">{perf.name}</td>
                                    <td className="px-3 py-3 text-slate-300">{perf.symbol}</td>
                                    <td className="px-3 py-3 text-slate-300">{perf.deploymentTxHash ?? '—'}</td>
                                    <td className="px-3 py-3 text-slate-300">{perf.transferVolume ?? '—'}</td>
                                    <td className="px-3 py-3 text-slate-300">{perf.poolStatus ?? 'N/A'}</td>
                                  </tr>
                                )
                              })
                            )}
                          </tbody>
                        </table>
                      </div>
                    ) : (
                      <p className="mt-4 text-slate-400">No deployed tokens found for this wallet yet.</p>
                    )}
                  </div>

                  <div className="mt-8 rounded-2xl border border-slate-800 bg-slate-900/90 p-6">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                      <div>
                        <p className="text-sm uppercase tracking-[0.24em] text-sky-300">Deployment History</p>
                        <h4 className="mt-2 text-xl font-semibold text-white">Your token deployment status</h4>
                      </div>
                      <div className="rounded-2xl border border-slate-800 bg-slate-950/80 px-4 py-3 text-sm text-slate-300">
                        <p className="text-slate-400">Total tokens deployed</p>
                        <p className="mt-1 text-2xl font-semibold text-white">{deployedTokensQuery.isLoading ? '...' : deployedTokensQuery.data?.length ?? 0}</p>
                      </div>
                    </div>

                    <div className="mt-6 grid gap-4 sm:grid-cols-3">
                      <div className="rounded-2xl border border-slate-800 bg-slate-950/85 p-4">
                        <p className="text-sm uppercase text-slate-400">Latest deployment</p>
                        <p className="mt-3 text-sm text-slate-300">{deployedTokensQuery.isLoading ? 'Loading...' : deployedTokensQuery.data?.[0]?.name ?? 'No deployments yet'}</p>
                      </div>
                      <div className="rounded-2xl border border-slate-800 bg-slate-950/85 p-4">
                        <p className="text-sm uppercase text-slate-400">Total transfers</p>
                        <p className="mt-3 text-sm text-slate-300">{tokenPerformanceQuery.isLoading ? 'Loading...' : (tokenPerformanceQuery.data?.reduce((sum, perf) => sum + perf.transferCount, 0) ?? 0)}</p>
                      </div>
                      <div className="rounded-2xl border border-slate-800 bg-slate-950/85 p-4">
                        <p className="text-sm uppercase text-slate-400">Total volume</p>
                        <p className="mt-3 text-sm text-slate-300">
                          {tokenPerformanceQuery.isLoading
                            ? 'Loading...'
                            : tokenPerformanceQuery.data
                              ? (tokenPerformanceQuery.data.reduce((sum, perf) => sum + Number(perf.transferVolume), 0)).toFixed(2)
                              : '0.00'
                          }
                        </p>
                      </div>
                    </div>

                    <div className="mt-6 overflow-x-auto">
                      <table className="w-full min-w-[700px] table-auto text-sm">
                        <thead className="text-slate-400 text-left">
                          <tr>
                            <th className="px-3 py-2">Token</th>
                            <th className="px-3 py-2">Symbol</th>
                            <th className="px-3 py-2">Supply</th>
                            <th className="px-3 py-2">Transfers</th>
                            <th className="px-3 py-2">Status</th>
                          </tr>
                        </thead>
                        <tbody>
                          {deployedTokensQuery.isLoading || tokenPerformanceQuery.isLoading ? (
                            <tr><td colSpan={5} className="px-3 py-4 text-slate-400">Loading history...</td></tr>
                          ) : deployedTokensQuery.data?.length ? (
                            tokenPerformanceQuery.data?.map(perf => (
                              <tr key={perf.tokenAddress} className="border-t border-slate-800">
                                <td className="px-3 py-3 text-white">{perf.name}</td>
                                <td className="px-3 py-3 text-slate-300">{perf.symbol}</td>
                                <td className="px-3 py-3 text-slate-300">{perf.totalSupply}</td>
                                <td className="px-3 py-3 text-slate-300">{perf.transferCount}</td>
                                <td className="px-3 py-3 text-slate-300">{perf.transferCount > 0 ? 'Active' : 'Idle'}</td>
                              </tr>
                            ))
                          ) : (
                            <tr><td colSpan={5} className="px-3 py-4 text-slate-400">No history available yet.</td></tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </section>
              )}

              {activeView === 'wallet_stats' && (
                <section id="wallet" className="rounded-[2rem] border border-slate-800 bg-slate-950/95 p-6 mt-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm uppercase tracking-[0.24em] text-sky-300">Wallet Stats</p>
                      <h3 className="mt-2 text-2xl font-semibold text-white">On-chain Portfolio</h3>
                    </div>
                    <div className="text-sm text-slate-400">Balances update automatically</div>
                  </div>

                  <div className="mt-6 rounded-2xl border border-slate-800 bg-slate-900/85 p-4">
                    <p className="text-sm uppercase text-slate-400">Token portfolio</p>
                    {walletTokenBalancesQuery.isLoading ? (
                      <p className="mt-4 text-slate-400">Fetching wallet balances...</p>
                    ) : walletTokenBalancesQuery.data?.length ? (
                      <div className="mt-4 w-full overflow-x-auto">
                        <table className="w-full table-auto text-sm">
                          <thead className="text-slate-400 text-left">
                            <tr>
                              <th className="px-3 py-2">Token</th>
                              <th className="px-3 py-2">Symbol</th>
                              <th className="px-3 py-2">Balance</th>
                              <th className="px-3 py-2">Address</th>
                            </tr>
                          </thead>
                          <tbody>
                            {walletTokenBalancesQuery.data.map(b => (
                              <tr key={b.tokenAddress} className="border-t border-slate-800">
                                <td className="px-3 py-3 text-white">{b.name ?? '—'}</td>
                                <td className="px-3 py-3 text-slate-300">{b.symbol ?? '—'}</td>
                                <td className="px-3 py-3 text-slate-300">{b.balance}</td>
                                <td className="px-3 py-3 text-slate-300">{b.tokenAddress}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    ) : (
                      <p className="mt-4 text-slate-400">No token balances detected for this wallet.</p>
                    )}
                  </div>
                </section>
              )}

                {activeView === 'history' && (
                  <section id="history" className="rounded-[2rem] border border-slate-800 bg-slate-950/95 p-6 mt-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm uppercase tracking-[0.24em] text-sky-300">History</p>
                        <h3 className="mt-2 text-2xl font-semibold text-white">Deployed Tokens</h3>
                      </div>
                      <div className="text-sm text-slate-400">Synced after events</div>
                    </div>

                    <div className="mt-6 rounded-2xl border border-slate-800 bg-slate-900/85 p-4">
                      {deployedTokensQuery.isLoading ? (
                        <p className="mt-4 text-slate-400">Loading deployed tokens...</p>
                      ) : deployedTokensQuery.data?.length ? (
                        <div className="mt-4 w-full overflow-x-auto">
                          <table className="w-full table-auto text-sm">
                            <thead className="text-slate-400 text-left">
                              <tr>
                                <th className="px-3 py-2">Name</th>
                                <th className="px-3 py-2">Symbol</th>
                                <th className="px-3 py-2">Address</th>
                                <th className="px-3 py-2">Supply</th>
                                <th className="px-3 py-2">Actions</th>
                              </tr>
                            </thead>
                            <tbody>
                              {deployedTokensQuery.data.map(dt => (
                                <tr key={dt.tokenAddress} className="border-t border-slate-800">
                                  <td className="px-3 py-3 text-white">{dt.name}</td>
                                  <td className="px-3 py-3 text-slate-300">{dt.symbol}</td>
                                  <td className="px-3 py-3 text-slate-300 break-all font-mono text-xs">{dt.tokenAddress}</td>
                                  <td className="px-3 py-3 text-slate-300">{String(dt.supply ?? '—')}</td>
                                  <td className="px-3 py-3 text-slate-300">
                                    <a href={`https://basescan.org/address/${dt.tokenAddress}`} target="_blank" rel="noopener noreferrer" className="text-sky-300 hover:underline">View on Basescan ↗</a>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      ) : (
                        <p className="mt-4 text-slate-400">No deployed tokens found for this wallet yet.</p>
                      )}
                    </div>
                  </section>
                )}
            </div>
          </div>
        </section>
      )}
      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
      <footer className="mt-12 flex justify-center border-t border-slate-800 pt-8 pb-4">
        <a href="https://x.com/janmd07" target="_blank" rel="noopener noreferrer" className="footer-link">
          Build by @janmd07
        </a>
      </footer>
    </main>
  )
}
