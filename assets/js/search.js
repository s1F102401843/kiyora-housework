/* 料金を比べる：サービスで比べる／日付で比べる／見積りサマリー */
(function () {
  "use strict";
  var K = window.Kiyora;
  var U = window.KiyoraUI;
  var $ = U.$;
  var $$ = U.$$;

  var today = K.date.today();
  var CAL_DAYS = 84; // 12週間ぶん
  var DAY_TYPE_LABEL = { weekday: "平日", weekend: "土日", holiday: "祝日", closed: "休業日" };

  var fService = $("#f-service");
  var fDate = $("#f-date");
  var fHours = $("#f-hours");
  var fPlan = $("#f-plan");
  var fSort = $("#f-sort");

  /* ---------- 状態（URLと同期） ---------- */
  var params = U.readParams();
  var state = U.sanitize(params);
  if (state.date < today) state.date = today;
  state.tab = params.tab === "dates" ? "dates" : "services";
  state.cat = K.categories[params.cat] ? params.cat : "";
  state.sort = ["price", "hourly", "slots"].indexOf(params.sort) > -1 ? params.sort : "price";

  U.fillServiceSelect(fService, state.service);
  U.fillHoursSelect(fHours, state.hours);
  U.fillPlanSelect(fPlan, state.plan);
  U.setDateBounds(fDate);
  fDate.value = state.date;
  fSort.value = state.sort;

  function sync() {
    U.writeParams({
      service: state.service, date: state.date, hours: state.hours, plan: state.plan,
      tab: state.tab === "dates" ? "dates" : "", cat: state.cat, sort: state.sort === "price" ? "" : state.sort
    }, true);
  }
  function opts(extra) {
    var o = { date: state.date, hours: state.hours, plan: state.plan };
    for (var k in extra) o[k] = extra[k];
    return o;
  }

  /* ---------- カテゴリチップ ---------- */
  function renderChips() {
    var cats = [["", "すべて"]].concat(Object.keys(K.categories).map(function (c) { return [c, K.categories[c]]; }));
    $("#cat-chips").innerHTML = cats.map(function (c) {
      return '<button type="button" class="chip' + (state.cat === c[0] ? " is-active" : "") + '" data-cat="' + c[0] + '" aria-pressed="' + (state.cat === c[0]) + '">' + U.esc(c[1]) + "</button>";
    }).join("");
  }

  /* ---------- サービスで比べる ---------- */
  function renderServices() {
    var list = K.compareServices(opts({}));
    if (state.cat) list = list.filter(function (q) { return q.category === state.cat; });
    list.sort(function (a, b) {
      // 予約できないものは最後へ
      if (a.available !== b.available) return a.available ? -1 : 1;
      if (state.sort === "hourly") return a.effectiveHourly - b.effectiveHourly;
      if (state.sort === "slots") return b.slotsLeft - a.slotsLeft || a.total - b.total;
      return a.total - b.total;
    });
    var availCount = list.filter(function (q) { return q.available; }).length;
    var info = K.dayInfo(state.date);
    $("#service-meta").innerHTML =
      "<strong>" + U.dateLabel(state.date) + "</strong>（" + DAY_TYPE_LABEL[info.dayType] + (info.holidayName ? "・" + U.esc(info.holidayName) : "") + "）／" +
      "予約できるサービス <strong>" + availCount + "</strong> 件";

    $("#service-results").innerHTML = list.map(function (q, i) {
      var s = K.getService(q.serviceId);
      var best = state.sort === "price" && i === 0 && q.available && list.length > 1;
      var cls = "result-card" + (q.serviceId === state.service ? " is-selected" : "") + (q.available ? "" : " is-off");
      var slots = q.available
        ? (q.slotsLeft <= 2 ? '<span class="slots slots--low">残りわずか（' + q.slotsLeft + "枠）</span>" : '<span class="slots">空きあり（' + q.slotsLeft + "枠）</span>")
        : '<span class="slots slots--none">' + U.reasons[q.unavailableReason] + "</span>";
      return (
        '<article class="' + cls + '">' +
          '<div class="result-main">' +
            '<div class="service-icon service-icon--sm">' + U.icon(s.icon) + "</div>" +
            '<div class="result-info">' +
              '<p class="service-cat">' + U.esc(q.categoryLabel) + (best ? ' <span class="badge badge--best">最安</span>' : "") + "</p>" +
              "<h3>" + U.esc(q.serviceName) + "</h3>" +
              '<p class="result-sub">' + q.hours + "時間" + (q.hoursAdjusted ? "（最低時間で計算）" : "") + "・" + U.esc(q.planLabel) + "</p>" +
              '<div class="tags">' + (q.adjustments.length ? q.adjustments.map(U.adjTag).join("") : '<span class="tag">基本料金</span>') + "</div>" +
            "</div>" +
          "</div>" +
          '<div class="result-side">' +
            '<p class="price' + (q.available ? "" : " price--off") + '"><strong>' + U.yen(q.total) + "</strong><small>税込・合計</small></p>" +
            '<p class="price-sub">1時間あたり ' + U.yen(q.effectiveHourly) + "</p>" +
            slots +
            '<div class="result-actions">' +
              '<button type="button" class="btn btn--small' + (q.serviceId === state.service ? "" : " btn--ghost") + '" data-select="' + q.serviceId + '">' + (q.serviceId === state.service ? "選択中" : "選ぶ") + "</button>" +
              '<button type="button" class="link-arrow" data-dates="' + q.serviceId + '">日付で比べる' + U.icon("arrow") + "</button>" +
            "</div>" +
          "</div>" +
        "</article>"
      );
    }).join("") || '<p class="empty">条件に合うサービスがありません。</p>';
  }

  /* ---------- 日付で比べる ---------- */
  function renderDates() {
    var s = K.getService(state.service);
    $("#dates-title").textContent = s.name + "：日付ごとの料金";
    var list = K.compareDates(opts({ service: state.service, from: today, days: CAL_DAYS }));
    var avail = list.filter(function (q) { return q.available; });
    if (!avail.length) {
      $("#dates-meta").textContent = "この期間に予約できる日がありません。";
      $("#best-days").innerHTML = "";
      $("#calendar").innerHTML = "";
      return;
    }
    var hoursShown = list[0].hours;
    $("#dates-meta").innerHTML = hoursShown + "時間・" + U.esc(K.plans[state.plan].label) + "／今日から" + CAL_DAYS / 7 + "週間ぶん";

    // 価格順位 → 4段階
    var sorted = avail.map(function (q) { return q.total; }).sort(function (a, b) { return a - b; });
    function level(total) {
      var idx = sorted.indexOf(total);
      return Math.min(4, Math.floor((idx / sorted.length) * 4) + 1);
    }
    var min = sorted[0];

    // 最安日トップ3
    var current = K.quote(opts({ service: state.service }));
    var top = avail.slice().sort(function (a, b) { return a.total - b.total || (a.date < b.date ? -1 : 1); }).slice(0, 3);
    var topDates = {};
    top.forEach(function (t) { topDates[t.date] = true; });
    $("#best-days").innerHTML = top.map(function (q, i) {
      var save = current.available && current.total > q.total ? "選択中の日より " + U.yen(current.total - q.total) + " お得" : (q.date === state.date ? "選択中" : "");
      return '<button type="button" class="best-day" data-date="' + q.date + '">' +
        '<span class="best-rank">' + (i + 1) + "</span>" +
        '<span class="best-body"><strong>' + U.dateLabel(q.date) + "</strong><em>" + U.yen(q.total) + "</em>" +
        (save ? "<small>" + save + "</small>" : "") + "</span></button>";
    }).join("");

    // カレンダー（月ごと・日曜はじまり）
    var months = {};
    var order = [];
    list.forEach(function (q) {
      var key = q.date.slice(0, 7);
      if (!months[key]) { months[key] = []; order.push(key); }
      months[key].push(q);
    });
    var html = order.map(function (key) {
      var items = months[key];
      var first = K.date.weekday(items[0].date);
      var cells = "";
      for (var i = 0; i < first; i++) cells += '<span class="cal-cell cal-empty"></span>';
      items.forEach(function (q) {
        var d = Number(q.date.slice(8));
        var cls = "cal-cell";
        if (q.available) cls += " lv" + level(q.total);
        else cls += " is-off";
        if (q.dayType === "weekend" || q.dayType === "holiday") cls += " is-holiday";
        if (q.date === state.date) cls += " is-selected";
        var isBest = q.available && q.total === min && topDates[q.date];
        var label = U.dateLabel(q.date) + " " + (q.available ? U.yen(q.total) : U.reasons[q.unavailableReason]) + (q.holidayName ? " " + q.holidayName : "");
        cells +=
          '<button type="button" class="' + cls + '" data-date="' + q.date + '"' + (q.available ? "" : " disabled") +
          ' aria-label="' + U.esc(label) + '" aria-pressed="' + (q.date === state.date) + '" title="' + U.esc(label) + '">' +
          '<span class="cal-d">' + d + "</span>" +
          '<span class="cal-p">' + (q.available ? U.num(q.total) : U.reasons[q.unavailableReason]) + "</span>" +
          (isBest ? '<span class="cal-best">最安</span>' : "") +
          "</button>";
      });
      var y = key.slice(0, 4);
      var m = Number(key.slice(5));
      return '<div class="cal-month"><h3>' + y + "年" + m + "月</h3>" +
        '<div class="cal-grid"><span class="cal-dow is-sun">日</span><span class="cal-dow">月</span><span class="cal-dow">火</span><span class="cal-dow">水</span><span class="cal-dow">木</span><span class="cal-dow">金</span><span class="cal-dow is-sat">土</span>' +
        cells + "</div></div>";
    }).join("");
    $("#calendar").innerHTML = html;
  }

  /* ---------- サマリー ---------- */
  function slotRows(q) {
    return K.rules.timeSlots.map(function (t) {
      var n = q.slots[t.id];
      return "<li><span>" + t.label + "<small>" + t.time + "</small></span><b class=\"" + (n === 0 ? "none" : n === 1 ? "low" : "ok") + "\">" + (n === 0 ? "満席" : "残り" + n + "枠") + "</b></li>";
    }).join("");
  }
  function nearestAvailable() {
    var out = [];
    for (var i = 1; i <= 21 && out.length < 3; i++) {
      [i, -i].forEach(function (d) {
        var date = K.date.add(state.date, d);
        if (date < today || out.length >= 3) return;
        var q = K.quote(opts({ service: state.service, date: date }));
        if (q.available) out.push(q);
      });
    }
    out.sort(function (a, b) { return a.date < b.date ? -1 : 1; });
    return out;
  }
  function renderSummary() {
    var q = K.quote(opts({ service: state.service }));
    var s = K.getService(q.serviceId);
    var info = K.dayInfo(q.date);
    var html =
      '<div class="summary-card">' +
        '<p class="eyebrow">選択中の見積り</p>' +
        "<h2>" + U.esc(q.serviceName) + "</h2>" +
        '<p class="summary-when">' + U.icon("calendar") + U.dateLabel(q.date) + "・" + DAY_TYPE_LABEL[info.dayType] + (info.holidayName ? "（" + U.esc(info.holidayName) + "）" : "") + "</p>" +
        '<p class="summary-when">' + U.icon("clock") + q.hours + "時間・" + U.esc(q.planLabel) + (q.hoursAdjusted ? '<em class="note-inline">最低' + s.minHours + "時間から</em>" : "") + "</p>" +
        '<dl class="breakdown">' +
          "<div><dt>基本料金 <small>" + U.yen(q.hourlyBase) + " × " + q.hours + "時間</small></dt><dd>" + U.yen(q.baseAmount) + "</dd></div>" +
          q.adjustments.map(function (a) {
            return '<div class="' + (a.amount > 0 ? "up" : "down") + '"><dt>' + U.esc(a.label) + " <small>" + U.pct(a.rate) + "</small></dt><dd>" + (a.amount > 0 ? "+" : "−") + U.yen(Math.abs(a.amount)) + "</dd></div>";
          }).join("") +
        "</dl>" +
        '<p class="summary-total"><span>合計（税込）</span><strong>' + U.yen(q.total) + "</strong></p>" +
        '<p class="summary-hourly">1時間あたり実質 ' + U.yen(q.effectiveHourly) + "</p>";

    if (q.available) {
      html += '<h3 class="summary-sub">時間帯の空き</h3><ul class="slot-list">' + slotRows(q) + "</ul>" +
        '<a class="btn btn--block" href="' + U.esc(K.bookingUrl({ service: q.serviceId, date: q.date, hours: q.hours, plan: q.plan })) + '">この内容で予約へ</a>';
    } else {
      var near = nearestAvailable();
      html += '<div class="alert alert--warn"><strong>' + U.reasons[q.unavailableReason] + "のため予約できません。</strong>" +
        (near.length ? "<p>近い日程でご案内できます：</p><div class=\"near\">" + near.map(function (n) {
          return '<button type="button" class="chip" data-date="' + n.date + '">' + U.dateLabel(n.date) + " " + U.yen(n.total) + "</button>";
        }).join("") + "</div>" : "") + "</div>" +
        '<span class="btn btn--block is-disabled" aria-disabled="true">この日は予約できません</span>';
    }

    html += '<div class="summary-tools">' +
      '<button type="button" class="btn-text" id="copy-link">' + U.icon("link") + "この条件のURLをコピー</button></div>" +
      '<details class="json-peek"><summary>' + U.icon("code") + "この見積りのJSON（比較サイト向け）</summary>" +
      "<pre><code>" + U.esc(JSON.stringify(compact(q), null, 2)) + "</code></pre>" +
      '<p><a href="developers.html">連携ガイドを見る →</a></p></details>' +
      "</div>";
    $("#summary").innerHTML = html;
  }
  function compact(q) {
    return {
      provider: q.provider, serviceId: q.serviceId, serviceName: q.serviceName, category: q.category,
      date: q.date, hours: q.hours, plan: q.plan, available: q.available, slotsLeft: q.slotsLeft,
      baseAmount: q.baseAmount,
      adjustments: q.adjustments.map(function (a) { return { id: a.id, rate: a.rate, amount: a.amount }; }),
      total: q.total, effectiveHourly: q.effectiveHourly, currency: q.currency, url: q.url
    };
  }

  /* ---------- 描画まとめ ---------- */
  function renderAll() {
    renderChips();
    renderServices();
    if (state.tab === "dates") renderDates();
    renderSummary();
    sync();
  }
  function setTab(tab, focus) {
    state.tab = tab;
    $$(".tab").forEach(function (t) {
      var on = t.id === "tab-" + tab;
      t.classList.toggle("is-active", on);
      t.setAttribute("aria-selected", on ? "true" : "false");
      t.tabIndex = on ? 0 : -1;
    });
    $("#panel-services").hidden = tab !== "services";
    $("#panel-dates").hidden = tab !== "dates";
    if (focus) $("#tab-" + tab).focus();
    renderAll();
  }
  function setService(id) {
    state.service = id;
    fService.value = id;
  }
  function setDate(date) {
    state.date = date;
    fDate.value = date;
  }

  /* ---------- イベント ---------- */
  fService.addEventListener("change", function () { state.service = fService.value; renderAll(); });
  fDate.addEventListener("change", function () {
    var v = fDate.value;
    if (!K.date.isValid(v)) return;
    if (v < today) v = today;
    setDate(v);
    renderAll();
  });
  fHours.addEventListener("change", function () { state.hours = Number(fHours.value); renderAll(); });
  fPlan.addEventListener("change", function () { state.plan = fPlan.value; renderAll(); });
  fSort.addEventListener("change", function () { state.sort = fSort.value; renderAll(); });
  $("#search-form").addEventListener("submit", function (e) { e.preventDefault(); });

  $$(".tab").forEach(function (t) {
    t.addEventListener("click", function () { setTab(t.id === "tab-dates" ? "dates" : "services"); });
    t.addEventListener("keydown", function (e) {
      if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
        e.preventDefault();
        setTab(state.tab === "services" ? "dates" : "services", true);
      }
    });
  });

  document.addEventListener("click", function (e) {
    var el = e.target.closest("[data-cat],[data-select],[data-dates],[data-date],#copy-link");
    if (!el) return;
    if (el.hasAttribute("data-cat")) { state.cat = el.getAttribute("data-cat"); renderAll(); }
    else if (el.hasAttribute("data-select")) { setService(el.getAttribute("data-select")); renderAll(); }
    else if (el.hasAttribute("data-dates")) { setService(el.getAttribute("data-dates")); setTab("dates"); window.scrollTo({ top: $(".tabs").getBoundingClientRect().top + window.scrollY - 90, behavior: "smooth" }); }
    else if (el.hasAttribute("data-date")) { setDate(el.getAttribute("data-date")); renderAll(); }
    else if (el.id === "copy-link") {
      var url = window.location.href;
      U.copyText(url, el);
    }
  });

  setTab(state.tab);
})();
