import { describe, expect, it } from 'vitest'
import type { CodexRecipe } from '../types/recipe'
import {
  createInitialGuideInput,
  generateGuideMarkdown,
} from './generateGuide'
import { sanitizeFileName } from './sanitizeFileName'

const recipe: CodexRecipe = {
  id: 'fix-bug',
  title: 'バグを調査して修正する',
  summary: '不具合を再現し，原因を調査して修正します．',
  category: 'debugging',
  keywords: ['バグ'],
  aliases: [],
  surfaces: ['app'],
  difficulty: 'intermediate',
  riskLevel: 'medium',
  status: 'general',
  prerequisites: ['再現手順を確認できること'],
  inputs: [
    {
      id: 'symptom',
      label: '症状',
      description: '期待値と実際の結果です．',
      required: true,
    },
  ],
  outputs: [],
  steps: [
    {
      id: 'reproduce',
      title: '症状を再現する',
      description: '最小条件で再現します．',
      commands: ['npm run test'],
    },
  ],
  cautions: [
    {
      id: 'preserve',
      level: 'warning',
      title: '既存変更を保持する',
      description: '未commit変更を破棄しません．',
    },
  ],
  samplePrompts: [],
  examples: [],
  sources: [],
  lastVerifiedAt: null,
}

describe('generateGuideMarkdown', () => {
  it('入力と逆引き項目から10セクションの手順書を生成する', () => {
    const input = {
      ...createInitialGuideInput(recipe.id),
      projectName: '注文管理アプリ',
      os: 'Windows 11',
      language: 'TypeScript',
      framework: 'React',
      codexSurface: 'Codex app',
      gitUsage: 'yes' as const,
      protectedItems: '認証処理\n既存API',
      availableTests: 'npm run test\nnpm run build',
      finalDeliverable: '修正済みソースコード',
      additionalConditions: '外部UIライブラリを追加しない',
    }

    const result = generateGuideMarkdown(input, recipe, new Date(2026, 6, 20))

    expect(result).toContain('# 注文管理アプリ Codex作業手順書')
    expect(result).toContain('## 1．作業目的')
    expect(result).toContain('## 10．完了条件')
    expect(result).toContain('症状（必須）：期待値と実際の結果です．')
    expect(result).toContain('`npm run test`')
    expect(result).toContain('- 認証処理')
    expect(result).toContain('生成日：2026-07-20')
    expect(result).toContain('情報の確度：一般例')
    expect(result).toContain('逆引き項目の最終確認日：未確認')
    expect(result).toContain('参照した出典')
  })

  it('空欄があっても未指定または特になしとして生成する', () => {
    const result = generateGuideMarkdown(
      createInitialGuideInput(recipe.id),
      recipe,
      new Date(2026, 6, 20),
    )

    expect(result).toContain('# 未指定 Codex作業手順書')
    expect(result).toContain('OS：未指定')
    expect(result).toContain('特になし')
    expect(result).not.toContain('undefined')
  })

  it('Git管理なしの場合はGit操作を前提としない', () => {
    const input = {
      ...createInitialGuideInput(recipe.id),
      gitUsage: 'no' as const,
    }

    expect(generateGuideMarkdown(input, recipe)).toContain(
      'この作業ではGit操作を前提としない．',
    )
  })
})

describe('sanitizeFileName', () => {
  it('ファイル名に使用できない文字を除去する', () => {
    expect(sanitizeFileName('注文:管理/アプリ*?')).toBe('注文管理アプリ')
  })

  it('空文字と予約名を安全な名前へ変換する', () => {
    expect(sanitizeFileName('  ')).toBe('codex-work-guide')
    expect(sanitizeFileName('CON')).toBe('_CON')
    expect(sanitizeFileName('CON.txt')).toBe('_CON.txt')
  })

  it('C0およびC1制御文字を除去する', () => {
    expect(sanitizeFileName('作業\u0007手順\u0085書')).toBe('作業手順書')
  })
})
