import type { CodexRecipe } from '../types/recipe'

export type OfficialSourceKind = 'use-case-index' | 'use-case-detail' | 'documentation' | 'whats-new' | 'changelog'
export type CandidateStatus = 'new' | 'review-required' | 'approved' | 'merged' | 'ignored' | 'source-changed' | 'source-removed'
export type ProductScope = 'codex' | 'chatgpt' | 'codex-and-chatgpt' | 'unknown'

export interface OfficialSource {
  id: string
  name: string
  entryUrl: string
  sourceKind: OfficialSourceKind
  publisher: string
  allowedHosts: string[]
  enabled: boolean
  crawlDepth: number
  includePatterns: string[]
  excludePatterns: string[]
  lastSyncedAt: string | null
  note: string
}

export interface OfficialCandidate {
  id: string
  sourceId: string
  sourceUrl: string
  canonicalUrl: string
  sourceKind: OfficialSourceKind
  officialTitle: string
  officialSummary: string
  categories: string[]
  taskTypes: string[]
  difficulty: string | null
  timeHorizon: string | null
  productScope: ProductScope
  relatedLinks: string[]
  hasBestFor: boolean
  hasStarterPrompt: boolean
  discoveredAt: string
  lastSeenAt: string
  sourceLastModified: string | null
  contentHash: string
  status: CandidateStatus
  matchedRecipeIds: string[]
  matchReason: string
  reviewNotes: string
}

export const OFFICIAL_SOURCE_KINDS: OfficialSourceKind[]
export const CANDIDATE_STATUSES: CandidateStatus[]
export const PRODUCT_SCOPES: ProductScope[]
export const OFFICIAL_HOST_RULES: Readonly<Record<string, string>>
export function normalizeOfficialUrl(value: string): string | null
export function isOfficialAllowedUrl(value: string, allowedHosts?: string[]): boolean
export function isUrlInSourceScope(value: string, source: OfficialSource): boolean
export function extractOfficialLinks(html: string, pageUrl: string, source: OfficialSource): string[]
export function createContentHash(metadata: Partial<OfficialCandidate>): string
export function extractOfficialMetadata(html: string, pageUrl: string, sourceKind: OfficialSourceKind, source: OfficialSource): Partial<OfficialCandidate> & Pick<OfficialCandidate, 'officialTitle' | 'officialSummary' | 'canonicalUrl' | 'contentHash' | 'productScope' | 'categories' | 'taskTypes' | 'relatedLinks' | 'hasBestFor' | 'hasStarterPrompt'>
export function normalizeMatchText(value: unknown): string
export function matchCandidateToRecipes(candidate: OfficialCandidate, recipes: CodexRecipe[]): { kind: 'exact' | 'probable' | 'none'; matchedRecipeIds: string[]; reason: string }
export function mergeSyncCandidates(previousCandidates: OfficialCandidate[], foundCandidates: OfficialCandidate[], ignoredIds: Set<string>, now: string, removedThreshold?: number, previousMissingCounts?: Record<string, number>): { candidates: OfficialCandidate[]; missingCounts: Record<string, number> }
export function createCandidateId(canonicalUrl: string): string
