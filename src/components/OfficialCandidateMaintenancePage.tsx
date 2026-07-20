import { useMemo, useState } from 'react'
import { copyText } from '../browser/copyText'
import { downloadTextFile } from '../browser/downloadTextFile'
import type { OfficialCandidate, OfficialSource } from '../official-sync/officialContent.mjs'

const productLabels = {
  codex: 'Codex',
  chatgpt: 'ChatGPT',
  'codex-and-chatgpt': 'Codex・ChatGPT',
  unknown: '対象不明',
} as const

const statusLabels = {
  new: '新規',
  'review-required': '要レビュー',
  approved: '承認済み',
  merged: '反映済み',
  ignored: '無視',
  'source-changed': '出典更新',
  'source-removed': '出典から消失',
} as const

function csvCell(value: unknown) {
  const text = String(value ?? '')
  const safeText = /^[=+\-@]/u.test(text.trimStart()) ? `'${text}` : text
  return `"${safeText.replaceAll('"', '""')}"`
}

function toCsv(candidates: OfficialCandidate[]) {
  const header = ['id', 'officialTitle', 'sourceId', 'sourceKind', 'productScope', 'status', 'discoveredAt', 'lastSeenAt', 'matchedRecipeIds', 'canonicalUrl']
  return `\uFEFF${header.join(',')}\n${candidates.map((item) => [item.id, item.officialTitle, item.sourceId, item.sourceKind, item.productScope, item.status, item.discoveredAt, item.lastSeenAt, item.matchedRecipeIds.join('|'), item.canonicalUrl].map(csvCell).join(',')).join('\n')}\n`
}

