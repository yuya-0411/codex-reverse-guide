import { describe, expect, it } from 'vitest'
import { createSearchIssueUrl } from './createSearchIssueUrl'

describe('createSearchIssueUrl', () => {
  it('検索語をGitHub Issueのタイトルと本文へ事前入力する', () => {
    const url = new URL(createSearchIssueUrl('  ROS2  導入  '))

    expect(url.origin).toBe('https://github.com')
    expect(url.pathname).toBe('/yuya-0411/codex-reverse-guide/issues/new')
    expect(url.searchParams.get('title')).toContain('ROS2 導入')
    expect(url.searchParams.get('body')).toContain('ROS2 導入')
    expect(url.searchParams.get('body')).toContain('自動送信されません')
  })

  it('不正な入力でも安全なURLを返す', () => {
    expect(() => createSearchIssueUrl(null)).not.toThrow()
    expect(new URL(createSearchIssueUrl(null)).searchParams.get('title')).toContain(
      '未入力',
    )
  })
})
