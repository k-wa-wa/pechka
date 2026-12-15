# i18n 運用とキー命名規則

`pechka/frontend` における翻訳カタログ（`lib/i18n/locales/ja.json`、`en.json`）、`@nuage/ui/intl` による型付き `t()` の使い方、型生成・検証の仕組みを定める。

## 使い方

### 基本の呼び出し

Client Component・ページからは `useT()` を呼び出して `t()` を取得する。React 外（汎用ヘルパー・テスト等）では `IntlShape` 互換オブジェクトを渡して `createT(intl)` を使う。

```tsx
import { useT } from "@/lib/i18n/useT";

const t = useT();

t("admin.title");
t("search.results.empty", { query });
```

- 文言の取得は `t()` だけを使う。`lib/i18n/` の外で `formatMessage`・`defineMessages`・`defineMessage`・`FormattedMessage` を使うと `npm run i18n:verify` でエラーになる。
- `@nuage/ui/intl` は先頭に `"use client";` を持つため、Next.js App Router の Server Component から `useT()` / `createT()` を直接呼ばず、Client Component の境界内で呼び出す。
- 日付の書式付け（`toLocaleDateString` 等）は `useLanguage()` の `language`（または `useIntl().locale`）を参照してよい。

### 値で ID を選ぶとき（対応表の書き方）

`string` 型を含む動的なキーの文字列組み立て（例: ``t(`admin.${part}`)``）は型エラーになる。狭いリテラル和集合で組み立てた ID は TypeScript 上で型検査を通る場合でも、コード上に完全なキーの文字列リテラルが現れないため `npm run i18n:verify` の未使用キー検査で落ちる。状態や種別ごとに文言を切り替えるときは、`satisfies Record<X, MessageId>` で網羅性を検査した対応表を置き、引いてから `t()` に渡す。

```ts
const STATUS_TEXT_IDS = {
  published: "subtitleEditor.status.publishedText",
  draft: "subtitleEditor.status.draftText",
} as const satisfies Record<TrackStatus, MessageId>;

t(STATUS_TEXT_IDS[status]);
```

- 選択結果がユニオン型になるとき、`t()` は候補すべての文言に足りる引数を要求する（引数の要らない候補だけなら引数なし、引数の要る候補が混ざるなら該当引数が必須になる）。

### 型生成と検査（`i18n:types` / `i18n:verify`）

設定は `frontend/nuage-i18n.config.mjs` に置き、CLI は `@nuage/ui/intl` の `nuage-i18n-types` / `nuage-i18n-verify` を使用する。
1. 翻訳キーの追加・変更時は `lib/i18n/locales/ja.json` と `en.json` を更新し、`npm run i18n:types` を実行して `lib/i18n/generated/messageArgs.ts` を再生成し、コミットする。
   - 基準ロケール（`ja.json`）の ICU 構文を `@formatjs/icu-messageformat-parser` で解析し、ID ごとの引数型を生成する（`plural`/`selectordinal`/`number` は `number`、`select` はリテラルユニオン（`other` があれば `string` を追加）、`date`/`time` は `Date | number`、その他 `{x}` は `string`、引数なしは `{}`、リッチテキストタグはエラー）。
2. `npm run i18n:verify` は次の項目を一括検査する。
   - 全対応ロケール（`ja`, `en`）のカタログ存在・空文字禁止・ICU 構文
   - ロケール間のキー一致と ICU 引数構造一致
   - `app` / `components` / `lib` 配下の `.ts` / `.tsx`（カタログ・生成物を除く）の AST 文字列リテラル走査による未使用キーの不在
   - キーの辞書順および命名規則（`DEFAULT_KEY_NAMING_RULES`）
   - `lib/i18n/generated/messageArgs.ts` が最新であること（不一致なら `npm run i18n:types` を促す）
   - `lib/i18n/` 外での `formatMessage`・`defineMessages`・`defineMessage`・`FormattedMessage` 未使用
3. `npm run check` は `i18n:verify` と `typecheck`（`tests/i18n.typecheck.ts` を含む）を実行し、`t()` の ID・引数契約と生成物の鮮度を検証する。

---

## キー命名規則

キーは 2〜4 階層とし、各階層は lowerCamel（`^[a-z][a-zA-Z0-9]*$`）で書く。

```text
<スコープ>.<区画>.<状態>.<項目>
```

