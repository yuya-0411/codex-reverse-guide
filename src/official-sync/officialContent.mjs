export const OFFICIAL_SOURCE_KINDS = [
  'use-case-index',
  'use-case-detail',
  'documentation',
  'whats-new',
  'changelog',
]

export const CANDIDATE_STATUSES = [
  'new',
  'review-required',
  'approved',
  'merged',
  'ignored',
  'source-changed',
  'source-removed',
]

export const PRODUCT_SCOPES = [
  'codex',
  'chatgpt',
  'codex-and-chatgpt',
  'unknown',
]

export const OFFICIAL_HOST_RULES = Object.freeze({
  'developers.openai.com': 'OpenAI公式開発者情報',
  'learn.chatgpt.com': 'OpenAI公式学習コンテンツ',
  'openai.com': 'OpenAI公式サイト',
  'help.openai.com': 'OpenAI公式ヘルプ',
  'github.com/openai': 'OpenAI公式GitHub Organization',
})

const BLOCKED_GITHUB_PREFIX = '/actions'

export function normalizeOfficialUrl(value) {
  try {
    const url = new URL(value)
    url.hash = ''
    url.hostname = url.hostname.toLowerCase()
    if ((url.protocol === 'https:' && url.port === '443') || (url.protocol === 'http:' && url.port === '80')) {
      url.port = ''
    }
    const sorted = [...url.searchParams.entries()].sort(([a], [b]) => a.localeCompare(b))
    url.search = ''
    sorted.forEach(([key, item]) => url.searchParams.append(key, item))
    if (url.pathname.length > 1) url.pathname = url.pathname.replace(/\/+$/u, '')
    return url.toString()
  } catch {
    return null
  }
}

export function isOfficialAllowedUrl(value, allowedHosts = Object.keys(OFFICIAL_HOST_RULES)) {
  try {
    const url = new URL(value)
    if (url.protocol !== 'https:') return false
    const host = url.hostname.toLowerCase()
    if (host === 'github.com' && url.pathname.toLowerCase().startsWith(BLOCKED_GITHUB_PREFIX)) return false
    return allowedHosts.some((rule) => {
      const [ruleHost, ...pathParts] = rule.toLowerCase().split('/')
      if (host !== ruleHost) return false
      const pathPrefix = `/${pathParts.join('/')}`
      return pathParts.length === 0 || url.pathname.toLowerCase() === pathPrefix || url.pathname.toLowerCase().startsWith(`${pathPrefix}/`)
    })
  } catch {
    return false
  }
}

function patternMatches(url, pattern) {
  const escaped = pattern.replace(/[.+?^${}()|[\]\\]/gu, '\\$&').replaceAll('*', '.*')
  return new RegExp(`^${escaped}$`, 'u').test(url)
}

export function isUrlInSourceScope(value, source) {
  const normalized = normalizeOfficialUrl(value)
  if (!normalized || !isOfficialAllowedUrl(normalized, source.allowedHosts)) return false
  if (source.excludePatterns.some((pattern) => patternMatches(normalized, pattern))) return false
  return source.includePatterns.length === 0 || source.includePatterns.some((pattern) => patternMatches(normalized, pattern))
}

