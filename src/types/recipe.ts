export type RecipeStatus =
  | 'official'
  | 'verified'
  | 'general'
  | 'concept'
  | 'experimental'

export type Difficulty = 'beginner' | 'intermediate' | 'advanced'

export type RiskLevel = 'low' | 'medium' | 'high'

export type FreshnessStatus = 'current' | 'check-soon' | 'stale' | 'unknown'

export type KnownCodexSurface =
  | 'app'
  | 'cli'
  | 'ide-extension'
  | 'cloud'
  | 'web'

export type CodexSurface = KnownCodexSurface | (string & {})

export interface Category {
  id: string
  label: string
  description: string
  order: number
  aliases: string[]
  extensions?: Record<string, unknown>
}

export interface RecipeInput {
  id: string
  label: string
  description: string
  required: boolean
}

export interface RecipeOutput {
  id: string
  label: string
  description: string
}

export interface RecipeStep {
  id: string
  title: string
  description: string
  commands: string[]
}

export interface RecipeCaution {
  id: string
  level: 'info' | 'caution' | 'warning'
  title: string
  description: string
}

export interface SamplePrompt {
  id: string
  title: string
  prompt: string
  note: string
}

interface BaseExample {
  id: string
  title: string
  summary: string
}

export interface VerifiedExample extends BaseExample {
  kind: 'verified'
  result: string
  verifiedAt: string
  verificationConditions: string[]
}

export interface GeneralExample extends BaseExample {
  kind: 'general'
  scenario: string
  expectedResult: string
  verifiedAt: null
}

export interface ConceptExample extends BaseExample {
  kind: 'concept'
  expectedUse: string
  unverifiedPoints: string[]
  constraints: string[]
  verifiedAt: null
}

export interface ExperimentalExample extends BaseExample {
  kind: 'experimental'
  scenario: string
  observedResult: string
  verificationConditions: string[]
  verifiedAt: string | null
}

export type RecipeExample =
  | VerifiedExample
  | GeneralExample
  | ConceptExample
  | ExperimentalExample

export type SourceKind = 'official' | 'primary' | 'secondary' | 'unconfirmed'
export type VerifiedSourceKind = Exclude<SourceKind, 'unconfirmed'>

export type SourceType =
  | 'official'
  | 'official-help'
  | 'official-github'
  | 'primary'
  | 'secondary'
  | 'community'
  | 'unknown'

export type SourceSurface =
  | 'app'
  | 'cli'
  | 'ide'
  | 'cloud'
  | 'web'
  | 'sdk'
  | 'github-action'
  | 'general'

interface BaseSource {
  id: string
  title: string
  publisher: string
  sourceType: SourceType
  relatedSurfaces: SourceSurface[]
  note: string
}

export interface SynonymGroup {
  id: string
  terms: string[]
}

export interface VerifiedSource extends BaseSource {
  kind: VerifiedSourceKind
  verificationStatus: 'verified'
  url: string
  lastCheckedAt: string
}

export interface UnverifiedSource extends BaseSource {
  kind: 'unconfirmed'
  verificationStatus: 'unverified'
  url: null
  lastCheckedAt: null
  note: string
}

export type Source = VerifiedSource | UnverifiedSource

export interface CodexRecipe {
  id: string
  title: string
  summary: string
  category: string
  keywords: string[]
  aliases: string[]
  surfaces: CodexSurface[]
  difficulty: Difficulty
  riskLevel: RiskLevel
  status: RecipeStatus
  prerequisites: string[]
  inputs: RecipeInput[]
  outputs: RecipeOutput[]
  steps: RecipeStep[]
  cautions: RecipeCaution[]
  samplePrompts: SamplePrompt[]
  examples: RecipeExample[]
  sources: Source[]
  lastVerifiedAt: string | null
  extensions?: Record<string, unknown>
}

export interface GlossaryEntry {
  id: string
  term: string
  definition: string
  aliases: string[]
  relatedIds: string[]
  extensions?: Record<string, unknown>
}
