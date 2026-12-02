# Kiyora（キヨラ）家事サポート

> **授業用の架空サービスです。** 実在の企業・サービスとは関係なく、料金・空き状況・口コミはすべてダミーです。

日付・サービスの種類・価格を比べられる、おしゃれな家事代行サービスのサイトです。
サーバー不要の**静的サイト**なので、そのまま GitHub Pages で公開できます。
外部の比較サイト（トリバゴのようなサイト）から価格を取得できる **JSON API / JavaScript ライブラリ / 予約リンク** も用意しています。

## ページ

| ページ | 内容 |
| --- | --- |
| `index.html` | トップ。サービス一覧、今後2週間の料金ストリップ、料金のしくみ、FAQ |
| `search.html` | 料金を比べる。**サービスで比べる**（同じ日で全サービス）／**日付で比べる**（12週間の料金カレンダー・最安日トップ3） |
| `book.html` | 予約（デモ）。入力内容はどこにも送信されません |
| `developers.html` | 他サイト連携ガイド。コード例とライブデモ |

## 公開のしかた（GitHub Pages）

```bash
git remote add origin https://github.com/<あなたのアカウント>/<リポジトリ名>.git
git branch -M main
git push -u origin main
```

1. GitHub のリポジトリで **Settings → Pages**
2. **Build and deployment** の Source を **Deploy from a branch**、Branch を **main / (root)** にして Save
3. 数分後、`https://<アカウント>.github.io/<リポジトリ名>/` で公開されます

リンクはすべて相対パスなので、`/<リポジトリ名>/` のサブパスでもそのまま動きます。

> 公開後、`api/v1/*.json` の中の `url` を正しいURLにするため、一度だけ次を実行してpushしてください。
> ```bash
> node scripts/build-api.mjs --base https://<アカウント>.github.io/<リポジトリ名>
> git add -A && git commit -m "update api base url" && git push
> ```
> （GitHub Actions を有効にすると、毎日の自動更新でURLも自動で正しくなります。下記）

## ローカルで見る

```bash
python3 -m http.server 8000   # または npm start
# → http://localhost:8000
```

`file://` で直接開いてもサイトは動きますが、JSONを `fetch` する機能（連携の確認など）はサーバー経由で試してください。

## 比較サイトとの連携（要点）

詳しくは `developers.html`（公開後は `/developers.html`）を見てください。

**A. JavaScript ライブラリ**

```html
<script src="https://<アカウント>.github.io/<リポジトリ名>/assets/js/kiyora-core.js"></script>
<script>
  const offer = Kiyora.quote({ service: "waterworks", date: "2026-12-20", hours: 3, plan: "spot" });
  console.log(offer.total, offer.available, offer.url);
</script>
```

**B. JSON API**（GET・認証不要・CORS許可）

| URL | 内容 |
| --- | --- |
| `api/v1/services.json` | サービス一覧・標準カテゴリ・プラン |
| `api/v1/rules.json` | 割増/割引ルール・祝日・休業日・計算式 |
| `api/v1/calendar.json` | 日付ごとの区分と空き枠 |
| `api/v1/offers.json` | **サービス × 日付** の見積り（比較サイト向け） |

**C. 予約リンク**

```
https://<アカウント>.github.io/<リポジトリ名>/book.html?service=waterworks&date=2026-12-20&hours=3&plan=spot&ref=比較サイト名
```

### オファーの形式（抜粋）

```json
{
  "provider": "kiyora",
  "serviceId": "waterworks",
  "serviceName": "水まわり集中おそうじ",
  "category": "cleaning",
  "date": "2026-12-20",
  "hours": 3,
  "plan": "spot",
  "available": true,
  "slotsLeft": 4,
  "baseAmount": 13500,
  "adjustments": [{ "id": "weekend", "label": "土日料金", "rate": 0.1, "amount": 1350 }],
  "total": 14850,
  "effectiveHourly": 4950,
  "url": "https://…/book.html?service=waterworks&date=2026-12-20&hours=3&plan=spot"
}
```

クラスの各サイトで `category`（`cleaning / cooking / laundry / organizing / special`）・`date`・`hours`・`total`（税込・円）・`available`・`url` を揃えておくと、比較サイトで並べやすくなります。

## 料金のルール

`合計 = 基本料金 + Σ round(基本料金 × 増減率)`（基本料金 = 1時間あたり価格 × 時間）

- 割増：土日 +10%／祝日 +15%／直前予約（前日・当日）+15%／大掃除シーズン(12/12〜12/27) +8%／年末特別(12/28〜12/30) +20%／年始(1/3) +20%／GW +10%／お盆 +10%
- 割引：早割 14日前 −5%・30日前 −10%／ロング割 4時間〜 −4%・6時間〜 −8%／定期プラン −7%
- 休業：12/31〜1/2

ルールや料金は `assets/js/kiyora-core.js` の先頭にまとめてあります。変更したら `node scripts/build-api.mjs` でJSONを作り直し、`node scripts/verify.mjs` で確認できます。

## 日付データの更新（任意）

料金は日付に依存するので、JSONは定期的に作り直すのがおすすめです。

- 手動：`node scripts/build-api.mjs`（`--days 180` などで期間を変更。既定は今日から90日）
- 自動：`.github/workflows/refresh-api.yml` が毎日実行します。リポジトリの **Settings → Actions → General → Workflow permissions** を **Read and write permissions** にしてください。

JavaScript ライブラリ（`Kiyora.quote` など）は、ブラウザで開いた「今日（日本時間）」を基準にその場で計算するため、JSONの更新がなくても最新です。

## ファイル構成

```
index.html / search.html / book.html / developers.html
assets/
  css/style.css          デザイン
  js/kiyora-core.js      サービス定義・料金計算・空き状況・比較ヘルパー（ブラウザ/Node両対応）
  js/ui.js               共通UI（アイコン・書式・ナビ）
  js/home.js, search.js, book.js, developers.js
  img/favicon.svg
api/v1/*.json            外部サイト向けの静的JSON（scripts/build-api.mjs で生成）
scripts/build-api.mjs    JSON生成
scripts/verify.mjs       料金ロジックとJSONの検証
.github/workflows/       JSONの毎日更新（任意）
```

## 使っているもの

- HTML / CSS / バニラJavaScript（ビルド不要、ライブラリ依存なし）
- Google Fonts（Shippori Mincho / Zen Kaku Gothic New）— オフラインでは自動で標準フォントになります

## 注意

授業用の課題として制作した架空のサービスです。実際の予約・決済・個人情報の取得は行いません。
