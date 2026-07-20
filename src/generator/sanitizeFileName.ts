const WINDOWS_RESERVED_NAMES = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/iu

export function sanitizeFileName(
  value: string,
  fallback = 'codex-work-guide',
): string {
  const withoutControlCharacters = value.replace(/\p{Cc}/gu, '')

  const sanitized = withoutControlCharacters
    .normalize('NFKC')
    .replace(/[<>:"/\\|?*]/gu, '')
    .trim()
    .replace(/[.\s]+$/gu, '')
    .replace(/\s+/gu, '-')
    .slice(0, 80)

  if (sanitized === '') {
    return fallback
  }

  return WINDOWS_RESERVED_NAMES.test(sanitized) ? `_${sanitized}` : sanitized
}
