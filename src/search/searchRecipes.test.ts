import { describe, expect, it } from 'vitest'
import type { CodexRecipe } from '../types/recipe'
import { searchRecipes, splitSearchQuery } from './searchRecipes'

function makeRecipe(
  id: string,
  overrides: Partial<CodexRecipe> = {},
): CodexRecipe {
  return {
    id,
    title: `${id}のタイトル`,
    summary: `${id}の概要`,
    category: 'testing',
    keywords: [],
    aliases: [],
    surfaces: ['app'],
    difficulty: 'beginner',
    riskLevel: 'low',
    status: 'general',
    prerequisites: [],
    inputs: [],
    outputs: [],
    steps: [],
    cautions: [],
    samplePrompts: [],
    examples: [],
    sources: [],
    lastVerifiedAt: null,
    ...overrides,
  }
}

describe('splitSearchQuery', () => {
  it('前後の空白を除去し，複数の空白で語を分割する', () => {
    expect(splitSearchQuery('  バグ   修正  ')).toEqual(['バグ', '修正'])
  })
})

describe('searchRecipes', () => {
  it('空欄では全件を元の順番で返す', () => {
    const recipeList = [makeRecipe('first'), makeRecipe('second')]

    expect(searchRecipes(recipeList, '   ')).toEqual(recipeList)
  })

  it('日本語を部分一致で検索する', () => {
    const recipeList = [
      makeRecipe('debug', { title: 'バグを調査して修正する' }),
      makeRecipe('readme', { title: 'READMEを作成する' }),
    ]

    expect(searchRecipes(recipeList, '調査')).toEqual([recipeList[0]])
  })

  it('英字の大文字と小文字を区別しない', () => {
    const recipe = makeRecipe('readme', { keywords: ['README'] })

    expect(searchRecipes([recipe], 'readme')).toEqual([recipe])
  })

  it('複数語がすべて含まれる項目だけを返す', () => {
    const matchingRecipe = makeRecipe('matching', {
      title: 'Webアプリを作成する',
      aliases: ['Reactで開発する'],
    })
    const partialRecipe = makeRecipe('partial', {
      title: 'Webサイトを公開する',
    })

    expect(searchRecipes([matchingRecipe, partialRecipe], 'Web React')).toEqual([
      matchingRecipe,
    ])
  })

  it('タイトル，キーワード，別名，概要の順に一致を優先する', () => {
    const summaryMatch = makeRecipe('summary', { summary: '検索対象を含む概要' })
    const aliasMatch = makeRecipe('alias', { aliases: ['検索対象の別名'] })
    const keywordMatch = makeRecipe('keyword', { keywords: ['検索対象'] })
    const titleMatch = makeRecipe('title', { title: '検索対象のタイトル' })

    expect(
      searchRecipes(
        [summaryMatch, aliasMatch, keywordMatch, titleMatch],
        '検索対象',
      ),
    ).toEqual([titleMatch, keywordMatch, aliasMatch, summaryMatch])
  })

  it('一致しない語がある場合は結果から除外する', () => {
    const recipe = makeRecipe('debug', {
      title: 'バグを修正する',
      keywords: ['テスト'],
    })

    expect(searchRecipes([recipe], 'バグ 未登録語')).toEqual([])
  })
})
