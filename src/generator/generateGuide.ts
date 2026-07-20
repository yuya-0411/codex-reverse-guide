import type { CodexRecipe, RecipeStatus } from '../types/recipe'

export type ProjectMode = 'new' | 'existing'
export type GitUsage = 'yes' | 'no' | 'unknown'

export interface GuideFormInput {
  recipeId: string
  projectName: string
  projectMode: ProjectMode
  os: string
  language: string
  framework: string
  codexSurface: string
  gitUsage: GitUsage
  protectedItems: string
  availableTests: string
  finalDeliverable: string
  additionalConditions: string
}

const projectModeLabels: Record<ProjectMode, string> = {
  new: '新規開発',
  existing: '既存修正',
}

const gitUsageLabels: Record<GitUsage, string> = {
  yes: 'Git管理あり',
  no: 'Git管理なし',
  unknown: '未確認',
}

const recipeStatusLabels: Record<RecipeStatus, string> = {
  official: '公式情報',
  verified: '検証済み情報',
  general: '一般例',
  concept: '構想例',
  experimental: '実験的情報',
}

function valueOrFallback(value: string, fallback = '未指定'): string {
  const normalized = value.trim()
  return normalized === '' ? fallback : normalized
}

function toListItems(value: string, fallback = '未指定'): string[] {
  const items = value
    .split(/\r?\n/u)
    .map((item) => item.trim())
    .filter((item) => item !== '')

  return items.length > 0 ? items : [fallback]
}

function toMarkdownList(items: readonly string[]): string {
  return items.map((item) => `- ${item}`).join('\n')
}

function indentAsMarkdownBlock(value: string): string {
  return value
    .split(/\r?\n/u)
    .map((line) => `    ${line}`)
    .join('\n')
}

function formatDate(date: Date): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function buildCodexPrompt(input: GuideFormInput, recipe: CodexRecipe): string {
  const protectedItems = valueOrFallback(input.protectedItems, '特になし')
  const availableTests = valueOrFallback(input.availableTests)
  const additionalConditions = valueOrFallback(input.additionalConditions, '特になし')

  return [
    `「${recipe.title}」の作業を進めてください．`,
    `対象プロジェクトは「${valueOrFallback(input.projectName)}」で，作業区分は${projectModeLabels[input.projectMode]}です．`,
    `環境はOS「${valueOrFallback(input.os)}」，使用言語「${valueOrFallback(input.language)}」，フレームワーク「${valueOrFallback(input.framework)}」，Codex環境「${valueOrFallback(input.codexSurface)}」です．`,
    `Git管理は「${gitUsageLabels[input.gitUsage]}」です．`,
    `変更してはいけないもの：${protectedItems}`,
    `実行可能なテスト：${availableTests}`,
    `最終成果物：${valueOrFallback(input.finalDeliverable)}`,
    `補足条件：${additionalConditions}`,
    '作業前に既存の規約と未commit変更を確認し，確認できた事実と推測を分けてください．',
    '変更範囲を必要最小限にし，実行可能な検証を行い，変更ファイル，実行した確認，未確認事項を最後に報告してください．',
  ].join('\n')
}

function buildGitSection(gitUsage: GitUsage): string {
  if (gitUsage === 'yes') {
    return [
      '- 作業前後に`git status`で既存変更と今回の変更を区別する．',
      '- 利用者の未commit変更を上書き，破棄，巻き戻ししない．',
      '- commitとpushは，明示的な許可と差分確認がある場合だけ行う．',
    ].join('\n')
  }

  if (gitUsage === 'no') {
    return '- この作業ではGit操作を前提としない．変更ファイルと確認結果は別途記録する．'
  }

  return '- Git管理の有無を作業前に確認し，確認できるまでcommit，push，履歴変更を行わない．'
}

export function createInitialGuideInput(recipeId: string): GuideFormInput {
  return {
    recipeId,
    projectName: '',
    projectMode: 'existing',
    os: '',
    language: '',
    framework: '',
    codexSurface: '',
    gitUsage: 'unknown',
    protectedItems: '',
    availableTests: '',
    finalDeliverable: '',
    additionalConditions: '',
  }
}

