import { mkdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { mergeSyncCandidates } from '../src/official-sync/officialContent.mjs'
import { syncOfficialSources } from '../src/official-sync/syncRuntime.mjs'
import { persistSyncWrites } from '../src/official-sync/persistence.mjs'

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const dataDirectory = path.join(projectRoot, 'src', 'data')
const reportsDirectory = path.join(projectRoot, 'reports')
const dryRun = process.argv.includes('--dry-run')

const readJson = async (name) => JSON.parse(await readFile(path.join(dataDirectory, name), 'utf8'))
const [sources, recipes, previousCandidates, ignoredCandidates, previousState] = await Promise.all([
  readJson('official-sources.json'),
  readJson('recipes.json'),
  readJson('official-candidates.json'),
  readJson('ignored-candidates.json'),
  readJson('source-sync-state.json'),
])

const now = new Date().toISOString()
const result = await syncOfficialSources(sources, recipes, { now })
const ignoredIds = new Set(ignoredCandidates.map((item) => item.id))
let merged
if (result.failures.length > 0) {
  const foundIds = new Set(result.candidates.map((item) => item.id))
  merged = {
    candidates: [
      ...result.candidates,
      ...previousCandidates.filter((item) => !foundIds.has(item.id)),
    ],
    missingCounts: previousState.missingCounts,
  }
} else {
  merged = mergeSyncCandidates(
    previousCandidates,
    result.candidates,
    ignoredIds,
    now.slice(0, 10),
    previousState.removedAfterConsecutiveMisses,
    previousState.missingCounts,
  )
}

const state = {
  ...previousState,
  lastRunAt: now,
  lastSuccessfulRunAt: result.failures.length === 0 ? now : previousState.lastSuccessfulRunAt,
  missingCounts: merged.missingCounts,
  lastFailures: result.failures,
  lastParseWarnings: result.parseWarnings,
}

const summary = {
  executedAt: now,
  dryRun,
  fetchedPageCount: result.fetchedPageCount,
  candidateCount: result.candidates.length,
  storedCandidateCount: merged.candidates.length,
  failureCount: result.failures.length,
  parseWarningCount: result.parseWarnings.length,
  truncated: result.truncated,
  failures: result.failures,
  parseWarnings: result.parseWarnings,
  fieldCoverage: {
    officialTitle: result.candidates.filter((item) => item.officialTitle).length,
    officialSummary: result.candidates.filter((item) => item.officialSummary).length,
    categories: result.candidates.filter((item) => item.categories.length > 0).length,
    taskTypes: result.candidates.filter((item) => item.taskTypes.length > 0).length,
    difficulty: result.candidates.filter((item) => item.difficulty).length,
    timeHorizon: result.candidates.filter((item) => item.timeHorizon).length,
    productScopeKnown: result.candidates.filter((item) => item.productScope !== 'unknown').length,
    relatedLinks: result.candidates.filter((item) => item.relatedLinks.length > 0).length,
    canonicalUrl: result.candidates.filter((item) => item.canonicalUrl).length,
    bestForPresent: result.candidates.filter((item) => item.hasBestFor).length,
    starterPromptPresent: result.candidates.filter((item) => item.hasStarterPrompt).length,
  },
}

await persistSyncWrites(dryRun, [
  { filePath: path.join(dataDirectory, 'official-candidates.json'), content: `${JSON.stringify(merged.candidates, null, 2)}\n` },
  { filePath: path.join(dataDirectory, 'source-sync-state.json'), content: `${JSON.stringify(state, null, 2)}\n` },
  { filePath: path.join(dataDirectory, 'official-sources.json'), content: `${JSON.stringify(sources.map((source) => source.enabled ? { ...source, lastSyncedAt: now } : source), null, 2)}\n` },
], writeFile)

await mkdir(reportsDirectory, { recursive: true })
if (!dryRun) await writeFile(path.join(reportsDirectory, 'official-sync-result.json'), `${JSON.stringify(summary, null, 2)}\n`, 'utf8')

console.log(`公式候補同期${dryRun ? '（dry-run）' : ''}：取得${summary.fetchedPageCount}ページ，候補${summary.candidateCount}件，取得失敗${summary.failureCount}件，解析警告${summary.parseWarningCount}件．`)
console.log(`抽出件数：タイトル${summary.fieldCoverage.officialTitle}，概要${summary.fieldCoverage.officialSummary}，カテゴリ${summary.fieldCoverage.categories}，タスク種別${summary.fieldCoverage.taskTypes}，難易度${summary.fieldCoverage.difficulty}，所要時間${summary.fieldCoverage.timeHorizon}，対象製品${summary.fieldCoverage.productScopeKnown}，関連リンク${summary.fieldCoverage.relatedLinks}，canonical${summary.fieldCoverage.canonicalUrl}．`)
console.log(`存在確認：Best for ${summary.fieldCoverage.bestForPresent}件，Starter prompt ${summary.fieldCoverage.starterPromptPresent}件．`)
if (dryRun) console.log('dry-runのため，データファイルとレポートは変更していません．')
result.failures.forEach((item) => console.warn(`取得警告：${item.url}：${item.reason}`))
result.parseWarnings.forEach((item) => console.warn(`解析警告：${item}`))
if (result.truncated) console.warn('取得上限に達したため，未処理URLがあります．')
