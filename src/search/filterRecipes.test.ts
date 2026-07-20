import { describe, expect, it } from 'vitest'
import type { CodexRecipe } from '../types/recipe'
import {
  createEmptySearchFilterState,
  filterRecipeResults,
  filterRecipes,
  parseSearchFilterState,
  serializeSearchFilterState,
  type SearchFilterOptions,
  type SearchFilterState,
} from './filterRecipes'

function makeRecipe(
  id: string,
  overrides: Partial<CodexRecipe> = {},
): CodexRecipe {
  return {
    id,
    title: `${id}のタイトル`,
    summary: `${id}の概要`,
    category: 'development',
    keywords: [],
    aliases: [],
    surfaces: ['app'],
    difficulty: 'beginner',
    riskLevel: 'low',
    status: 'general',
    prerequisites: [],
    inputs: [],
    outputs: [{ id: 'code', label: 'ソースコード', description: '成果物です．' }],
    steps: [],
    cautions: [],
    samplePrompts: [],
    examples: [],
    sources: [],
    lastVerifiedAt: null,
    ...overrides,
  }
}

const options: SearchFilterOptions = {
  categories: ['development', 'documentation'],
  difficulties: ['beginner', 'intermediate', 'advanced'],
  riskLevels: ['low', 'medium', 'high'],
  statuses: ['official', 'verified', 'general', 'concept', 'experimental'],
  surfaces: ['app', 'cli'],
  outputs: ['ソースコード', 'README'],
  freshnesses: ['current', 'check-soon', 'stale', 'unknown'],
}

describe('filterRecipes', () => {
  const reactRecipe = makeRecipe('react', {
    title: 'Reactアプリを作成する',
    keywords: ['Webアプリ'],
    difficulty: 'intermediate',
    riskLevel: 'medium',
    surfaces: ['app', 'cli'],
  })
  const readmeRecipe = makeRecipe('readme', {
    title: 'READMEを作成する',
    category: 'documentation',
    outputs: [{ id: 'readme', label: 'README', description: 'READMEです．' }],
  })

  it('検索語と複数の異なるフィルタをANDで組み合わせる', () => {
    const state: SearchFilterState = {
      ...createEmptySearchFilterState(),
      query: 'React',
      categories: ['development'],
      difficulties: ['intermediate'],
      riskLevels: ['medium'],
      surfaces: ['cli'],
      outputs: ['ソースコード'],
    }

    expect(filterRecipes([readmeRecipe, reactRecipe], state)).toEqual([reactRecipe])
  })

  it('同じフィルタ内の複数値はORとして扱う', () => {
    const state: SearchFilterState = {
      ...createEmptySearchFilterState(),
      categories: ['development', 'documentation'],
    }

    expect(filterRecipes([reactRecipe, readmeRecipe], state)).toEqual([
      reactRecipe,
      readmeRecipe,
    ])
  })

  it('条件がない場合は全件を表示する', () => {
    expect(
      filterRecipes([reactRecipe, readmeRecipe], createEmptySearchFilterState()),
    ).toEqual([reactRecipe, readmeRecipe])
  })

  it('類義語検索とフィルタを組み合わせ，一致情報を保持する', () => {
    const state: SearchFilterState = {
      ...createEmptySearchFilterState(),
      query: 'ウェブアプリ',
      categories: ['development'],
      surfaces: ['cli'],
    }

    const results = filterRecipeResults(
      [readmeRecipe, reactRecipe],
      state,
      [{ id: 'web-app', terms: ['Webアプリ', 'ウェブアプリ'] }],
    )

    expect(results.map(({ recipe }) => recipe)).toEqual([reactRecipe])
    expect(results[0]?.matches[0]?.viaSynonym).toBe(true)
  })

  it('鮮度状態を既存条件と組み合わせる', () => {
    const state: SearchFilterState = {
      ...createEmptySearchFilterState(),
      categories: ['documentation'],
      freshnesses: ['unknown'],
    }
    expect(filterRecipes([reactRecipe, readmeRecipe], state)).toEqual([readmeRecipe])
  })
})

describe('検索条件のURL変換', () => {
  it('不正な値と未知のパラメータを無視する', () => {
    const state = parseSearchFilterState(
      'q=README&difficulty=unknown&difficulty=beginner&category=missing&freshness=ancient&freshness=current&x=1',
      options,
    )

    expect(state.query).toBe('README')
    expect(state.difficulties).toEqual(['beginner'])
    expect(state.categories).toEqual([])
    expect(state.freshnesses).toEqual(['current'])
  })

  it('複数の条件をURLへ保存し，同じ状態へ復元する', () => {
    const state: SearchFilterState = {
      ...createEmptySearchFilterState(),
      query: 'Web アプリ',
      categories: ['development'],
      difficulties: ['beginner', 'intermediate'],
      surfaces: ['app'],
      outputs: ['ソースコード'],
      freshnesses: ['current', 'unknown'],
    }

    const serialized = serializeSearchFilterState(state)
    expect(parseSearchFilterState(serialized, options)).toEqual(state)
  })
})
