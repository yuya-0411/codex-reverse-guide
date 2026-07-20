import { mkdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const idIndex = process.argv.indexOf('--id')
const candidateId = idIndex >= 0 ? process.argv[idIndex + 1] : null
if (!candidateId || !/^[a-z0-9-]+$/u.test(candidateId)) throw new Error('--id <candidate-id>を指定してください．')
const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const candidates = JSON.parse(await readFile(path.join(projectRoot, 'src', 'data', 'official-candidates.json'), 'utf8'))
const candidate = candidates.find((item) => item.id === candidateId)
if (!candidate) throw new Error(`候補が見つかりません：${candidateId}`)

const draft = {
  id: `todo-${candidate.id.replace(/^official-/u, '')}`,
  title: `【未確認】${candidate.officialTitle}`,
  summary: '【未確認】公式ページの短い概要を参考に，人間が日本語で要約してください．',
  category: candidate.categories[0] ?? 'TODO',
  keywords: [],
  aliases: [],
  surfaces: candidate.productScope === 'codex' ? ['TODO'] : [],
  difficulty: candidate.difficulty ?? 'TODO',
  riskLevel: 'TODO',
  status: 'official',
  prerequisites: [],
  inputs: [],
  outputs: [],
  steps: [],
  cautions: [],
  samplePrompts: [],
  examples: [],
  sources: [{
    id: `${candidate.id}-source`,
    title: candidate.officialTitle,
    publisher: 'OpenAI',
    kind: 'official',
    sourceType: 'official',
    relatedSurfaces: [],
    verificationStatus: 'verified',
    url: candidate.canonicalUrl,
    lastCheckedAt: candidate.lastSeenAt.slice(0, 10),
    note: '候補収集から生成したひな型．内容は公開前に人間が再確認すること．',
  }],
  lastVerifiedAt: candidate.lastSeenAt.slice(0, 10),
  officialTitle: candidate.officialTitle,
  productScope: candidate.productScope,
  todo: ['日本語タイトルと概要を確認する', 'カテゴリとCodex環境を確認する', '手順，注意事項，実例を人間が作成する', '公式ページ本文と整合することを再確認する'],
}
const outputDirectory = path.join(projectRoot, 'review', 'recipe-drafts')
await mkdir(outputDirectory, { recursive: true })
const outputPath = path.join(outputDirectory, `${candidate.id}.json`)
await writeFile(outputPath, `${JSON.stringify(draft, null, 2)}\n`, { encoding: 'utf8', flag: 'wx' })
console.log(`レビュー用recipeひな型を生成しました：${path.relative(projectRoot, outputPath)}`)
