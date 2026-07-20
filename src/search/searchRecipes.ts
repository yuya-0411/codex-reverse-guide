import type {
  CodexRecipe,
  RecipeExample,
  SynonymGroup,
} from '../types/recipe'

export const searchFieldWeights = {
  title: 5,
  keywords: 4,
  aliases: 4,
  summary: 2,
  steps: 1,
  examples: 1,
} as const

export type SearchField = keyof typeof searchFieldWeights
export type SearchMatchKind = 'exact' | 'prefix' | 'partial' | 'fuzzy'

export const searchFieldLabels: Record<SearchField, string> = {
  title: 'タイトル',
  keywords: 'キーワード',
  aliases: '別名',
  summary: '概要',
  steps: '基本手順',
  examples: '実例',
}

export interface SearchMatch {
  field: SearchField
  fieldLabel: string
  queryTerm: string
  matchedText: string
  matchedPhrase: string
  kind: SearchMatchKind
  viaSynonym: boolean
  distance: number
}

export interface RecipeSearchResult {
  recipe: CodexRecipe
  score: number
  matches: SearchMatch[]
}

export interface RecipeSuggestion {
  recipe: CodexRecipe
  score: number
}

interface SearchableValue {
  field: SearchField
  text: string
  normalized: string
  tokens: string[]
}

interface CandidateMatch {
  match: SearchMatch
  score: number
}

