import { useEffect, useRef, useState } from 'react'
import { copyText } from '../browser/copyText'
import {
  difficultyLabels,
  freshnessLabels,
  formatVerifiedDate,
  getSourceSurfaceLabel,
  getSurfaceLabel,
  riskLabels,
  sourceTypeLabels,
  statusLabels,
} from '../presentation/recipeLabels'
import {
  calculateRecipeFreshness,
  isGitHubOfficialUrl,
  isOpenAIOfficialSource,
} from '../freshness/contentFreshness.mjs'
import { createGuideHash, createRecipeHash } from '../routing/hashRoute'
import type { CodexRecipe, RecipeExample } from '../types/recipe'

const cautionLevelLabels = {
  info: '情報',
  caution: '注意',
  warning: '警告',
} as const

function ExampleDetails({ example }: { example: RecipeExample }) {
  switch (example.kind) {
    case 'verified':
      return (
        <>
          <p><strong>結果：</strong>{example.result}</p>
          <p><strong>確認日：</strong>{example.verifiedAt}</p>
          <h4>検証条件</h4>
          <ul>{example.verificationConditions.map((condition) => <li key={condition}>{condition}</li>)}</ul>
        </>
      )
    case 'general':
      return (
        <>
          <p><strong>状況：</strong>{example.scenario}</p>
          <p><strong>期待する結果：</strong>{example.expectedResult}</p>
          <p><strong>確認日：</strong>未確認</p>
        </>
      )
    case 'concept':
      return (
        <>
          <p><strong>期待する用途：</strong>{example.expectedUse}</p>
          <h4>未検証事項</h4>
          <ul>{example.unverifiedPoints.map((point) => <li key={point}>{point}</li>)}</ul>
          <h4>想定上の制約</h4>
          <ul>{example.constraints.map((constraint) => <li key={constraint}>{constraint}</li>)}</ul>
        </>
      )
    case 'experimental':
      return (
        <>
          <p><strong>状況：</strong>{example.scenario}</p>
          <p><strong>観測結果：</strong>{example.observedResult}</p>
          <p><strong>確認日：</strong>{formatVerifiedDate(example.verifiedAt)}</p>
          <h4>検証条件</h4>
          <ul>{example.verificationConditions.map((condition) => <li key={condition}>{condition}</li>)}</ul>
        </>
      )
  }
}

