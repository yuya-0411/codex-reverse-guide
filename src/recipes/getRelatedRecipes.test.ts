import { describe, expect, it } from 'vitest'
import type { CodexRecipe } from '../types/recipe'
import { getRelatedRecipes } from './getRelatedRecipes'

function makeRecipe(
  id: string,
  category: string,
  keywords: string[] = [],
): CodexRecipe {
  return {
    id,
    title: id,
    summary: `${id}の概要`,
    category,
    keywords,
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
  }
}

describe('getRelatedRecipes', () => {
  it('同一項目を除外し，共通キーワードとカテゴリで順位付けする', () => {
    const currentRecipe = makeRecipe('current', 'development', ['Vite'])
    const sameCategory = makeRecipe('same-category', 'development')
    const sharedKeyword = makeRecipe('shared-keyword', 'deployment', ['vite'])
    const unrelated = makeRecipe('unrelated', 'documentation', ['README'])

    expect(
      getRelatedRecipes(currentRecipe, [
        currentRecipe,
        sharedKeyword,
        unrelated,
        sameCategory,
      ]),
    ).toEqual([sameCategory, sharedKeyword])
  })

  it('指定件数に制限する', () => {
    const currentRecipe = makeRecipe('current', 'development')
    const first = makeRecipe('first', 'development')
    const second = makeRecipe('second', 'development')

    expect(getRelatedRecipes(currentRecipe, [currentRecipe, first, second], 1)).toEqual([
      first,
    ])
  })
})
