# 開発履歴

重要な方針，仕様，実装上の決定を新しい日付が上になるように記録する．軽微な文言修正のみの場合は，必要に応じて関連する項目へまとめる．

## 2026-07-20

### GitHub Pages workflowのNode.js 24対応

- GitHub Pages関連ActionをNode.js 24対応版へ更新した．
- `actions/configure-pages`をv6，`actions/upload-pages-artifact`をv5，`actions/deploy-pages`をv5へ更新した．
- Pagesサイトが未有効の場合に`Get Pages site failed`となることと，GitHubの設定画面で`Source`を`GitHub Actions`にする解決手順をREADMEへ追記した．
- `enablement: true`は通常の`GITHUB_TOKEN`以外のトークンを必要とするため，秘密情報と権限を増やさない方針から採用しないことを明記した．

### GitHub Pagesへの自動デプロイ構成

- `main`ブランチへのpushと手動実行を契機とするGitHub Actionsワークフローを追加した．
- GitHub ActionsではNode.js 24とnpmを使用し，`npm ci`，`npm run build`の順に実行する構成とした．
- ビルド成果物`dist/`をGitHub Pages用artifactとしてアップロードし，`github-pages`環境へデプロイする構成とした．
- ワークフローへ`contents: read`，`pages: write`，`id-token: write`の権限を設定した．
- 同時デプロイを制御するため，GitHub Pages用のconcurrency設定を追加した．
- Viteのベースパスがリポジトリ名に対応する`/codex-reverse-guide/`であることを確認した．
- READMEへ，GitHub側の初回設定，公開操作，公開URL，状態確認方法を追記した．

### React，TypeScript，Viteプロジェクトの初期構築

- リポジトリ直下へ，npmを使用するReact，TypeScript，Viteの最小構成を追加した．
- TypeScriptの厳格な型検査と，ESLintによるコード検査を設定した．
- GitHub Pagesのプロジェクトサイトを想定し，Viteのベースパスを`/codex-reverse-guide/`に設定した．
- ページタイトル，ヘッダー，メイン領域，フッターを備えた日本語の仮トップページを追加した．
- PCとスマートフォンで読みやすいレスポンシブレイアウトと，基本的なキーボードフォーカス表示を追加した．
- 検索機能，外部UIライブラリ，バックエンド，データベース，OpenAI APIは追加していない．
- READMEのクイックスタートを，実際のローカル起動および品質確認手順へ更新した．

### 今回追加した主な構成

- `package.json`とTypeScript，Vite，ESLintの設定
- `index.html`
- `src/main.tsx`
- `src/App.tsx`
- `src/index.css`
- `.gitignore`

### 初期方針と第1版仕様の策定

- 「Codex逆引きナビ」の目的，対象利用者，第1版の機能範囲を定義した．
- React，TypeScript，Viteによる静的Webアプリとし，GitHub Pagesで公開する方針を決定した．
- 第1版では，バックエンド，データベース，OpenAI APIを使用しないことを決定した．
- キーワード検索，カテゴリ選択，詳細表示，注意事項，サンプルプロンプト，実例と構想例，テンプレート方式の手順書生成，Markdown保存，ブラウザ印刷によるPDF保存を第1版の対象とした．
- ログイン，管理画面，投稿，課金，チャットなどを第1版の対象外とした．
- コンテンツをJSONまたはTypeScriptデータとして管理し，情報種別，出典，最終確認日を必須とするデータモデル案を定義した．
- 情報を「公式情報」「検証済み情報」「一般例」「構想例」に分類する品質方針を定義した．
- UIと文書は日本語を基本とし，句読点に「，」「．」を使用する方針を定義した．
- APIキーなどの秘密情報を保存しないこと，Codexはcommitとpushを行わないこと，`main`へ無断でpushしないことを開発規約に明記した．
- READMEをクイックスタート中心とし，詳細仕様を`docs/`以下へ分離した．

### 作成した文書

- `AGENTS.md`
- `README.md`
- `docs/specification.md`
- `docs/data_schema.md`
- `docs/development_history.md`

### 保留事項

- カテゴリ体系と初期コンテンツ
- 検索仕様とルーティング方式
- 手順書テンプレートの詳細
- 対応ブラウザとデザイン
- 品質管理ツールとデプロイ手順
- コンテンツ更新・レビュー体制
- ライセンスとアクセス解析

この時点では，アプリ本体のコードを作成していない．
