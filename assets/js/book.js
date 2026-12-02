/* 予約ページ（デモ）：URLパラメータで条件を受け取り、確認画面まで */
(function () {
  "use strict";
  var K = window.Kiyora;
  var U = window.KiyoraUI;
  var $ = U.$;

  var today = K.date.today();
  var params = U.readParams();
  var state = U.sanitize(params);
  var hasValidCondition = K.getService(params.service) && K.date.isValid(params.date);

  /* 比較サイト経由のとき（?ref=サイト名）に表示 */
  if (params.ref) {
    var ref = String(params.ref).slice(0, 40);
    var badge = $("#ref-badge");
    badge.hidden = false;
    badge.innerHTML = U.icon("link") + "「" + U.esc(ref) + "」から来ました。比較サイトで見た料金と同じ条件で表示しています。";
  }

  if (!hasValidCondition) {
    $("#book-form").hidden = true;
    $("#summary").innerHTML =
      '<div class="summary-card"><h2>条件が選ばれていません</h2><p>先に料金を比べて、サービスと日付を選んでください。</p>' +
      '<a class="btn btn--block" href="search.html">料金を比べる</a></div>';
    return;
  }

  var q = K.quote({ service: state.service, date: state.date, hours: state.hours, plan: state.plan });
  var s = K.getService(q.serviceId);
  var info = K.dayInfo(q.date);
  var DAY_TYPE_LABEL = { weekday: "平日", weekend: "土日", holiday: "祝日", closed: "休業日" };

  /* ---------- サマリー ---------- */
  var backUrl = K.searchUrl({ service: q.serviceId, date: q.date, hours: q.hours, plan: q.plan });
  $("#summary").innerHTML =
    '<div class="summary-card">' +
      '<p class="eyebrow">ご予約内容</p>' +
      "<h2>" + U.esc(q.serviceName) + "</h2>" +
      '<p class="summary-when">' + U.icon("calendar") + U.dateLabel(q.date) + "・" + DAY_TYPE_LABEL[info.dayType] + (info.holidayName ? "（" + U.esc(info.holidayName) + "）" : "") + "</p>" +
      '<p class="summary-when">' + U.icon("clock") + q.hours + "時間・" + U.esc(q.planLabel) + "</p>" +
      '<dl class="breakdown">' +
        "<div><dt>基本料金 <small>" + U.yen(q.hourlyBase) + " × " + q.hours + "時間</small></dt><dd>" + U.yen(q.baseAmount) + "</dd></div>" +
        q.adjustments.map(function (a) {
          return '<div class="' + (a.amount > 0 ? "up" : "down") + '"><dt>' + U.esc(a.label) + " <small>" + U.pct(a.rate) + "</small></dt><dd>" + (a.amount > 0 ? "+" : "−") + U.yen(Math.abs(a.amount)) + "</dd></div>";
        }).join("") +
      "</dl>" +
      '<p class="summary-total"><span>合計（税込）</span><strong>' + U.yen(q.total) + "</strong></p>" +
      (q.serviceId === "cooking" ? '<p class="note">※ 食材費は別途、実費をいただく想定です。</p>' : "") +
      '<a class="link-arrow" href="' + U.esc(backUrl) + '">条件を変えて比べる' + U.icon("arrow") + "</a>" +
    "</div>";

  /* ---------- 予約できない場合 ---------- */
  if (!q.available) {
    $("#book-form").hidden = true;
    $("#summary").insertAdjacentHTML("afterbegin",
      '<div class="alert alert--warn"><strong>' + U.reasons[q.unavailableReason] + "のため、この日は予約できません。</strong>" +
      '<p><a href="' + U.esc(backUrl) + '">別の日を探す →</a></p></div>');
    return;
  }

  /* ---------- 時間帯 ---------- */
  $("#slot-picker").innerHTML = K.rules.timeSlots.map(function (t, i) {
    var n = q.slots[t.id];
    return '<label class="slot-option' + (n === 0 ? " is-off" : "") + '">' +
      '<input type="radio" name="slot" value="' + t.id + '"' + (n === 0 ? " disabled" : "") + ">" +
      "<span><strong>" + t.label + "</strong><small>" + t.time + "</small><em>" + (n === 0 ? "満席" : n === 1 ? "残り1枠" : "残り" + n + "枠") + "</em></span>" +
      "</label>";
  }).join("");

  /* ---------- 送信（デモ） ---------- */
  var form = $("#book-form");
  function show(id, on) { $("#" + id).hidden = !on; }

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var slot = form.querySelector('input[name="slot"]:checked');
    var name = $("#b-name").value.trim();
    var agree = $("#b-agree").checked;
    show("err-slot", !slot);
    show("err-name", !name);
    show("err-agree", !agree);
    if (!slot || !name || !agree) {
      var firstErr = form.querySelector(".field-error:not([hidden])");
      if (firstErr) firstErr.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    var t = K.rules.timeSlots.filter(function (x) { return x.id === slot.value; })[0];
    var code = "KY-" + q.date.replace(/-/g, "") + "-" + Math.random().toString(36).slice(2, 6).toUpperCase();
    var note = $("#b-note").value.trim();

    form.hidden = true;
    var c = $("#confirm");
    c.hidden = false;
    c.innerHTML =
      '<div class="confirm-mark">' + U.icon("check") + "</div>" +
      "<h2>ご予約を受け付けました（デモ）</h2>" +
      "<p>" + U.esc(name) + " さん、ありがとうございます。<br>これは授業用のデモなので、実際の予約は発生していません。</p>" +
      '<dl class="confirm-list">' +
        "<div><dt>予約番号</dt><dd>" + code + "</dd></div>" +
        "<div><dt>サービス</dt><dd>" + U.esc(q.serviceName) + "</dd></div>" +
        "<div><dt>日時</dt><dd>" + U.dateLabel(q.date) + " " + t.label + "（" + t.time + "）</dd></div>" +
        "<div><dt>時間・プラン</dt><dd>" + q.hours + "時間・" + U.esc(q.planLabel) + "</dd></div>" +
        "<div><dt>エリア</dt><dd>" + U.esc($("#b-area").value) + "</dd></div>" +
        "<div><dt>合計（税込）</dt><dd><strong>" + U.yen(q.total) + "</strong></dd></div>" +
        (note ? "<div><dt>ご要望</dt><dd>" + U.esc(note) + "</dd></div>" : "") +
      "</dl>" +
      '<div class="confirm-actions"><a class="btn" href="search.html">別の日・サービスを比べる</a><a class="btn btn--ghost" href="index.html">トップへ戻る</a></div>';
    c.focus();
    c.scrollIntoView({ behavior: "smooth", block: "start" });
  });
})();
