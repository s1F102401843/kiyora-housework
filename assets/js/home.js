/* トップページ：クイック検索・サービス一覧・日付ストリップ・料金ルール */
(function () {
  "use strict";
  var K = window.Kiyora;
  var U = window.KiyoraUI;
  var $ = U.$;

  var today = K.date.today();
  var defaultDate = K.date.add(today, 14);

  /* ---------- クイック検索 ---------- */
  var qService = $("#q-service");
  var qDate = $("#q-date");
  var qHours = $("#q-hours");
  var qPlan = $("#q-plan");
  U.fillServiceSelect(qService, "standard");
  U.fillHoursSelect(qHours, 2);
  U.fillPlanSelect(qPlan, "spot");
  U.setDateBounds(qDate);
  qDate.value = defaultDate;
  qService.addEventListener("change", function () {
    var s = K.getService(qService.value);
    qHours.value = String(s.defaultHours);
  });

  /* ---------- サービス一覧 ---------- */
  var grid = $("#service-grid");
  grid.innerHTML = K.services.map(function (s) {
    return (
      '<article class="service-card reveal">' +
        '<div class="service-icon">' + U.icon(s.icon) + "</div>" +
        '<p class="service-cat">' + U.esc(K.categories[s.category]) + "</p>" +
        "<h3>" + U.esc(s.name) + "</h3>" +
        "<p>" + U.esc(s.summary) + "</p>" +
        '<ul class="service-includes">' + s.includes.map(function (t) { return "<li>" + U.icon("check") + U.esc(t) + "</li>"; }).join("") + "</ul>" +
        '<div class="service-foot">' +
          '<p class="service-price"><strong>' + U.yen(s.hourlyPrice) + "</strong><span>/ 時間〜</span><em>最低" + s.minHours + "時間</em></p>" +
          '<a class="link-arrow" href="' + K.searchUrl({ service: s.id, hours: s.defaultHours }) + '" aria-label="' + U.esc(s.name) + 'の料金を比べる">比べる' + U.icon("arrow") + "</a>" +
        "</div>" +
      "</article>"
    );
  }).join("");

  /* ---------- 日付ストリップ ---------- */
  var stripService = $("#strip-service");
  var stripHours = $("#strip-hours");
  var strip = $("#strip");
  var stripNote = $("#strip-note");
  U.fillServiceSelect(stripService, "standard");
  U.fillHoursSelect(stripHours, 2);

  function renderStrip() {
    var list = K.compareDates({ service: stripService.value, from: today, days: 14, hours: Number(stripHours.value) });
    var avail = list.filter(function (q) { return q.available; });
    var min = Math.min.apply(null, avail.map(function (q) { return q.total; }));
    var max = Math.max.apply(null, avail.map(function (q) { return q.total; }));
    var cheapest = avail.filter(function (q) { return q.total === min; })[0];
    strip.innerHTML = list.map(function (q) {
      var cls = "strip-day";
      var level = 0;
      if (q.available) {
        level = max === min ? 1 : Math.min(3, Math.floor(((q.total - min) / (max - min)) * 3.999) + 1);
        cls += " lv" + level;
      } else cls += " is-off";
      if (q.dayType === "weekend" || q.dayType === "holiday") cls += " is-holiday";
      if (cheapest && q.date === cheapest.date) cls += " is-best";
      var href = K.searchUrl({ service: q.serviceId, date: q.date, hours: q.hours });
      var inner =
        '<span class="strip-dow">' + q.weekday + "</span>" +
        '<span class="strip-date">' + U.dateShort(q.date) + "</span>" +
        '<span class="strip-price">' + (q.available ? U.yen(q.total) : U.reasons[q.unavailableReason]) + "</span>" +
        (cheapest && q.date === cheapest.date ? '<span class="strip-badge">最安</span>' : "");
      return q.available
        ? '<a role="listitem" class="' + cls + '" href="' + href + '" title="' + U.dateLabel(q.date) + " " + U.yen(q.total) + '">' + inner + "</a>"
        : '<span role="listitem" class="' + cls + '">' + inner + "</span>";
    }).join("");
    if (cheapest) {
      stripNote.innerHTML = "今後2週間では <strong>" + U.dateLabel(cheapest.date) + "</strong> が最安の " +
        "<strong>" + U.yen(cheapest.total) + "</strong>（" + cheapest.hours + "時間・単発）です。";
    } else {
      stripNote.textContent = "今後2週間は予約できる日がありません。";
    }
  }
  stripService.addEventListener("change", function () {
    stripHours.value = String(K.getService(stripService.value).defaultHours);
    renderStrip();
  });
  stripHours.addEventListener("change", renderStrip);
  renderStrip();

  /* ---------- ヒーローのフローティングカード ---------- */
  (function () {
    var best = K.cheapestDays({ service: "standard", from: today, days: 14, hours: 2 }, 1)[0];
    if (!best) return;
    $("#hero-card-date").textContent = U.dateLabel(best.date);
    $("#hero-card-price").textContent = U.yen(best.total);
    $("#hero-card-link").href = K.searchUrl({ service: "standard", date: best.date, hours: 2 });
  })();

  /* ---------- 料金ルール（コアの定義から生成） ---------- */
  (function () {
    var R = K.rules.rules;
    var down = [R.earlyBird30, R.earlyBird14, R.hours4, R.hours6, R.regularPlan];
    var up = [R.weekend, R.holiday, R.rush].concat(K.rules.seasons.map(function (s) {
      return { label: s.label + "（" + s.from.replace("-", "/") + "〜" + s.to.replace("-", "/") + "）", rate: s.rate };
    }));
    function li(r) {
      return '<li><span>' + U.esc(r.label) + '</span><b class="' + (r.rate > 0 ? "up" : "down") + '">' + U.pct(r.rate) + "</b></li>";
    }
    $("#rules-down").innerHTML = down.map(li).join("");
    $("#rules-up").innerHTML = up.map(li).join("");
  })();
})();
