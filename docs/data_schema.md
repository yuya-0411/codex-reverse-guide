# データスキーマ

## 1．目的

逆引きコンテンツをUIから分離し，検索，詳細表示，手順書生成，情報更新の確認を一貫して行えるようにする．第1版では，JSONまたはTypeScriptファイルをビルド時にアプリへ同梱する．採用形式は実装開始時に確定する．

## 2．設計原則

- IDは永続的かつ一意とし，表示名を変更しても変えない．
- 日付は`YYYY-MM-DD`形式とする．
- URLは`https://`を原則とする．
- 各逆引き項目は，少なくとも1件の出典と最終確認日を持つ．
- 情報分類は列挙値とし，任意の文字列を許可しない．
- 実例と構想例は同じ配列へ混在させず，型または`kind`で明確に区別する．
- 表示順に依存する参照ではなく，IDで関連付ける．
- Markdownやプレーンテキストを基本とし，任意HTMLは保存しない．

## 3．概念モデル

```text
ReverseEntry
 ├─ CategoryId[]
 ├─ Source[]
 ├─ Caution[]
 ├─ PromptExample[]
 ├─ UsageExample[]
 ├─ ConceptExample[]
 └─ ProcedureTemplate?
     ├─ TemplateField[]
     └─ ProcedureStepTemplate[]
```

カテゴリは独立した`Category`として管理し，`ReverseEntry.categoryIds`から参照する．

## 4．TypeScript型案

次は設計上の型案であり，アプリ本体の実装コードではない．実装時に検証ライブラリの採否を含めて調整する．

```ts
type InformationKind =
  | "official"
  | "verified"
  | "general-example"
  | "concept";

type CautionLevel = "info" | "caution" | "warning";

interface Category {
  id: string;
  label: string;
  description: string;
  order: number;
}

interface Source {
  id: string;
  title: string;
  publisher: string;
  url: string;
  kind: "official" | "primary" | "secondary";
  lastCheckedAt: string;
  note?: string;
}

interface Verification {
  environment: string;
  procedure: string[];
  result: string;
  verifiedAt: string;
}

interface Caution {
  id: string;
  level: CautionLevel;
  title: string;
  body: string;
}

interface PromptExample {
  id: string;
  title: string;
  prompt: string;
  placeholders: string[];
  note?: string;
}

interface UsageExample {
  id: string;
  kind: "verified" | "general-example";
  title: string;
  summary: string;
  prerequisites: string[];
  actions: string[];
  result: string;
  checkedAt?: string;
  sourceIds: string[];
}

interface ConceptExample {
  id: string;
  kind: "concept";
  title: string;
  expectedUse: string;
  unverifiedPoints: string[];
  constraints: string[];
}

interface TemplateField {
  id: string;
  label: string;
  description?: string;
  inputType: "single-line" | "multi-line" | "select";
  required: boolean;
  defaultValue?: string;
  options?: string[];
  placeholder?: string;
}

interface ProcedureStepTemplate {
  id: string;
  titleTemplate: string;
  bodyTemplate: string;
  cautionIds: string[];
}

interface ProcedureTemplate {
  id: string;
  title: string;
  description: string;
  fields: TemplateField[];
  prerequisiteTemplates: string[];
  steps: ProcedureStepTemplate[];
  markdownFileNameTemplate: string;
}

interface ReverseEntry {
  id: string;
  slug: string;
  title: string;
  summary: string;
  informationKind: InformationKind;
  categoryIds: string[];
  keywords: string[];
  purpose: string;
  prerequisites: string[];
  body: string;
  cautions: Caution[];
  promptExamples: PromptExample[];
  usageExamples: UsageExample[];
  conceptExamples: ConceptExample[];
  sources: Source[];
  verification?: Verification;
  procedureTemplate?: ProcedureTemplate;
  lastCheckedAt: string;
  createdAt: string;
  updatedAt: string;
  status: "draft" | "published" | "archived";
}
```

## 5．項目ごとの規則

### ReverseEntry

