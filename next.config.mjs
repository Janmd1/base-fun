const nextConfig = {
  reactStrictMode: true,
  webpack: (config, { isServer }) => {
    // Exclude hardhat and solc from client bundle
    config.externals = [...(config.externals || []), 'hardhat', 'solc']
    
    // Add fallbacks for Node.js modules if needed
    if (!isServer) {
      config.resolve.fallback = {
        ...config.resolve.fallback,
        fs: false,
        path: false,
        crypto: false,
      }
    }
    
    return config
  },
  images: {
    unoptimized: true,
  },
}

export default nextConfig
