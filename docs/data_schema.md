# データスキーマ

## 1．目的

逆引きコンテンツをUIから分離し，検索，詳細表示，手順書生成，出典確認を一貫して行えるようにする．第1版ではJSONをコンテンツの正本とし，TypeScript型とビルド前のデータ検証で整合性を保つ．

## 2．関連ファイル

| ファイル | 役割 |
| --- | --- |
| `src/types/recipe.ts` | 逆引き項目，カテゴリ，実例，出典，用語，類義語のTypeScript型 |
| `src/data/recipes.json` | 逆引き項目 |
| `src/data/categories.json` | カテゴリマスター |
| `src/data/glossary.json` | 画面や文書で使う用語 |
| `src/data/synonyms.json` | 検索で共通利用する表記揺れと類義語のグループ |
| `scripts/validate-data.mjs` | JSONの実行時検証 |

`npm run validate:data`で4つのJSONを検証する．`npm run build`も最初に同じ検証を実行するため，不正なデータは公開ビルドへ進まない．

## 3．設計原則

- IDは小文字英数字とハイフンからなる永続的な値とし，表示名を変更しても変えない．
- 日付は`YYYY-MM-DD`形式とする．
- 確認済み出典のURLは`https://`とする．
- 情報分類，難易度，リスク，注意事項の重要度は列挙値とする．
- 実例は`kind`，出典は`verificationStatus`による判別unionとする．
- 未確認出典はURLと確認日を`null`にし，未確認理由を`note`へ記録する．
- 任意HTMLは保存せず，プレーンテキストを基本とする．
- 未知の追加フィールドを検証で一律拒否せず，将来の段階的な拡張を可能にする．

## 4．概念モデル

```text
CodexRecipe
 ├─ category -> Category.id
 ├─ inputs[]
 ├─ outputs[]
 ├─ steps[]
 ├─ cautions[]
 ├─ samplePrompts[]
 ├─ examples[] -> RecipeExample
 └─ sources[] -> Source

GlossaryEntry
 └─ relatedIds[] -> GlossaryEntry.id

SynonymGroup
 └─ terms[]
```

カテゴリは独立したマスターとして管理し，逆引き項目の`category`からIDで参照する．第1版は単一カテゴリとし，複数カテゴリが必要になった場合は互換性と移行方法を定めてから変更する．

## 5．CodexRecipe

| 項目 | 型 | 必須 | 規則 |
| --- | --- | --- | --- |
| `id` | `string` | 必須 | 全逆引き項目で一意 |
| `title` | `string` | 必須 | 日本語の表示名 |
| `summary` | `string` | 必須 | 一覧表示向けの概要 |
| `category` | `string` | 必須 | 存在する`Category.id` |
| `keywords` | `string[]` | 必須 | 1件以上 |
| `aliases` | `string[]` | 必須 | 表記揺れや別名．なければ空配列 |
| `surfaces` | `string[]` | 必須 | 利用可能なCodexサーフェスを1件以上指定 |
| `difficulty` | `Difficulty` | 必須 | `beginner`，`intermediate`，`advanced` |
| `riskLevel` | `RiskLevel` | 必須 | `low`，`medium`，`high` |
| `status` | `RecipeStatus` | 必須 | 情報分類を表す5値 |
| `prerequisites` | `string[]` | 必須 | 前提がなければ空配列 |
| `inputs` | `RecipeInput[]` | 必須 | 入力がなければ空配列 |
| `outputs` | `RecipeOutput[]` | 必須 | 1件以上 |
| `steps` | `RecipeStep[]` | 必須 | 1件以上 |
| `cautions` | `RecipeCaution[]` | 必須 | 注意がなければ空配列 |
| `samplePrompts` | `SamplePrompt[]` | 必須 | 1件以上 |
| `examples` | `RecipeExample[]` | 必須 | 例がなければ空配列 |
| `sources` | `Source[]` | 必須 | 1件以上 |
| `lastVerifiedAt` | `string \| null` | 必須 | 項目全体の最終検証日．未検証は`null` |
| `extensions` | `Record<string, unknown>` | 任意 | 将来拡張用 |

### status

| 値 | 意味 | 必須条件 |
| --- | --- | --- |
| `official` | 公式一次情報を直接反映した内容 | 確認済み公式出典と`lastVerifiedAt`が必要 |
| `verified` | 本プロジェクトで条件と結果を検証した内容 | `lastVerifiedAt`が必要 |
| `general` | 一般的な作業例であり，結果を保証しない内容 | 未検証の場合は`lastVerifiedAt: null` |
| `concept` | 未検証の構想や将来像 | 現行機能と誤認させない説明が必要 |
| `experimental` | 限定条件で試行中の内容 | 条件と観測結果を実例側に記録する |