const MAX_QUERY_LENGTH = 200
const SYMBOL_SEPARATOR_PATTERN =
  /[\p{Pd}_/\\|:：;；,，.．、。・()[\]{}「」『』"'`!?！？]+/gu

const matchKindBonuses: Record<SearchMatchKind, number> = {
  exact: 40,
  prefix: 30,
  partial: 20,
  fuzzy: 10,
}

export function normalizeSearchText(value: unknown): string {
  if (typeof value !== 'string') {
    return ''
  }

  return value
    .normalize('NFKC')
    .toLocaleLowerCase('ja-JP')
    .replace(SYMBOL_SEPARATOR_PATTERN, ' ')
    .replace(/\s+/gu, ' ')
    .trim()
}

export function splitSearchQuery(query: unknown): string[] {
  const normalizedQuery = normalizeSearchText(query).slice(0, MAX_QUERY_LENGTH)

  return normalizedQuery === ''
    ? []
    : Array.from(new Set(normalizedQuery.split(' ')))
}

function compactText(value: string): string {
  return value.replace(/\s+/gu, '')
}

function getExampleTexts(example: RecipeExample): string[] {
  const commonTexts = [example.title, example.summary]

  switch (example.kind) {
    case 'verified':
      return [...commonTexts, example.result, ...example.verificationConditions]
    case 'general':
      return [...commonTexts, example.scenario, example.expectedResult]
    case 'concept':
      return [
        ...commonTexts,
        example.expectedUse,
        ...example.unverifiedPoints,
        ...example.constraints,
      ]
    case 'experimental':
      return [
        ...commonTexts,
        example.scenario,
        example.observedResult,
        ...example.verificationConditions,
      ]
  }
}

function createSearchableValue(field: SearchField, text: string): SearchableValue {
  const normalized = normalizeSearchText(text)
  return {
    field,
    text,
    normalized,
    tokens: normalized === '' ? [] : normalized.split(' '),
  }
}

function getSearchableValues(recipe: CodexRecipe): SearchableValue[] {
  return [
    createSearchableValue('title', recipe.title),
    ...recipe.keywords.map((text) => createSearchableValue('keywords', text)),
    ...recipe.aliases.map((text) => createSearchableValue('aliases', text)),
    createSearchableValue('summary', recipe.summary),
    ...recipe.steps.flatMap((step) =>
      [step.title, step.description, ...step.commands].map((text) =>
        createSearchableValue('steps', text),
      ),
    ),
    ...recipe.examples.flatMap((example) =>
      getExampleTexts(example).map((text) =>
        createSearchableValue('examples', text),
      ),
    ),
  ].filter((value) => value.normalized !== '')
}

function createSynonymIndex(
  synonymGroups: readonly SynonymGroup[],
): ReadonlyMap<string, readonly string[]> {
  const index = new Map<string, readonly string[]>()

  synonymGroups.forEach((group) => {
    const normalizedTerms = Array.from(
      new Set(group.terms.map(normalizeSearchText).filter(Boolean)),
    )
    normalizedTerms.forEach((term) => index.set(term, normalizedTerms))
  })

  return index
}

function expandTerm(
  term: string,
  synonymIndex: ReadonlyMap<string, readonly string[]>,
): string[] {
  return Array.from(new Set([term, ...(synonymIndex.get(term) ?? [])]))
}

function levenshteinDistance(left: string, right: string): number {
  if (left === right) return 0
  if (left.length === 0) return right.length
  if (right.length === 0) return left.length

  let previous = Array.from({ length: right.length + 1 }, (_, index) => index)

  for (let leftIndex = 1; leftIndex <= left.length; leftIndex += 1) {
    const current = [leftIndex]
    for (let rightIndex = 1; rightIndex <= right.length; rightIndex += 1) {
      current[rightIndex] = Math.min(
        (current[rightIndex - 1] ?? 0) + 1,
        (previous[rightIndex] ?? 0) + 1,
        (previous[rightIndex - 1] ?? 0) +
          (left[leftIndex - 1] === right[rightIndex - 1] ? 0 : 1),
      )
    }
    previous = current
  }

  return previous[right.length] ?? Math.max(left.length, right.length)
}

function getAllowedDistance(termLength: number): number {
  if (termLength < 3) return 0
  if (termLength <= 5) return 1
  if (termLength <= 12) return 2
  return 3
}

function getFuzzyDistance(term: string, value: SearchableValue): number | null {
  const compactTerm = compactText(term)
  const allowedDistance = getAllowedDistance(compactTerm.length)
  if (allowedDistance === 0) return null

  const candidates = new Set([
    compactText(value.normalized),
    ...value.tokens.map(compactText),
  ])
  let bestDistance = Number.POSITIVE_INFINITY

  candidates.forEach((candidate) => {
    if (candidate === '') return

    if (candidate.length <= compactTerm.length + allowedDistance) {
      bestDistance = Math.min(
        bestDistance,
        levenshteinDistance(compactTerm, candidate),
      )
      return
    }

    const minimumWindowLength = Math.max(1, compactTerm.length - allowedDistance)
    const maximumWindowLength = Math.min(
      candidate.length,
      compactTerm.length + allowedDistance,
    )
    for (
      let windowLength = minimumWindowLength;
      windowLength <= maximumWindowLength;
      windowLength += 1
    ) {
      for (
        let start = 0;
        start + windowLength <= candidate.length;
        start += 1
      ) {
        bestDistance = Math.min(
          bestDistance,
          levenshteinDistance(
            compactTerm,
            candidate.slice(start, start + windowLength),
          ),
        )
      }
    }
  })

  return bestDistance <= allowedDistance ? bestDistance : null
}

function evaluateValue(
  value: SearchableValue,
  queryTerm: string,
  expandedTerm: string,
): CandidateMatch | null {
  const compactValue = compactText(value.normalized)
  const compactExpandedTerm = compactText(expandedTerm)
  let kind: SearchMatchKind | null = null
  let matchedPhrase = expandedTerm
  let distance = 0

  if (
    value.normalized === expandedTerm ||
    value.tokens.some((token) => token === expandedTerm)
  ) {
    kind = 'exact'
  } else if (
    value.normalized.startsWith(expandedTerm) ||
    value.tokens.some((token) => token.startsWith(expandedTerm))
  ) {
    kind = 'prefix'
  } else if (
    value.normalized.includes(expandedTerm) ||
    (compactExpandedTerm !== '' && compactValue.includes(compactExpandedTerm))
  ) {
    kind = 'partial'
  } else {
    const fuzzyDistance = getFuzzyDistance(expandedTerm, value)
    if (fuzzyDistance !== null) {
      kind = 'fuzzy'
      distance = fuzzyDistance
    }
  }

  if (kind === null) return null

  const viaSynonym = queryTerm !== expandedTerm
  const score =
    searchFieldWeights[value.field] * 100 +
    matchKindBonuses[kind] -
    distance -
    (viaSynonym ? 5 : 0)

  if (kind === 'fuzzy') {
    matchedPhrase = value.tokens.find((token) =>
      getAllowedDistance(compactText(expandedTerm).length) >=
      levenshteinDistance(compactText(expandedTerm), compactText(token)),
    ) ?? expandedTerm
  }

  return {
    score,
    match: {
      field: value.field,
      fieldLabel: searchFieldLabels[value.field],
      queryTerm,
      matchedText: value.text,
      matchedPhrase,
      kind,
      viaSynonym,
      distance,
    },
  }
}

function findBestMatch(
  values: readonly SearchableValue[],
  queryTerm: string,
  expandedTerms: readonly string[],
): CandidateMatch | null {
  let bestMatch: CandidateMatch | null = null

  values.forEach((value) => {
    expandedTerms.forEach((expandedTerm) => {
      const candidate = evaluateValue(value, queryTerm, expandedTerm)
      if (candidate && (!bestMatch || candidate.score > bestMatch.score)) {
        bestMatch = candidate
      }
    })
  })

  return bestMatch
}

export function searchRecipeResults(
  recipeList: readonly CodexRecipe[],
  query: unknown,
  synonymGroups: readonly SynonymGroup[] = [],
): RecipeSearchResult[] {
  const terms = splitSearchQuery(query)
  if (terms.length === 0) {
    return recipeList.map((recipe) => ({ recipe, score: 0, matches: [] }))
  }

  const synonymIndex = createSynonymIndex(synonymGroups)

  return recipeList
    .map((recipe, originalIndex) => {
      const values = getSearchableValues(recipe)
      const matches = terms.map((term) =>
        findBestMatch(values, term, expandTerm(term, synonymIndex)),
      )
      if (matches.some((match) => match === null)) return null

      const completeMatches = matches as CandidateMatch[]
      return {
        recipe,
        score: completeMatches.reduce((total, match) => total + match.score, 0),
        matches: completeMatches.map(({ match }) => match),
        originalIndex,
      }
    })
    .filter((result): result is RecipeSearchResult & { originalIndex: number } =>
      result !== null,
    )
    .sort(
      (left, right) =>
        right.score - left.score || left.originalIndex - right.originalIndex,
    )
    .map(({ recipe, score, matches }) => ({ recipe, score, matches }))
}

export function searchRecipes(
  recipeList: readonly CodexRecipe[],
  query: unknown,
  synonymGroups: readonly SynonymGroup[] = [],
): CodexRecipe[] {
  return searchRecipeResults(recipeList, query, synonymGroups).map(
    ({ recipe }) => recipe,
  )
}

function createBigrams(value: string): Set<string> {
  const compact = compactText(value)
  if (compact.length < 2) return new Set(compact === '' ? [] : [compact])
  return new Set(
    Array.from({ length: compact.length - 1 }, (_, index) =>
      compact.slice(index, index + 2),
    ),
  )
}

function diceSimilarity(left: string, right: string): number {
  const leftBigrams = createBigrams(left)
  const rightBigrams = createBigrams(right)
  if (leftBigrams.size === 0 || rightBigrams.size === 0) return 0

  let intersectionSize = 0
  leftBigrams.forEach((bigram) => {
    if (rightBigrams.has(bigram)) intersectionSize += 1
  })
  return (2 * intersectionSize) / (leftBigrams.size + rightBigrams.size)
}

function getSuggestionScore(
  recipe: CodexRecipe,
  terms: readonly string[],
  synonymIndex: ReadonlyMap<string, readonly string[]>,
): number {
  const values = getSearchableValues(recipe)
  let score = 0

  terms.forEach((term) => {
    const directMatch = findBestMatch(values, term, expandTerm(term, synonymIndex))
    if (directMatch) {
      score += 1_000 + directMatch.score
      return
    }

    const bestSimilarity = values.reduce(
      (best, value) => Math.max(best, diceSimilarity(term, value.normalized)),
      0,
    )
    score += bestSimilarity * 100
  })

  return score
}

export function suggestRecipes(
  recipeList: readonly CodexRecipe[],
  query: unknown,
  synonymGroups: readonly SynonymGroup[] = [],
  limit = 5,
): RecipeSuggestion[] {
  const terms = splitSearchQuery(query)
  if (terms.length === 0 || !Number.isFinite(limit) || limit <= 0) return []

  const synonymIndex = createSynonymIndex(synonymGroups)
  return recipeList
    .map((recipe, originalIndex) => ({
      recipe,
      score: getSuggestionScore(recipe, terms, synonymIndex),
      originalIndex,
    }))
    .filter(({ score }) => score >= 20)
    .sort(
      (left, right) =>
        right.score - left.score || left.originalIndex - right.originalIndex,
    )
    .slice(0, Math.min(5, Math.floor(limit)))
    .map(({ recipe, score }) => ({ recipe, score }))
}
