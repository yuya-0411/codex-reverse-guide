import {
  createCandidateId,
  extractOfficialLinks,
  extractOfficialMetadata,
  isOfficialAllowedUrl,
  isUrlInSourceScope,
  matchCandidateToRecipes,
  normalizeOfficialUrl,
} from './officialContent.mjs'

export const SYNC_USER_AGENT = 'codex-reverse-guide-official-sync/1.0 (+https://github.com/)'

const wait = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds))

export async function fetchOfficialPage(url, source, options = {}) {
  const {
    fetchImpl = globalThis.fetch,
    timeoutMs = 10_000,
    maxAttempts = 2,
    maxRedirects = 5,
  } = options
  let lastError

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(new Error('timeout')), timeoutMs)
    try {
      let currentUrl = url
      for (let redirects = 0; redirects <= maxRedirects; redirects += 1) {
        if (!isOfficialAllowedUrl(currentUrl, source.allowedHosts)) throw new Error(`許可外URLです：${currentUrl}`)
        const response = await fetchImpl(currentUrl, {
          redirect: 'manual',
          signal: controller.signal,
          headers: { 'User-Agent': SYNC_USER_AGENT, Accept: 'text/html,application/xhtml+xml' },
        })
        if ([301, 302, 303, 307, 308].includes(response.status)) {
          const location = response.headers.get('location')
          if (!location) throw new Error('リダイレクト先がありません．')
          currentUrl = new URL(location, currentUrl).toString()
          continue
        }
        if (!response.ok) throw new Error(`HTTP ${response.status}`)
        const contentType = response.headers.get('content-type') ?? ''
        if (!contentType.includes('text/html') && !contentType.includes('application/xhtml+xml')) throw new Error(`HTMLではありません：${contentType || '不明'}`)
        return {
          url: normalizeOfficialUrl(currentUrl) ?? currentUrl,
          html: await response.text(),
          lastModified: response.headers.get('last-modified'),
        }
      }
      throw new Error(`リダイレクト回数が${maxRedirects}回を超えました．`)
    } catch (error) {
      lastError = error
      if (attempt < maxAttempts) await wait(Math.min(250 * (2 ** (attempt - 1)), 1_000))
    } finally {
      clearTimeout(timer)
    }
  }
  const message = lastError instanceof Error ? lastError.message : String(lastError)
  throw new Error(`${url}の取得に失敗しました（${maxAttempts}回試行）：${message}`)
}

export async function syncOfficialSources(sources, recipes, options = {}) {
  const {
    fetchImpl = globalThis.fetch,
    now = new Date().toISOString(),
    delayMs = 500,
    maxPages = 40,
    timeoutMs = 10_000,
    maxAttempts = 2,
  } = options
  const queue = []
  sources.filter((source) => source.enabled).forEach((source) => queue.push({ source, url: source.entryUrl, depth: 0 }))
  const visited = new Set()
  const candidates = []
  const failures = []
  const parseWarnings = []
  let processedPageCount = 0
  let fetchedPageCount = 0

  while (queue.length > 0 && processedPageCount < maxPages) {
    const item = queue.shift()
    const requested = normalizeOfficialUrl(item.url)
    if (!requested || visited.has(requested) || !isUrlInSourceScope(requested, item.source)) continue
    visited.add(requested)
    processedPageCount += 1
    try {
      const page = await fetchOfficialPage(requested, item.source, { fetchImpl, timeoutMs, maxAttempts })
      fetchedPageCount += 1
      const pageKey = normalizeOfficialUrl(page.url)
      if (pageKey && pageKey !== requested) visited.add(pageKey)
      const links = extractOfficialLinks(page.html, page.url, item.source)
      if (item.depth < item.source.crawlDepth) {
        links.forEach((url) => {
          if (!visited.has(url)) queue.push({ source: item.source, url, depth: item.depth + 1 })
        })
      }
      if (item.source.sourceKind === 'use-case-index' && item.depth === 0) {
        if (delayMs > 0) await wait(delayMs)
        continue
      }
      try {
        const sourceKind = item.source.sourceKind === 'use-case-index' ? 'use-case-detail' : item.source.sourceKind
        const metadata = extractOfficialMetadata(page.html, page.url, sourceKind, item.source)
        if (!metadata.officialSummary) parseWarnings.push(`${page.url}: 概要を抽出できませんでした．`)
        const canonicalUrl = metadata.canonicalUrl ?? page.url
        const baseCandidate = {
          id: createCandidateId(canonicalUrl),
          sourceId: item.source.id,
          sourceUrl: requested,
          canonicalUrl,
          sourceKind,
          officialTitle: metadata.officialTitle,
          officialSummary: metadata.officialSummary,
          categories: metadata.categories,
          taskTypes: metadata.taskTypes,
          difficulty: metadata.difficulty ?? null,
          timeHorizon: metadata.timeHorizon ?? null,
          productScope: metadata.productScope,
          relatedLinks: metadata.relatedLinks,
          hasBestFor: metadata.hasBestFor,
          hasStarterPrompt: metadata.hasStarterPrompt,
          discoveredAt: now,
          lastSeenAt: now,
          sourceLastModified: page.lastModified,
          contentHash: metadata.contentHash,
          status: 'new',
          matchedRecipeIds: [],
          matchReason: '',
          reviewNotes: '',
        }
        const match = matchCandidateToRecipes(baseCandidate, recipes)
        candidates.push({
          ...baseCandidate,
          status: match.kind === 'none' ? 'new' : 'review-required',
          matchedRecipeIds: match.matchedRecipeIds,
          matchReason: `${match.kind}: ${match.reason}`,
        })
      } catch (error) {
        parseWarnings.push(`${page.url}: ${error instanceof Error ? error.message : String(error)}`)
      }
    } catch (error) {
      failures.push({ url: requested, reason: error instanceof Error ? error.message : String(error) })
    }
    if (delayMs > 0) await wait(delayMs)
  }

  const uniqueCandidates = [...new Map(candidates.map((candidate) => [candidate.canonicalUrl, candidate])).values()]
  return { candidates: uniqueCandidates, failures, parseWarnings, fetchedPageCount, truncated: queue.length > 0 }
}
