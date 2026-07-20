import { normalizeSearchText } from '../search/searchRecipes'
import type { CodexRecipe } from '../types/recipe'

interface RelatedRecipeCandidate {
  recipe: CodexRecipe
  score: number
  originalIndex: number
}

export function getRelatedRecipes(
  currentRecipe: CodexRecipe,
  recipeList: readonly CodexRecipe[],
  limit = 3,
): CodexRecipe[] {
  const currentKeywords = new Set(
    currentRecipe.keywords.map((keyword) => normalizeSearchText(keyword)),
  )

  return recipeList
    .map<RelatedRecipeCandidate | null>((recipe, originalIndex) => {
      if (recipe.id === currentRecipe.id) {
        return null
      }

      const sharedKeywordCount = recipe.keywords.filter((keyword) =>
        currentKeywords.has(normalizeSearchText(keyword)),
      ).length
      const score =
        sharedKeywordCount * 2 +
        (recipe.category === currentRecipe.category ? 3 : 0)

      return score > 0 ? { recipe, score, originalIndex } : null
    })
    .filter((candidate): candidate is RelatedRecipeCandidate => candidate !== null)
    .sort(
      (left, right) =>
        right.score - left.score || left.originalIndex - right.originalIndex,
    )
    .slice(0, Math.max(0, limit))
    .map(({ recipe }) => recipe)
}
