import { useEffect, useMemo, useRef, useState } from 'react'
import { copyText } from '../browser/copyText'
import { downloadTextFile } from '../browser/downloadTextFile'
import {
  createInitialGuideInput,
  generateGuideMarkdown,
  type GitUsage,
  type GuideFormInput,
  type ProjectMode,
} from '../generator/generateGuide'
import { sanitizeFileName } from '../generator/sanitizeFileName'
import { getSurfaceLabel } from '../presentation/recipeLabels'
import { createRecipeHash } from '../routing/hashRoute'
import type { CodexRecipe } from '../types/recipe'

function getDateSuffix(): string {
  const date = new Date()
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function GuideGeneratorPage({
  recipeList,
  initialRecipeId,
}: {
  recipeList: readonly CodexRecipe[]
  initialRecipeId: string
}) {
  const [formInput, setFormInput] = useState<GuideFormInput>(() =>
    createInitialGuideInput(initialRecipeId),
  )
  const [generatedMarkdown, setGeneratedMarkdown] = useState('')
  const [notice, setNotice] = useState('')
  const noticeTimerRef = useRef<number | undefined>(undefined)
  const editorRef = useRef<HTMLTextAreaElement>(null)

  const selectedRecipe =
    recipeList.find((recipe) => recipe.id === formInput.recipeId) ?? recipeList[0]

  const surfaceOptions = useMemo(
    () => Array.from(new Set(recipeList.flatMap((recipe) => recipe.surfaces))),
    [recipeList],
  )

  useEffect(
    () => () => {
      window.clearTimeout(noticeTimerRef.current)
    },
    [],
  )

  const updateField = <Key extends keyof GuideFormInput>(
    key: Key,
    value: GuideFormInput[Key],
  ) => {
    setFormInput((currentInput) => ({ ...currentInput, [key]: value }))
  }

  const showNotice = (message: string) => {
    window.clearTimeout(noticeTimerRef.current)
    setNotice(message)
    noticeTimerRef.current = window.setTimeout(() => setNotice(''), 3000)
  }

  const handleGenerate = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    if (!selectedRecipe) {
      showNotice('逆引き項目を選択してください．')
      return
    }

    setGeneratedMarkdown(generateGuideMarkdown(formInput, selectedRecipe))
    showNotice('作業手順書を生成しました．')
    window.requestAnimationFrame(() => editorRef.current?.focus())
  }

  const handleCopy = async () => {
    if (generatedMarkdown === '') {
      return
    }

    try {
      await copyText(generatedMarkdown)
      showNotice('作業手順書をコピーしました．')
    } catch {
      showNotice('コピーできませんでした．編集欄から手動でコピーしてください．')
    }
  }

  const createDownloadFileName = (extension: 'md' | 'txt') => {
    const baseName = sanitizeFileName(
      formInput.projectName || selectedRecipe?.title || 'codex-work-guide',
    )
    return `${baseName}-codex-work-guide-${getDateSuffix()}.${extension}`
  }

  const handleDownload = (extension: 'md' | 'txt') => {
    if (generatedMarkdown === '') {
      return
    }

    downloadTextFile(
      generatedMarkdown,
      createDownloadFileName(extension),
      extension === 'md' ? 'text/markdown' : 'text/plain',
    )
    showNotice(`${extension === 'md' ? 'Markdown' : 'テキスト'}ファイルを保存しました．`)
  }

  const handleReset = () => {
    setFormInput(createInitialGuideInput(initialRecipeId))
    setGeneratedMarkdown('')
    showNotice('入力内容と生成結果をリセットしました．')
  }

  return (
    <main className="guide-page" id="main-content" tabIndex={-1}>
      <div className="container guide-container">
        <nav className="detail-actions guide-navigation" aria-label="手順書作成画面の操作">
          <a href="#/">← 逆引き一覧へ戻る</a>
          {selectedRecipe && (
            <a href={createRecipeHash(selectedRecipe.id)}>選択項目の詳細を見る</a>
          )}
        </nav>

        <header className="guide-hero">
          <p className="eyebrow">ブラウザ内テンプレート</p>
          <h1>Codex作業手順書を作成する</h1>
          <p>
            逆引き項目とプロジェクト条件を組み合わせ，利用者専用の作業手順書を生成します．生成後のMarkdownは自由に編集できます．
          </p>
          <aside className="privacy-notice" aria-label="プライバシーに関する案内">
            <strong>入力内容は外部へ送信しません．</strong>
            <span>OpenAI APIやバックエンドを使用せず，このブラウザ内だけで処理します．</span>
            <span>入力内容と生成結果は保存されず，ページを再読み込みすると失われます．</span>
          </aside>
        </header>

        <form className="guide-form" onSubmit={handleGenerate}>
          <div className="guide-form-heading">
            <div>
              <p className="section-index">STEP 1</p>
              <h2>プロジェクト条件を入力する</h2>
            </div>
            <p>空欄は「未指定」として手順書へ反映されます．</p>
          </div>

          <div className="guide-form-grid">
            <label className="form-field form-field--wide">
              <span>選択した逆引き項目</span>
              <select
                value={formInput.recipeId}
                onChange={(event) => updateField('recipeId', event.target.value)}
              >
                {recipeList.map((recipe) => (
                  <option key={recipe.id} value={recipe.id}>{recipe.title}</option>
                ))}
              </select>
            </label>

            <label className="form-field">
              <span>プロジェクト名</span>
              <input
                type="text"
                value={formInput.projectName}
                placeholder="例：社内申請アプリ"
                onChange={(event) => updateField('projectName', event.target.value)}
              />
            </label>

            <label className="form-field">
              <span>新規開発または既存修正</span>
              <select
                value={formInput.projectMode}
                onChange={(event) =>
                  updateField('projectMode', event.target.value as ProjectMode)
                }
              >
                <option value="new">新規開発</option>
                <option value="existing">既存修正</option>
              </select>
            </label>

            <label className="form-field">
              <span>OS</span>
              <input
                type="text"
                value={formInput.os}
                placeholder="例：Windows 11"
                onChange={(event) => updateField('os', event.target.value)}
              />
            </label>

            <label className="form-field">
              <span>使用言語</span>
              <input
                type="text"
                value={formInput.language}
                placeholder="例：TypeScript"
                onChange={(event) => updateField('language', event.target.value)}
              />
            </label>

            <label className="form-field">
              <span>フレームワーク</span>
              <input
                type="text"
                value={formInput.framework}
                placeholder="例：React，Vite"
                onChange={(event) => updateField('framework', event.target.value)}
              />
            </label>

            <label className="form-field">
              <span>使用するCodex環境</span>
              <select
                value={formInput.codexSurface}
                onChange={(event) => updateField('codexSurface', event.target.value)}
              >
                <option value="">未指定</option>
                {surfaceOptions.map((surface) => (
                  <option key={surface} value={getSurfaceLabel(surface)}>
                    {getSurfaceLabel(surface)}
                  </option>
                ))}
              </select>
            </label>

            <label className="form-field">
              <span>Git管理の有無</span>
              <select
                value={formInput.gitUsage}
                onChange={(event) =>
                  updateField('gitUsage', event.target.value as GitUsage)
                }
              >
                <option value="unknown">未確認</option>
                <option value="yes">Git管理あり</option>
                <option value="no">Git管理なし</option>
              </select>
            </label>

            <label className="form-field form-field--wide">
              <span>変更してはいけないもの</span>
              <textarea
                value={formInput.protectedItems}
                placeholder={'例：認証処理\n既存APIの仕様'}
                rows={3}
                onChange={(event) => updateField('protectedItems', event.target.value)}
              />
            </label>

            <label className="form-field form-field--wide">
              <span>実行可能なテスト</span>
              <textarea
                value={formInput.availableTests}
                placeholder={'例：npm run test\nnpm run build'}
                rows={3}
                onChange={(event) => updateField('availableTests', event.target.value)}
              />
            </label>

            <label className="form-field form-field--wide">
              <span>最終成果物</span>
              <textarea
                value={formInput.finalDeliverable}
                placeholder="例：修正済みソースコードと検証結果"
                rows={2}
                onChange={(event) => updateField('finalDeliverable', event.target.value)}
              />
            </label>

            <label className="form-field form-field--wide">
              <span>補足条件</span>
              <textarea
                value={formInput.additionalConditions}
                placeholder="例：外部UIライブラリを追加しない"
                rows={3}
                onChange={(event) => updateField('additionalConditions', event.target.value)}
              />
            </label>
          </div>

          <div className="guide-form-actions">
            <button className="primary-action" type="submit">作業手順書を生成する</button>
            <button className="secondary-action" type="button" onClick={handleReset}>
              入力をリセット
            </button>
          </div>
        </form>

        <section className="guide-output" aria-labelledby="guide-output-title">
          <div className="guide-output-heading">
            <div>
              <p className="section-index">STEP 2</p>
              <h2 id="guide-output-title">生成結果を確認・編集する</h2>
            </div>
            <div className="output-actions" aria-label="生成結果の操作">
              <button type="button" disabled={generatedMarkdown === ''} onClick={handleCopy}>
                クリップボードへコピー
              </button>
              <button type="button" disabled={generatedMarkdown === ''} onClick={() => handleDownload('md')}>
                Markdown保存
              </button>
              <button type="button" disabled={generatedMarkdown === ''} onClick={() => handleDownload('txt')}>
                テキスト保存
              </button>
              <button type="button" disabled={generatedMarkdown === ''} onClick={() => window.print()}>
                ブラウザ印刷
              </button>
            </div>
          </div>
          <p className="print-note">
            PDFとして保存する場合はブラウザ印刷を使用します．表示結果はブラウザによって異なる場合があります．
          </p>

          {generatedMarkdown === '' ? (
            <div className="guide-output-empty">
              <p>条件を入力して「作業手順書を生成する」を押すと，ここに編集欄とプレビューが表示されます．</p>
            </div>
          ) : (
            <div className="guide-output-grid">
              <label className="guide-editor">
                <span>Markdown編集</span>
                <textarea
                  ref={editorRef}
                  value={generatedMarkdown}
                  onChange={(event) => setGeneratedMarkdown(event.target.value)}
                  spellCheck={false}
                />
              </label>
              <div className="guide-preview-panel">
                <h3>プレビュー</h3>
                <pre className="guide-preview"><code>{generatedMarkdown}</code></pre>
              </div>
            </div>
          )}
        </section>
      </div>

      <p className="copy-notification" role="status" aria-live="polite">{notice}</p>
    </main>
  )
}
