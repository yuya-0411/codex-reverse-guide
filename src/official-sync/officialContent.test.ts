import { describe, expect, it, vi } from 'vitest'
import type { CodexRecipe } from '../types/recipe'
import indexHtml from './fixtures/use-case-index.html?raw'
import detailHtml from './fixtures/use-case-detail.html?raw'
import {
  createContentHash,
  extractOfficialLinks,
  extractOfficialMetadata,
  isOfficialAllowedUrl,
  matchCandidateToRecipes,
  mergeSyncCandidates,
  normalizeOfficialUrl,
  type OfficialCandidate,
  type OfficialSource,
} from './officialContent.mjs'
import { fetchOfficialPage, syncOfficialSources } from './syncRuntime.mjs'

const source: OfficialSource = {
  id: 'test-source', name: 'Test', entryUrl: 'https://developers.openai.com/codex/use-cases', sourceKind: 'use-case-index', publisher: 'OpenAI', allowedHosts: ['developers.openai.com', 'learn.chatgpt.com'], enabled: true, crawlDepth: 1, includePatterns: ['https://developers.openai.com/codex/use-cases*', 'https://learn.chatgpt.com/use-cases*', 'https://learn.chatgpt.com/codex/*'], excludePatterns: [], lastSyncedAt: null, note: 'test',
}

const candidate = (overrides: Partial<OfficialCandidate> = {}): OfficialCandidate => ({
  id: 'official-test', sourceId: 'test-source', sourceUrl: 'https://developers.openai.com/codex/use-cases/test', canonicalUrl: 'https://developers.openai.com/codex/use-cases/test', sourceKind: 'use-case-detail', officialTitle: 'Understand large codebases', officialSummary: 'summary', categories: [], taskTypes: [], difficulty: null, timeHorizon: null, productScope: 'codex', relatedLinks: [], hasBestFor: false, hasStarterPrompt: false, discoveredAt: '2026-07-20T00:00:00.000Z', lastSeenAt: '2026-07-20T00:00:00.000Z', sourceLastModified: null, contentHash: 'hash-a', status: 'new', matchedRecipeIds: [], matchReason: '', reviewNotes: '', ...overrides,
})

describe('official content extraction', () => {
  it('一覧リンクを許可範囲内で重複除去する', () => {
    expect(extractOfficialLinks(indexHtml, source.entryUrl, source)).toEqual(['https://developers.openai.com/codex/use-cases/understand-codebases'])
  })

  it('個別ページの短いメタデータとcanonicalを抽出する', () => {
    const result = extractOfficialMetadata(detailHtml, 'https://developers.openai.com/codex/use-cases/understand-codebases?x=1', 'use-case-detail', source)
    expect(result).toMatchObject({ officialTitle: 'Understand large codebases', officialSummary: 'Trace request flows and find the right files fast.', difficulty: 'Intermediate', timeHorizon: '30 minutes', canonicalUrl: 'https://developers.openai.com/codex/use-cases/understand-codebases', productScope: 'codex', hasBestFor: true, hasStarterPrompt: true })
  })

  it('概要欠落は許容し，タイトル欠落はページ単位の解析失敗にする', () => {
    expect(extractOfficialMetadata('<h1>Codex page</h1>', source.entryUrl, 'documentation', source).officialSummary).toBe('')
    expect(() => extractOfficialMetadata('<p>no title</p>', source.entryUrl, 'documentation', source)).toThrow('タイトル')
  })

  it('URLを正規化し，公式ホストとOpenAI GitHubだけを許可する', () => {
    expect(normalizeOfficialUrl('https://developers.openai.com/codex/?b=2&a=1#x')).toBe('https://developers.openai.com/codex?a=1&b=2')
    expect(isOfficialAllowedUrl('https://learn.chatgpt.com/test')).toBe(true)
    expect(isOfficialAllowedUrl('https://github.com/openai/codex')).toBe(true)
    expect(isOfficialAllowedUrl('https://github.com/actions/checkout')).toBe(false)
    expect(isOfficialAllowedUrl('notaurl')).toBe(false)
  })
})

