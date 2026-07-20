import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import {
  FRESHNESS_LABELS,
  SOURCE_SURFACES,
  SOURCE_TYPES,
  calculateRecipeFreshness,
  isOpenAIOfficialSource,
  isOpenAIOfficialUrl,
  isValidDateString,
} from '../src/freshness/contentFreshness.mjs'
import {
  CANDIDATE_STATUSES,
  OFFICIAL_SOURCE_KINDS,
  PRODUCT_SCOPES,
  isOfficialAllowedUrl,
  isUrlInSourceScope,
} from '../src/official-sync/officialContent.mjs'

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const dataDirectory = path.join(projectRoot, 'src', 'data')
const errors = []
const warnings = []

const recipeStatuses = new Set([
  'official',
  'verified',
  'general',
  'concept',
  'experimental',
])
const difficulties = new Set(['beginner', 'intermediate', 'advanced'])
const riskLevels = new Set(['low', 'medium', 'high'])
const cautionLevels = new Set(['info', 'caution', 'warning'])
const exampleKinds = new Set(['verified', 'general', 'concept', 'experimental'])
const sourceKinds = new Set(['official', 'primary', 'secondary', 'unconfirmed'])
const sourceVerificationStatuses = new Set(['verified', 'unverified'])
const sourceTypes = new Set(SOURCE_TYPES)
const sourceSurfaces = new Set(SOURCE_SURFACES)
const idPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

async function readJson(fileName) {
  const filePath = path.join(dataDirectory, fileName)

  try {
    return JSON.parse(await readFile(filePath, 'utf8'))
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    errors.push(`${fileName}: JSONを読み込めません：${message}`)
    return []
  }
}

function isRecord(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function requireRecord(value, location) {
  if (!isRecord(value)) {
    errors.push(`${location}: オブジェクトが必要です．`)
    return false
  }

  return true
}

function requireString(record, key, location) {
  const value = record[key]

  if (typeof value !== 'string' || value.trim() === '') {
    errors.push(`${location}.${key}: 空でない文字列が必要です．`)
    return null
  }

  return value
}

function requireId(record, location) {
  const id = requireString(record, 'id', location)

  if (id !== null && !idPattern.test(id)) {
    errors.push(`${location}.id: 小文字英数字とハイフンで指定してください：${id}`)
  }

  return id
}

function requireBoolean(record, key, location) {
  if (typeof record[key] !== 'boolean') {
    errors.push(`${location}.${key}: boolean値が必要です．`)
  }
}

function requireStringArray(record, key, location, options = {}) {
  const { allowEmpty = true } = options
  const value = record[key]

  if (!Array.isArray(value)) {
    errors.push(`${location}.${key}: 配列が必要です．`)
    return []
  }

  if (!allowEmpty && value.length === 0) {
    errors.push(`${location}.${key}: 1件以上必要です．`)
  }

  value.forEach((item, index) => {
    if (typeof item !== 'string' || item.trim() === '') {
      errors.push(`${location}.${key}[${index}]: 空でない文字列が必要です．`)
    }
  })

  return value
}

function requireArray(record, key, location, options = {}) {
  const { allowEmpty = true } = options
  const value = record[key]

  if (!Array.isArray(value)) {
    errors.push(`${location}.${key}: 配列が必要です．`)
    return []
  }

  if (!allowEmpty && value.length === 0) {
    errors.push(`${location}.${key}: 1件以上必要です．`)
  }

  return value
}

function requireEnum(record, key, allowedValues, location) {
  const value = record[key]

  if (typeof value !== 'string' || !allowedValues.has(value)) {
    errors.push(
      `${location}.${key}: ${[...allowedValues].join('，')}のいずれかが必要です．`,
    )
    return null
  }

  return value
}

function validateDate(value, location, options = {}) {
  const { nullable = false } = options

  if (value === null && nullable) {
    return
  }

  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    errors.push(`${location}: YYYY-MM-DD形式の日付が必要です．`)
    return
  }

  const date = new Date(`${value}T00:00:00Z`)

  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
    errors.push(`${location}: 実在する日付が必要です：${value}`)
    return
  }

  const today = new Date()
  const todayLocal = Date.UTC(
    today.getFullYear(),
    today.getMonth(),
    today.getDate(),
  )

  if (date.getTime() > todayLocal) {
    errors.push(`${location}: 未来日は指定できません：${value}`)
  }
}

