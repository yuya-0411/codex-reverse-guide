import categoriesJson from './categories.json'
import recipesJson from './recipes.json'
import synonymsJson from './synonyms.json'
import officialCandidatesJson from './official-candidates.json'
import officialSourcesJson from './official-sources.json'
import type { Category, CodexRecipe, SynonymGroup } from '../types/recipe'
import type { OfficialCandidate, OfficialSource } from '../official-sync/officialContent.mjs'

export const categories = categoriesJson as Category[]
export const recipes = recipesJson as CodexRecipe[]
export const synonyms = synonymsJson as SynonymGroup[]
export const officialCandidates = officialCandidatesJson as OfficialCandidate[]
export const officialSources = officialSourcesJson as OfficialSource[]
