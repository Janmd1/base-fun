export const BASE_BUILDER_CODE = process.env.NEXT_PUBLIC_BASE_BUILDER_CODE?.trim() || 'YOUR_BUILDER_CODE_HERE'

const encodeUtf8 = (value: string) => {
  const encoder = new TextEncoder()
  return Array.from(encoder.encode(value))
}

export function formatBuilderCodeDataSuffix(code: string): `0x${string}` {
  const bytes = encodeUtf8(code)
  return `0x${bytes.map(byte => byte.toString(16).padStart(2, '0')).join('')}` as `0x${string}`
}

export function appendBuilderCodeDataSuffix(data: `0x${string}`): `0x${string}` {
  if (!BASE_BUILDER_CODE || BASE_BUILDER_CODE === 'YOUR_BUILDER_CODE_HERE') {
    if (typeof window !== 'undefined') {
      // eslint-disable-next-line no-console
      console.warn('Builder code is not configured. Set NEXT_PUBLIC_BASE_BUILDER_CODE in .env.local to append ERC-8021 attribution suffix data.')
    }
  }

  const suffix = formatBuilderCodeDataSuffix(BASE_BUILDER_CODE)
  return `${data}${suffix.slice(2)}` as `0x${string}`
}