export function OfficialCandidateMaintenancePage({
  candidateList,
  sourceList,
}: {
  candidateList: OfficialCandidate[]
  sourceList: OfficialSource[]
}) {
  const [status, setStatus] = useState('')
  const [product, setProduct] = useState('')
  const [sourceId, setSourceId] = useState('')
  const [duplicatesOnly, setDuplicatesOnly] = useState(false)
  const [codexOnly, setCodexOnly] = useState(false)
  const [notice, setNotice] = useState('')
  const candidates = useMemo(() => candidateList
    .filter((item) => !status || item.status === status)
    .filter((item) => !product || item.productScope === product)
    .filter((item) => !sourceId || item.sourceId === sourceId)
    .filter((item) => !duplicatesOnly || item.matchedRecipeIds.length > 0)
    .filter((item) => !codexOnly || ['codex', 'codex-and-chatgpt'].includes(item.productScope))
    .sort((left, right) => right.discoveredAt.localeCompare(left.discoveredAt)),
  [candidateList, codexOnly, duplicatesOnly, product, sourceId, status])

  const downloadDecision = (candidate: OfficialCandidate, nextStatus: 'approved' | 'ignored') => {
    const decision = { candidateId: candidate.id, status: nextStatus, reviewNotes: '', reviewedAt: new Date().toISOString(), sourceContentHash: candidate.contentHash }
    downloadTextFile(`${JSON.stringify(decision, null, 2)}\n`, `${candidate.id}-${nextStatus}.json`, 'application/json')
    setNotice(`${statusLabels[nextStatus]}のレビュー判断JSONを保存しました．リポジトリのデータは変更していません．`)
  }

  return (
    <main id="main-content" className="maintenance-page" tabIndex={-1}>
      <div className="container maintenance-container">
        <nav className="detail-actions" aria-label="ページ内ナビゲーション">
          <a href="#/">← 一覧へ戻る</a>
          <a href="#/maintenance/sources">出典の鮮度管理</a>
        </nav>
        <header className="maintenance-heading">
          <p className="eyebrow">人間によるレビュー専用</p>
          <h1>OpenAI公式候補の管理</h1>
          <p>公式ページから収集した短いメタデータを確認します．ここでの操作は公開用recipeを直接変更しません．</p>
        </header>

        <section className="maintenance-summary" aria-labelledby="candidate-summary-title">
          <h2 id="candidate-summary-title">同期対象</h2>
          <p>{sourceList.filter((item) => item.enabled).length}件の取得元，候補{candidateList.length}件，表示{candidates.length}件です．</p>
        </section>

        <section className="candidate-controls" aria-labelledby="candidate-filter-title">
          <h2 id="candidate-filter-title">絞り込みと出力</h2>
          <div className="candidate-filter-grid">
            <label>状態<select value={status} onChange={(event) => setStatus(event.target.value)}><option value="">すべて</option>{Object.entries(statusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
            <label>対象製品<select value={product} onChange={(event) => setProduct(event.target.value)}><option value="">すべて</option>{Object.entries(productLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
            <label>情報源<select value={sourceId} onChange={(event) => setSourceId(event.target.value)}><option value="">すべて</option>{sourceList.map((source) => <option key={source.id} value={source.id}>{source.name}</option>)}</select></label>
          </div>
          <div className="candidate-checks">
            <label><input type="checkbox" checked={duplicatesOnly} onChange={(event) => setDuplicatesOnly(event.target.checked)} />既存recipeとの重複候補だけ</label>
            <label><input type="checkbox" checked={codexOnly} onChange={(event) => setCodexOnly(event.target.checked)} />Codex対象だけ</label>
          </div>
          <div className="output-actions">
            <button type="button" onClick={() => downloadTextFile(toCsv(candidates), 'official-candidates.csv', 'text/csv')}>表示結果をCSV保存</button>
            <button type="button" onClick={() => downloadTextFile(`${JSON.stringify(candidates, null, 2)}\n`, 'official-candidates.json', 'application/json')}>表示結果をJSON保存</button>
          </div>
          {notice && <p className="copy-status" role="status">{notice}</p>}
        </section>

        <section aria-labelledby="candidate-list-title">
          <h2 id="candidate-list-title">候補一覧</h2>
          {candidates.length === 0 ? <div className="empty-state"><h3>表示できる候補がありません</h3><p>同期を実行するか，絞り込み条件を解除してください．</p></div> : (
            <div className="candidate-list">
              {candidates.map((candidate) => (
                <article key={candidate.id} className="candidate-card">
                  <div className="candidate-card-heading"><div><p className="eyebrow">{candidate.sourceKind}</p><h3>{candidate.officialTitle}</h3></div><span className="status-badge">{statusLabels[candidate.status]}</span></div>
                  <p>{candidate.officialSummary || '概要は抽出できませんでした．'}</p>
                  <dl className="candidate-meta">
                    <div><dt>対象製品</dt><dd>{productLabels[candidate.productScope]}</dd></div>
                    <div><dt>カテゴリ</dt><dd>{candidate.categories.join('，') || '未抽出'}</dd></div>
                    <div><dt>難易度／所要時間</dt><dd>{candidate.difficulty ?? '未抽出'}／{candidate.timeHorizon ?? '未抽出'}</dd></div>
                    <div><dt>発見日／最終確認</dt><dd>{candidate.discoveredAt.slice(0, 10)}／{candidate.lastSeenAt.slice(0, 10)}</dd></div>
                    <div><dt>既存recipe</dt><dd>{candidate.matchedRecipeIds.join('，') || '一致なし'}</dd></div>
                    <div><dt>補助項目</dt><dd>Best for：{candidate.hasBestFor ? 'あり' : 'なし'}，Starter prompt：{candidate.hasStarterPrompt ? 'あり' : 'なし'}</dd></div>
                  </dl>
                  <p className="candidate-reason">一致理由：{candidate.matchReason}</p>
                  <div className="candidate-actions">
                    <a href={candidate.canonicalUrl} target="_blank" rel="noopener noreferrer">公式ページを開く</a>
                    <button type="button" onClick={() => void copyText(`npm run promote:candidate -- --id ${candidate.id}`).then(() => setNotice('ひな型生成コマンドをコピーしました．'))}>ひな型生成コマンドをコピー</button>
                    <button type="button" onClick={() => downloadDecision(candidate, 'approved')}>承認判断JSON</button>
                    <button type="button" onClick={() => downloadDecision(candidate, 'ignored')}>無視判断JSON</button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  )
}