describe('fetch policy', () => {
  it('許可されたdevelopersからlearnへのリダイレクトに追従する', async () => {
    const fetchImpl = vi.fn()
      .mockResolvedValueOnce(new Response(null, { status: 302, headers: { location: 'https://learn.chatgpt.com/codex/test' } }))
      .mockResolvedValueOnce(new Response('<h1>Codex</h1>', { status: 200, headers: { 'content-type': 'text/html' } }))
    const result = await fetchOfficialPage(source.entryUrl, source, { fetchImpl, maxAttempts: 1 })
    expect(result.url).toBe('https://learn.chatgpt.com/codex/test')
  })

  it('許可外リダイレクトと取得失敗を拒否する', async () => {
    const redirect = vi.fn().mockResolvedValue(new Response(null, { status: 302, headers: { location: 'https://example.com/' } }))
    await expect(fetchOfficialPage(source.entryUrl, source, { fetchImpl: redirect, maxAttempts: 1 })).rejects.toThrow('許可外URL')
    const failed = vi.fn().mockRejectedValue(new Error('offline'))
    await expect(fetchOfficialPage(source.entryUrl, source, { fetchImpl: failed, maxAttempts: 2 })).rejects.toThrow('2回試行')
  })

  it('タイムアウトを取得失敗として扱う', async () => {
    const fetchImpl = vi.fn((_url, init: RequestInit) => new Promise((_resolve, reject) => init.signal?.addEventListener('abort', () => reject(new Error('aborted')))))
    await expect(fetchOfficialPage(source.entryUrl, source, { fetchImpl, timeoutMs: 5, maxAttempts: 1 })).rejects.toThrow('取得に失敗')
  })

  it('一部ページの失敗や解析欠落でも同期全体を継続する', async () => {
    const fetchImpl = vi.fn(async (url: string) => {
      if (url === source.entryUrl) return new Response(indexHtml, { status: 200, headers: { 'content-type': 'text/html' } })
      return new Response('<p>missing title</p>', { status: 200, headers: { 'content-type': 'text/html' } })
    })
    const result = await syncOfficialSources([source], [], { fetchImpl, delayMs: 0, maxAttempts: 1 })
    expect(result.fetchedPageCount).toBe(2)
    expect(result.parseWarnings).toHaveLength(1)
    expect(result.candidates).toHaveLength(0)
  })
})

describe('candidate matching and updates', () => {
  const recipe = { id: 'understand-project', title: '既存プロジェクトを理解する', keywords: ['codebase'], aliases: ['Understand large codebases'], sources: [] } as unknown as CodexRecipe

  it('source URL／タイトル完全一致とprobable一致を区別する', () => {
    expect(matchCandidateToRecipes(candidate(), [recipe]).kind).toBe('probable')
    expect(matchCandidateToRecipes(candidate({ officialTitle: recipe.title }), [recipe]).kind).toBe('exact')
    const withSource = { ...recipe, sources: [{ url: candidate().canonicalUrl }] } as unknown as CodexRecipe
    expect(matchCandidateToRecipes(candidate(), [withSource]).kind).toBe('exact')
  })

  it('contentHashで内容変更を検出できる', () => {
    expect(createContentHash(candidate())).not.toBe(createContentHash(candidate({ officialSummary: 'changed' })))
    const merged = mergeSyncCandidates([candidate()], [candidate({ contentHash: 'hash-b' })], new Set(), '2026-07-21')
    expect(merged.candidates[0]?.status).toBe('source-changed')
  })

  it('1回の未出現では削除扱いにせず，連続閾値でsource-removedにする', () => {
    const first = mergeSyncCandidates([candidate()], [], new Set(), '2026-07-21', 2)
    expect(first.candidates[0]?.status).toBe('new')
    const second = mergeSyncCandidates(first.candidates, [], new Set(), '2026-07-22', 2, first.missingCounts)
    expect(second.candidates[0]?.status).toBe('source-removed')
  })

  it('ignoredを同期後も維持する', () => {
    const result = mergeSyncCandidates([candidate({ status: 'ignored' })], [candidate({ contentHash: 'hash-b' })], new Set(['official-test']), '2026-07-21')
    expect(result.candidates[0]?.status).toBe('ignored')
  })
})
