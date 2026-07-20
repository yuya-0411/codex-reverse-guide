# Codex逆引きナビ

「やりたいこと」や「困りごと」からCodexの使い方を探し，注意事項，サンプルプロンプト，実例を確認しながら，手順書を作成できる日本語Webアプリです．

第1版MVPの主要機能は実装済みで，公開前の品質確認段階です．収録済みの逆引き項目を検索して詳細を確認し，プロジェクト条件に合わせたCodex作業手順書をブラウザ内で生成できます．

## 技術構成

- React
- TypeScript
- Vite
- GitHub Pages
- リポジトリ内のJSONまたはTypeScriptデータ

第1版はバックエンド，データベース，OpenAI APIを使用しない静的Webアプリです．

## クイックスタート

Node.js 24とnpmを用意し，リポジトリのルートで次のコマンドを実行します．

```bash
npm install
npm run dev
```

起動後，ターミナルに表示されたローカルURLをブラウザで開いてください．

単体テスト，データ検証，本番用ビルド，コード検査は次のコマンドで実行できます．

```bash
npm run test
npm run validate:data
npm run check:freshness
npm run report:freshness
npm run lint
npm run build
```

ビルド結果は`dist/`へ出力されます．ViteのベースパスはGitHub Pagesのプロジェクトサイト`/codex-reverse-guide/`に設定しています．

詳細画面は`#/recipes/<id>`形式のハッシュURLを使用します．GitHub Pagesで詳細画面をリロードしても，サーバー側へ実パスを要求しない構成です．

## GitHub Pagesへの公開

このリポジトリは，`main`ブランチへのpushを契機にGitHub Actionsでビルドし，GitHub Pagesへ公開する構成です．

初回公開前に，GitHubのリポジトリ画面で次の設定を行います．

1. `Settings`の`Pages`を開く．
2. `Build and deployment`の`Source`で`GitHub Actions`を選ぶ．
3. 必要に応じて，`Settings`の`Environments`にある`github-pages`環境で，デプロイ元を`main`ブランチに制限する．

設定後，確認済みの変更を人間がcommitし，`main`ブランチへpushします．`.github/workflows/deploy-pages.yml`が`npm ci`，`npm run lint`，`npm run test`，`npm run build`を実行し，すべて成功した場合に`dist/`をGitHub Pagesへデプロイします．進行状況はリポジトリの`Actions`タブで確認できます．

公開URLは次の形式です．`<GitHubユーザー名>`をリポジトリ所有者のユーザー名またはOrganization名へ置き換えてください．

```text
https://<GitHubユーザー名>.github.io/codex-reverse-guide/
```

初回デプロイ後，反映まで数分かかる場合があります．失敗した場合は，`Actions`タブの`Deploy to GitHub Pages`ワークフローで，buildとdeployのログを確認してください．

### 初回公開時のエラー

`Configure GitHub Pages`で`Get Pages site failed`または`Not Found`と表示された場合は，リポジトリのPagesサイトがまだ有効化されていません．`Settings`の`Pages`を開き，`Build and deployment`の`Source`を`GitHub Actions`に設定してから，失敗したworkflowを再実行してください．

`actions/configure-pages`の`enablement: true`による自動有効化には，通常の`GITHUB_TOKEN`とは別のPersonal Access TokenまたはGitHub Appトークンが必要です．このプロジェクトでは秘密情報と権限を増やさないため，自動有効化は使用しません．

## 第1版の主な機能

- NFKC正規化，類義語，部分一致，前方一致，軽度の誤字許容，重み付き順位を備えたブラウザ内検索と，カテゴリ，難易度，危険度，情報の確度，Codex環境，成果物による絞り込み（実装済み）
- 逆引き項目の詳細，注意事項，サンプルプロンプト，出典の表示（実装済み）
- 実例と構想例の区別を伴う表示（実装済み）
- テンプレート方式の手順書生成と編集（実装済み）
- 生成した手順書のコピー，Markdown・テキスト保存（実装済み）
- ブラウザ印刷によるPDF保存（実装済み）

ログイン，データベース，管理画面，OpenAI API，投稿，課金，チャットは第1版の対象外です．

