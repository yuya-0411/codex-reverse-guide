import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  FRESHNESS_LABELS,
  createMaintenanceRows,
  sortMaintenanceRowsByOldest,
} from '../src/freshness/contentFreshness.mjs'

export const projectRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '..',
)

export async function createFreshnessReportData(asOf = new Date()) {
  const recipes = JSON.parse(
    await readFile(path.join(projectRoot, 'src', 'data', 'recipes.json'), 'utf8'),
  )
  const rows = sortMaintenanceRowsByOldest(createMaintenanceRows(recipes, asOf))
  const executedAt = asOf.toISOString().slice(0, 10)
  const counts = Object.fromEntries(
    Object.keys(FRESHNESS_LABELS).map((status) => [
      status,
      rows.filter((row) => row.freshnessStatus === status).length,
    ]),
  )

  return {
    executedAt,
    totalRecipes: rows.length,
    counts,
    recipesWithoutOfficialSources: rows
      .filter((row) => row.officialSourceCount === 0)
      .map((row) => ({ recipeId: row.recipeId, recipeTitle: row.recipeTitle })),
    recipesWithMissingCheckedAt: rows
      .filter((row) => row.hasMissingCheckedAt)
      .map((row) => ({ recipeId: row.recipeId, recipeTitle: row.recipeTitle })),
    rows,
  }
}

export function createMarkdownReport(report) {
  const lines = [
    '# Codex逆引きナビ コンテンツ鮮度レポート',
    '',
    `- 実行日：${report.executedAt}`,
    `- 全recipe数：${report.totalRecipes}`,
    `- current：${report.counts.current}`,
    `- check-soon：${report.counts['check-soon']}`,
    `- stale：${report.counts.stale}`,
    `- unknown：${report.counts.unknown}`,
    '',
    '## OpenAI公式出典がないrecipe',
    '',
    ...(report.recipesWithoutOfficialSources.length > 0
      ? report.recipesWithoutOfficialSources.map(
          (recipe) => `- ${recipe.recipeId}：${recipe.recipeTitle}`,
        )
      : ['- 該当なし']),
    '',
    '## 最終確認日がないrecipe',
    '',
    ...(report.recipesWithMissingCheckedAt.length > 0
      ? report.recipesWithMissingCheckedAt.map(
          (recipe) => `- ${recipe.recipeId}：${recipe.recipeTitle}`,
        )
      : ['- 該当なし']),
    '',
    '## 古い順の一覧',
    '',
    '| recipe ID | 項目名 | 鮮度 | 最古確認日 | 出典数 | OpenAI公式出典数 |',
    '| --- | --- | --- | --- | ---: | ---: |',
    ...report.rows.map(
      (row) =>
        `| ${row.recipeId} | ${row.recipeTitle.replaceAll('|', '｜')} | ${row.freshnessStatus} | ${row.oldestCheckedAt ?? '不明'} | ${row.sourceCount} | ${row.officialSourceCount} |`,
    ),
    '',
    '> このレポートはデータの鮮度状態を判定するだけで，記事本文や出典を自動更新しません．',
    '',
  ]
  return lines.join('\n')
}
