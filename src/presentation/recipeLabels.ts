import type {
  Difficulty,
  RecipeStatus,
  RiskLevel,
  SourceKind,
} from '../types/recipe'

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
