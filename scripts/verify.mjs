#!/usr/bin/env node
/**
 * 料金ロジックと生成済みJSONの整合性チェック。  node scripts/verify.mjs
 */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";
import Kiyora from "../assets/js/kiyora-core.js";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const readJson = (name) => JSON.parse(readFileSync(join(root, "api", "v1", name), "utf8"));
let passed = 0;
const test = (name, fn) => {
  fn();
  passed++;
  console.log(`  ok  ${name}`);
};

/* ---------- 計算ロジック ---------- */
test("平日・単発・早割なし：基本料金のみ", () => {
  // 2026-12-09(水) / 7日前 / 日常おそうじ2h
  const q = Kiyora.quote({ service: "standard", date: "2026-12-09", hours: 2, bookedOn: "2026-12-02" });
  assert.equal(q.dayType, "weekday");
  assert.equal(q.baseAmount, 6600);
  assert.deepEqual(q.adjustments.map((a) => a.id), []);
  assert.equal(q.total, 6600);
});

test("土曜：土日料金 +10%", () => {
  const q = Kiyora.quote({ service: "standard", date: "2026-12-05", hours: 2, bookedOn: "2026-12-01" });
  assert.equal(q.dayType, "weekend");
  assert.equal(q.total, 6600 + 660);
});

test("30日以上前：早割 -10%（定期プラン -7% と合算）", () => {
  const q = Kiyora.quote({ service: "waterworks", date: "2027-02-10", hours: 3, plan: "regular", bookedOn: "2026-12-02" });
  // 2027-02-10 は水曜（祝日ではない）
  assert.equal(q.dayType, "weekday");
  assert.equal(q.baseAmount, 13500);
  const ids = q.adjustments.map((a) => a.id).sort();
  assert.deepEqual(ids, ["earlyBird30", "regularPlan"]);
  assert.equal(q.total, 13500 - 1350 - 945);
});

test("祝日：祝日料金 +15%（土日料金とは重複しない）", () => {
  const q = Kiyora.quote({ service: "laundry", date: "2027-03-21", hours: 2, bookedOn: "2027-03-01" });
  assert.equal(q.dayType, "holiday");
  assert.equal(q.holidayName, "春分の日");
  assert.ok(q.adjustments.some((a) => a.id === "holiday"));
  assert.ok(!q.adjustments.some((a) => a.id === "weekend"));
});

test("年末：休業日は予約不可、年末特別料金あり", () => {
  assert.equal(Kiyora.quote({ service: "standard", date: "2026-12-31", bookedOn: "2026-12-02" }).available, false);
  assert.equal(Kiyora.quote({ service: "standard", date: "2026-12-31", bookedOn: "2026-12-02" }).unavailableReason, "closed");
  const q = Kiyora.quote({ service: "yearend", date: "2026-12-29", hours: 4, bookedOn: "2026-12-02" });
  assert.ok(q.adjustments.some((a) => a.id === "yearEndPeak"));
});

test("年またぎの休業 (12/31〜1/2) と年始 1/3", () => {
  ["2026-12-31", "2027-01-01", "2027-01-02"].forEach((d) => assert.equal(Kiyora.dayInfo(d).dayType, "closed", d));
  assert.equal(Kiyora.dayInfo("2027-01-03").seasonId, "newYear");
});

test("直前予約：当日は +15%、過去日は予約不可", () => {
  const q = Kiyora.quote({ service: "standard", date: "2026-12-02", hours: 2, bookedOn: "2026-12-02" });
  assert.ok(q.adjustments.some((a) => a.id === "rush"));
  const past = Kiyora.quote({ service: "standard", date: "2026-12-01", hours: 2, bookedOn: "2026-12-02" });
  assert.equal(past.available, false);
  assert.equal(past.unavailableReason, "past");
});

