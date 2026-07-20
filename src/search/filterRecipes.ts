import {
  searchRecipeResults,
  type RecipeSearchResult,
} from './searchRecipes'
import type {
  CodexRecipe,
  Difficulty,
  FreshnessStatus,
  RecipeStatus,
  RiskLevel,
  SynonymGroup,
} from '../types/recipe'
import { calculateRecipeFreshness } from '../freshness/contentFreshness.mjs'

export interface SearchFilterState {
  query: string
  categories: string[]
  difficulties: Difficulty[]
  riskLevels: RiskLevel[]
  statuses: RecipeStatus[]
  surfaces: string[]
  outputs: string[]
  freshnesses: FreshnessStatus[]
}

export interface SearchFilterOptions {
  categories: readonly string[]
  difficulties: readonly Difficulty[]
  riskLevels: readonly RiskLevel[]
  statuses: readonly RecipeStatus[]
  surfaces: readonly string[]
  outputs: readonly string[]
  freshnesses: readonly FreshnessStatus[]
}

export const difficultyOptions: readonly Difficulty[] = [
  'beginner',
  'intermediate',
  'advanced',
]

export const riskLevelOptions: readonly RiskLevel[] = ['low', 'medium', 'high']

export const statusOptions: readonly RecipeStatus[] = [
  'official',
  'verified',
  'general',
  'concept',
  'experimental',
]

export const freshnessOptions: readonly FreshnessStatus[] = [
  'current',
  'check-soon',
  'stale',
  'unknown',
]

export function createEmptySearchFilterState(): SearchFilterState {
  return {
    query: '',
    categories: [],
    difficulties: [],
    riskLevels: [],
    statuses: [],
    surfaces: [],
    outputs: [],
    freshnesses: [],
  }
}

function matchesSelectedValue<T extends string>(
  selectedValues: readonly T[],
  value: T,
): boolean {
  return selectedValues.length === 0 || selectedValues.includes(value)
}

export function filterRecipes(
  recipeList: readonly CodexRecipe[],
  filterState: SearchFilterState,
  synonymGroups: readonly SynonymGroup[] = [],
): CodexRecipe[] {
  return filterRecipeResults(recipeList, filterState, synonymGroups).map(
    ({ recipe }) => recipe,
  )
}

export function filterRecipeResults(
  recipeList: readonly CodexRecipe[],
  filterState: SearchFilterState,
  synonymGroups: readonly SynonymGroup[] = [],
): RecipeSearchResult[] {
  return searchRecipeResults(recipeList, filterState.query, synonymGroups).filter(
    ({ recipe }) =>
      matchesSelectedValue(filterState.categories, recipe.category) &&
      matchesSelectedValue(filterState.difficulties, recipe.difficulty) &&
      matchesSelectedValue(filterState.riskLevels, recipe.riskLevel) &&
      matchesSelectedValue(filterState.statuses, recipe.status) &&
      (filterState.surfaces.length === 0 ||
        recipe.surfaces.some((surface) =>
          filterState.surfaces.includes(surface),
        )) &&
      (filterState.outputs.length === 0 ||
        recipe.outputs.some((output) =>
          filterState.outputs.includes(output.label),
        )) &&
      matchesSelectedValue(
        filterState.freshnesses,
        calculateRecipeFreshness(recipe).status,
      ),
  )
}

function uniqueValidValues<T extends string>(
  values: readonly string[],
  validValues: readonly T[],
): T[] {
  const validValueSet = new Set<string>(validValues)
  return Array.from(new Set(values.filter((value) => validValueSet.has(value)))) as T[]
}

export function parseSearchFilterState(
  search: string,
  options: SearchFilterOptions,
): SearchFilterState {
  const parameters = new URLSearchParams(search)

  return {
    query: parameters.get('q')?.trim() ?? '',
    categories: uniqueValidValues(parameters.getAll('category'), options.categories),
    difficulties: uniqueValidValues(
      parameters.getAll('difficulty'),
      options.difficulties,
    ),
    riskLevels: uniqueValidValues(parameters.getAll('risk'), options.riskLevels),
    statuses: uniqueValidValues(parameters.getAll('status'), options.statuses),
    surfaces: uniqueValidValues(parameters.getAll('surface'), options.surfaces),
    outputs: uniqueValidValues(parameters.getAll('output'), options.outputs),
    freshnesses: uniqueValidValues(
      parameters.getAll('freshness'),
      options.freshnesses,
    ),
  }
}

export function serializeSearchFilterState(filterState: SearchFilterState): string {
  const parameters = new URLSearchParams()

  if (filterState.query.trim() !== '') {
    parameters.set('q', filterState.query.trim())
  }

  const valuesByParameter: Array<[string, readonly string[]]> = [
    ['category', filterState.categories],
    ['difficulty', filterState.difficulties],
    ['risk', filterState.riskLevels],
    ['status', filterState.statuses],
    ['surface', filterState.surfaces],
    ['output', filterState.outputs],
    ['freshness', filterState.freshnesses],
  ]

  valuesByParameter.forEach(([parameterName, values]) => {
    values.forEach((value) => parameters.append(parameterName, value))
  })

  return parameters.toString()
}

export function createSearchFilterOptions(
  recipeList: readonly CodexRecipe[],
  categoryIds: readonly string[],
): SearchFilterOptions {
  return {
    categories: categoryIds,
    difficulties: difficultyOptions,
    riskLevels: riskLevelOptions,
    statuses: statusOptions,
    surfaces: Array.from(
      new Set(recipeList.flatMap((recipe) => recipe.surfaces)),
    ),
    outputs: Array.from(
      new Set(
        recipeList.flatMap((recipe) => recipe.outputs.map((output) => output.label)),
      ),
    ),
    freshnesses: freshnessOptions,
  }
}
