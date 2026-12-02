#!/usr/bin/env node
/**
 * 外部サイト向けの静的 JSON API (api/v1/*.json) を生成します。
 *
 *   node scripts/build-api.mjs
 *   node scripts/build-api.mjs --days 180
 *   node scripts/build-api.mjs --base https://alice.github.io/kiyora-housework
 *
 * 生成されるファイル
 *   api/v1/services.json  サービス一覧・カテゴリ・プラン
 *   api/v1/rules.json     料金ルール（割増・割引・祝日・休業日）
 *   api/v1/calendar.json  日付ごとの曜日区分・割増・空き枠
 *   api/v1/offers.json    「各サービス × 各日付」の標準オファー（比較サイトが一番使いやすい）
 *
 * 日付に依存するデータなので、定期的に再生成してください（GitHub Actions で毎日更新できます）。
 */
import { writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import Kiyora from "../assets/js/kiyora-core.js";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const outDir = join(root, "api", "v1");

function arg(name, fallback) {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
}

const days = Number(arg("days", 90));
const from = arg("from", Kiyora.date.today());
/** GitHub Actions 上では GITHUB_REPOSITORY（owner/repo）から Pages の URL を推定する */
function pagesUrlFromEnv() {
  const repo = process.env.GITHUB_REPOSITORY;
  if (!repo) return null;
  const [owner, name] = repo.split("/");
  return name.toLowerCase() === `${owner.toLowerCase()}.github.io`
    ? `https://${owner.toLowerCase()}.github.io`
    : `https://${owner.toLowerCase()}.github.io/${name}`;
}
const base = arg("base", process.env.KIYORA_BASE_URL || pagesUrlFromEnv() || "https://YOUR-ACCOUNT.github.io/YOUR-REPO");

if (!Kiyora.date.isValid(from)) throw new Error(`--from は YYYY-MM-DD 形式で指定してください: ${from}`);
Kiyora.setBaseUrl(base);

const generatedAt = new Date().toISOString();
const to = Kiyora.date.add(from, days - 1);
const meta = {
  schemaVersion: Kiyora.schemaVersion,
  provider: Kiyora.provider,
  currency: "JPY",
  taxIncluded: true,
  fictional: true,
  notice: "授業用の架空サービスです。料金・空き状況はすべてダミーデータです。",
  generatedAt
};

function write(name, data, pretty = true) {
  mkdirSync(outDir, { recursive: true });
  writeFileSync(join(outDir, name), JSON.stringify(data, null, pretty ? 2 : 0) + "\n");
  console.log(`  wrote api/v1/${name}`);
}

/* services.json */
write("services.json", {
  ...meta,
  categories: Kiyora.categories,
  plans: Object.values(Kiyora.plans),
  services: Kiyora.services.map((s) => ({
    ...s,
    unit: "hour",
    url: Kiyora.searchUrl({ service: s.id })
  }))
});

/* rules.json */
const r = Kiyora.rules;
write("rules.json", {
  ...meta,
  formula: "total = baseAmount + Σ round(baseAmount × adjustment.rate)   (baseAmount = hourlyPrice × hours)",
  rules: Object.values(r.rules),
  seasons: r.seasons,
  closedPeriods: r.closed,
  holidays: Object.entries(r.holidays).map(([date, name]) => ({ date, name })),
  timeSlots: r.timeSlots,
  leadTime: {
    note: "予約日（bookedOn）から利用日までの日数で、直前割増・早割が決まります。",
    rush: "0〜1日前: +15%",
    earlyBird14: "14〜29日前: -5%",
    earlyBird30: "30日前以上: -10%"
  }
});

/* calendar.json */
const calendar = [];
for (let i = 0; i < days; i++) {
  const date = Kiyora.date.add(from, i);
  const info = Kiyora.dayInfo(date);
  const q = Kiyora.quote({ service: Kiyora.services[0].id, date, bookedOn: from });
  const slotsLeft = {};
  for (const s of Kiyora.services) {
    slotsLeft[s.id] = Kiyora.quote({ service: s.id, date, bookedOn: from }).slotsLeft;
  }
  calendar.push({
    ...info,
    dateAdjustments: q.adjustments
      .filter((a) => !["rush", "earlyBird14", "earlyBird30", "hours4", "hours6", "regularPlan"].includes(a.id))
      .map(({ id, label, rate }) => ({ id, label, rate })),
    slotsLeft
  });
}
write("calendar.json", { ...meta, from, to, days, calendar }, false);

/* offers.json */
const offers = [];
for (const s of Kiyora.services) {
  for (let i = 0; i < days; i++) {
    const date = Kiyora.date.add(from, i);
    const { slots, requestedHours, hoursAdjusted, providerName, categoryLabel, planLabel, bookedOn, currency, taxIncluded, ...o } = Kiyora.quote({
      service: s.id, date, hours: s.defaultHours, plan: "spot", bookedOn: from
    });
    offers.push(o);
  }
}
write("offers.json", {
  ...meta,
  from,
  to,
  days,
  bookedOn: from,
  assumptions: {
    hours: "各サービスの defaultHours",
    plan: "spot（単発）",
    bookedOn: `${from}（生成日）に予約した場合の早割・直前割増`
  },
  offers
}, false);

console.log(`done: ${from} 〜 ${to} (${days} days), base = ${base}`);
