import { describe, expect, it, vi } from 'vitest'
import { persistSyncWrites } from './persistence.mjs'

describe('persistSyncWrites', () => {
  it('dry-runではファイルを書き込まない', async () => {
    const writer = vi.fn().mockResolvedValue(undefined)
    expect(await persistSyncWrites(true, [{ filePath: 'candidate.json', content: 'changed' }], writer)).toBe(0)
    expect(writer).not.toHaveBeenCalled()
  })

  it('通常実行では指定したファイルだけを書き込む', async () => {
    const writer = vi.fn().mockResolvedValue(undefined)
    expect(await persistSyncWrites(false, [{ filePath: 'candidate.json', content: 'changed' }], writer)).toBe(1)
    expect(writer).toHaveBeenCalledWith('candidate.json', 'changed', 'utf8')
  })
})