`status`は情報の確からしさを表す．公開・下書き・廃止などの編集状態とは分離する．編集状態が必要になった場合は，`publicationState`などの別フィールドとして追加する．

## 6．カテゴリ

`Category`は次を持つ．

- `id`：一意の固定ID．
- `label`：画面に表示する日本語名．
- `description`：対象範囲の説明．
- `order`：0以上の整数による表示順．
- `aliases`：検索や移行に使う別名．
- `extensions`：任意の将来拡張領域．

### 6.1 類義語

`SynonymGroup`は，一つの概念として検索する語をまとめる．`id`は全グループで一意な小文字英数字とハイフンの値とし，`terms`には正規化後も異なる語を2件以上指定する．同じ正規化済み語を複数グループへ重複登録してはならない．

複数項目で共通する表記揺れや類義語は`synonyms.json`へ記録する．特定項目だけの別名は`CodexRecipe.aliases`へ残す．類義語グループを特定のrecipe IDへ結合しないため，将来の項目追加でも同じ語彙を再利用できる．

## 7．実例

`RecipeExample`は`kind`による判別unionである．事実と構想を同じ形で扱わない．

| kind | 用途 | 日付 |
| --- | --- | --- |
| `verified` | 条件と結果を本プロジェクトで確認した実例 | `verifiedAt`必須 |
| `general` | 結果を保証しない一般例 | `verifiedAt: null` |
| `concept` | 未検証の構想例 | `verifiedAt: null`，未検証事項と制約が必須 |
| `experimental` | 限定条件での試行例 | `verifiedAt`は日付または`null` |

一般例では`scenario`と`expectedResult`，構想例では`expectedUse`，`unverifiedPoints`，`constraints`を記録する．検証済み実例では`result`，`verificationConditions`，`verifiedAt`を記録する．

## 8．出典

`Source`は`verificationStatus`による判別unionである．

### 確認済み出典

- `verificationStatus`は`verified`とする．
- `url`は有効なHTTPS URLとする．
- `lastCheckedAt`へ，記述との整合性を最後に確認した日を記録する．
- `kind`は`official`，`primary`，`secondary`のいずれかとする．
- 出典が項目の全手順を直接裏付けない場合は，その範囲を`note`へ明記する．

### 未確認出典

- `verificationStatus`は`unverified`とする．
- `kind`は`unconfirmed`とする．
- `url`と`lastCheckedAt`は`null`とする．
- 未確認である理由と，項目を一般例または構想例として扱う旨を`note`へ記録する．

未確認出典を持つデータは，確認済み情報として表示してはならない．公開用データへ含める場合は，画面でも未確認ラベルを明示する．

### 出典管理フィールド

既存互換のため`kind`と`verificationStatus`を保持し，次のフィールドを追加する．

| 項目 | 型 | 規則 |
| --- | --- | --- |
| `sourceType` | `SourceType` | `official`，`official-help`，`official-github`，`primary`，`secondary`，`community`，`unknown` |
| `relatedSurfaces` | `SourceSurface[]` | `app`，`cli`，`ide`，`cloud`，`web`，`sdk`，`github-action`，`general`から1件以上 |
| `lastCheckedAt` | `string \| null` | 確認済みは`YYYY-MM-DD`，未確認は`null` |

`official`，`official-help`，`official-github`はOpenAI公式に限定し，許可URL規則を`src/freshness/contentFreshness.mjs`へ一元化する．`github.com/openai/`はOpenAI公式GitHub，`github.com/actions/`はGitHub公式でありOpenAI公式ではない．GitHub，Git，Dockerなど提供元自身の資料は`primary`として記録し，発行元で識別する．

### 鮮度判定

| 状態 | 判定 |
| --- | --- |
| `current` | 最古確認日から90日未満 |
| `check-soon` | 90日以上180日未満 |
| `stale` | 180日以上 |
| `unknown` | 出典なし，URL・日付の欠落または不正，未来日 |

複数出典では最も古い確認日を使う．日付境界はUTCの日単位で計算し，90日と180日の設定を同じ共通モジュールで管理する．欠落出典が1件でもあれば，安全側に倒して項目全体を`unknown`とする．判定は表示と報告のみに使用し，本文を変更しない．

## 9．検証規則

`scripts/validate-data.mjs`は，少なくとも次を検出する．

- 4つのJSONの構文エラー．
- 逆引き項目，カテゴリ，用語，類義語グループ，および各項目内のID重複．
- 必須文字列，必須配列，boolean値の欠落または型違い．
- 存在しないカテゴリ参照と用語参照．
- `status`，`difficulty`，`riskLevel`，`kind`などの不正な列挙値．
- `YYYY-MM-DD`でない日付，実在しない日付，未来日．
- 確認済み出典の不正URLと確認日の欠落．
- 未確認出典にURLまたは確認日が設定された状態．
- `official`または`verified`項目の最終検証日欠落．
- `official`項目の確認済み公式出典欠落．
- 実例種別ごとの必須項目欠落．
- 類義語グループの語数不足，空文字，正規化後の語の重複．
- `sourceType`と`relatedSurfaces`の不正値，出典ID・URLの項目内重複．
- URLと日付の形式，未来日，OpenAI公式分類と許可公式URLの不一致．

