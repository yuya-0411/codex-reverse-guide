import { mkdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createOfficialCandidateReport } from './official-candidate-report.mjs'

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const readData = async (name) => JSON.parse(await readFile(path.join(projectRoot, 'src', 'data', name), 'utf8'))
const [candidates, state] = await Promise.all([readData('official-candidates.json'), readData('source-sync-state.json')])
const report = createOfficialCandidateReport(candidates, state)
const reportsDirectory = path.join(projectRoot, 'reports')
await mkdir(reportsDirectory, { recursive: true })
await Promise.all([
  writeFile(path.join(reportsDirectory, 'official-candidates.md'), report.markdown, 'utf8'),
  writeFile(path.join(reportsDirectory, 'official-candidates.json'), `${JSON.stringify(report.summary, null, 2)}\n`, 'utf8'),
])
console.log(`公式候補レポートを生成しました：候補${report.summary.fetchedPageCount}件，新規${report.summary.newCandidateCount}件，更新${report.summary.changedCandidateCount}件．`)
