import { FRESHNESS_LABELS } from '../src/freshness/contentFreshness.mjs'
import { createFreshnessReportData } from './freshness-report-data.mjs'

const report = await createFreshnessReportData()

console.log(`鮮度確認日：${report.executedAt}`)
console.log(`全recipe：${report.totalRecipes}件`)
Object.entries(FRESHNESS_LABELS).forEach(([status, label]) => {
  console.log(`${status}（${label}）：${report.counts[status]}件`)
})
console.log(`OpenAI公式出典なし：${report.recipesWithoutOfficialSources.length}件`)
console.log(`最終確認日なし：${report.recipesWithMissingCheckedAt.length}件`)
