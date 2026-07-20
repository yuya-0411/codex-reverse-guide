import type {
  CodexRecipe,
  FreshnessStatus,
  Source,
  SourceSurface,
  SourceType,
} from '../types/recipe'

export const FRESHNESS_THRESHOLDS: Readonly<{
  currentDays: number
  staleDays: number
}>
export const SOURCE_TYPES: readonly SourceType[]
export const SOURCE_SURFACES: readonly SourceSurface[]
export const OPENAI_OFFICIAL_URL_RULES: readonly Readonly<{
  hostname: string
  pathPrefix: string
}>[]
export const GITHUB_OFFICIAL_URL_RULES: readonly Readonly<{
  hostname: string
  pathPrefix: string
}>[]
export const FRESHNESS_LABELS: Readonly<Record<FreshnessStatus, string>>

export function isValidDateString(value: unknown): value is string
export function isValidHttpsUrl(value: unknown): value is string
export function isOpenAIOfficialUrl(value: unknown): boolean
export function isGitHubOfficialUrl(value: unknown): boolean
export function validateSourceRecords(
  sources: readonly Partial<Source>[],
  asOf?: Date | string,
): { errors: string[]; warnings: string[] }
export function getEffectiveSourceType(source: Partial<Source>): SourceType
export function isOpenAIOfficialSource(source: Partial<Source>): boolean

export interface RecipeFreshness {
  status: FreshnessStatus
  oldestCheckedAt: string | null
  ageDays: number | null
}

export interface MaintenanceRow {
  recipeId: string
  recipeTitle: string
  freshnessStatus: FreshnessStatus
  oldestCheckedAt: string | null
  sourceCount: number
  officialSourceCount: number
  sourceUrls: string[]
  relatedSurfaces: SourceSurface[]
  hasMissingCheckedAt: boolean
}

export interface MaintenanceFilters {
  freshnessStatus: FreshnessStatus | 'all'
  withoutOfficialOnly: boolean
  unknownOnly: boolean
}

export function calculateRecipeFreshness(
  recipe: Pick<CodexRecipe, 'sources'>,
  asOf?: Date | string,
): RecipeFreshness
export function createMaintenanceRows(
  recipes: readonly CodexRecipe[],
  asOf?: Date | string,
): MaintenanceRow[]
export function sortMaintenanceRowsByOldest(
  rows: readonly MaintenanceRow[],
): MaintenanceRow[]
export function filterMaintenanceRows(
  rows: readonly MaintenanceRow[],
  filters: MaintenanceFilters,
): MaintenanceRow[]
export function createFreshnessCsv(rows: readonly MaintenanceRow[]): string
