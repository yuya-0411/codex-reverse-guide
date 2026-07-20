import type { CodexRecipe } from '../types/recipe'
import type { OfficialCandidate, OfficialSource } from './officialContent.mjs'

export const SYNC_USER_AGENT: string
export function fetchOfficialPage(url: string, source: OfficialSource, options?: Record<string, unknown>): Promise<{ url: string; html: string; lastModified: string | null }>
export function syncOfficialSources(sources: OfficialSource[], recipes: CodexRecipe[], options?: Record<string, unknown>): Promise<{ candidates: OfficialCandidate[]; failures: { url: string; reason: string }[]; parseWarnings: string[]; fetchedPageCount: number; truncated: boolean }>
