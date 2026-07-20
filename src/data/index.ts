import categoriesJson from './categories.json'
import recipesJson from './recipes.json'
import type { Category, CodexRecipe } from '../types/recipe'

export const categories = categoriesJson as Category[]
export const recipes = recipesJson as CodexRecipe[]