出典なし，URL・最終確認日の欠落，OpenAI公式出典なし，180日以上未確認は警告とする．形式不正，未来日，不正分類，重複はエラーとし，エラー時だけ終了コード1にする．

検証成功時は，逆引き項目，カテゴリ，用語，類義語グループの件数を表示する．失敗時はすべての検出結果を表示し，終了コード1を返す．

## 10．検索用データ

第1版のキーワード検索対象は，`title`，`keywords`，`aliases`，`summary`，`steps`，`examples`とする．手順はタイトル，説明，コマンドを，実例は共通のタイトルと概要に加えて，種別ごとの状況，結果，条件，制約を検索する．元データは保持し，検索時にUnicode NFKC正規化，英字の小文字化，前後空白の除去，連続空白の統一，ハイフン，アンダースコア，一部の記号の区切り化を行う．空白を除いた比較によって`ROS2`と`ROS 2`のような表記も一致させる．

共通類義語は`synonyms.json`で検索時に展開し，項目固有の`aliases`と併用する．フィールド重みは`title: 5`，`keywords: 4`，`aliases: 4`，`summary: 2`，`steps: 1`，`examples: 1`とする．完全一致，前方一致，部分一致，軽度の編集距離によるあいまい一致に段階的な加点を行い，すべての入力語が一致した項目を合計関連度の降順で表示する．0件時の近似候補は，一部の入力語の一致と文字bigramの類似度から最大5件を選ぶ．日本語の形態素解析や意味ベクトル検索は第1版の必須要件としない．

絞り込みには`category`，`difficulty`，`riskLevel`，`status`，`surfaces`，`outputs[].label`を使用する．同じフィルタ内はOR，異なるフィルタと検索語の間はANDとして扱う．フィルタ用の値をJSONへ重複して追加せず，既存フィールドから選択肢を生成する．

## 11．OpenAI公式候補データ

`official-sources.json`は取得元を管理し，`id`，`name`，`entryUrl`，`sourceKind`，`publisher`，`allowedHosts`，`enabled`，`crawlDepth`，`includePatterns`，`excludePatterns`，`lastSyncedAt`，`note`を持つ．`sourceKind`は`use-case-index`，`use-case-detail`，`documentation`，`whats-new`，`changelog`とする．

`official-candidates.json`は公開前の候補であり，次を保持する．

| 区分 | フィールド |
| --- | --- |
| 識別・出典 | `id`，`sourceId`，`sourceUrl`，`canonicalUrl`，`sourceKind` |
| 抽出情報 | `officialTitle`，`officialSummary`，`categories`，`taskTypes`，`difficulty`，`timeHorizon`，`productScope`，`relatedLinks`，`hasBestFor`，`hasStarterPrompt` |
| 同期状態 | `discoveredAt`，`lastSeenAt`，`sourceLastModified`，`contentHash`，`status` |
| レビュー | `matchedRecipeIds`，`matchReason`，`reviewNotes` |

`status`は`new`，`review-required`，`approved`，`merged`，`ignored`，`source-changed`，`source-removed`，`productScope`は`codex`，`chatgpt`，`codex-and-chatgpt`，`unknown`とする．概要など公式HTMLに存在しない任意情報は空文字または`null`で保持し，推測で補完しない．

`ignored-candidates.json`は無視判断を同期後も維持するための候補一覧，`source-sync-state.json`は最終実行日時，成功日時，連続未出現回数，取得失敗，解析警告を保持する．取得失敗がある同期では連続未出現回数を進めない．

候補データは公開recipeとは独立し，`promote:candidate`も`review/recipe-drafts/`へ未確認のひな型を生成するだけとする．

## 12．拡張方針

- 新しい任意情報は，既存利用側を壊さない任意フィールドまたは`extensions`から始める．
- 新しい列挙値は，TypeScript型，検証処理，語彙，表示仕様を同じ変更で更新する．
- 必須フィールドの追加や型変更では，既存JSONの移行手順とスキーマ版管理を先に決める．
- カテゴリIDや項目IDを変更する場合は，新旧IDの対応を残す．

## 13．未決定事項

- JSON Schemaなど，外部ツールでも利用できる形式を併設するか．
- `publicationState`とスキーマバージョンを導入する時期．
- サーフェスの追加・廃止に対応するマスターを別JSONへ分離するか．
- 出典確認の有効期限と期限切れ表示の基準．
- 1項目へ複数カテゴリを設定する必要性．
- データ件数増加時に出典を共通マスターへ分離するか．
