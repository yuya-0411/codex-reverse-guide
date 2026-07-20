const ISSUE_BASE_URL =
  'https://github.com/yuya-0411/codex-reverse-guide/issues/new'
const MAX_ISSUE_QUERY_LENGTH = 200

function prepareIssueQuery(query: unknown): string {
  if (typeof query !== 'string') return ''
  return query.replace(/\s+/gu, ' ').trim().slice(0, MAX_ISSUE_QUERY_LENGTH)
}

export function createSearchIssueUrl(query: unknown): string {
  const preparedQuery = prepareIssueQuery(query)
  const displayedQuery = preparedQuery || '（未入力）'
  const parameters = new URLSearchParams({
    title: `検索語の追加要望：${displayedQuery}`,
    body: [
      '## 検索語',
      '',
      displayedQuery,
      '',
      '## 探していた内容',
      '',
      'ここへ，見つけたかった作業内容を記入してください．',
      '',
      '> この内容は自動送信されません．GitHub上で内容を確認し，必要な場合だけ投稿してください．',
    ].join('\n'),
  })

  return `${ISSUE_BASE_URL}?${parameters.toString()}`
}
