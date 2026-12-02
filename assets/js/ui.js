/* 共通UI部品：アイコン・書式・URLパラメータ・ナビ・スクロール演出 */
(function () {
  "use strict";
  var K = window.Kiyora;

  var ICONS = {
    sparkle: '<path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/>',
    drop: '<path d="M12 3c3.2 4.2 6 7.2 6 11a6 6 0 0 1-12 0c0-3.8 2.8-6.8 6-11z"/><path d="M9.5 14.5a2.6 2.6 0 0 0 2.5 2.5"/>',
    pot: '<path d="M4 11h16v5a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4z"/><path d="M2 11h20"/><path d="M9 7c0-1.4 1-1.8 1-3"/><path d="M14 7c0-1.4 1-1.8 1-3"/>',
    shirt: '<path d="M8.5 4L3 7l2 4 3-1.2V20h8V9.8L19 11l2-4-5.5-3a3.6 3.6 0 0 1-7 0z"/>',
    box: '<path d="M3 8l9-4 9 4v9l-9 4-9-4z"/><path d="M3 8l9 4 9-4"/><path d="M12 12v9"/>',
    star: '<path d="M12 3l2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.5 6.6 19.5l1.2-6L3.3 9.3l6.1-.7z"/>',
    home: '<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/><path d="M10 20v-5h4v5"/>',
    calendar: '<rect x="3.5" y="5" width="17" height="15" rx="3"/><path d="M8 3v4M16 3v4M3.5 10h17"/>',
    yen: '<circle cx="12" cy="12" r="9"/><path d="M8.5 7.5L12 12l3.5-4.5M12 12v5M9 13h6M9 15.5h6"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    copy: '<rect x="8" y="8" width="12" height="12" rx="2.5"/><path d="M16 8V6.5A2.5 2.5 0 0 0 13.5 4h-7A2.5 2.5 0 0 0 4 6.5v7A2.5 2.5 0 0 0 6.5 16H8"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    code: '<path d="M8 8l-4 4 4 4M16 8l4 4-4 4M13.5 5l-3 14"/>',
    link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3A4 4 0 0 0 11 18.7l1-1"/>',
    tag: '<path d="M3.5 12.5V5a1.5 1.5 0 0 1 1.5-1.5h7.5l8 8-9 9z"/><circle cx="8.5" cy="8.5" r="1.2"/>',
    users: '<circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.3 2.7-5.5 6-5.5s6 2.2 6 5.5"/><path d="M16 5a3 3 0 0 1 0 6M18 14.8c2 .7 3 2.4 3 5.2"/>'
  };

  function icon(name, cls) {
    return '<svg class="icon ' + (cls || "") + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ICONS[name] || "") + "</svg>";
  }

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function yen(n) {
    return "¥" + Math.round(n).toLocaleString("ja-JP");
  }
  function num(n) {
    return Math.round(n).toLocaleString("ja-JP");
  }
  function dateLabel(s) {
    var p = s.split("-");
    return +p[1] + "月" + +p[2] + "日（" + K.date.names[K.date.weekday(s)] + "）";
  }
  function dateShort(s) {
    var p = s.split("-");
    return +p[1] + "/" + +p[2];
  }
  function pct(rate) {
    var v = Math.round(Math.abs(rate) * 1000) / 10;
    return (rate > 0 ? "+" : "−") + v + "%";
  }
  function adjTag(a) {
    return '<span class="tag ' + (a.rate > 0 ? "tag--up" : "tag--down") + '">' + esc(a.label) + " " + pct(a.rate) + "</span>";
  }
  var REASONS = { past: "過去の日付", closed: "休業日", soldout: "満席" };

  /* ---- URLパラメータ ---- */
  function readParams() {
    var sp = new URLSearchParams(window.location.search);
    var p = {};
    sp.forEach(function (v, k) { p[k] = v; });
    return p;
  }
  function writeParams(params, replace) {
    var q = new URLSearchParams();
    Object.keys(params).forEach(function (k) {
      if (params[k] !== undefined && params[k] !== null && params[k] !== "") q.set(k, params[k]);
    });
    var url = window.location.pathname + (q.toString() ? "?" + q.toString() : "");
    try {
      window.history[replace === false ? "pushState" : "replaceState"](null, "", url);
    } catch (e) { /* file:// などで失敗しても無視 */ }
  }
  /** 入力値を安全な値に整える */
  function sanitize(p, opts) {
    opts = opts || {};
    var t = K.date.today();
    var service = K.getService(p.service) ? p.service : opts.service || K.services[0].id;
    var s = K.getService(service);
    var date = K.date.isValid(p.date) ? p.date : opts.date || K.date.add(t, 14);
    var hours = parseInt(p.hours, 10);
    if (!isFinite(hours)) hours = s.defaultHours;
    var plan = K.plans[p.plan] ? p.plan : "spot";
    return { service: service, date: date, hours: hours, plan: plan };
  }

  /* ---- DOM 小物 ---- */
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  function fillServiceSelect(select, selected, includeAll) {
    var html = includeAll ? '<option value="">すべて</option>' : "";
    Object.keys(K.categories).forEach(function (cat) {
      var items = K.services.filter(function (s) { return s.category === cat; });
      if (!items.length) return;
      html += '<optgroup label="' + esc(K.categories[cat]) + '">';
      items.forEach(function (s) {
        html += '<option value="' + s.id + '"' + (s.id === selected ? " selected" : "") + ">" + esc(s.name) + "</option>";
      });
      html += "</optgroup>";
    });
    select.innerHTML = html;
  }
  function fillHoursSelect(select, selected) {
    var html = "";
    for (var h = 2; h <= 8; h++) html += '<option value="' + h + '"' + (h === Number(selected) ? " selected" : "") + ">" + h + "時間</option>";
    select.innerHTML = html;
  }
  function fillPlanSelect(select, selected) {
    select.innerHTML = Object.keys(K.plans).map(function (id) {
      return '<option value="' + id + '"' + (id === selected ? " selected" : "") + ">" + esc(K.plans[id].label) + "</option>";
    }).join("");
  }
  function setDateBounds(input) {
    var t = K.date.today();
    input.min = t;
    input.max = K.date.add(t, 364);
  }

  /* ---- クリップボード ---- */
  function copyText(text, btn) {
    function done() {
      if (!btn) return;
      var old = btn.innerHTML;
      btn.innerHTML = icon("check") + "コピーしました";
      btn.classList.add("is-done");
      setTimeout(function () { btn.innerHTML = old; btn.classList.remove("is-done"); }, 1600);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, fallback);
    } else fallback();
    function fallback() {
      var ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand("copy"); } catch (e) { /* noop */ }
      document.body.removeChild(ta);
      done();
    }
  }

  /* ---- ナビ・スクロール演出 ---- */
  function initChrome() {
    var header = $(".site-header");
    var toggle = $(".nav-toggle");
    var nav = $("#site-nav");
    if (toggle && nav) {
      toggle.addEventListener("click", function () {
        var open = nav.classList.toggle("is-open");
        toggle.setAttribute("aria-expanded", open ? "true" : "false");
      });
      nav.addEventListener("click", function (e) {
        if (e.target.tagName === "A") {
          nav.classList.remove("is-open");
          toggle.setAttribute("aria-expanded", "false");
        }
      });
    }
    if (header) {
      var onScroll = function () { header.classList.toggle("is-scrolled", window.scrollY > 8); };
      onScroll();
      window.addEventListener("scroll", onScroll, { passive: true });
    }
    var items = $$(".reveal");
    if ("IntersectionObserver" in window && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (en.isIntersecting) { en.target.classList.add("is-in"); io.unobserve(en.target); }
        });
      }, { rootMargin: "0px 0px -8% 0px" });
      items.forEach(function (el) { io.observe(el); });
    } else {
      items.forEach(function (el) { el.classList.add("is-in"); });
    }
    $$("[data-icon]").forEach(function (el) {
      el.outerHTML = icon(el.getAttribute("data-icon"));
    });
    var y = $("#year");
    if (y) y.textContent = new Date().getFullYear();
  }

  window.KiyoraUI = {
    icon: icon, esc: esc, yen: yen, num: num, dateLabel: dateLabel, dateShort: dateShort,
    pct: pct, adjTag: adjTag, reasons: REASONS,
    readParams: readParams, writeParams: writeParams, sanitize: sanitize,
    $: $, $$: $$, fillServiceSelect: fillServiceSelect, fillHoursSelect: fillHoursSelect,
    fillPlanSelect: fillPlanSelect, setDateBounds: setDateBounds, copyText: copyText
  };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", initChrome);
  else initChrome();
})();
