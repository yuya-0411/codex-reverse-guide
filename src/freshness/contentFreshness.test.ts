import { describe, expect, it } from 'vitest'
import type { CodexRecipe, Source, VerifiedSource } from '../types/recipe'
import {
  calculateRecipeFreshness,
  createFreshnessCsv,
  createMaintenanceRows,
  filterMaintenanceRows,
  isGitHubOfficialUrl,
  isOpenAIOfficialUrl,
  sortMaintenanceRowsByOldest,
  validateSourceRecords,
} from './contentFreshness.mjs'

const asOf = new Date('2026-07-20T00:00:00Z')

function dateDaysAgo(days: number): string {
  return new Date(asOf.getTime() - days * 86_400_000).toISOString().slice(0, 10)
}

function makeSource(id: string, lastCheckedAt: string): VerifiedSource {
  return {
    id,
    title: `出典${id}`,
    publisher: 'OpenAI',
    sourceType: 'official',
    relatedSurfaces: ['general'],
    kind: 'official',
    verificationStatus: 'verified',
    url: `https://developers.openai.com/codex/${id}`,
    lastCheckedAt,
    note: 'テスト用です．',
  }
}

function makeRecipe(id: string, sources: Source[]): CodexRecipe {
  return {
    id,
    title: `${id}の項目`,
    summary: '概要',
    category: 'development',
    keywords: ['テスト'],
    aliases: [],
    surfaces: ['app'],
    difficulty: 'beginner',
    riskLevel: 'low',
    status: 'general',
    prerequisites: [],
    inputs: [],
    outputs: [{ id: 'output', label: '成果物', description: '説明' }],
    steps: [{ id: 'step', title: '手順', description: '説明', commands: [] }],
    cautions: [],
    samplePrompts: [{ id: 'prompt', title: '例', prompt: '例', note: '注記' }],
    examples: [],
    sources,
    lastVerifiedAt: null,
  }
}

describe('calculateRecipeFreshness', () => {
  it.each([
    [89, 'current'],
    [90, 'check-soon'],
    [179, 'check-soon'],
    [180, 'stale'],
  ] as const)('%i日前を%sと判定する', (days, expected) => {
    const recipe = makeRecipe('boundary', [makeSource('source', dateDaysAgo(days))])
    expect(calculateRecipeFreshness(recipe, asOf).status).toBe(expected)
  })

  it('日付なし，不正日付，未来日をunknownにする', () => {
    const missing = {
      ...makeSource('missing', dateDaysAgo(1)),
      lastCheckedAt: null,
    } as unknown as Source
    const invalid = { ...makeSource('invalid', dateDaysAgo(1)), lastCheckedAt: '2026-02-30' }
    const future = makeSource('future', '2026-07-21')

    expect(calculateRecipeFreshness(makeRecipe('missing', [missing]), asOf).status).toBe('unknown')
    expect(calculateRecipeFreshness(makeRecipe('invalid', [invalid as Source]), asOf).status).toBe('unknown')
    expect(calculateRecipeFreshness(makeRecipe('future', [future]), asOf).status).toBe('unknown')
  })

  it('複数出典では最も古い確認日を基準にする', () => {
    const recipe = makeRecipe('multiple', [
      makeSource('recent', dateDaysAgo(10)),
      makeSource('old', dateDaysAgo(180)),
    ])
    expect(calculateRecipeFreshness(recipe, asOf)).toEqual({
      status: 'stale',
      oldestCheckedAt: dateDaysAgo(180),
      ageDays: 180,
    })
  })
})

describe('出典検証', () => {
  it('正常なURLと公式ドメインを受け入れる', () => {
    const result = validateSourceRecords([makeSource('valid', dateDaysAgo(1))], asOf)
    expect(result).toEqual({ errors: [], warnings: [] })
    expect(isOpenAIOfficialUrl('https://developers.openai.com/codex/')).toBe(true)
  })

  it('不正URL，重複URL，重複ID，不正sourceType，未来日を検出する', () => {
    const source = makeSource('duplicate', '2026-07-21')
    const duplicate = { ...source, sourceType: 'unsupported' }
    const result = validateSourceRecords(
      [source, duplicate as unknown as Source, { ...source, id: 'bad-url', url: 'not-a-url' }],
      asOf,
    )
    expect(result.errors.join('\n')).toMatch(/IDが重複/)
    expect(result.errors.join('\n')).toMatch(/URLが重複/)
    expect(result.errors.join('\n')).toMatch(/許可されていない/)
    expect(result.errors.join('\n')).toMatch(/有効なHTTPS URL/)
    expect(result.errors.join('\n')).toMatch(/未来日/)
  })

  it('OpenAI公式とGitHub公式を混同しない', () => {
    const githubActionsUrl = 'https://github.com/actions/checkout'
    expect(isGitHubOfficialUrl(githubActionsUrl)).toBe(true)
    expect(isOpenAIOfficialUrl(githubActionsUrl)).toBe(false)
    const source = { ...makeSource('github', dateDaysAgo(1)), url: githubActionsUrl }
    expect(validateSourceRecords([source], asOf).errors.join('\n')).toMatch(/OpenAI公式URL/)
  })
})

describe('管理一覧とCSV', () => {
  it('古い順に並べ，鮮度と公式出典の条件で絞り込む', () => {
    const rows = createMaintenanceRows([
      makeRecipe('current', [makeSource('current', dateDaysAgo(1))]),
      makeRecipe('stale', [makeSource('stale', dateDaysAgo(180))]),
    ], asOf)
    expect(sortMaintenanceRowsByOldest(rows).map((row) => row.recipeId)).toEqual([
      'stale',
      'current',
    ])
    expect(filterMaintenanceRows(rows, {
      freshnessStatus: 'stale',
      withoutOfficialOnly: false,
      unknownOnly: false,
    }).map((row) => row.recipeId)).toEqual(['stale'])
  })

  it('必要列を持つCSVを生成し，数式注入を無効化する', () => {
    const [row] = createMaintenanceRows([
      { ...makeRecipe('csv', [makeSource('csv', dateDaysAgo(1))]), title: '=危険' },
    ], asOf)
    const csv = createFreshnessCsv(row ? [row] : [])
    expect(csv).toContain('recipeId,recipeTitle,freshnessStatus')
    expect(csv).toContain("'=危険")
    expect(csv).toContain('officialSourceCount')
    expect(csv).toContain('sourceUrls')
  })
})
