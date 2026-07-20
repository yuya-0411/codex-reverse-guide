export async function persistSyncWrites(dryRun, writes, writeFileImpl) {
  if (dryRun) return 0
  await Promise.all(writes.map(({ filePath, content }) => writeFileImpl(filePath, content, 'utf8')))
  return writes.length
}