検索は追加ライブラリを使わないTypeScript実装で，逆引き項目と`src/data/synonyms.json`をブラウザ内だけで照合します．検索語は外部へ自動送信しません．0件画面の追加要望リンクは，検索語をGitHub Issueの下書きへ入れるだけで，利用者がGitHub上で投稿操作を完了するまで送信されません．

## 出典管理と鮮度確認

各出典に情報源の種類，発行元，対象Codex環境，最終確認日を記録し，`#/maintenance/sources`の読み取り専用画面で確認できます．鮮度は最も古い出典確認日を基準として，90日未満を「確認済み」，90日以上180日未満を「近日中に再確認推奨」，180日以上を「要再確認」，日付・URLの欠落や不正を「確認日不明」とします．

`npm run validate:data`は形式上のエラーと確認を要する警告を表示し，`npm run check:freshness`は現在の件数を表示します．`npm run report:freshness`は`.freshness-reports/`へMarkdownとJSONを生成します．レポートは生成物のためGit管理対象外です．

出典を更新する場合は`src/data/recipes.json`の`sourceType`，`relatedSurfaces`，`lastCheckedAt`，URL，補足を人間が確認して変更し，上記3コマンドとテストを実行してください．旧形式データには`node scripts/migrate-source-data.mjs`を利用できますが，移行後の分類と対象環境は必ず人間が確認してください．検査やworkflowは，記事本文や出典を自動で書き換えません．

`.github/workflows/check-content-freshness.yml`は毎週月曜日と手動実行時に検証・レポート生成を行い，`content-freshness-report` artifactを30日間保存します．結果はGitHubの`Actions`タブから確認できます．外部URLへのリンク切れ確認やIssue自動作成は行いません．

## OpenAI公式候補の同期

公式Use cases，Codexドキュメント，製品更新，Changelogから，公開候補となる短いメタデータとリンクを収集します．公開用`recipes.json`は自動変更しません．HTML構造変更，誤分類，既存項目との重複を人間が確認してからrecipe化するためです．本文とStarter prompt全文は保存しません．

最初に書き込みなしで取得結果を確認します．

```powershell
npm run sync:official -- --dry-run
```

問題がなければ同期し，候補レポートを生成・確認します．レポートは`reports/official-candidates.md`と`reports/official-candidates.json`へ生成され，Git管理対象外です．

```powershell
npm run sync:official
npm run report:official-candidates
npm run validate:data
```

候補は`#/maintenance/official-candidates`で状態，対象製品，取得元から絞り込み，CSV／JSONとして保存できます．承認・無視の判断はダウンロードJSONとして保存するか，ひな型生成コマンドをコピーします．ブラウザからrepository内JSONを直接書き換えません．

```powershell
npm run promote:candidate -- --id <candidate-id>
```

このコマンドは`review/recipe-drafts/<candidate-id>.json`へ未確認項目とTODOを含むレビュー用ひな型を新規作成し，`recipes.json`へは追加しません．既存ファイルを上書きしないため，同じIDでは失敗します．

`.github/workflows/sync-official-content.yml`は毎週水曜日と手動実行で同期，レポート，データ検証を行い，候補JSONとレポートをartifactへ14日間保存します．commit，push，Pull Request，Issue，公開recipeの変更は行いません．公式ページのHTML構造変更により，抽出できないフィールドや解析警告が発生し得るため，workflowのログとartifactを必ず人間が確認してください．

## 文書

- [製品仕様](docs/specification.md)
- [データスキーマ](docs/data_schema.md)
- [開発履歴](docs/development_history.md)
- [開発者・Codex向け規約](AGENTS.md)

## 取り扱い上の注意

Codexに関する情報は，「公式情報」「検証済み情報」「一般例」「構想例」を区別し，出典と最終確認日を表示します．それでも製品仕様は変更される可能性があるため，重要な操作ではリンク先の最新情報も確認してください．

APIキー，トークン，個人情報などの秘密情報をリポジトリへ保存しないでください．また，Codexはcommitおよびpushを行いません．`main`ブランチへのpushは，差分を確認したうえでリポジトリ管理者が行います．
