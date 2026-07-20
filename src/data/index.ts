import categoriesJson from './categories.json'
import recipesJson from './recipes.json'
import synonymsJson from './synonyms.json'
import type { Category, CodexRecipe, SynonymGroup } from '../types/recipe'

export const categories = categoriesJson as Category[]
export const recipes = recipesJson as CodexRecipe[]
export const synonyms = synonymsJson as SynonymGroup[]