function detectDuplicateIds(items, location) {
  const seen = new Set()

  items.forEach((item, index) => {
    if (!isRecord(item) || typeof item.id !== 'string' || item.id.trim() === '') {
      return
    }

    if (seen.has(item.id)) {
      errors.push(`${location}[${index}].id: IDが重複しています：${item.id}`)
    }

    seen.add(item.id)
  })
}

function validateSimpleCollection(items, location, fields) {
  items.forEach((item, index) => {
    const itemLocation = `${location}[${index}]`

    if (!requireRecord(item, itemLocation)) {
      return
    }

    requireId(item, itemLocation)
    fields.forEach((field) => requireString(item, field, itemLocation))
  })

  detectDuplicateIds(items, location)
}

function validateExamples(examples, location) {
  examples.forEach((example, index) => {
    const exampleLocation = `${location}[${index}]`

    if (!requireRecord(example, exampleLocation)) {
      return
    }

    requireId(example, exampleLocation)
    requireString(example, 'title', exampleLocation)
    requireString(example, 'summary', exampleLocation)
    const kind = requireEnum(example, 'kind', exampleKinds, exampleLocation)

    if (kind === 'verified') {
      requireString(example, 'result', exampleLocation)
      requireStringArray(example, 'verificationConditions', exampleLocation, {
        allowEmpty: false,
      })
      validateDate(example.verifiedAt, `${exampleLocation}.verifiedAt`)
    } else if (kind === 'general') {
      requireString(example, 'scenario', exampleLocation)
      requireString(example, 'expectedResult', exampleLocation)
      if (example.verifiedAt !== null) {
        errors.push(`${exampleLocation}.verifiedAt: 一般例ではnullにしてください．`)
      }
    } else if (kind === 'concept') {
      requireString(example, 'expectedUse', exampleLocation)
      requireStringArray(example, 'unverifiedPoints', exampleLocation, {
        allowEmpty: false,
      })
      requireStringArray(example, 'constraints', exampleLocation, {
        allowEmpty: false,
      })
      if (example.verifiedAt !== null) {
        errors.push(`${exampleLocation}.verifiedAt: 構想例ではnullにしてください．`)
      }
    } else if (kind === 'experimental') {
      requireString(example, 'scenario', exampleLocation)
      requireString(example, 'observedResult', exampleLocation)
      requireStringArray(example, 'verificationConditions', exampleLocation, {
        allowEmpty: false,
      })
      validateDate(example.verifiedAt, `${exampleLocation}.verifiedAt`, {
        nullable: true,
      })
    }
  })

  detectDuplicateIds(examples, location)
}

