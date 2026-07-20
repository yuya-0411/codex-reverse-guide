import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import {
  createFreshnessReportData,
  createMarkdownReport,
  projectRoot,
} from './freshness-report-data.mjs'

const outputDirectory = path.join(projectRoot, '.freshness-reports')
const report = await createFreshnessReportData()

await mkdir(outputDirectory, { recursive: true })
await Promise.all([
  writeFile(
    path.join(outputDirectory, 'content-freshness.md'),
    createMarkdownReport(report),
    'utf8',
  ),
  writeFile(
    path.join(outputDirectory, 'content-freshness.json'),
    `${JSON.stringify(report, null, 2)}\n`,
    'utf8',
  ),
])

console.log(`鮮度レポートを生成しました：${outputDirectory}`)
