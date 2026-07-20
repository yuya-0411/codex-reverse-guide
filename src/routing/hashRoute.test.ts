import { describe, expect, it } from 'vitest'
import {
  createGuideHash,
  createHomeHash,
  createRecipeHash,
  createSourceMaintenanceHash,
  parseHashRoute,
  createOfficialCandidateMaintenanceHash,
} from './hashRoute'

describe('parseHashRoute', () => {
  it.each(['', '#', '#/', '#/home'])('ホームのハッシュを判定する：%s', (hash) => {
    expect(parseHashRoute(hash)).toEqual({ page: 'home', search: '' })
  })

  it('ホーム画面の検索パラメータを取り出す', () => {
    expect(parseHashRoute('#/?q=README&difficulty=beginner')).toEqual({
      page: 'home',
      search: 'q=README&difficulty=beginner',
    })
  })

  it('逆引き項目IDを取り出す', () => {
    expect(parseHashRoute('#/recipes/create-readme')).toEqual({
      page: 'recipe',
      recipeId: 'create-readme',
    })
  })

  it('URLエンコードされたIDを復元する', () => {
    expect(parseHashRoute('#/recipes/example%20id')).toEqual({
      page: 'recipe',
      recipeId: 'example id',
    })
  })

  it('手順書作成画面と選択済み項目を判定する', () => {
    expect(parseHashRoute('#/guide')).toEqual({ page: 'guide', recipeId: null })
    expect(parseHashRoute('#/guide/create-readme')).toEqual({
      page: 'guide',
      recipeId: 'create-readme',
    })
  })

  it('出典鮮度管理画面を判定する', () => {
    expect(parseHashRoute('#/maintenance/sources')).toEqual({
      page: 'source-maintenance',
    })
    expect(createSourceMaintenanceHash()).toBe('#/maintenance/sources')
  })

  it('公式候補管理画面を判定する', () => {
    expect(parseHashRoute('#/maintenance/official-candidates')).toEqual({
      page: 'official-candidate-maintenance',
    })
    expect(createOfficialCandidateMaintenanceHash()).toBe('#/maintenance/official-candidates')
  })

  it.each(['#/unknown', '#/recipes/', '#/recipes/id/extra', '#/recipes/%E0%A4%A'])(
    '不正なハッシュを404相当として扱う：%s',
    (hash) => {
      expect(parseHashRoute(hash)).toEqual({ page: 'not-found' })
    },
  )
})

describe('createRecipeHash', () => {
  it('IDを安全にURLへ埋め込む', () => {
    expect(createRecipeHash('example id')).toBe('#/recipes/example%20id')
  })
})

describe('createGuideHash', () => {
  it('項目IDの有無に応じて手順書作成URLを生成する', () => {
    expect(createGuideHash()).toBe('#/guide')
    expect(createGuideHash('example id')).toBe('#/guide/example%20id')
  })
})

describe('createHomeHash', () => {
  it('検索パラメータの有無に応じてホームURLを生成する', () => {
    expect(createHomeHash()).toBe('#/')
    expect(createHomeHash('q=README')).toBe('#/?q=README')
  })
})