export function RecipeDetailPage({
  recipe,
  categoryLabel,
  relatedRecipes,
}: {
  recipe: CodexRecipe
  categoryLabel: string
  relatedRecipes: readonly CodexRecipe[]
}) {
  const [copyNotice, setCopyNotice] = useState('')
  const [copiedPromptId, setCopiedPromptId] = useState<string | null>(null)
  const noticeTimerRef = useRef<number | undefined>(undefined)
  const recipeFreshness = calculateRecipeFreshness(recipe)

  useEffect(
    () => () => {
      window.clearTimeout(noticeTimerRef.current)
    },
    [],
  )

  const handleCopy = async (promptId: string, prompt: string) => {
    window.clearTimeout(noticeTimerRef.current)

    try {
      await copyText(prompt)
      setCopiedPromptId(promptId)
      setCopyNotice('サンプルプロンプトをコピーしました．')
    } catch {
      setCopiedPromptId(null)
      setCopyNotice('コピーできませんでした．テキストを選択してコピーしてください．')
    }

    noticeTimerRef.current = window.setTimeout(() => {
      setCopyNotice('')
      setCopiedPromptId(null)
    }, 3000)
  }

  return (
    <main className="detail-page" id="main-content" tabIndex={-1}>
      <div className="container detail-container">
        <nav className="detail-actions" aria-label="パンくずリスト">
          <a href="#/">← 一覧へ戻る</a>
          <span aria-hidden="true">/</span>
          <span aria-current="page">{recipe.title}</span>
          <a className="detail-guide-link" href={createGuideHash(recipe.id)}>
            この項目で手順書を作成
          </a>
        </nav>

        <article>
          <header className="detail-hero">
            <div className="detail-labels">
              <span className="category-label">{categoryLabel}</span>
              <span className={`status-label status-label--${recipe.status}`}>
                情報の確度：{statusLabels[recipe.status]}
              </span>
            </div>
            <h1>{recipe.title}</h1>
            <p>{recipe.summary}</p>

            <dl className="detail-overview">
              <div>
                <dt>推奨するCodex環境</dt>
                <dd>{recipe.surfaces.map(getSurfaceLabel).join('，')}</dd>
              </div>
              <div>
                <dt>難易度</dt>
                <dd>{difficultyLabels[recipe.difficulty]}</dd>
              </div>
              <div>
                <dt>危険度</dt>
                <dd>レベル：{riskLabels[recipe.riskLevel]}</dd>
              </div>
              <div>
                <dt>最終確認日</dt>
                <dd>{formatVerifiedDate(recipe.lastVerifiedAt)}</dd>
              </div>
            </dl>
          </header>

          <div className="detail-content">
            <section className="detail-section" aria-labelledby="prerequisites-title">
              <p className="section-index">01</p>
              <h2 id="prerequisites-title">前提条件</h2>
              {recipe.prerequisites.length > 0 ? (
                <ul className="plain-list">
                  {recipe.prerequisites.map((prerequisite) => (
                    <li key={prerequisite}>{prerequisite}</li>
                  ))}
                </ul>
              ) : (
                <p className="muted-text">登録されている前提条件はありません．</p>
              )}
            </section>

            <section className="detail-section" aria-labelledby="inputs-title">
              <p className="section-index">02</p>
              <h2 id="inputs-title">Codexへ渡す入力</h2>
              {recipe.inputs.length > 0 ? (
                <div className="definition-cards">
                  {recipe.inputs.map((input) => (
                    <article key={input.id}>
                      <h3>{input.label}</h3>
                      <span className="required-label">{input.required ? '必須' : '任意'}</span>
                      <p>{input.description}</p>
                    </article>
                  ))}
                </div>
              ) : (
                <p className="muted-text">登録されている入力項目はありません．</p>
              )}
            </section>

            <section className="detail-section" aria-labelledby="outputs-title">
              <p className="section-index">03</p>
              <h2 id="outputs-title">得られる出力</h2>
              <div className="definition-cards">
                {recipe.outputs.map((output) => (
                  <article key={output.id}>
                    <h3>{output.label}</h3>
                    <p>{output.description}</p>
                  </article>
                ))}
              </div>
            </section>

            <section className="detail-section" aria-labelledby="steps-title">
              <p className="section-index">04</p>
              <h2 id="steps-title">基本手順</h2>
              <ol className="step-list">
                {recipe.steps.map((step, index) => (
                  <li key={step.id}>
                    <span className="step-number" aria-hidden="true">{index + 1}</span>
                    <div>
                      <h3>{step.title}</h3>
                      <p>{step.description}</p>
                      {step.commands.map((command) => <code key={command}>{command}</code>)}
                    </div>
                  </li>
                ))}
              </ol>
            </section>

            <section className="detail-section" aria-labelledby="cautions-title">
              <p className="section-index">05</p>
              <h2 id="cautions-title">注意事項</h2>
              {recipe.cautions.length > 0 ? (
                <div className="caution-list">
                  {recipe.cautions.map((caution) => (
                    <article className={`caution-item caution-item--${caution.level}`} key={caution.id}>
                      <p className="caution-level">{cautionLevelLabels[caution.level]}</p>
                      <h3>{caution.title}</h3>
                      <p>{caution.description}</p>
                    </article>
                  ))}
                </div>
              ) : (
                <p className="muted-text">登録されている注意事項はありません．</p>
              )}
            </section>

            <section className="detail-section" aria-labelledby="prompts-title">
              <p className="section-index">06</p>
              <h2 id="prompts-title">サンプルプロンプト</h2>
              <div className="prompt-list">
                {recipe.samplePrompts.map((samplePrompt) => (
                  <article className="prompt-card" key={samplePrompt.id}>
                    <div className="prompt-heading">
                      <h3>{samplePrompt.title}</h3>
                      <button
                        className="copy-button"
                        type="button"
                        onClick={() => handleCopy(samplePrompt.id, samplePrompt.prompt)}
                      >
                        {copiedPromptId === samplePrompt.id ? '✓ コピーしました' : 'コピー'}
                      </button>
                    </div>
                    <pre><code>{samplePrompt.prompt}</code></pre>
                    <p className="prompt-note">{samplePrompt.note}</p>
                  </article>
                ))}
              </div>
            </section>

            <section className="detail-section" aria-labelledby="examples-title">
              <p className="section-index">07</p>
              <h2 id="examples-title">実例</h2>
              {recipe.examples.length > 0 ? (
                <div className="example-list">
                  {recipe.examples.map((example) => (
                    <article className="example-card" key={example.id}>
                      <p className="example-kind">{statusLabels[example.kind]}</p>
                      <h3>{example.title}</h3>
                      <p>{example.summary}</p>
                      <ExampleDetails example={example} />
                    </article>
                  ))}
                </div>
              ) : (
                <p className="muted-text">登録されている実例はありません．</p>
              )}
            </section>

            <section className="detail-section source-freshness-section" aria-labelledby="sources-title">
              <p className="section-index">08</p>
              <h2 id="sources-title">情報源と鮮度</h2>
              <p className={`freshness-overview freshness--${recipeFreshness.status}`}>
                <strong>項目全体：{freshnessLabels[recipeFreshness.status]}</strong>
                <span>
                  最も古い出典確認日：{recipeFreshness.oldestCheckedAt ?? '不明'}
                </span>
              </p>
              <div className="source-list">
                {recipe.sources.map((source) => {
                  const freshness = calculateRecipeFreshness({ sources: [source] })
                  const isOfficial = isOpenAIOfficialSource(source)
                  const isGitHubOfficial = isGitHubOfficialUrl(source.url)
                  const officialLabel = isOfficial
                    ? 'OpenAI公式'
                    : isGitHubOfficial
                      ? 'GitHub公式'
                      : source.sourceType === 'primary'
                        ? '提供元の一次情報'
                        : '公式確認なし'
                  return (
                    <article key={source.id}>
                      <div className="source-badges">
                        <span>{sourceTypeLabels[source.sourceType]}</span>
                        {isOfficial && <span>OpenAI公式</span>}
                        {isGitHubOfficial && <span>GitHub公式</span>}
                      </div>
                      <h3>{source.title}</h3>
                      <dl className="source-metadata">
                        <div><dt>発行元</dt><dd>{source.publisher}</dd></div>
                        <div>
                          <dt>公式情報</dt>
                          <dd>{officialLabel}</dd>
                        </div>
                        <div>
                          <dt>対象Codex環境</dt>
                          <dd>{source.relatedSurfaces.map(getSourceSurfaceLabel).join('，')}</dd>
                        </div>
                        <div>
                          <dt>最終確認日</dt>
                          <dd>{formatVerifiedDate(source.lastCheckedAt)}</dd>
                        </div>
                        <div>
                          <dt>鮮度状態</dt>
                          <dd className={`freshness-text freshness--${freshness.status}`}>
                            {freshnessLabels[freshness.status]}
                          </dd>
                        </div>
                      </dl>
                      {source.verificationStatus === 'verified' && source.url ? (
                        <p>
                          <a href={source.url} target="_blank" rel="noopener noreferrer">
                            出典を開く<span className="external-mark" aria-hidden="true">↗</span>
                          </a>
                        </p>
                      ) : (
                        <p className="muted-text">出典URLは未確認です．</p>
                      )}
                      <p><strong>補足：</strong>{source.note}</p>
                    </article>
                  )
                })}
              </div>
            </section>

            <section className="detail-section related-section" aria-labelledby="related-title">
              <p className="section-index">09</p>
              <h2 id="related-title">関連する逆引き項目</h2>
              {relatedRecipes.length > 0 ? (
                <div className="related-list">
                  {relatedRecipes.map((relatedRecipe) => (
                    <a href={createRecipeHash(relatedRecipe.id)} key={relatedRecipe.id}>
                      <strong>{relatedRecipe.title}</strong>
                      <span>{relatedRecipe.summary}</span>
                    </a>
                  ))}
                </div>
              ) : (
                <p className="muted-text">現在，関連する項目は登録されていません．</p>
              )}
            </section>
          </div>
        </article>

        <nav className="detail-actions detail-actions--bottom" aria-label="詳細画面の操作">
          <a href="#/">← 一覧へ戻る</a>
        </nav>
      </div>

      <p className="copy-notification" role="status" aria-live="polite">
        {copyNotice}
      </p>
    </main>
  )
}
