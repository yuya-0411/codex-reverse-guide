export const FRESHNESS_THRESHOLDS = Object.freeze({
  currentDays: 90,
  staleDays: 180,
})

export const SOURCE_TYPES = Object.freeze([
  'official',
  'official-help',
  'official-github',
  'primary',
  'secondary',
  'community',
  'unknown',
])

export const SOURCE_SURFACES = Object.freeze([
  'app',
  'cli',
  'ide',
  'cloud',
  'web',
  'sdk',
  'github-action',
  'general',
])

export const OPENAI_OFFICIAL_URL_RULES = Object.freeze([
  { hostname: 'openai.com', pathPrefix: '/' },
  { hostname: 'www.openai.com', pathPrefix: '/' },
  { hostname: 'help.openai.com', pathPrefix: '/' },
  { hostname: 'developers.openai.com', pathPrefix: '/' },
  { hostname: 'platform.openai.com', pathPrefix: '/' },
  { hostname: 'learn.chatgpt.com', pathPrefix: '/' },
  { hostname: 'github.com', pathPrefix: '/openai/' },
])

export const GITHUB_OFFICIAL_URL_RULES = Object.freeze([
  { hostname: 'docs.github.com', pathPrefix: '/' },
  { hostname: 'cli.github.com', pathPrefix: '/' },
  { hostname: 'github.com', pathPrefix: '/actions/' },
])

export const FRESHNESS_LABELS = Object.freeze({
  current: '確認済み',
  'check-soon': '近日中に再確認推奨',
  stale: '要再確認',
  unknown: '確認日不明',
})

const DAY_IN_MILLISECONDS = 86_400_000

export function isValidDateString(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/u.test(value)) {
    return false
  }
  const date = new Date(`${value}T00:00:00Z`)
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
}

export function isValidHttpsUrl(value) {
  if (typeof value !== 'string') return false
  try {
    return new URL(value).protocol === 'https:'
  } catch {
    return false
  }
}

function matchesUrlRules(value, rules) {
  if (!isValidHttpsUrl(value)) return false
  const url = new URL(value)
  const pathname = url.pathname.endsWith('/') ? url.pathname : `${url.pathname}/`
  return rules.some(
    ({ hostname, pathPrefix }) =>
      url.hostname.toLowerCase() === hostname && pathname.startsWith(pathPrefix),
  )
}

export function isOpenAIOfficialUrl(value) {
  return matchesUrlRules(value, OPENAI_OFFICIAL_URL_RULES)
}

export function isGitHubOfficialUrl(value) {
  return matchesUrlRules(value, GITHUB_OFFICIAL_URL_RULES)
}

export function validateSourceRecords(sources, asOf = new Date()) {
  const errors = []
  const warnings = []
  const seenIds = new Set()
  const seenUrls = new Set()
  const checkedAt = toUtcDate(asOf)

  sources.forEach((source, index) => {
    const location = `sources[${index}]`
    if (typeof source?.id === 'string' && seenIds.has(source.id)) {
      errors.push(`${location}.id: IDが重複しています．`)
    }
    if (typeof source?.id === 'string') seenIds.add(source.id)

    if (!SOURCE_TYPES.includes(source?.sourceType)) {
      errors.push(`${location}.sourceType: 許可されていない値です．`)
    }

    if (source?.url === null || source?.url === undefined || source.url === '') {
      warnings.push(`${location}.url: URLがありません．`)
    } else if (!isValidHttpsUrl(source.url)) {
      errors.push(`${location}.url: 有効なHTTPS URLではありません．`)
    } else {
      const normalizedUrl = new URL(source.url).href
      if (seenUrls.has(normalizedUrl)) {
        errors.push(`${location}.url: URLが重複しています．`)
      }
      seenUrls.add(normalizedUrl)
    }

    if (
      ['official', 'official-help', 'official-github'].includes(source?.sourceType) &&
      !isOpenAIOfficialUrl(source?.url)
    ) {
      errors.push(`${location}.sourceType: OpenAI公式URLではありません．`)
    }

    if (source?.lastCheckedAt === null || source?.lastCheckedAt === undefined) {
      warnings.push(`${location}.lastCheckedAt: 最終確認日がありません．`)
    } else if (!isValidDateString(source.lastCheckedAt)) {
      errors.push(`${location}.lastCheckedAt: 不正な日付です．`)
    } else if (
      checkedAt &&
      toUtcDate(source.lastCheckedAt)?.getTime() > checkedAt.getTime()
    ) {
      errors.push(`${location}.lastCheckedAt: 未来日です．`)
    }
  })

  return { errors, warnings }
}

export function getEffectiveSourceType(source) {
  if (SOURCE_TYPES.includes(source?.sourceType)) return source.sourceType
  if (source?.kind === 'unconfirmed') return 'unknown'
  if (source?.kind === 'secondary') return 'secondary'
  if (source?.kind === 'primary') return 'primary'
  if (source?.publisher === 'OpenAI' && isOpenAIOfficialUrl(source?.url)) {
    const url = new URL(source.url)
    if (url.hostname === 'help.openai.com') return 'official-help'
    if (url.hostname === 'github.com') return 'official-github'
    return 'official'
  }
  return source?.kind === 'official' ? 'primary' : 'unknown'
}