function validateSources(sources, location) {
  const urlLocations = new Map()

  sources.forEach((source, index) => {
    const sourceLocation = `${location}[${index}]`

    if (!requireRecord(source, sourceLocation)) {
      return
    }

    requireId(source, sourceLocation)
    requireString(source, 'title', sourceLocation)
    requireString(source, 'publisher', sourceLocation)
    requireString(source, 'note', sourceLocation)
    const sourceKind = requireEnum(source, 'kind', sourceKinds, sourceLocation)
    const verificationStatus = requireEnum(
      source,
      'verificationStatus',
      sourceVerificationStatuses,
      sourceLocation,
    )
    const sourceType = requireEnum(source, 'sourceType', sourceTypes, sourceLocation)
    const relatedSurfaces = requireStringArray(
      source,
      'relatedSurfaces',
      sourceLocation,
      { allowEmpty: false },
    )
    relatedSurfaces.forEach((surface) => {
      if (typeof surface === 'string' && !sourceSurfaces.has(surface)) {
        errors.push(`${sourceLocation}.relatedSurfaces: 不正な対象環境です：${surface}`)
      }
    })

    const url = source.url
    if (url === null || url === undefined || url === '') {
      warnings.push(`${sourceLocation}.url: 出典URLがありません．`)
    } else if (typeof url !== 'string') {
      errors.push(`${sourceLocation}.url: URLは文字列で指定してください．`)
    } else {
      try {
        const parsedUrl = new URL(url)
        if (parsedUrl.protocol !== 'https:') {
          errors.push(`${sourceLocation}.url: https URLが必要です．`)
        }
        const normalizedUrl = parsedUrl.href
        const previousLocation = urlLocations.get(normalizedUrl)
        if (previousLocation) {
          errors.push(
            `${sourceLocation}.url: 同じrecipe内でURLが重複しています（${previousLocation}）．`,
          )
        } else {
          urlLocations.set(normalizedUrl, `${sourceLocation}.url`)
        }
      } catch {
        errors.push(`${sourceLocation}.url: 有効なURLが必要です．`)
      }
    }

    if (
      sourceType !== null &&
      ['official', 'official-help', 'official-github'].includes(sourceType) &&
      !isOpenAIOfficialUrl(url)
    ) {
      errors.push(
        `${sourceLocation}.sourceType: OpenAI公式を名乗る出典は許可済み公式URLが必要です．`,
      )
    }

    if (source.lastCheckedAt === null || source.lastCheckedAt === undefined) {
      warnings.push(`${sourceLocation}.lastCheckedAt: 最終確認日がありません．`)
    } else {
      validateDate(source.lastCheckedAt, `${sourceLocation}.lastCheckedAt`)
    }

    if (verificationStatus === 'verified') {
      if (sourceKind === 'unconfirmed') {
        errors.push(
          `${sourceLocation}.kind: 確認済み出典ではofficial，primary，secondaryのいずれかが必要です．`,
        )
      }

      if (url === null || url === undefined) {
        warnings.push(`${sourceLocation}: 確認済み出典ですがURLを確認できません．`)
      }
    } else if (verificationStatus === 'unverified') {
      if (source.kind !== 'unconfirmed') {
        errors.push(`${sourceLocation}.kind: 未確認出典ではunconfirmedにしてください．`)
      }
      if (sourceType !== null && sourceType !== 'unknown') {
        errors.push(`${sourceLocation}.sourceType: 未確認出典ではunknownにしてください．`)
      }
    }
  })

  detectDuplicateIds(sources, location)
}

function validateCategories(categories) {
  if (!Array.isArray(categories) || categories.length === 0) {
    errors.push('categories.json: 1件以上の配列が必要です．')
    return new Set()
  }

  categories.forEach((category, index) => {
    const location = `categories.json[${index}]`

    if (!requireRecord(category, location)) {
      return
    }

    requireId(category, location)
    requireString(category, 'label', location)
    requireString(category, 'description', location)
    requireStringArray(category, 'aliases', location)

    if (!Number.isInteger(category.order) || category.order < 0) {
      errors.push(`${location}.order: 0以上の整数が必要です．`)
    }
  })

  detectDuplicateIds(categories, 'categories.json')
  return new Set(categories.filter(isRecord).map((category) => category.id))
}

function validateGlossary(glossary) {
  if (!Array.isArray(glossary) || glossary.length === 0) {
    errors.push('glossary.json: 1件以上の配列が必要です．')
    return
  }

  glossary.forEach((entry, index) => {
    const location = `glossary.json[${index}]`

    if (!requireRecord(entry, location)) {
      return
    }

    requireId(entry, location)
    requireString(entry, 'term', location)
    requireString(entry, 'definition', location)
    requireStringArray(entry, 'aliases', location)
    requireStringArray(entry, 'relatedIds', location)
  })

  detectDuplicateIds(glossary, 'glossary.json')
  const glossaryIds = new Set(glossary.filter(isRecord).map((entry) => entry.id))

  glossary.forEach((entry, index) => {
    if (!isRecord(entry) || !Array.isArray(entry.relatedIds)) {
      return
    }

    entry.relatedIds.forEach((relatedId) => {
      if (typeof relatedId === 'string' && !glossaryIds.has(relatedId)) {
        errors.push(
          `glossary.json[${index}].relatedIds: 存在しないIDです：${relatedId}`,
        )
      }
    })
  })
}

