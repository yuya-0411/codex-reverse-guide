export type AppRoute =
  | { page: 'home'; search: string }
  | { page: 'recipe'; recipeId: string }
  | { page: 'guide'; recipeId: string | null }
  | { page: 'source-maintenance' }
  | { page: 'official-candidate-maintenance' }
  | { page: 'not-found' }

export function parseHashRoute(hash: string): AppRoute {
  const hashValue = hash.replace(/^#/, '')
  const questionMarkIndex = hashValue.indexOf('?')
  const path = questionMarkIndex >= 0
    ? hashValue.slice(0, questionMarkIndex)
    : hashValue
  const search = questionMarkIndex >= 0
    ? hashValue.slice(questionMarkIndex + 1)
    : ''

  if (path === '' || path === '/' || path === '/home') {
    return { page: 'home', search }
  }

  if (path === '/guide' || path === '/guide/') {
    return { page: 'guide', recipeId: null }
  }

  if (path === '/maintenance/sources' || path === '/maintenance/sources/') {
    return { page: 'source-maintenance' }
  }

  if (path === '/maintenance/official-candidates' || path === '/maintenance/official-candidates/') {
    return { page: 'official-candidate-maintenance' }
  }

  const guideMatch = path.match(/^\/guide\/([^/]+)\/?$/u)
  if (guideMatch?.[1]) {
    try {
      return {
        page: 'guide',
        recipeId: decodeURIComponent(guideMatch[1]),
      }
    } catch {
      return { page: 'not-found' }
    }
  }

  const recipeMatch = path.match(/^\/recipes\/([^/]+)\/?$/u)
  if (recipeMatch?.[1]) {
    try {
      return {
        page: 'recipe',
        recipeId: decodeURIComponent(recipeMatch[1]),
      }
    } catch {
      return { page: 'not-found' }
    }
  }

  return { page: 'not-found' }
}

export function createRecipeHash(recipeId: string): string {
  return `#/recipes/${encodeURIComponent(recipeId)}`
}

export function createGuideHash(recipeId?: string): string {
  return recipeId ? `#/guide/${encodeURIComponent(recipeId)}` : '#/guide'
}

export function createHomeHash(search = ''): string {
  return search === '' ? '#/' : `#/?${search}`
}

export function createSourceMaintenanceHash(): string {
  return '#/maintenance/sources'
}

export function createOfficialCandidateMaintenanceHash(): string {
  return '#/maintenance/official-candidates'
}
