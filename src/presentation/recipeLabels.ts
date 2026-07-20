import type {
  Difficulty,
  FreshnessStatus,
  RecipeStatus,
  RiskLevel,
  SourceKind,
  SourceSurface,
  SourceType,
} from '../types/recipe'
import { FRESHNESS_LABELS } from '../freshness/contentFreshness.mjs'

export const difficultyLabels: Record<Difficulty, string> = {
  beginner: '初級',
  intermediate: '中級',
  advanced: '上級',
}

export const riskLabels: Record<RiskLevel, string> = {
  low: '低',
  medium: '中',
  high: '高',
}

export const statusLabels: Record<RecipeStatus, string> = {
  official: '公式情報',
  verified: '検証済み情報',
  general: '一般例',
  concept: '構想例',
  experimental: '実験的情報',
}

export const sourceKindLabels: Record<SourceKind, string> = {
  official: '公式情報',
  primary: '一次情報',
  secondary: '二次情報',
  unconfirmed: '未確認',
}

export const freshnessLabels = FRESHNESS_LABELS as Record<FreshnessStatus, string>

export const sourceTypeLabels: Record<SourceType, string> = {
  official: 'OpenAI公式',
  'official-help': 'OpenAI公式ヘルプ',
  'official-github': 'OpenAI公式GitHub',
  primary: '一次情報',
  secondary: '二次情報',
  community: 'コミュニティ情報',
  unknown: '未確認',
}

const sourceSurfaceLabels: Record<SourceSurface, string> = {
  app: 'Codex app',
  cli: 'Codex CLI',
  ide: 'IDE拡張',
  cloud: 'Codex cloud',
  web: 'Web',
  sdk: 'SDK',
  'github-action': 'GitHub Actions',
  general: '全般',
}

export function getSourceSurfaceLabel(surface: SourceSurface): string {
  return sourceSurfaceLabels[surface]
}

const surfaceLabels: Record<string, string> = {
  app: 'Codex app',
  cli: 'Codex CLI',
  'ide-extension': 'IDE拡張',
  cloud: 'Codex cloud',
  web: 'Web',
}

export function getSurfaceLabel(surface: string): string {
  return surfaceLabels[surface] ?? surface
}

export function formatVerifiedDate(value: string | null): string {
  return value ?? '未確認'
}
