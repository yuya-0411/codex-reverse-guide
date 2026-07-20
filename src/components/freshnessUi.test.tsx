import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import type { CodexRecipe } from '../types/recipe'
import { RecipeCard } from './RecipeCard'
import { RecipeDetailPage } from './RecipeDetailPage'
import { SourceMaintenancePage } from './SourceMaintenancePage'

const staleRecipe: CodexRecipe = {
  id: 'stale-recipe',
  title: '古い情報を確認する',
  summary: '鮮度表示のテストです．',
  category: 'development',
  keywords: ['鮮度'],
  aliases: [],
  surfaces: ['app'],
  difficulty: 'beginner',
  riskLevel: 'low',
  status: 'general',
  prerequisites: [],
  inputs: [],
  outputs: [{ id: 'output', label: '結果', description: '確認結果です．' }],
  steps: [{ id: 'step', title: '確認', description: '確認します．', commands: [] }],
  cautions: [],
  samplePrompts: [{ id: 'prompt', title: '例', prompt: '確認する', note: '例です．' }],
  examples: [],
  sources: [{
    id: 'openai-source',
    title: 'OpenAI source',
    publisher: 'OpenAI',
    sourceType: 'official',
    relatedSurfaces: ['app'],
    kind: 'official',
    verificationStatus: 'verified',
    url: 'https://developers.openai.com/codex/',
    lastCheckedAt: '2025-01-01',
    note: '公式情報です．',
  }],
  lastVerifiedAt: '2025-01-01',
}

describe('鮮度UI', () => {
  it('検索結果カードへ警告と最終確認日を表示する', () => {
    const html = renderToStaticMarkup(
      <RecipeCard recipe={staleRecipe} categoryLabel="開発" />,
    )
    expect(html).toContain('情報の鮮度：要再確認')
    expect(html).toContain('最終確認日：2025-01-01')
    expect(html).toContain('この情報は人間による再確認が必要です')
  })

  it('詳細画面へ情報源，公式表示，対象環境，鮮度を表示する', () => {
    const html = renderToStaticMarkup(
      <RecipeDetailPage
        recipe={staleRecipe}
        categoryLabel="開発"
        relatedRecipes={[]}
      />,
    )
    expect(html).toContain('情報源と鮮度')
    expect(html).toContain('OpenAI公式')
    expect(html).toContain('対象Codex環境')
    expect(html).toContain('要再確認')
    expect(html).toContain('rel="noopener noreferrer"')
  })

  it('管理ページへID，並び順案内，CSV操作を表示する', () => {
    const html = renderToStaticMarkup(
      <SourceMaintenancePage recipeList={[staleRecipe]} />,
    )
    expect(html).toContain('情報源の鮮度管理')
    expect(html).toContain('stale-recipe')
    expect(html).toContain('確認日が古い順')
    expect(html).toContain('表示中の一覧をCSV保存')
  })
})