function decodeEntities(value) {
  return value
    .replaceAll('&amp;', '&')
    .replaceAll('&quot;', '"')
    .replaceAll('&#39;', "'")
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replace(/&#(\d+);/gu, (_, number) => String.fromCodePoint(Number(number)))
}

function stripHtml(value) {
  return decodeEntities(value.replace(/<[^>]*>/gu, ' ').replace(/\s+/gu, ' ').trim())
}

function getAttribute(tag, name) {
  const match = tag.match(new RegExp(`\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, 'iu'))
  return decodeEntities(match?.[1] ?? match?.[2] ?? match?.[3] ?? '')
}

function getMeta(html, key) {
  for (const tag of html.match(/<meta\b[^>]*>/giu) ?? []) {
    const name = getAttribute(tag, 'name') || getAttribute(tag, 'property')
    if (name.toLowerCase() === key.toLowerCase()) return getAttribute(tag, 'content')
  }
  return ''
}

function getCanonical(html, pageUrl) {
  for (const tag of html.match(/<link\b[^>]*>/giu) ?? []) {
    if (getAttribute(tag, 'rel').toLowerCase().split(/\s+/u).includes('canonical')) {
      try { return normalizeOfficialUrl(new URL(getAttribute(tag, 'href'), pageUrl).toString()) }
      catch { return null }
    }
  }
  return normalizeOfficialUrl(pageUrl)
}

export function extractOfficialLinks(html, pageUrl, source) {
  const links = new Set()
  for (const tag of html.match(/<a\b[^>]*>/giu) ?? []) {
    const href = getAttribute(tag, 'href')
    if (!href) continue
    try {
      const resolved = normalizeOfficialUrl(new URL(href, pageUrl).toString())
      if (resolved && isUrlInSourceScope(resolved, source)) links.add(resolved)
    } catch { /* malformed links are ignored */ }
  }
  return [...links]
}

function inferProductScope(text) {
  const hasCodex = /\bcodex\b/iu.test(text)
  const hasChatGpt = /\bchat\s*gpt\b/iu.test(text)
  if (hasCodex && hasChatGpt) return 'codex-and-chatgpt'
  if (hasCodex) return 'codex'
  if (hasChatGpt) return 'chatgpt'
  return 'unknown'
}

function findLabelValue(text, labels) {
  const nextLabel = '(?:Category|Categories|Task type|Task types|Difficulty|Time horizon|Time|Best for|Starter prompt|カテゴリ|タスク種別|難易度|所要時間)'
  for (const label of labels) {
    const match = text.match(new RegExp(`${label}\\s*[:：]?\\s*([^|｜·•\\n]{1,60}?)(?=\\s+${nextLabel}\\b|$|[|｜·•])`, 'iu'))
    if (match?.[1]) return match[1].trim()
  }
  return null
}

export function createContentHash(metadata) {
  const stable = JSON.stringify({
    title: metadata.officialTitle,
    summary: metadata.officialSummary,
    categories: metadata.categories,
    taskTypes: metadata.taskTypes,
    difficulty: metadata.difficulty,
    timeHorizon: metadata.timeHorizon,
    productScope: metadata.productScope,
    relatedLinks: metadata.relatedLinks,
    hasBestFor: metadata.hasBestFor,
    hasStarterPrompt: metadata.hasStarterPrompt,
  })
  let hash = 0x811c9dc5
  for (let index = 0; index < stable.length; index += 1) {
    hash ^= stable.charCodeAt(index)
    hash = Math.imul(hash, 0x01000193)
  }
  return `fnv1a-${(hash >>> 0).toString(16).padStart(8, '0')}`
}

export function extractOfficialMetadata(html, pageUrl, sourceKind, source) {
  const titleMatch = html.match(/<title\b[^>]*>([\s\S]*?)<\/title>/iu)
  const h1Match = html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/iu)
  const officialTitle = stripHtml(getMeta(html, 'og:title') || h1Match?.[1] || titleMatch?.[1] || '')
  const officialSummary = stripHtml(getMeta(html, 'description') || getMeta(html, 'og:description'))
  if (!officialTitle) throw new Error('タイトルを抽出できませんでした．')
  const mainHtml = html.replace(/<(nav|header|footer|script|style)\b[^>]*>[\s\S]*?<\/\1>/giu, ' ')
  const text = stripHtml(mainHtml)
  const categoryValue = findLabelValue(text, ['Category', 'Categories', 'カテゴリ'])
  const taskValue = findLabelValue(text, ['Task type', 'Task types', 'タスク種別'])
  const metadata = {
    canonicalUrl: getCanonical(html, pageUrl),
    officialTitle,
    officialSummary,
    categories: categoryValue ? categoryValue.split(/[,、/]/u).map((item) => item.trim()).filter(Boolean) : [],
    taskTypes: taskValue ? taskValue.split(/[,、/]/u).map((item) => item.trim()).filter(Boolean) : [],
    difficulty: findLabelValue(text, ['Difficulty', '難易度']),
    timeHorizon: findLabelValue(text, ['Time', 'Time horizon', '所要時間']),
    productScope: inferProductScope(`${officialTitle} ${officialSummary} ${text.slice(0, 8000)}`),
    relatedLinks: extractOfficialLinks(html, pageUrl, source).slice(0, 20),
    hasBestFor: /\bbest\s+for\b/iu.test(text),
    hasStarterPrompt: /\bstarter\s+prompt\b/iu.test(text),
    sourceKind,
  }
  return { ...metadata, contentHash: createContentHash(metadata) }
}

export function normalizeMatchText(value) {
  return String(value ?? '').normalize('NFKC').toLocaleLowerCase('en-US').replace(/[^\p{L}\p{N}]+/gu, '')
}

export function matchCandidateToRecipes(candidate, recipes) {
  const candidateUrls = new Set([candidate.sourceUrl, candidate.canonicalUrl].map(normalizeOfficialUrl).filter(Boolean))
  const title = normalizeMatchText(candidate.officialTitle)
  const exact = []
  const probable = []
  const reasons = []

  recipes.forEach((recipe) => {
    const sourceUrls = recipe.sources.map((item) => item.url).filter(Boolean).map(normalizeOfficialUrl)
    if (sourceUrls.some((url) => candidateUrls.has(url))) {
      exact.push(recipe.id)
      reasons.push(`${recipe.id}: source URL一致`)
      return
    }
    if (normalizeMatchText(recipe.title) === title) {
      exact.push(recipe.id)
      reasons.push(`${recipe.id}: タイトル完全一致`)
      return
    }
    const terms = [recipe.title, ...recipe.keywords, ...recipe.aliases].map(normalizeMatchText).filter((item) => item.length >= 2)
    if (terms.some((term) => title.includes(term) || term.includes(title))) {
      probable.push(recipe.id)
      reasons.push(`${recipe.id}: タイトルとkeyword／aliasの正規化部分一致`)
    }
  })

  if (exact.length > 0) return { kind: 'exact', matchedRecipeIds: [...new Set(exact)], reason: reasons.join('；') }
  if (probable.length > 0) return { kind: 'probable', matchedRecipeIds: [...new Set(probable)], reason: reasons.join('；') }
  return { kind: 'none', matchedRecipeIds: [], reason: 'URL，タイトル，keyword，aliasに一致なし' }
}

export function mergeSyncCandidates(previousCandidates, foundCandidates, ignoredIds, now, removedThreshold = 2, previousMissingCounts = {}) {
  const foundById = new Map(foundCandidates.map((item) => [item.id, item]))
  const missingCounts = {}
  const merged = []

  for (const found of foundCandidates) {
    const previous = previousCandidates.find((item) => item.id === found.id)
    const preservedStatus = ignoredIds.has(found.id) ? 'ignored' : previous?.status
    let status = preservedStatus ?? found.status
    if (previous && previous.contentHash !== found.contentHash && !['ignored', 'merged'].includes(status)) status = 'source-changed'
    merged.push({ ...found, discoveredAt: previous?.discoveredAt ?? found.discoveredAt, status, reviewNotes: previous?.reviewNotes ?? found.reviewNotes })
  }

  for (const previous of previousCandidates) {
    if (foundById.has(previous.id)) continue
    const count = (previousMissingCounts[previous.id] ?? 0) + 1
    missingCounts[previous.id] = count
    merged.push({ ...previous, status: count >= removedThreshold && previous.status !== 'ignored' ? 'source-removed' : previous.status, reviewNotes: `${previous.reviewNotes ?? ''}${previous.reviewNotes ? '；' : ''}${now}時点で取得結果に未出現（連続${count}回）` })
  }

  return { candidates: merged, missingCounts }
}

export function createCandidateId(canonicalUrl) {
  const normalized = normalizeOfficialUrl(canonicalUrl) ?? canonicalUrl
  let hash = 0
  for (const character of normalized) hash = Math.imul(hash, 31) + character.codePointAt(0)
  return `official-${(hash >>> 0).toString(36)}`
}