test("時間の補正：最低時間・最大時間に収まる", () => {
  const q = Kiyora.quote({ service: "yearend", date: "2026-12-20", hours: 1, bookedOn: "2026-12-02" });
  assert.equal(q.hours, 4);
  assert.equal(q.hoursAdjusted, true);
  assert.equal(Kiyora.quote({ service: "cooking", date: "2026-12-20", hours: 99, bookedOn: "2026-12-02" }).hours, 6);
});

test("調整項目の合計が total と一致（全サービス×300日）", () => {
  for (const s of Kiyora.services) {
    for (let i = 0; i < 300; i++) {
      for (const plan of ["spot", "regular"]) {
        const date = Kiyora.date.add("2026-12-02", i);
        const q = Kiyora.quote({ service: s.id, date, hours: 1 + (i % 8), plan, bookedOn: "2026-12-02" });
        const sum = q.baseAmount + q.adjustments.reduce((a, b) => a + b.amount, 0);
        assert.equal(sum, q.total);
        assert.ok(q.total > 0 && Number.isInteger(q.total));
        assert.ok(q.slotsLeft >= 0 && q.slotsLeft <= 9);
        assert.equal(q.available, q.unavailableReason === null);
      }
    }
  }
});

test("空き状況は決定的（同じ引数なら常に同じ）", () => {
  const a = Kiyora.quote({ service: "cooking", date: "2026-12-12", bookedOn: "2026-12-02" });
  const b = Kiyora.quote({ service: "cooking", date: "2026-12-12", bookedOn: "2026-12-02" });
  assert.deepEqual(a, b);
});

test("不正な入力はエラー", () => {
  assert.throws(() => Kiyora.quote({ service: "nope", date: "2026-12-12" }));
  assert.throws(() => Kiyora.quote({ service: "standard", date: "2026-02-31" }));
});

test("cheapestDays は安い順で予約可能日のみ", () => {
  const list = Kiyora.cheapestDays({ service: "standard", from: "2026-12-02", days: 60, hours: 2, bookedOn: "2026-12-02" }, 5);
  assert.equal(list.length, 5);
  list.forEach((q) => assert.ok(q.available));
  for (let i = 1; i < list.length; i++) assert.ok(list[i - 1].total <= list[i].total);
});

/* ---------- 生成済み JSON との一致 ---------- */
const services = readJson("services.json");
const rules = readJson("rules.json");
const calendar = readJson("calendar.json");
const offers = readJson("offers.json");

test("services.json: サービス数・必須項目", () => {
  assert.equal(services.services.length, Kiyora.services.length);
  services.services.forEach((s) => {
    assert.ok(s.id && s.name && s.category && s.hourlyPrice > 0 && s.minHours >= 1);
    assert.ok(Object.keys(Kiyora.categories).includes(s.category));
  });
});

test("rules.json: 祝日数と休業日", () => {
  assert.equal(rules.holidays.length, Object.keys(Kiyora.rules.holidays).length);
  assert.equal(rules.closedPeriods.length, 1);
});

test("calendar.json: 日数が連続している", () => {
  assert.equal(calendar.calendar.length, calendar.days);
  for (let i = 1; i < calendar.calendar.length; i++) {
    assert.equal(Kiyora.date.diff(calendar.calendar[i].date, calendar.calendar[i - 1].date), 1);
  }
});

test("offers.json: ライブラリの再計算結果と全件一致", () => {
  assert.equal(offers.offers.length, Kiyora.services.length * offers.days);
  Kiyora.setBaseUrl("https://example.invalid");
  for (const o of offers.offers) {
    const s = Kiyora.getService(o.serviceId);
    const q = Kiyora.quote({ service: o.serviceId, date: o.date, hours: s.defaultHours, plan: "spot", bookedOn: offers.bookedOn });
    assert.equal(o.total, q.total, `${o.serviceId} ${o.date}`);
    assert.equal(o.available, q.available);
    assert.equal(o.slotsLeft, q.slotsLeft);
  }
});

console.log(`\n${passed} tests passed`);