| 階層     | 必須か | 内容                                                                      | 例                                       |
| -------- | ------ | ------------------------------------------------------------------------- | ---------------------------------------- |
| スコープ | 必須   | 画面、シェル、または機能部品群                                            | `home`, `admin`, `nav`, `subtitleEditor` |
| 区画     | 任意   | タブ、セクション、モーダル内領域、サブビュー。区画が 1 つしかなければ省く | `filter`, `sort`, `table`, `cue`         |
| 状態     | 任意   | 区画の状態や種類の違い                                                    | `video`, `vr`, `published`               |
| 項目     | 必須   | 役割を表す語で終える                                                      | `title`, `label`, `ariaLabel`, `empty`   |

## 項目の語彙

末尾の階層は、次の役割を表す語彙で終える（`DEFAULT_KEY_NAMING_RULES`）。
- `title`: 画面・セクション・モーダル・テーブル列等の見出し
- `subtitle`: サブタイトル・副題
- `label`: 画面に出る操作要素（ボタン・リンク・フォーム項目・選択肢等）の名前
- `ariaLabel`: 画面に出ない読み上げ用の名前（`aria-label`、`IconButton` の `label`、`title` 属性等）
- `placeholder`: 入力欄のプレースホルダー
- `description`: 設定選択肢や機能の補足説明
- `note`: 注記・フッター・入力ヒント・注意書き
- `empty`: 一覧や検索結果が空のときの文言
- `toast`: トースト通知の文言
- `alt`: 画像の代替テキスト
- `text`: 上記以外の地の文（ステータス表記・経過時間・件数表現・読み込み中表示等）

同じ区画に同じ役割の項目が複数あるときは、`backHomeLabel` や `publishLabel` のように `<対象><役割>` の形にする（役割語を大文字始まりの接尾辞にする）。

## スコープの一覧

各画面・シェル・部品とスコープの対応は次のとおりである。

### 画面・ルート

- `home`: `components/HomeView.tsx`、`components/ChannelView.tsx`（共通のコンテンツ一覧・種別フィルタ）
- `contentDetail`: `components/ContentDetailView.tsx`
- `admin`: `components/AdminView.tsx`、`components/AdminTable.tsx`
- `notFound`: `app/not-found.tsx`

### シェル・共通パネル・モーダル

- `nav`: `components/CockpitShell.tsx`（サイドバーナビゲーション・モバイルタブ・チャンネル一覧）
- `search`: `components/SearchModal.tsx`、`components/SearchPanel.tsx`
- `settings`: `components/SettingsModal.tsx`、`components/SettingsPanel.tsx`

### 機能部品・編集モーダル

- `player`: `components/ContentPlayer.tsx`、`components/VideoPlayer.tsx`、`components/VrViewer.tsx`
- `documentViewer`: `components/DocumentViewer.tsx`
- `editModal`: `components/EditModal.tsx`
- `uploadModal`: `components/UploadModal.tsx`
- `subtitleEditor`: `components/SubtitleEditorModal.tsx`

## 横断の名前空間

画面・部品をまたぐ横断的な名前空間は末尾の項目語彙検査を免除する。各階層は lowerCamel とし、2〜4 階層とする。
- `common.<語>` / `common.<群>.<語>`: 2 つ以上の画面・部品で同じ意味に使う語（例: `common.cancel`, `common.itemsCount`, `common.noContents`）
- `error.<領域>.<コード>`: エラーメッセージ（例: `error.document.loadFailed`, `error.admin.archiveFailed`）
- `ui.<NuageUILabels のキー>`: `@nuage/ui` 共通ラベル（`lib/i18n/uiLabels.ts` で束ねる）
- `locale.name.<コード>`: 表示言語名（例: `locale.name.ja`, `locale.name.en`）

## 運用原則

- **同じ意味の文言は 1 つのキーにまとめる**: 画面や部品ごとに複製しない。逆に、字面が同じでも文脈や意味が異なるものは分ける。
- **辞書順の維持と機械検査**: カタログのキーは辞書順で並べる。規則への適合は `npm run i18n:verify` で自動検査する。
- **全ロケール同一構成**: `ja.json` と `en.json` は同じキー集合・ICU 引数構造を持つ。

## 例

- 2 階層（区画・状態なし）: `admin.title`, `notFound.backHomeLabel`, `editModal.saveLabel`
- 3 階層（区画あり）: `home.filter.ariaLabel`, `admin.sort.updatedDescLabel`, `search.results.empty`
- 3 階層（状態あり）: `player.video.empty`, `subtitleEditor.status.publishedText`
- 横断: `common.cancel`, `error.upload.failed`, `ui.badgeCount`, `locale.name.ja`
