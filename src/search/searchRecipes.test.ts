import { describe, expect, it } from 'vitest'
import type { CodexRecipe, SynonymGroup } from '../types/recipe'
import {
  normalizeSearchText,
  searchRecipeResults,
  searchRecipes,
  splitSearchQuery,
  suggestRecipes,
} from './searchRecipes'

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

  it('NFKC，大小文字，記号，連続空白を検索用に正規化する', () => {
    expect(normalizeSearchText('  ＲＯＳ＿２---ＴＥＳＴ  ')).toBe('ros 2 test')
    expect(splitSearchQuery('　ＲＥＡＤＭＥ　 作成　')).toEqual([
      'readme',
      '作成',
    ])
  })

  it('文字列以外の不正な入力を空文字として安全に扱う', () => {
    expect(splitSearchQuery(null)).toEqual([])
    expect(splitSearchQuery({ query: 'README' })).toEqual([])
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

  it('全角と半角を区別しない', () => {
    const recipe = makeRecipe('readme', { title: 'READMEを作成する' })

    expect(searchRecipes([recipe], 'ＲＥＡＤＭＥ')).toEqual([recipe])
  })

  it('空白の有無による代表的な表記揺れへ対応する', () => {
    const recipe = makeRecipe('ros', { keywords: ['ROS 2'] })

    expect(searchRecipes([recipe], 'ROS2')).toEqual([recipe])
    expect(searchRecipes([{ ...recipe, keywords: ['ROS2'] }], 'ROS 2')).toEqual([
      { ...recipe, keywords: ['ROS2'] },
    ])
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

  it('指定されたフィールド重みで基本手順と実例を含めて並べる', () => {
    const exampleMatch = makeRecipe('example', {
      examples: [{
        id: 'example-1',
        kind: 'general',
        title: '一般例',
        summary: 'データ変換を行う',
        scenario: 'CSVを扱う',
        expectedResult: '集計結果が得られる',
        verifiedAt: null,
      }],
    })
    const stepMatch = makeRecipe('step', {
      steps: [{
        id: 'step-1',
        title: 'データ変換',
        description: '形式を変換します．',
        commands: [],
      }],
    })
    const summaryMatch = makeRecipe('summary', { summary: 'データ変換の概要' })
    const keywordMatch = makeRecipe('keyword', { keywords: ['データ変換'] })
    const titleMatch = makeRecipe('title', { title: 'データ変換を行う' })

    const results = searchRecipeResults(
      [exampleMatch, stepMatch, summaryMatch, keywordMatch, titleMatch],
      'データ変換',
    )

    expect(results.map(({ recipe }) => recipe)).toEqual([
      titleMatch,
      keywordMatch,
      summaryMatch,
      stepMatch,
      exampleMatch,
    ])
    expect(results.map(({ matches }) => matches[0]?.field)).toEqual([
      'title',
      'keywords',
      'summary',
      'steps',
      'examples',
    ])
  })

  it('前方一致を部分一致より優先する', () => {
    const partialMatch = makeRecipe('partial', { title: '便利なREADME作成' })
    const prefixMatch = makeRecipe('prefix', { title: 'READMEを作成する' })

    expect(searchRecipes([partialMatch, prefixMatch], 'README')).toEqual([
      prefixMatch,
      partialMatch,
    ])
  })

  it('軽微な誤字をあいまい一致として扱い，一致理由を返す', () => {
    const recipe = makeRecipe('readme', {
      title: '文書を作成する',
      keywords: ['README'],
    })
    const [result] = searchRecipeResults([recipe], 'READNE')

    expect(result?.recipe).toBe(recipe)
    expect(result?.matches[0]).toMatchObject({
      field: 'keywords',
      kind: 'fuzzy',
      distance: 1,
    })
  })

  it('共通類義語をrecipeのaliasesへ重複させずに検索できる', () => {
    const recipe = makeRecipe('debug', { keywords: ['バグ修正'] })
    const synonymGroups: SynonymGroup[] = [
      { id: 'bug', terms: ['バグ', '不具合', 'エラー'] },
    ]
    const [result] = searchRecipeResults([recipe], '不具合', synonymGroups)

    expect(result?.recipe).toBe(recipe)
    expect(result?.matches[0]?.viaSynonym).toBe(true)
  })

  it('一致しない語がある場合は結果から除外する', () => {
    const recipe = makeRecipe('debug', {
      title: 'バグを修正する',
      keywords: ['テスト'],
    })

    expect(searchRecipes([recipe], 'バグ 未登録語')).toEqual([])
  })

  it('検索結果がない場合は，一部の語が近い候補を最大5件返す', () => {
    const recipeList = [
      makeRecipe('readme', { title: 'READMEを作成する' }),
      ...Array.from({ length: 6 }, (_, index) =>
        makeRecipe(`other-${index}`, { title: `別の項目${index}` }),
      ),
    ]

    expect(searchRecipes(recipeList, 'README 未知語')).toEqual([])
    const suggestions = suggestRecipes(recipeList, 'README 未知語')
    expect(suggestions[0]?.recipe.id).toBe('readme')
    expect(suggestions.length).toBeLessThanOrEqual(5)
  })

  it('まったく近くない入力では候補を返さない', () => {
    const recipe = makeRecipe('readme', { title: 'READMEを作成する' })

    expect(searchRecipes([recipe], 'zzzzzzzz')).toEqual([])
    expect(suggestRecipes([recipe], 'zzzzzzzz')).toEqual([])
  })

  it('不正な入力では例外にせず全件を返す', () => {
    const recipeList = [makeRecipe('first'), makeRecipe('second')]

    expect(searchRecipes(recipeList, undefined)).toEqual(recipeList)
  })
})