export function isOpenAIOfficialSource(source) {
  return (
    ['official', 'official-help', 'official-github'].includes(
      getEffectiveSourceType(source),
    ) && isOpenAIOfficialUrl(source?.url)
  )
}

function toUtcDate(value) {
  if (typeof value === 'string' && isValidDateString(value)) {
    return new Date(`${value}T00:00:00Z`)
  }
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return new Date(
      Date.UTC(value.getUTCFullYear(), value.getUTCMonth(), value.getUTCDate()),
    )
  }
  return null
}

export function calculateRecipeFreshness(recipe, asOf = new Date()) {
  const checkedAt = toUtcDate(asOf)
  const sources = Array.isArray(recipe?.sources) ? recipe.sources : []
  if (!checkedAt || sources.length === 0) {
    return { status: 'unknown', oldestCheckedAt: null, ageDays: null }
  }

  const dates = []
  for (const source of sources) {
    if (!isValidHttpsUrl(source?.url) || !isValidDateString(source?.lastCheckedAt)) {
      return { status: 'unknown', oldestCheckedAt: null, ageDays: null }
    }
    const sourceDate = toUtcDate(source.lastCheckedAt)
    if (!sourceDate || sourceDate.getTime() > checkedAt.getTime()) {
      return { status: 'unknown', oldestCheckedAt: null, ageDays: null }
    }
    dates.push(sourceDate)
  }

  const oldestDate = new Date(Math.min(...dates.map((date) => date.getTime())))
  const ageDays = Math.floor(
    (checkedAt.getTime() - oldestDate.getTime()) / DAY_IN_MILLISECONDS,
  )
  const status = ageDays < FRESHNESS_THRESHOLDS.currentDays
    ? 'current'
    : ageDays < FRESHNESS_THRESHOLDS.staleDays
      ? 'check-soon'
      : 'stale'

  return {
    status,
    oldestCheckedAt: oldestDate.toISOString().slice(0, 10),
    ageDays,
  }
}

export function createMaintenanceRows(recipes, asOf = new Date()) {
  return recipes.map((recipe) => {
    const freshness = calculateRecipeFreshness(recipe, asOf)
    const sourceUrls = recipe.sources
      .map((source) => source.url)
      .filter((url) => typeof url === 'string' && isValidHttpsUrl(url))
    const validDates = recipe.sources
      .map((source) => source.lastCheckedAt)
      .filter(isValidDateString)
      .sort()
    const relatedSurfaces = Array.from(
      new Set(
        recipe.sources.flatMap((source) =>
          Array.isArray(source.relatedSurfaces) ? source.relatedSurfaces : [],
        ),
      ),
    )

    return {
      recipeId: recipe.id,
      recipeTitle: recipe.title,
      freshnessStatus: freshness.status,
      oldestCheckedAt: freshness.oldestCheckedAt ?? validDates[0] ?? null,
      sourceCount: recipe.sources.length,
      officialSourceCount: recipe.sources.filter(isOpenAIOfficialSource).length,
      sourceUrls,
      relatedSurfaces,
      hasMissingCheckedAt: recipe.sources.some(
        (source) => !isValidDateString(source.lastCheckedAt),
      ),
    }
  })
}

export function sortMaintenanceRowsByOldest(rows) {
  const statusOrder = { stale: 0, 'check-soon': 1, current: 2, unknown: 3 }
  return [...rows].sort((left, right) => {
    if (left.oldestCheckedAt === null && right.oldestCheckedAt !== null) return -1
    if (left.oldestCheckedAt !== null && right.oldestCheckedAt === null) return 1
    return (
      (left.oldestCheckedAt ?? '').localeCompare(right.oldestCheckedAt ?? '') ||
      statusOrder[left.freshnessStatus] - statusOrder[right.freshnessStatus] ||
      left.recipeId.localeCompare(right.recipeId)
    )
  })
}

export function filterMaintenanceRows(rows, filters) {
  return sortMaintenanceRowsByOldest(rows).filter(
    (row) =>
      (filters.freshnessStatus === 'all' ||
        row.freshnessStatus === filters.freshnessStatus) &&
      (!filters.withoutOfficialOnly || row.officialSourceCount === 0) &&
      (!filters.unknownOnly ||
        row.freshnessStatus === 'unknown' ||
        row.hasMissingCheckedAt),
  )
}

function escapeCsvValue(value) {
  let text = Array.isArray(value) ? value.join(' | ') : String(value ?? '')
  if (/^[=+\-@]/u.test(text)) text = `'${text}`
  return `"${text.replaceAll('"', '""')}"`
}

export function createFreshnessCsv(rows) {
  const headers = [
    'recipeId',
    'recipeTitle',
    'freshnessStatus',
    'oldestCheckedAt',
    'sourceCount',
    'officialSourceCount',
    'sourceUrls',
  ]
  return [
    headers.join(','),
    ...rows.map((row) => headers.map((header) => escapeCsvValue(row[header])).join(',')),
  ].join('\r\n')
}