| 項目 | 必須 | 規則 |
| --- | --- | --- |
| `id` | 必須 | 一意の固定ID．例：`entry-001` |
| `slug` | 必須 | URLやファイル名に利用可能な一意のASCII文字列 |
| `title` | 必須 | 一覧と詳細に表示する日本語名 |
| `summary` | 必須 | 一覧表示向けの短い説明 |
| `informationKind` | 必須 | 4分類のいずれか |
| `categoryIds` | 必須 | 存在するカテゴリIDを1件以上指定する |
| `keywords` | 必須 | 検索用の語と表記揺れを1件以上指定する |
| `purpose` | 必須 | 利用者が達成する目的 |
| `prerequisites` | 必須 | 前提がなければ空配列 |
| `body` | 必須 | 詳細本文．Markdownまたはプレーンテキスト |
| `cautions` | 必須 | 注意がなければ空配列 |
| `promptExamples` | 必須 | サンプルがなければ空配列 |
| `usageExamples` | 必須 | 実例がなければ空配列 |
| `conceptExamples` | 必須 | 構想例がなければ空配列 |
| `sources` | 必須 | 1件以上．出典なしの公開を許可しない |
| `verification` | 条件付き | `informationKind`が`verified`の場合は必須 |
| `procedureTemplate` | 任意 | 手順書を生成できる項目に設定する |
| `lastCheckedAt` | 必須 | 項目全体の最終確認日 |
| `status` | 必須 | 公開ビルドには`published`のみ含める |

### Source

- `lastCheckedAt`は，リンクへ最後にアクセスした日ではなく，当該記述との整合性を確認した日とする．
- 公式情報の根拠には，可能な限り`kind: "official"`の出典を含める．
- リンク切れでも履歴上必要な出典は削除せず，`note`へ状態を記録し，代替出典を追加する．
- 1つの出典を複数項目で共有する構造は，将来の件数増加時に検討する．第1版案では項目内に保持する．

### ProcedureTemplate

- テンプレート中の置換トークンは`{{fieldId}}`形式を候補とする．正式な構文は実装開始前に確定する．
- トークンに対応する`TemplateField.id`が存在しなければならない．
- 置換値は文字列として扱い，HTMLとして解釈しない．
- 必須フィールドが空の場合は生成完了扱いにせず，エラーを表示する．
- Markdown出力時は，見出し，リスト，コードブロックを壊さないエスケープ方針を定める．

## 6．検証規則

ビルドまたはテスト時に，少なくとも次を検証する．

- `id`と`slug`が全項目で一意である．
- 必須文字列が空でない．
- 日付が`YYYY-MM-DD`形式であり，実在する日付である．
- `lastCheckedAt`が未来日でない．
- `updatedAt`が`createdAt`より前でない．
- `categoryIds`と`cautionIds`の参照先が存在する．
- すべての公開項目に出典が1件以上ある．
- `verified`項目に検証情報がある．
- `official`項目に公式出典がある．
- 構想例の`kind`が`concept`である．
- URLが許可したスキームを使用する．
- テンプレートの全トークンに対応するフィールドがある．
- `published`の本文に未解決のプレースホルダーや秘密情報らしい文字列がない．

## 7．検索用データ

初期版は，`title`，`summary`，`keywords`，カテゴリ名，`body`，`promptExamples.prompt`を正規化してブラウザ内で照合する．元データは保持し，検索用に次の処理を検討する．

- Unicode正規化
- 英字の小文字化
- 全角・半角空白の統一
- 連続空白の圧縮
- 必要最小限の表記揺れ辞書

日本語の形態素解析は第1版の必須要件としない．データ件数と検索品質を確認してから採否を決める．

## 8．生成される手順書

手順書はコンテンツデータそのものではなく，`ProcedureTemplate`と利用者入力からブラウザ内で一時生成する．標準構成は次のとおりとする．

1. タイトル
2. 目的
3. 情報分類と生成日
4. 前提条件
5. 手順
6. 注意事項
7. サンプルプロンプト
8. 出典と最終確認日

利用者入力は永続化せず，解析用途にも送信しない．将来ローカル保存を追加する場合は，保存範囲，削除方法，機密情報への注意を別途仕様化する．

## 9．未決定事項

- JSONとTypeScriptのどちらを正本とするか
- 実行時検証ライブラリを採用するか
- 共通出典を別ファイルへ正規化する時期
- Markdown本文の許可記法とサニタイズ方式
- 検索用の表記揺れ辞書と順位付け
- 情報の確認期限と期限切れ表示の基準
- IDとslugの命名規則の詳細
- 手順テンプレートの置換構文とエスケープ規則