function normalizeSynonymTerm(value) {
  return value
    .normalize('NFKC')
    .toLocaleLowerCase('ja-JP')
    .replace(/[\p{Pd}_/\\|:：;；,，.．、。・()[\]{}「」『』"'`!?！？]+/gu, ' ')
    .replace(/\s+/gu, ' ')
    .trim()
}

function validateSynonyms(synonyms) {
  if (!Array.isArray(synonyms) || synonyms.length === 0) {
    errors.push('synonyms.json: 1件以上の配列が必要です．')
    return
  }

  const termLocations = new Map()

  synonyms.forEach((group, index) => {
    const location = `synonyms.json[${index}]`

    if (!requireRecord(group, location)) {
      return
    }

    requireId(group, location)
    const terms = requireStringArray(group, 'terms', location, {
      allowEmpty: false,
    })

    if (terms.length < 2) {
      errors.push(`${location}.terms: 表記を2件以上指定してください．`)
    }

    terms.forEach((term, termIndex) => {
      if (typeof term !== 'string' || term.trim() === '') {
        return
      }

      const normalizedTerm = normalizeSynonymTerm(term)
      const termLocation = `${location}.terms[${termIndex}]`
      const previousLocation = termLocations.get(normalizedTerm)

      if (normalizedTerm === '') {
        errors.push(`${termLocation}: 検索用に正規化すると空になります．`)
      } else if (previousLocation !== undefined) {
        errors.push(
          `${termLocation}: 正規化後の表記が重複しています：${term}（${previousLocation}）`,
        )
      } else {
        termLocations.set(normalizedTerm, termLocation)
      }
    })
  })

  detectDuplicateIds(synonyms, 'synonyms.json')
}

function validateRecipes(recipes, categoryIds) {
  if (!Array.isArray(recipes) || recipes.length === 0) {
    errors.push('recipes.json: 1件以上の配列が必要です．')
    return
  }

  recipes.forEach((recipe, index) => {
    const location = `recipes.json[${index}]`

    if (!requireRecord(recipe, location)) {
      return
    }

    requireId(recipe, location)
    requireString(recipe, 'title', location)
    requireString(recipe, 'summary', location)
    const category = requireString(recipe, 'category', location)
    const status = requireEnum(recipe, 'status', recipeStatuses, location)
    requireEnum(recipe, 'difficulty', difficulties, location)
    requireEnum(recipe, 'riskLevel', riskLevels, location)
    requireStringArray(recipe, 'keywords', location, { allowEmpty: false })
    requireStringArray(recipe, 'aliases', location)
    requireStringArray(recipe, 'surfaces', location, { allowEmpty: false })
    requireStringArray(recipe, 'prerequisites', location)

    if (category !== null && !categoryIds.has(category)) {
      errors.push(`${location}.category: 存在しないカテゴリです：${category}`)
    }

    const inputs = requireArray(recipe, 'inputs', location)
    validateSimpleCollection(inputs, `${location}.inputs`, ['label', 'description'])
    inputs.forEach((input, inputIndex) => {
      if (isRecord(input)) {
        requireBoolean(input, 'required', `${location}.inputs[${inputIndex}]`)
      }
    })

    const outputs = requireArray(recipe, 'outputs', location, { allowEmpty: false })
    validateSimpleCollection(outputs, `${location}.outputs`, ['label', 'description'])

    const steps = requireArray(recipe, 'steps', location, { allowEmpty: false })
    validateSimpleCollection(steps, `${location}.steps`, ['title', 'description'])
    steps.forEach((step, stepIndex) => {
      if (isRecord(step)) {
        requireStringArray(step, 'commands', `${location}.steps[${stepIndex}]`)
      }
    })

    const cautions = requireArray(recipe, 'cautions', location)
    validateSimpleCollection(cautions, `${location}.cautions`, [
      'title',
      'description',
    ])
    cautions.forEach((caution, cautionIndex) => {
      if (isRecord(caution)) {
        requireEnum(
          caution,
          'level',
          cautionLevels,
          `${location}.cautions[${cautionIndex}]`,
        )
      }
    })

    const prompts = requireArray(recipe, 'samplePrompts', location, {
      allowEmpty: false,
    })
    validateSimpleCollection(prompts, `${location}.samplePrompts`, [
      'title',
      'prompt',
      'note',
    ])

    const examples = requireArray(recipe, 'examples', location)
    validateExamples(examples, `${location}.examples`)

    const sources = requireArray(recipe, 'sources', location)
    if (sources.length === 0) {
      warnings.push(`${location}.sources: 出典が登録されていません．`)
    }
    validateSources(sources, `${location}.sources`)
    validateDate(recipe.lastVerifiedAt, `${location}.lastVerifiedAt`, {
      nullable: true,
    })

    if ((status === 'official' || status === 'verified') && recipe.lastVerifiedAt === null) {
      errors.push(`${location}.lastVerifiedAt: ${status}では確認日が必要です．`)
    }

    if (
      status === 'official' &&
      !sources.some(
        (source) =>
          isRecord(source) &&
          source.kind === 'official' &&
          source.verificationStatus === 'verified',
      )
    ) {
      errors.push(`${location}.sources: officialには確認済みの公式出典が必要です．`)
    }

    if (!sources.some((source) => isRecord(source) && isOpenAIOfficialSource(source))) {
      warnings.push(`${location}.sources: OpenAI公式出典がありません．`)
    }

    const freshness = calculateRecipeFreshness(recipe)
    if (freshness.status === 'stale') {
      warnings.push(
        `${location}.sources: ${FRESHNESS_LABELS.stale}です（最古確認日：${freshness.oldestCheckedAt}）．`,
      )
    } else if (
      freshness.status === 'unknown' &&
      sources.some(
        (source) =>
          isRecord(source) &&
          source.lastCheckedAt !== null &&
          !isValidDateString(source.lastCheckedAt),
      )
    ) {
      warnings.push(`${location}.sources: 鮮度を判定できない出典があります．`)
    }
  })

  detectDuplicateIds(recipes, 'recipes.json')
}

function validateOfficialSources(sources) {
  if (!Array.isArray(sources) || sources.length === 0) {
    errors.push('official-sources.json: 1件以上の配列が必要です．')
    return
  }
  const kinds = new Set(OFFICIAL_SOURCE_KINDS)
  sources.forEach((source, index) => {
    const location = `official-sources.json[${index}]`
    if (!requireRecord(source, location)) return
    requireId(source, location)
    requireString(source, 'name', location)
    const entryUrl = requireString(source, 'entryUrl', location)
    requireEnum(source, 'sourceKind', kinds, location)
    requireString(source, 'publisher', location)
    requireBoolean(source, 'enabled', location)
    requireString(source, 'note', location)
    const allowedHosts = requireStringArray(source, 'allowedHosts', location, { allowEmpty: false })
    requireStringArray(source, 'includePatterns', location)
    requireStringArray(source, 'excludePatterns', location)
    if (!Number.isInteger(source.crawlDepth) || source.crawlDepth < 0 || source.crawlDepth > 2) errors.push(`${location}.crawlDepth: 0から2の整数が必要です．`)
    if (source.lastSyncedAt !== null && (typeof source.lastSyncedAt !== 'string' || Number.isNaN(Date.parse(source.lastSyncedAt)))) errors.push(`${location}.lastSyncedAt: ISO日時またはnullが必要です．`)
    if (entryUrl && (!isOfficialAllowedUrl(entryUrl, allowedHosts) || !isUrlInSourceScope(entryUrl, source))) errors.push(`${location}.entryUrl: 許可済み公式URLとinclude／exclude規則を満たす必要があります：${entryUrl}`)
  })
  detectDuplicateIds(sources, 'official-sources.json')
}

function validateOfficialCandidates(candidates, sourceIds, label = 'official-candidates.json') {
  if (!Array.isArray(candidates)) {
    errors.push(`${label}: 配列が必要です．`)
    return
  }
  const kinds = new Set(OFFICIAL_SOURCE_KINDS)
  const statuses = new Set(CANDIDATE_STATUSES)
  const products = new Set(PRODUCT_SCOPES)
  candidates.forEach((candidate, index) => {
    const location = `${label}[${index}]`
    if (!requireRecord(candidate, location)) return
    requireId(candidate, location)
    const sourceId = requireString(candidate, 'sourceId', location)
    const sourceUrl = requireString(candidate, 'sourceUrl', location)
    const canonicalUrl = requireString(candidate, 'canonicalUrl', location)
    requireEnum(candidate, 'sourceKind', kinds, location)
    requireString(candidate, 'officialTitle', location)
    if (typeof candidate.officialSummary !== 'string') errors.push(`${location}.officialSummary: 文字列が必要です．`)
    requireStringArray(candidate, 'categories', location)
    requireStringArray(candidate, 'taskTypes', location)
    requireEnum(candidate, 'productScope', products, location)
    requireStringArray(candidate, 'relatedLinks', location)
    requireBoolean(candidate, 'hasBestFor', location)
    requireBoolean(candidate, 'hasStarterPrompt', location)
    requireEnum(candidate, 'status', statuses, location)
    requireStringArray(candidate, 'matchedRecipeIds', location)
    requireString(candidate, 'matchReason', location)
    if (typeof candidate.reviewNotes !== 'string') errors.push(`${location}.reviewNotes: 文字列が必要です．`)
    requireString(candidate, 'contentHash', location)
    for (const key of ['discoveredAt', 'lastSeenAt']) if (typeof candidate[key] !== 'string' || Number.isNaN(Date.parse(candidate[key]))) errors.push(`${location}.${key}: ISO日時が必要です．`)
    if (sourceUrl && !isOfficialAllowedUrl(sourceUrl)) errors.push(`${location}.sourceUrl: 許可済み公式URLが必要です．`)
    if (canonicalUrl && !isOfficialAllowedUrl(canonicalUrl)) errors.push(`${location}.canonicalUrl: 許可済み公式URLが必要です．`)
    if (sourceId && !sourceIds.has(sourceId)) errors.push(`${location}.sourceId: 存在しない取得元です：${sourceId}`)
  })
  detectDuplicateIds(candidates, label)
}

function validateSyncState(state) {
  if (!requireRecord(state, 'source-sync-state.json')) return
  if (!Number.isInteger(state.removedAfterConsecutiveMisses) || state.removedAfterConsecutiveMisses < 2) errors.push('source-sync-state.json.removedAfterConsecutiveMisses: 2以上の整数が必要です．')
  if (!isRecord(state.missingCounts)) errors.push('source-sync-state.json.missingCounts: オブジェクトが必要です．')
  if (!Array.isArray(state.lastFailures) || !Array.isArray(state.lastParseWarnings)) errors.push('source-sync-state.json: 警告一覧は配列が必要です．')
}

const [recipes, categories, glossary, synonyms, officialSources, officialCandidates, ignoredCandidates, syncState] = await Promise.all([
  readJson('recipes.json'),
  readJson('categories.json'),
  readJson('glossary.json'),
  readJson('synonyms.json'),
  readJson('official-sources.json'),
  readJson('official-candidates.json'),
  readJson('ignored-candidates.json'),
  readJson('source-sync-state.json'),
])

const categoryIds = validateCategories(categories)
validateGlossary(glossary)
validateSynonyms(synonyms)
validateRecipes(recipes, categoryIds)
validateOfficialSources(officialSources)
validateOfficialCandidates(officialCandidates, new Set(officialSources.map((source) => source.id)))
validateOfficialCandidates(ignoredCandidates, new Set(officialSources.map((source) => source.id)), 'ignored-candidates.json')
validateSyncState(syncState)

if (warnings.length > 0) {
  console.warn(`データ警告（${warnings.length}件）．`)
  warnings.forEach((warning) => console.warn(`- ${warning}`))
}

if (errors.length > 0) {
  console.error(`データ検証に失敗しました（${errors.length}件）．`)
  errors.forEach((error) => console.error(`- ${error}`))
  process.exitCode = 1
} else {
  console.log(
    `データ検証に成功しました：逆引き項目 ${recipes.length}件，カテゴリ ${categories.length}件，用語 ${glossary.length}件，類義語 ${synonyms.length}グループ，公式候補 ${officialCandidates.length}件．`,
  )
}
