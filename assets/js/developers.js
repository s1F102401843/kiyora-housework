/* 他サイト連携ガイド：コード例の表示・コピー・ライブデモ */
(function () {
  "use strict";
  var K = window.Kiyora;
  var U = window.KiyoraUI;
  var $ = U.$;

  /* ---------- ベースURL ---------- */
  var detected = K.getBaseUrl();
  var isLocalFile = !detected || detected.indexOf("file:") === 0;
  var BASE = isLocalFile ? "https://YOUR-ACCOUNT.github.io/YOUR-REPO" : detected;
  $(".base-url").textContent = BASE;

  /* ---------- コード表示 ---------- */
  function renderCode(el, text, copyText) {
    var lang = el.getAttribute("data-lang") || "";
    el.innerHTML =
      '<div class="code-head"><span>' + U.esc(lang) + '</span><button type="button" class="btn-text" data-copy>' + U.icon("copy") + "コピー</button></div>" +
      "<pre><code>" + U.esc(text) + "</code></pre>";
    el.querySelector("[data-copy]").addEventListener("click", function (e) {
      U.copyText(copyText || text, e.currentTarget);
    });
  }
  function tpl(id) {
    var raw = document.getElementById(id).textContent;
    return raw
      .replace(/<\\\/script>/g, "</script>")   // <\/script> → </script>
      .replace(/\{\{BASE\}\}/g, BASE)
      .replace(/^\n+|\s+$/g, "");
  }
  renderCode($("#code-sdk"), tpl("tpl-sdk"));
  renderCode($("#code-fetch"), tpl("tpl-fetch"));
  renderCode($("#code-link"), tpl("tpl-link"));
  renderCode($("#code-compare"), tpl("tpl-compare"));

  /* ---------- ライブデモ ---------- */
  var today = K.date.today();
  var pgService = $("#pg-service");
  var pgDate = $("#pg-date");
  var pgHours = $("#pg-hours");
  var pgPlan = $("#pg-plan");
  U.fillServiceSelect(pgService, "waterworks");
  U.fillHoursSelect(pgHours, 3);
  U.fillPlanSelect(pgPlan, "spot");
  U.setDateBounds(pgDate);
  pgDate.value = K.date.add(today, 18);

  /* デモ用のダミー事業者（料金の決め方が違う例） */
  function dummyA(q) {
    // 時給3,600円・土日祝+20%・交通費500円
    var rate = q.dayType === "weekend" || q.dayType === "holiday" ? 0.2 : 0;
    var base = 3600 * q.hours;
    return { total: Math.round(base * (1 + rate)) + 500, available: q.dayType !== "closed" && q.unavailableReason !== "past" };
  }
  function dummyB(q) {
    // 時給2,980円・出張費1,200円（割増なし）
    return { total: 2980 * q.hours + 1200, available: q.dayType !== "closed" && q.unavailableReason !== "past" };
  }

  function statusText(q) {
    if (!q.available) return '<span class="slots slots--none">' + U.reasons[q.unavailableReason] + "</span>";
    return q.slotsLeft <= 2 ? '<span class="slots slots--low">残りわずか</span>' : '<span class="slots">空きあり</span>';
  }

  function renderPlayground() {
    var date = K.date.isValid(pgDate.value) ? pgDate.value : K.date.add(today, 18);
    var q = K.quote({ service: pgService.value, date: date, hours: Number(pgHours.value), plan: pgPlan.value });

    // JSON
    var view = {
      provider: q.provider, serviceId: q.serviceId, serviceName: q.serviceName, category: q.category,
      date: q.date, dayType: q.dayType, hours: q.hours, plan: q.plan,
      available: q.available, slotsLeft: q.slotsLeft,
      hourlyBase: q.hourlyBase, baseAmount: q.baseAmount,
      adjustments: q.adjustments.map(function (a) { return { id: a.id, label: a.label, rate: a.rate, amount: a.amount }; }),
      total: q.total, effectiveHourly: q.effectiveHourly, currency: q.currency, taxIncluded: q.taxIncluded,
      url: K.bookingUrl({ service: q.serviceId, date: q.date, hours: q.hours, plan: q.plan, ref: "your-site" })
    };
    if (q.unavailableReason) view.unavailableReason = q.unavailableReason;
    var json = JSON.stringify(view, null, 2);
    renderCode($("#code-live"), json);

    // 比較表
    var a = dummyA(q);
    var b = dummyB(q);
    var rows = [
      { name: "Kiyora 家事サポート", mine: true, total: q.total, available: q.available, status: statusText(q),
        link: '<a class="link-arrow" href="' + U.esc(K.bookingUrl({ service: q.serviceId, date: q.date, hours: q.hours, plan: q.plan, ref: "compare-demo" })) + '">公式サイトで予約' + U.icon("arrow") + "</a>" },
      { name: "サンプル家事A", total: a.total, available: a.available, status: a.available ? '<span class="slots">空きあり</span>' : '<span class="slots slots--none">休業</span>', link: '<span class="muted">（ダミー）</span>' },
      { name: "サンプル家事B", total: b.total, available: b.available, status: b.available ? '<span class="slots">空きあり</span>' : '<span class="slots slots--none">休業</span>', link: '<span class="muted">（ダミー）</span>' }
    ];
    rows.sort(function (x, y) {
      if (x.available !== y.available) return x.available ? -1 : 1;
      return x.total - y.total;
    });
    var cheapest = rows.filter(function (r) { return r.available; })[0];
    $("#pg-compare tbody").innerHTML = rows.map(function (r) {
      return '<tr class="' + (r.mine ? "is-mine " : "") + (r.available ? "" : "is-off") + '">' +
        "<td><strong>" + U.esc(r.name) + "</strong>" + (r.mine ? ' <span class="badge">このサイト</span>' : "") + (r === cheapest ? ' <span class="badge badge--best">最安</span>' : "") + "</td>" +
        '<td class="num">' + U.yen(r.total) + "</td><td>" + r.status + "</td><td>" + r.link + "</td></tr>";
    }).join("");
    $("#pg-note").innerHTML = U.dateLabel(q.date) + "・" + q.serviceName + "・" + q.hours + "時間" +
      (q.hoursAdjusted ? "（最低時間で計算）" : "") + "。※「サンプル家事A・B」は比較のイメージ用に作ったダミーです。";
  }

  [pgService, pgDate, pgHours, pgPlan].forEach(function (el) { el.addEventListener("change", renderPlayground); });
  $("#pg-form").addEventListener("submit", function (e) { e.preventDefault(); });
  renderPlayground();
})();
