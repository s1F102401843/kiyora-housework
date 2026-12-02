/*!
 * Kiyora Core — サービス定義・料金計算・空き状況・比較ヘルパー
 * ------------------------------------------------------------
 * ・ブラウザでは <script src=".../kiyora-core.js"></script> で window.Kiyora が使えます。
 * ・Node.js では require / import どちらでも読み込めます（scripts/ 参照）。
 * ・外部の比較サイトは、このファイルを読み込むか、api/v1/*.json を fetch してください。
 *
 * ※ 授業用の架空サービスです。料金・空き状況はすべてダミーです。
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.Kiyora = factory();
  }
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  var SCHEMA_VERSION = "1.0";

  /* ------------------------------------------------------------------
   * 事業者情報
   * ---------------------------------------------------------------- */
  var PROVIDER = {
    id: "kiyora",
    name: "Kiyora（キヨラ）家事サポート",
    shortName: "Kiyora",
    tagline: "暮らしに、ひなたの余白を。",
    area: "架空エリア（授業用）",
    fictional: true
  };

  /* 比較サイト間で共通にしたい「標準カテゴリ」 */
  var CATEGORIES = {
    cleaning: "おそうじ",
    cooking: "お料理",
    laundry: "お洗濯",
    organizing: "整理収納",
    special: "スペシャル"
  };

  /* ------------------------------------------------------------------
   * サービス一覧（料金は 1時間あたり・税込・円）
   * ---------------------------------------------------------------- */
  var SERVICES = [
    {
      id: "standard",
      name: "日常おそうじ",
      category: "cleaning",
      icon: "sparkle",
      hourlyPrice: 3300,
      minHours: 2,
      maxHours: 8,
      defaultHours: 2,
      summary: "リビング・キッチン・床まわりを、毎日の暮らしに合わせてまんべんなく。",
      includes: ["掃除機・拭き掃除", "キッチン・シンクのお手入れ", "トイレ・洗面台の掃除"],
      tags: ["人気", "はじめてさん向け"]
    },
    {
      id: "waterworks",
      name: "水まわり集中おそうじ",
      category: "cleaning",
      icon: "drop",
      hourlyPrice: 4500,
      minHours: 2,
      maxHours: 8,
      defaultHours: 3,
      summary: "お風呂・キッチン・洗面・トイレのしつこい汚れを、ぴかっと集中ケア。",
      includes: ["浴室のカビ・水垢", "換気扇まわりの油汚れ", "洗面・トイレの除菌"],
      tags: ["リピート率No.1"]
    },
    {
      id: "cooking",
      name: "作り置きごはん",
      category: "cooking",
      icon: "pot",
      hourlyPrice: 3800,
      minHours: 2,
      maxHours: 6,
      defaultHours: 3,
      summary: "平日のごはん支度をぐっとラクに。お好みに合わせて作り置きをご用意します。",
      includes: ["献立のご相談", "8〜12品の作り置き", "キッチンの片付けまで"],
      tags: ["食材費は別途"]
    },
    {
      id: "laundry",
      name: "お洗濯・アイロン",
      category: "laundry",
      icon: "shirt",
      hourlyPrice: 3000,
      minHours: 2,
      maxHours: 6,
      defaultHours: 2,
      summary: "洗う・干す・たたむ・アイロン。ふんわり仕上げて、クローゼットへ。",
      includes: ["洗濯・乾燥・たたみ", "シャツのアイロン", "衣類の収納"],
      tags: ["おうち時間を増やす"]
    },
    {
      id: "organize",
      name: "整理収納アドバイス",
      category: "organizing",
      icon: "box",
      hourlyPrice: 4200,
      minHours: 3,
      maxHours: 8,
      defaultHours: 3,
      summary: "モノの定位置を一緒に決めて、散らからない仕組みづくりをお手伝い。",
      includes: ["収納プランのご提案", "不用品の仕分けサポート", "ラベリング・動線の見直し"],
      tags: ["3時間〜"]
    },
    {
      id: "yearend",
      name: "年末の大掃除パック",
      category: "special",
      icon: "star",
      hourlyPrice: 4800,
      minHours: 4,
      maxHours: 8,
      defaultHours: 4,
      summary: "窓・換気扇・水まわりまで。スタッフ2名体制で、新年を気持ちよく迎えます。",
      includes: ["窓・サッシ・網戸", "換気扇・コンロ", "浴室・洗面・トイレ"],
      tags: ["季節限定", "2名体制"]
    },
    {
      id: "moveout",
      name: "お引っ越し前後のおそうじ",
      category: "special",
      icon: "home",
      hourlyPrice: 4600,
      minHours: 4,
      maxHours: 8,
      defaultHours: 4,
      summary: "退去前の仕上げも、入居前のリセットも。空っぽのお部屋をすみずみまで。",
      includes: ["全室の床・壁・建具", "水まわり・キッチン", "ベランダ・玄関"],
      tags: ["4時間〜"]
    }
  ];

  /* ------------------------------------------------------------------
   * プラン
   * ---------------------------------------------------------------- */
  var PLANS = {
    spot: { id: "spot", label: "単発（スポット）", description: "1回からお気軽に", rate: 0 },
    regular: { id: "regular", label: "定期（月2回〜）", description: "続けるほどおトク", rate: -0.07 }
  };

  /* ------------------------------------------------------------------
   * 料金ルール
   *   rate は「基本料金に対する増減率」。+は割増、-は割引。
   *   合計 = 基本料金 + Σ round(基本料金 × rate)
   * ---------------------------------------------------------------- */
  var RULES = {
    weekend: { id: "weekend", label: "土日料金", rate: 0.1 },
    holiday: { id: "holiday", label: "祝日料金", rate: 0.15 },
    rush: { id: "rush", label: "直前予約料金（前日・当日）", rate: 0.15 },
    earlyBird14: { id: "earlyBird14", label: "早割（14日前まで）", rate: -0.05 },
    earlyBird30: { id: "earlyBird30", label: "早割（30日前まで）", rate: -0.1 },
    hours4: { id: "hours4", label: "ロング割（4時間〜）", rate: -0.04 },
    hours6: { id: "hours6", label: "ロング割（6時間〜）", rate: -0.08 },
    regularPlan: { id: "regularPlan", label: "定期プラン割", rate: -0.07 }
  };

  /* 期間限定の料金（MM-DD 〜 MM-DD。年またぎOK） */
  var SEASONS = [
    { id: "ohsoji", label: "大掃除シーズン料金", from: "12-12", to: "12-27", rate: 0.08 },
    { id: "yearEndPeak", label: "年末特別料金", from: "12-28", to: "12-30", rate: 0.2 },
    { id: "newYear", label: "年始特別料金", from: "01-03", to: "01-03", rate: 0.2 },
    { id: "gw", label: "ゴールデンウィーク料金", from: "04-29", to: "05-05", rate: 0.1 },
    { id: "obon", label: "お盆料金", from: "08-13", to: "08-16", rate: 0.1 }
  ];

  /* 休業日（MM-DD 〜 MM-DD） */
  var CLOSED = [{ id: "newYearClosed", label: "年末年始休業", from: "12-31", to: "01-02" }];

  /* 祝日（2026〜2027） */
  var HOLIDAYS = {
    "2026-01-01": "元日", "2026-01-12": "成人の日", "2026-02-11": "建国記念の日",
    "2026-02-23": "天皇誕生日", "2026-03-20": "春分の日", "2026-04-29": "昭和の日",
    "2026-05-03": "憲法記念日", "2026-05-04": "みどりの日", "2026-05-05": "こどもの日",
    "2026-05-06": "休日（振替）", "2026-07-20": "海の日", "2026-08-11": "山の日",
    "2026-09-21": "敬老の日", "2026-09-22": "国民の休日", "2026-09-23": "秋分の日",
    "2026-10-12": "スポーツの日", "2026-11-03": "文化の日", "2026-11-23": "勤労感謝の日",
    "2027-01-01": "元日", "2027-01-11": "成人の日", "2027-02-11": "建国記念の日",
    "2027-02-23": "天皇誕生日", "2027-03-21": "春分の日", "2027-03-22": "休日（振替）",
    "2027-04-29": "昭和の日", "2027-05-03": "憲法記念日", "2027-05-04": "みどりの日",
    "2027-05-05": "こどもの日", "2027-07-19": "海の日", "2027-08-11": "山の日",
    "2027-09-20": "敬老の日", "2027-09-23": "秋分の日", "2027-10-11": "スポーツの日",
    "2027-11-03": "文化の日", "2027-11-23": "勤労感謝の日"
  };

  var TIME_SLOTS = [
    { id: "morning", label: "午前", time: "9:00〜" },
    { id: "afternoon", label: "午後", time: "13:00〜" },
    { id: "evening", label: "夕方", time: "16:00〜" }
  ];

  var WEEKDAYS = ["日", "月", "火", "水", "木", "金", "土"];

  /* ------------------------------------------------------------------
   * 日付ユーティリティ（"YYYY-MM-DD" 文字列だけで計算。タイムゾーンに依存しない）
   * ---------------------------------------------------------------- */
  function pad(n) {
    return (n < 10 ? "0" : "") + n;
  }
  function isDateStr(s) {
    return typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(parseDate(s)) &&
      formatDate(parseDate(s)) === s;
  }
  function parseDate(s) {
    var p = String(s).split("-");
    return Date.UTC(+p[0], +p[1] - 1, +p[2]);
  }
  function formatDate(ms) {
    var d = new Date(ms);
    return d.getUTCFullYear() + "-" + pad(d.getUTCMonth() + 1) + "-" + pad(d.getUTCDate());
  }
  function addDays(s, n) {
    return formatDate(parseDate(s) + n * 86400000);
  }
  function diffDays(a, b) {
    return Math.round((parseDate(a) - parseDate(b)) / 86400000);
  }
  function weekday(s) {
    return new Date(parseDate(s)).getUTCDay();
  }
  /** 日本時間の「今日」 */
  function today() {
    try {
      return new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Tokyo" });
    } catch (e) {
      return formatDate(Date.now() + 9 * 3600000);
    }
  }
  function inRange(mmdd, from, to) {
    return from <= to ? mmdd >= from && mmdd <= to : mmdd >= from || mmdd <= to;
  }

  /* ------------------------------------------------------------------
   * 検索ヘルパー
   * ---------------------------------------------------------------- */
  function getService(id) {
    for (var i = 0; i < SERVICES.length; i++) if (SERVICES[i].id === id) return SERVICES[i];
    return null;
  }
  function round(n) {
    return Math.round(n);
  }

  /* ------------------------------------------------------------------
   * 日付の情報（曜日・祝日・休業・シーズン）
   * ---------------------------------------------------------------- */
  function dayInfo(date) {
    var mmdd = date.slice(5);
    var dow = weekday(date);
    var holidayName = HOLIDAYS[date] || null;
    var closed = null;
    CLOSED.forEach(function (c) {
      if (inRange(mmdd, c.from, c.to)) closed = c;
    });
    var season = null;
    SEASONS.forEach(function (s) {
      if (!season && inRange(mmdd, s.from, s.to)) season = s;
    });
    var dayType = closed ? "closed" : holidayName ? "holiday" : dow === 0 || dow === 6 ? "weekend" : "weekday";
    return {
      date: date,
      weekday: WEEKDAYS[dow],
      dayType: dayType,
      holidayName: holidayName,
      closedLabel: closed ? closed.label : null,
      seasonId: season ? season.id : null,
      seasonLabel: season ? season.label : null
    };
  }

  /** 日付だけで決まる割増（曜日・祝日・シーズン） */
  function dateAdjustments(info) {
    var list = [];
    if (info.dayType === "holiday") list.push(RULES.holiday);
    else if (info.dayType === "weekend") list.push(RULES.weekend);
    if (info.seasonId) {
      SEASONS.forEach(function (s) {
        if (s.id === info.seasonId) list.push({ id: s.id, label: s.label, rate: s.rate });
      });
    }
    return list;
  }

  /* ------------------------------------------------------------------
   * 空き状況（日付とサービスから決まるダミー。何度呼んでも同じ結果）
   * ---------------------------------------------------------------- */
  function hash(str) {
    // FNV-1a + murmur3 finalizer（下位ビットの偏りをなくす）
    var h = 2166136261;
    for (var i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    h ^= h >>> 16;
    h = Math.imul(h, 2246822507);
    h ^= h >>> 13;
    h = Math.imul(h, 3266489909);
    h ^= h >>> 16;
    return h >>> 0;
  }
  function slotsFor(serviceId, date) {
    var info = dayInfo(date);
    var result = { morning: 0, afternoon: 0, evening: 0 };
    if (info.dayType === "closed") return result;
    TIME_SLOTS.forEach(function (slot) {
      var n = hash(serviceId + "|" + date + "|" + slot.id) % 4; // 0〜3
      if (info.dayType !== "weekday") n -= 1;
      if (info.seasonId) n -= 1;
      result[slot.id] = Math.max(0, n);
    });
    return result;
  }
  function sumSlots(slots) {
    return slots.morning + slots.afternoon + slots.evening;
  }

  /* ------------------------------------------------------------------
   * 見積もり（= 比較サイト向けの「オファー」）
   *   quote({ service, date, hours, plan, bookedOn })
   * ---------------------------------------------------------------- */
  function quote(params) {
    params = params || {};
    var service = getService(params.service);
    if (!service) throw new Error("unknown service: " + params.service);
    var plan = PLANS[params.plan] ? params.plan : "spot";
    var bookedOn = isDateStr(params.bookedOn) ? params.bookedOn : today();
    var date = params.date;
    if (!isDateStr(date)) throw new Error("date must be YYYY-MM-DD: " + date);

    var requestedHours = Number(params.hours);
    if (!isFinite(requestedHours) || requestedHours <= 0) requestedHours = service.defaultHours;
    var hours = Math.min(service.maxHours, Math.max(service.minHours, Math.round(requestedHours)));

    var info = dayInfo(date);
    var daysAhead = diffDays(date, bookedOn);
    var slots = slotsFor(service.id, date);
    var slotsLeft = sumSlots(slots);

    var reason = null;
    if (daysAhead < 0) reason = "past";
    else if (info.dayType === "closed") reason = "closed";
    else if (slotsLeft === 0) reason = "soldout";

    var baseAmount = service.hourlyPrice * hours;

    var rules = dateAdjustments(info);
    if (daysAhead >= 0 && daysAhead <= 1) rules.push(RULES.rush);
    if (daysAhead >= 30) rules.push(RULES.earlyBird30);
    else if (daysAhead >= 14) rules.push(RULES.earlyBird14);
    if (hours >= 6) rules.push(RULES.hours6);
    else if (hours >= 4) rules.push(RULES.hours4);
    if (plan === "regular") rules.push(RULES.regularPlan);

    var adjustments = rules.map(function (r) {
      return { id: r.id, label: r.label, rate: r.rate, amount: round(baseAmount * r.rate) };
    });
    var total = baseAmount;
    adjustments.forEach(function (a) {
      total += a.amount;
    });

    var q = {
      provider: PROVIDER.id,
      providerName: PROVIDER.name,
      serviceId: service.id,
      serviceName: service.name,
      category: service.category,
      categoryLabel: CATEGORIES[service.category],
      date: date,
      weekday: info.weekday,
      dayType: info.dayType,
      holidayName: info.holidayName,
      hours: hours,
      requestedHours: requestedHours,
      hoursAdjusted: hours !== requestedHours,
      plan: plan,
      planLabel: PLANS[plan].label,
      currency: "JPY",
      taxIncluded: true,
      available: reason === null,
      unavailableReason: reason,
      slotsLeft: reason === null ? slotsLeft : 0,
      slots: slots,
      hourlyBase: service.hourlyPrice,
      baseAmount: baseAmount,
      adjustments: adjustments,
      total: total,
      effectiveHourly: round(total / hours),
      bookedOn: bookedOn,
      url: bookingUrl({ service: service.id, date: date, hours: hours, plan: plan })
    };
    return q;
  }

  /* ------------------------------------------------------------------
   * 比較用ヘルパー
   * ---------------------------------------------------------------- */
  /** 同じ日付・条件で、全サービスを比べる */
  function compareServices(opts) {
    opts = opts || {};
    return SERVICES.map(function (s) {
      return quote({ service: s.id, date: opts.date, hours: opts.hours, plan: opts.plan, bookedOn: opts.bookedOn });
    });
  }
  /** 同じサービスで、日付を比べる */
  function compareDates(opts) {
    opts = opts || {};
    var from = opts.from || today();
    var days = opts.days || 28;
    var list = [];
    for (var i = 0; i < days; i++) {
      list.push(quote({
        service: opts.service, date: addDays(from, i), hours: opts.hours, plan: opts.plan, bookedOn: opts.bookedOn
      }));
    }
    return list;
  }
  /** 予約できる日の中で安い順に n 件 */
  function cheapestDays(opts, n) {
    return compareDates(opts)
      .filter(function (q) { return q.available; })
      .sort(function (a, b) { return a.total - b.total || (a.date < b.date ? -1 : 1); })
      .slice(0, n || 3);
  }

  /* ------------------------------------------------------------------
   * リンク生成（外部サイトから「公式サイトで予約」へ送るときに使う）
   * ---------------------------------------------------------------- */
  var baseUrl = "";
  function setBaseUrl(url) {
    baseUrl = String(url || "").replace(/\/+$/, "");
    return baseUrl;
  }
  function detectBaseUrl() {
    // <script src="https://xxx.github.io/repo/assets/js/kiyora-core.js"> から自動判定
    try {
      var el = typeof document !== "undefined" && document.currentScript;
      if (el && el.src) return el.src.replace(/\/assets\/js\/kiyora-core\.js.*$/, "");
    } catch (e) { /* noop */ }
    return "";
  }
  function toQuery(params) {
    return Object.keys(params)
      .filter(function (k) { return params[k] !== undefined && params[k] !== null && params[k] !== ""; })
      .map(function (k) { return encodeURIComponent(k) + "=" + encodeURIComponent(params[k]); })
      .join("&");
  }
  function pageUrl(page, params) {
    var q = toQuery(params || {});
    return (baseUrl ? baseUrl + "/" : "") + page + (q ? "?" + q : "");
  }
  function bookingUrl(params) {
    return pageUrl("book.html", params);
  }
  function searchUrl(params) {
    return pageUrl("search.html", params);
  }

  setBaseUrl(detectBaseUrl());

  /* ------------------------------------------------------------------
   * 公開API
   * ---------------------------------------------------------------- */
  return {
    schemaVersion: SCHEMA_VERSION,
    provider: PROVIDER,
    categories: CATEGORIES,
    services: SERVICES,
    plans: PLANS,
    rules: { rules: RULES, seasons: SEASONS, closed: CLOSED, holidays: HOLIDAYS, timeSlots: TIME_SLOTS },
    getService: getService,
    dayInfo: dayInfo,
    quote: quote,
    compareServices: compareServices,
    compareDates: compareDates,
    cheapestDays: cheapestDays,
    setBaseUrl: setBaseUrl,
    getBaseUrl: function () { return baseUrl; },
    bookingUrl: bookingUrl,
    searchUrl: searchUrl,
    date: {
      today: today, add: addDays, diff: diffDays, weekday: weekday, isValid: isDateStr,
      parse: parseDate, format: formatDate, names: WEEKDAYS
    }
  };
});
