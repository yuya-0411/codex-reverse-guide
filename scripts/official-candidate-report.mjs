export function createOfficialCandidateReport(candidates, state, now = new Date().toISOString()) {
  const count = (predicate) => candidates.filter(predicate).length
  const newItems = candidates.filter((item) => item.status === 'new')
  const changedItems = candidates.filter((item) => item.status === 'source-changed')
  const duplicateItems = candidates.filter((item) => item.matchedRecipeIds.length > 0)
  const summary = {
    executedAt: now,
    fetchedPageCount: candidates.length,
    newCandidateCount: newItems.length,
    changedCandidateCount: changedItems.length,
    duplicateCandidateCount: duplicateItems.length,
    codexCandidateCount: count((item) => ['codex', 'codex-and-chatgpt'].includes(item.productScope)),
    chatgptCandidateCount: count((item) => ['chatgpt', 'codex-and-chatgpt'].includes(item.productScope)),
    unknownProductCandidateCount: count((item) => item.productScope === 'unknown'),
    fetchFailures: state.lastFailures ?? [],
    parseWarnings: state.lastParseWarnings ?? [],
    newCandidates: newItems.map(({ id, officialTitle, canonicalUrl }) => ({ id, officialTitle, canonicalUrl })),
    changedCandidates: changedItems.map(({ id, officialTitle, canonicalUrl }) => ({ id, officialTitle, canonicalUrl })),
  }
  const list = (items) => items.length === 0 ? '- なし' : items.map((item) => `- ${item.officialTitle}（${item.id}）：${item.canonicalUrl}`).join('\n')
  const failureList = summary.fetchFailures.length === 0 ? '- なし' : summary.fetchFailures.map((item) => `- ${item.url}：${item.reason}`).join('\n')
  const warningList = summary.parseWarnings.length === 0 ? '- なし' : summary.parseWarnings.map((item) => `- ${item}`).join('\n')
  const markdown = `# OpenAI公式候補レポート\n\n実行日時：${now}\n\n- 取得済み候補：${summary.fetchedPageCount}件\n- 新規候補：${summary.newCandidateCount}件\n- 更新候補：${summary.changedCandidateCount}件\n- 重複候補：${summary.duplicateCandidateCount}件\n- Codex対象：${summary.codexCandidateCount}件\n- ChatGPT対象：${summary.chatgptCandidateCount}件\n- 対象不明：${summary.unknownProductCandidateCount}件\n\n## 取得失敗URL\n\n${failureList}\n\n## 解析警告URL\n\n${warningList}\n\n## 新規候補\n\n${list(summary.newCandidates)}\n\n## 更新候補\n\n${list(summary.changedCandidates)}\n`
  return { summary, markdown }
}
