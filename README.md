# 予定帳

時間割・予定・カレンダーをブラウザだけで管理する自分用アプリ。GitHub Pages に置いた単体版として動く。

## 直すときの流れ
どの端末からでも **`git pull` → `src/` を編集 → `git push origin main`** するだけで、GitHub Actions（`.github/workflows/pages.yml`）が自動でテスト・型チェック・ビルドを実行し、GitHub Pages へ反映されます。

1. `git pull` で最新のソースを取り込む
2. `src/` の中を直す（下の「ファイルの役割」を見て、直したい場所のファイルを開く）
3. 必要に応じて手元で確かめる
   - `npm test`：組み立て → 計算のテスト（祝日・週・色・.ics・同期など）
   - `npm run check`：型の確認（TypeScript でコードを調べるだけ。アプリは変わらない）
   - `npm run e2e`：ブラウザで実際に押して確かめる（追加・編集・削除・元に戻す・一覧・検索・フォーカス・複数タブ・日付の切り替わり）。Chrome が要る。場所は `CHROME_PATH` で指定（なければ `/usr/bin/google-chrome`）
4. `git push origin main` で反映する（自動で `dist/public/` が組み立てられ、GitHub Pages へ公開される）

初回だけ `npm install`（Node.js 20 以上が必要。テスト用の jsdom・TypeScript・playwright-core を入れる）。組み立てだけなら `node build.js`（追加のパッケージ不要）。

## 書くときの決まり
- 画面の HTML は `html`…`` で組み立てる。`${}` に入れた値は自動でエスケープされる。組み立てたものどうしを `+` でつながず、`html` の中に入れる（`+` でつなぐと次に入れたとき二重にエスケープされる）
- ファイルをまたいで使う状態は `view`（どの日・週・月を見ているか）・`dlg`（ダイアログ）・`store`（保存）にまとめる
- 保存データの形や意味を大きく変えるときは、`06-store.js` の `DATA_V` を上げて `norm()` を更新する
- 見た目は `style.css` に書く（HTML に `style="…"` を書かない。授業の色 `--c` などの値だけは例外）

## ファイルの役割
`src/js/` のファイルは番号順に1つの `{ }` の中へつながる。関数や変数はファイルをまたいで使える。

| ファイル | 中身 |
| --- | --- |
| `src/index.html` | 画面の骨組み。`<!--STYLE-->` と `<!--SCRIPT-->` に組み立て時に中身が入る |
| `src/style.css` | 見た目（印刷物・罫線・白黒＋朱）。上から 見出し → タブ → 各画面 → ダイアログ → スマホ の順 |
| `src/sw.js` | オフラインキャッシュ用の Service Worker（組み立て時に `dist/public/sw.js` を生成） |
| `src/data/empty.js` | 公開用の空の初期データ |
| `01-core.js` | DOM の道具、自動でエスケープする HTML テンプレート `html``…```、定数 |
| `03-util.js` | 日付・時刻・文字列の道具、状態 `S` |
| `04-look.js` | 設定値 `cf()`、見た目の適用、白地/黒地ボタン |
| `05-color.js` | 授業の色の自動割り当て `autoColor()`・`bestColor()`（時間割で近くに並ぶ科目ほど見分けやすい色に） |
| `05-rules.js` | 祝日の計算、リンク化 |
| `06-store.js` | 保存・読み込み・データの整形 `norm()`・元に戻す |
| `07-model.js` | 予定の整合性 `fixEv()`、授業がある日の判定 `classDay()` |
| `08-items.js` | ある日の項目一覧 `itemsOn()`、時刻の計算、上の帯 |
| `09-parts.js` | 画面の部品（日の注記、予定の行、小さな一覧） |
| `10`〜`14` | 各画面（今日・週 / 時間割・タイムスケジュール / カレンダー / 一覧） |
| `15-render.js` | 描き直しと画面の切り替え |
| `16-dialog.js` | 閲覧・編集ダイアログ（予定・授業・タイムスケジュール）の組み立て・確認・閉じる |
| `16-save.js` | 編集ダイアログの操作と保存 |
| `16-toast.js` | 下に出る知らせ・元に戻す・削除 |
| `17-events.js` | 全体のクリック・キーボード操作 |
| `17-list-edit.js` | 一覧の表でのその場編集・絞り込み |
| `17-terms-edit.js` | クオーター・時限・休業日・試験期間・振替の編集 |
| `18-search.js` | 全体検索・キー操作の一覧 |
| `19-gist.js` | Gist 同期 |
| `20-prefs.js` | 設定画面・スマホの＋とスワイプ |
| `21-files.js` | ファイルの保存 |
| `21-ics.js` | iPhone のカレンダー用 .ics |
| `21-json.js` | JSON バックアップ・自動の控え・整理 |
| `24-boot.js` | 起動の手順、テスト用の入口 |
| `tests/test.js` | 公開版のテスト（今日を 2026-12-02 10:50 に固定） |
| `tests/e2e.js` | ブラウザでの操作テスト |
| `types/check.d.ts`・`tsconfig.json` | 型の確認の設定 |

## GitHub Pages に置く
1. Settings → Pages → Build and deployment の Source を **GitHub Actions** にする
2. `main` ブランチへ push すると `.github/workflows/pages.yml` が `dist/public/` を組み立てて自動公開する（手動再実行も Actions タブから可能）
3. `https://<ユーザー名>.github.io/<リポジトリ名>/` で開ける。iPhone は Safari の共有 →「ホーム画面に追加」。オンラインで1度開くと Service Worker がアプリ本体をキャッシュし、次からはオフラインでも時間割・予定を閲覧・編集できる（Gist 同期はオンライン復帰時に自動で再開）

自分のデータは、設定 →「JSONを書き出す」／「JSONファイルを読み込む」で別端末へ移せます。

## 端末間の同期
設定 →「Gist 同期」に GitHub のトークンを入れる。Fine-grained token なら Account permissions の **Gists** を Read and write、Classic token ならスコープ **gist** だけにする。トークンはその端末のブラウザにだけ保存される。secret gist は一覧に出ないが、URL を知る人は読める。
