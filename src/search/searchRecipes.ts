import type { CodexRecipe } from '../types/recipe'

const MATCH_RANK = {
  title: 0,
  keywords: 1,
  aliases: 2,
  summary: 3,
} as const

interface RankedRecipe {
  recipe: CodexRecipe
  totalRank: number
  originalIndex: number
}

export function normalizeSearchText(value: string): string {
  return value.normalize('NFKC').trim().toLocaleLowerCase('ja-JP')
}

export function splitSearchQuery(query: string): string[] {
  const normalizedQuery = normalizeSearchText(query)

  return normalizedQuery === '' ? [] : normalizedQuery.split(/\s+/u)
}

function findBestRank(recipe: CodexRecipe, term: string): number | null {
  if (normalizeSearchText(recipe.title).includes(term)) {
    return MATCH_RANK.title
  }

  if (recipe.keywords.some((keyword) => normalizeSearchText(keyword).includes(term))) {
    return MATCH_RANK.keywords
  }

  if (recipe.aliases.some((alias) => normalizeSearchText(alias).includes(term))) {
    return MATCH_RANK.aliases
  }

  if (normalizeSearchText(recipe.summary).includes(term)) {
    return MATCH_RANK.summary
  }

  return null
}

export function searchRecipes(
  recipeList: readonly CodexRecipe[],
  query: string,
): CodexRecipe[] {
  const terms = splitSearchQuery(query)

  if (terms.length === 0) {
    return [...recipeList]
  }

  const rankedRecipes: RankedRecipe[] = []

  recipeList.forEach((recipe, originalIndex) => {
    const ranks = terms.map((term) => findBestRank(recipe, term))

    if (ranks.some((rank) => rank === null)) {
      return
    }

    const matchedRanks = ranks as number[]
    rankedRecipes.push({
      recipe,
      totalRank: matchedRanks.reduce((total, rank) => total + rank, 0),
      originalIndex,
    })
  })

  return rankedRecipes
    .sort(
      (left, right) =>
        left.totalRank - right.totalRank ||
        left.originalIndex - right.originalIndex,
    )
    .map(({ recipe }) => recipe)
}
