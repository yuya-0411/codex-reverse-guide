import { useMemo, useState } from 'react'
import { downloadTextFile } from '../browser/downloadTextFile'
import {
  FRESHNESS_LABELS,
  createFreshnessCsv,
  createMaintenanceRows,
  filterMaintenanceRows,
  type MaintenanceFilters,
} from '../freshness/contentFreshness.mjs'
import { getSourceSurfaceLabel } from '../presentation/recipeLabels'
import { createRecipeHash } from '../routing/hashRoute'
import type { CodexRecipe, FreshnessStatus } from '../types/recipe'

export function SourceMaintenancePage({
  recipeList,
}: {
  recipeList: readonly CodexRecipe[]
}) {
  const [filters, setFilters] = useState<MaintenanceFilters>({
    freshnessStatus: 'all',
    withoutOfficialOnly: false,
    unknownOnly: false,
  })
  const rows = useMemo(() => createMaintenanceRows(recipeList), [recipeList])
  const displayedRows = useMemo(
    () => filterMaintenanceRows(rows, filters),
    [filters, rows],
  )

  const downloadCsv = () => {
    downloadTextFile(
      `\uFEFF${createFreshnessCsv(displayedRows)}`,
      'codex-reverse-guide-source-freshness.csv',
      'text/csv',
    )
  }

  return (
    <main className="maintenance-page" id="main-content" tabIndex={-1}>
      <div className="container maintenance-container">
        <nav className="detail-actions" aria-label="管理ページの操作">
          <a href="#/">← 一覧へ戻る</a>
        </nav>
        <header className="maintenance-header">
          <p className="eyebrow">読み取り専用</p>
          <h1>情報源の鮮度管理</h1>
          <p>
            出典の確認状況を一覧化します．この画面からrecipeや記事本文は変更できません．
          </p>
        </header>

        <section className="maintenance-controls" aria-labelledby="maintenance-filter-title">
          <h2 id="maintenance-filter-title">表示条件</h2>
          <label>
            鮮度状態
            <select
              value={filters.freshnessStatus}
              onChange={(event) =>
                setFilters((current) => ({
                  ...current,
                  freshnessStatus: event.target.value as FreshnessStatus | 'all',
                }))
              }
            >
              <option value="all">すべて</option>
              {Object.entries(FRESHNESS_LABELS).map(([value, label]) => (
                <option value={value} key={value}>{label}</option>
              ))}
            </select>
          </label>
          <label className="maintenance-checkbox">
            <input
              type="checkbox"
              checked={filters.withoutOfficialOnly}
              onChange={(event) =>
                setFilters((current) => ({
                  ...current,
                  withoutOfficialOnly: event.target.checked,
                }))
              }
            />
            OpenAI公式出典がない項目だけ
          </label>
          <label className="maintenance-checkbox">
            <input
              type="checkbox"
              checked={filters.unknownOnly}
              onChange={(event) =>
                setFilters((current) => ({
                  ...current,
                  unknownOnly: event.target.checked,
                }))
              }
            />
            確認日不明だけ
          </label>
          <button type="button" onClick={downloadCsv}>表示中の一覧をCSV保存</button>
        </section>

        <p className="maintenance-count" aria-live="polite">
          {displayedRows.length}件を，確認日が古い順に表示しています．
        </p>

        <div className="maintenance-table-wrapper">
          <table className="maintenance-table">
            <caption className="sr-only">逆引き項目ごとの情報源と鮮度</caption>
            <thead>
              <tr>
                <th scope="col">項目</th>
                <th scope="col">出典</th>
                <th scope="col">OpenAI公式</th>
                <th scope="col">最古確認日</th>
                <th scope="col">鮮度</th>
                <th scope="col">対象環境</th>
                <th scope="col">操作</th>
              </tr>
            </thead>
            <tbody>
              {displayedRows.map((row) => (
                <tr key={row.recipeId}>
                  <td data-label="項目"><strong>{row.recipeTitle}</strong><code>{row.recipeId}</code></td>
                  <td data-label="出典">{row.sourceCount}件</td>
                  <td data-label="OpenAI公式">{row.officialSourceCount > 0 ? `あり（${row.officialSourceCount}件）` : 'なし'}</td>
                  <td data-label="最古確認日">{row.oldestCheckedAt ?? '不明'}</td>
                  <td data-label="鮮度"><span className={`freshness-text freshness--${row.freshnessStatus}`}>{FRESHNESS_LABELS[row.freshnessStatus]}</span></td>
                  <td data-label="対象環境">{row.relatedSurfaces.length > 0 ? row.relatedSurfaces.map(getSourceSurfaceLabel).join('，') : '不明'}</td>
                  <td data-label="操作"><a href={createRecipeHash(row.recipeId)}>詳細を見る</a></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {displayedRows.length === 0 && <p className="empty-maintenance">条件に一致する項目はありません．</p>}
      </div>
    </main>
  )
}