export function generateGuideMarkdown(
  input: GuideFormInput,
  recipe: CodexRecipe,
  generatedAt = new Date(),
): string {
  const projectName = valueOrFallback(input.projectName)
  const finalDeliverable = valueOrFallback(input.finalDeliverable)
  const protectedItems = toListItems(input.protectedItems, '特になし')
  const availableTests = toListItems(input.availableTests)
  const additionalConditions = toListItems(input.additionalConditions, '特になし')
  const recipePrerequisites =
    recipe.prerequisites.length > 0 ? recipe.prerequisites : ['特になし']
  const recipeInputs = recipe.inputs.length > 0
    ? recipe.inputs.map(
        (recipeInput) =>
          `${recipeInput.label}${recipeInput.required ? '（必須）' : '（任意）'}：${recipeInput.description}`,
      )
    : ['逆引き項目固有の入力はありません．']
  const recipeSteps = recipe.steps.length > 0
    ? recipe.steps.map((step, index) => {
        const commands = step.commands.length > 0
          ? `\n${step.commands.map((command) => `   - 実行候補：\`${command}\``).join('\n')}`
          : ''
        return `${index + 1}. **${step.title}**\n   ${step.description}${commands}`
      }).join('\n')
    : '1. 逆引き項目に具体的な手順がないため，作業前に手順を確認する．'
  const recipeCautions = recipe.cautions.length > 0
    ? recipe.cautions.map(
        (caution) => `${caution.title}：${caution.description}`,
      )
    : ['逆引き項目固有の注意事項はありません．']
  const recipeSources = recipe.sources.length > 0
    ? recipe.sources.map((source) =>
        source.verificationStatus === 'verified'
          ? `${source.title}（${source.publisher}）：${source.url}，最終確認日：${source.lastCheckedAt}`
          : `${source.title}（${source.publisher}）：出典URLと最終確認日は未確認`,
      )
    : ['出典は登録されていません．']
  const codexPrompt = buildCodexPrompt(input, recipe)

  return `# ${projectName} Codex作業手順書

- 生成日：${formatDate(generatedAt)}
- 逆引き項目：${recipe.title}
- 情報の確度：${recipeStatusLabels[recipe.status]}
- 逆引き項目の最終確認日：${recipe.lastVerifiedAt ?? '未確認'}
- 作業区分：${projectModeLabels[input.projectMode]}
- この文書はブラウザ内のテンプレート処理で生成した一般例です．

## 1．作業目的

${recipe.summary}

- 対象プロジェクト：${projectName}
- 最終成果物：${finalDeliverable}

## 2．前提条件

${toMarkdownList(recipePrerequisites)}
- OS：${valueOrFallback(input.os)}
- 使用言語：${valueOrFallback(input.language)}
- フレームワーク：${valueOrFallback(input.framework)}
- 使用するCodex環境：${valueOrFallback(input.codexSurface)}

## 3．作業前の確認

- プロジェクト固有のAGENTS.md，README，開発規約を確認する．
- 作業区分が「${projectModeLabels[input.projectMode]}」であることを確認する．
- Git管理：${gitUsageLabels[input.gitUsage]}
- 変更してはいけないもの：
${toMarkdownList(protectedItems)}
- 実行可能なテスト：
${toMarkdownList(availableTests)}

## 4．Codexへ渡す情報

${toMarkdownList(recipeInputs)}
- プロジェクト名：${projectName}
- OS：${valueOrFallback(input.os)}
- 使用言語：${valueOrFallback(input.language)}
- フレームワーク：${valueOrFallback(input.framework)}
- Codex環境：${valueOrFallback(input.codexSurface)}
- 最終成果物：${finalDeliverable}
- 補足条件：
${toMarkdownList(additionalConditions)}

## 5．Codexへ入力するプロンプト

${indentAsMarkdownBlock(codexPrompt)}

## 6．実装手順

${recipeSteps}

## 7．検証手順

${toMarkdownList(availableTests)}
- 実行できなかった検証は，理由と未確認範囲を記録する．
- 変更前後の期待動作を比較し，関連機能への影響を確認する．

## 8．Git操作

${buildGitSection(input.gitUsage)}

## 9．注意事項

${toMarkdownList(recipeCautions)}
- 変更してはいけないもの：
${toMarkdownList(protectedItems)}
- APIキー，トークン，個人情報などの秘密情報を入力または保存しない．
- 参照した出典：
${toMarkdownList(recipeSources)}

## 10．完了条件

- 「${finalDeliverable}」が作成または更新されている．
- 実行可能なテストの結果が記録されている．
- 変更してはいけないものが変更されていない．
- 変更ファイル，実行した確認，未確認事項が報告されている．
`
}
