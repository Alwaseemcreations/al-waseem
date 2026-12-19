(function () {
  "use strict";
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const waUrl = (line, text) => "https://wa.me/" + CONFIG.whatsapp[line] + "?text=" + encodeURIComponent(text);
  const greet = (t) => "Hello " + CONFIG.business + ",\n" + t;
  const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
  /* Multi-page helpers: <html data-root> is "" on the home page and "../" on the others. */
  const ROOT = document.documentElement.dataset.root || "", IX = document.documentElement.dataset.ix || "";
  const pageUrl = (p) => ROOT + p + IX;
  const PAGES = { flight: "flights/", hotel: "hotels/", visa: "egypt-visa/", study: "study-in-egypt/", tour: "egypt-tour-packages/" };
  const PAGE = document.body.dataset.page || "Home";
  const sent = "\n\n(Sent from the AL WASEEM website, " + PAGE + " page)";
  const params = new URLSearchParams(location.search);
  const smooth = (el) => el.scrollIntoView({ behavior: reduced() ? "auto" : "smooth", block: "start" });

  /* ---------- Analytics hook (no-op unless GA4 enabled and accepted) ---------- */
  const track = (n, p) => { if (typeof window.gtag === "function") window.gtag("event", n, p || {}); };
  document.addEventListener("click", (e) => { const t = e.target.closest("[data-track]"); if (t) track(t.dataset.track, { link_label: t.dataset.label || "" }); });

  /* ---------- Dates ---------- */
  const now = new Date();
  const today = new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  const dateLimits = (root) => $$('input[type="date"]', root).forEach((d) => { if (d.hasAttribute("data-past")) d.max = today; else d.min = today; });
  dateLimits(document);
  const fmtDate = (v) => new Date(v + "T00:00:00").toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });

  /* ---------- Mobile drawer ---------- */
  const drawer = $("#drawer"), menuBtn = $(".header .menu-btn");
  let lastFocus = null;
  const openDrawer = () => { lastFocus = document.activeElement; drawer.classList.add("open"); drawer.setAttribute("aria-hidden", "false"); menuBtn.setAttribute("aria-expanded", "true"); document.body.style.overflow = "hidden"; $(".drawer__panel a", drawer).focus(); };
  const closeDrawer = () => { drawer.classList.remove("open"); drawer.setAttribute("aria-hidden", "true"); menuBtn.setAttribute("aria-expanded", "false"); document.body.style.overflow = ""; if (lastFocus) lastFocus.focus(); };
  menuBtn.addEventListener("click", openDrawer);
  $$("[data-close]", drawer).forEach((el) => el.addEventListener("click", closeDrawer));
  $$(".drawer__panel a", drawer).forEach((a) => a.addEventListener("click", () => { lastFocus = null; closeDrawer(); }));
  document.addEventListener("keydown", (e) => {
    if (!drawer.classList.contains("open")) return;
    if (e.key === "Escape") closeDrawer();
    if (e.key === "Tab") { const f = $$("a,button", $(".drawer__panel", drawer)), a = f[0], z = f[f.length - 1];
      if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); } }
  });

  /* ---------- Services dropdown (desktop) ---------- */
  const dd = $(".dd");
  if (dd) {
    const ddBtn = $(".dd-btn", dd), ddMenu = $(".dd-menu", dd);
    const ddSet = (o) => { ddMenu.hidden = !o; ddBtn.setAttribute("aria-expanded", o); };
    ddBtn.addEventListener("click", () => { const o = ddMenu.hidden; ddSet(o); if (o) $("a", ddMenu).focus(); });
    document.addEventListener("click", (e) => { if (!e.target.closest(".dd")) ddSet(false); });
    dd.addEventListener("keydown", (e) => {
      const ls = $$("a", ddMenu), i = ls.indexOf(document.activeElement);
      if (e.key === "Escape") { ddSet(false); ddBtn.focus(); }
      else if (e.key === "ArrowDown") { e.preventDefault(); if (ddMenu.hidden) ddSet(true); ls[(i + 1) % ls.length].focus(); }
      else if (e.key === "ArrowUp" && !ddMenu.hidden) { e.preventDefault(); ls[(i - 1 + ls.length) % ls.length].focus(); }
    });
    dd.addEventListener("focusout", (e) => { if (!dd.contains(e.relatedTarget)) ddSet(false); });
  }

  /* ---------- Accessible tabs (enquiry panel + visa types) ---------- */
  function tabs(list, onChange) {
    const ts = $$('[role="tab"]', list);
    const select = (t, focus) => {
      ts.forEach((x) => { const on = x === t; x.setAttribute("aria-selected", on); x.tabIndex = on ? 0 : -1; document.getElementById(x.getAttribute("aria-controls")).hidden = !on; });
      if (focus) t.focus();
      if (onChange) onChange(t);
    };
    ts.forEach((t, i) => {
      t.addEventListener("click", () => select(t));
      t.addEventListener("keydown", (e) => {
        const k = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
        if (k) { e.preventDefault(); select(ts[(i + k + ts.length) % ts.length], true); }
        if (e.key === "Home") { e.preventDefault(); select(ts[0], true); }
        if (e.key === "End") { e.preventDefault(); select(ts[ts.length - 1], true); }
      });
    });
    return (id) => select(document.getElementById(id));
  }
  const selectPanel = $(".tabs") ? tabs($(".tabs"), (t) => track("panel_tab", { tab: t.id })) : null;
  const selectVisa = $(".vtabs") ? tabs($(".vtabs")) : null;
  const VT = { voa: "vt-1", sticker: "vt-2", student: "vt-3" };
  if (selectVisa && VT[params.get("visa")]) selectVisa(VT[params.get("visa")]);

  /* Buttons elsewhere on the page open a panel tab, optionally pre-filled */
  const PANEL = { flight: "t-flight", visa: "t-visa", study: "t-study", hotel: "t-hotel", tour: "t-tour" };
  function openPanel(key, fill) {
    const box = document.getElementById("p-" + key);
    if (!box) {
      /* This page has no such form: open the matching sheet or go to the service page. */
      if (key === "study") return openSheet("admission", null, { "Preferred university": fill["s-uni"] || "" });
      if (key === "tour") return openSheet("excursion");
      const q = new URLSearchParams();
      if (fill["f-from"]) { q.set("from", fill["f-from"]); q.set("to", fill["f-to"]); }
      location.href = pageUrl(PAGES[key]) + (q.toString() ? "?" + q : "") + "#p-" + key;
      return;
    }
    if (selectPanel) selectPanel(PANEL[key]);
    Object.entries(fill || {}).forEach(([id, v]) => { const el = document.getElementById(id); if (el) { el.value = v; const f = el.closest(".fld"); if (f) f.classList.remove("invalid"); } });
    refreshForm(box);
    smooth($("#guide") || box);
    const first = $$("#p-" + key + " input:not([type=hidden]):not([type=radio]), #p-" + key + " select").find((el) => el.required && !el.value);
    setTimeout(() => (first || document.getElementById(PANEL[key]) || box.querySelector("input,select")).focus({ preventScroll: true }), reduced() ? 0 : 500);
  }
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-open]"); if (!b) return;
    const fill = {};
    if (b.dataset.visa) fill["v-type"] = b.dataset.visa;
    if (b.dataset.uni) fill["s-uni"] = b.dataset.uni;
    if (b.dataset.from) { fill["f-from"] = b.dataset.from; fill["f-to"] = b.dataset.to; }
    openPanel(b.dataset.open, fill);
  });
  /* data-scroll="id": move to an inline form on this page */
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-scroll]"), t = b && document.getElementById(b.dataset.scroll); if (!t) return;
    smooth(t);
    const f = $$("input:not([type=hidden]):not([type=radio]):not([type=checkbox]), select, textarea", t).find((el) => !el.value);
    if (f) setTimeout(() => f.focus({ preventScroll: true }), reduced() ? 0 : 500);
  });

  /* ---------- Flight: trip type, swap, travellers ---------- */
  if ($("#p-flight")) {
  const retWrap = $("#ret-wrap"), ret = $("#f-ret");
  $$('#p-flight input[name="Trip type"]').forEach((r) => r.addEventListener("change", () => {
    const isRet = $('#p-flight input[name="Trip type"]:checked').value === "Return";
    retWrap.hidden = !isRet; ret.required = isRet; if (!isRet) ret.value = "";
  }));
  $("#f-date").addEventListener("change", (e) => { ret.min = e.target.value || today; });
  $("#swap").addEventListener("click", () => { const a = $("#f-from"), b = $("#f-to"); [a.value, b.value] = [b.value, a.value]; });

  const pax = { ad: 1, ch: 0, in: 0 }, paxBox = $("#pax"), paxBtn = $("#pax-btn");
  function paxRender() {
    $("#n-ad").textContent = pax.ad; $("#n-ch").textContent = pax.ch; $("#n-in").textContent = pax.in;
    $$(".step button", paxBox).forEach((b) => {
      const k = b.dataset.k, up = b.dataset.d === "1";
      b.disabled = up ? (k === "in" ? pax.in >= pax.ad : pax.ad + pax.ch >= 9) : pax[k] <= (k === "ad" ? 1 : 0);
    });
    const parts = [pax.ad + (pax.ad > 1 ? " adults" : " adult")];
    if (pax.ch) parts.push(pax.ch + (pax.ch > 1 ? " children" : " child"));
    if (pax.in) parts.push(pax.in + (pax.in > 1 ? " infants" : " infant"));
    const s = parts.join(", ") + " · " + $("#cabin").value;
    $("#pax-sum").textContent = s; $("#pax-val").value = s;
  }
  $$(".step button", paxBox).forEach((b) => b.addEventListener("click", () => { pax[b.dataset.k] += +b.dataset.d; if (pax.in > pax.ad) pax.in = pax.ad; paxRender(); }));
  $("#cabin").addEventListener("change", paxRender);
  const paxToggle = (open) => { paxBox.classList.toggle("show", open); paxBtn.setAttribute("aria-expanded", open); };
  paxBtn.addEventListener("click", () => { const o = !paxBox.classList.contains("show"); paxToggle(o); if (o) $('.step button[data-d="1"]', paxBox).focus(); });
  $("#pax-done").addEventListener("click", () => { paxToggle(false); paxBtn.focus(); });
  document.addEventListener("click", (e) => { if (!e.target.closest("#pax-wrap")) paxToggle(false); });
  paxBox.addEventListener("keydown", (e) => { if (e.key === "Escape") { paxToggle(false); paxBtn.focus(); } });
  paxRender();
  if (params.get("from")) { $("#f-from").value = params.get("from"); $("#f-to").value = params.get("to") || ""; }
  }

  /* ---------- Airport autocomplete (ARIA combobox) ---------- */
  const label = (a) => a[1] + " (" + a[0] + ")";
  let acCount = 0;
  function initAirport(inp) {
    const n = acCount++;
    const lb = document.createElement("ul");
    lb.className = "ac"; lb.id = "ac-" + n; lb.setAttribute("role", "listbox"); lb.setAttribute("aria-label", "Airports");
    inp.parentNode.appendChild(lb);
    inp.setAttribute("role", "combobox"); inp.setAttribute("aria-autocomplete", "list"); inp.setAttribute("aria-expanded", "false"); inp.setAttribute("aria-controls", lb.id);
    let items = [], act = -1;
    const close = () => { lb.classList.remove("show"); inp.setAttribute("aria-expanded", "false"); inp.removeAttribute("aria-activedescendant"); act = -1; };
    const pick = (a) => { inp.value = label(a); close(); const f = inp.closest(".fld"); if (f.classList.contains("invalid")) check(inp); };
    const render = () => {
      const q = inp.value.trim().toLowerCase();
      items = AIRPORTS.filter((a) => !q || a[0].toLowerCase().startsWith(q) || a[1].toLowerCase().includes(q) || a[2].toLowerCase().startsWith(q)).slice(0, 8);
      if (!items.length || items.some((a) => label(a).toLowerCase() === q)) return close();
      lb.innerHTML = items.map((a, i) => '<li role="option" id="' + lb.id + "-" + i + '" aria-selected="false"><span><b>' + esc(a[1]) + "</b> <small>" + esc(a[2]) + '</small></span><span class="code">' + esc(a[0]) + "</span></li>").join("");
      $$("li", lb).forEach((li, i) => li.addEventListener("mousedown", (e) => { e.preventDefault(); pick(items[i]); }));
      lb.classList.add("show"); inp.setAttribute("aria-expanded", "true"); act = -1;
    };
    const move = (d) => {
      const lis = $$("li", lb); if (!lis.length) return;
      act = (act + d + lis.length) % lis.length;
      lis.forEach((li, i) => li.setAttribute("aria-selected", i === act));
      inp.setAttribute("aria-activedescendant", lis[act].id); lis[act].scrollIntoView({ block: "nearest" });
    };
    inp.addEventListener("input", render);
    inp.addEventListener("focus", render);
    inp.addEventListener("blur", () => setTimeout(close, 120));
    inp.addEventListener("keydown", (e) => {
      if (e.key === "ArrowDown") { e.preventDefault(); if (!lb.classList.contains("show")) render(); move(1); }
      else if (e.key === "ArrowUp") { e.preventDefault(); move(-1); }
      else if (e.key === "Enter" && act > -1 && lb.classList.contains("show")) { e.preventDefault(); pick(items[act]); }
      else if (e.key === "Escape") close();
    });
  }
  $$("[data-airport]").forEach(initAirport);

  /* ---------- Popular routes ---------- */
  const ap = Object.fromEntries(AIRPORTS.map((a) => [a[0], a]));
  if ($("#routes")) $("#routes").innerHTML = ROUTES.map(([f, t]) =>
    '<button class="rt" type="button" data-open="flight" data-from="' + esc(label(ap[f])) + '" data-to="' + esc(label(ap[t])) + '"><span><span class="cities">' + esc(ap[f][1]) + " → " + esc(ap[t][1]) + '</span><span class="codes">' + f + " – " + t + '</span></span><svg aria-hidden="true"><use href="#i-arrow-right"/></svg></button>').join("");

  /* ---------- University explorer ---------- */
  $("#unilist").innerHTML = UNIS.map((u) => '<option value="' + esc(u[0]) + '">').join("");
  let uType = "all";
  if ($("#unis")) {
  function renderUnis() {
    const q = $("#u-q").value.trim().toLowerCase();
    const list = UNIS.filter((u) => (uType === "all" || u[2] === uType) && (!q || (u[0] + " " + u[1]).toLowerCase().includes(q)));
    $("#unis").innerHTML = list.length ? list.map((u) =>
      '<li class="uni"><h4>' + esc(u[0]) + '</h4><div class="meta"><span class="type">' + esc(u[2]) + "</span><span>" + esc(u[1]) + '</span></div><div class="acts"><button type="button" data-open="study" data-uni="' + esc(u[0]) + '">Enquire<span class="sr-only"> about ' + esc(u[0]) + '</span> →</button><a href="' + esc(u[3]) + '" target="_blank" rel="noopener">Official website<span class="sr-only"> of ' + esc(u[0]) + "</span></a></div></li>").join("")
      : '<li class="empty">No universities match your search. Tell us what you are looking for in a study enquiry.</li>';
  }
  $("#u-q").addEventListener("input", renderUnis);
  $$(".chip").forEach((c) => c.addEventListener("click", () => { uType = c.dataset.type; $$(".chip").forEach((x) => x.setAttribute("aria-pressed", x === c)); renderUnis(); }));
  renderUnis();
  }

  /* ---------- Validation ---------- */
  function valid(el) {
    const v = el.value.trim();
    if (!v) return !el.required;
    if (el.hasAttribute("data-phone")) { const d = v.replace(/\D/g, ""); return /^\+?[\d\s()-]+$/.test(v) && d.length >= 8 && d.length <= 15; }
    if (el.type === "email") return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v);
    if (el.dataset.pattern) return new RegExp(el.dataset.pattern).test(v);
    if (el.type === "number") { const n = Number(v); return Number.isInteger(n) && n >= Number(el.min || 0) && (!el.max || n <= Number(el.max)); }
    if (el.type === "date") {
      if (el.hasAttribute("data-past")) return v <= today && v >= "1900-01-01";
      if (v < today) return false;
      const o = el.dataset.after && document.getElementById(el.dataset.after);
      if (o && o.value && !o.closest("[hidden]")) return el.hasAttribute("data-strict") ? v > o.value : v >= o.value;
    }
    return true;
  }
  function check(el) {
    const ok = valid(el), f = el.closest(".fld");
    if (f) f.classList.toggle("invalid", !ok);
    el.setAttribute("aria-invalid", !ok);
    return ok;
  }
  const fieldsOf = (form) => $$("input,select,textarea", form).filter((el) => el.name && !["hidden", "radio", "checkbox"].includes(el.type) && !el.closest("[hidden]"));

  /* ---------- Conditional fields, length of stay, totals ---------- */
  function refreshForm(root) {
    const byId = (id) => (root.querySelector ? root.querySelector("#" + id) : null) || document.getElementById(id);
    $$("[data-show]", root).forEach((w) => {
      const src = byId(w.dataset.show); if (!src) return;
      const on = w.dataset.showGt !== undefined ? Number(src.value) > Number(w.dataset.showGt) : w.dataset.showIn.split("|").includes(src.value);
      if (w.hidden === on) { w.hidden = !on; if (!on) w.classList.remove("invalid"); }
    });
    $$("output[data-from]", root).forEach((o) => {
      const a = byId(o.dataset.from).value, b = byId(o.dataset.to).value;
      if (a && b && b > a) {
        const n = Math.round((Date.parse(b + "T00:00:00Z") - Date.parse(a + "T00:00:00Z")) / 864e5);
        o.textContent = n + (n === 1 ? " night" : " nights") + " · " + (n + 1) + " days"; o.dataset.ready = "";
      } else { o.textContent = "Select both dates"; delete o.dataset.ready; }
    });
    $$("output[data-sum]", root).forEach((o) => {
      const s = o.dataset.sum.split(" ").reduce((t, id) => t + (Number(byId(id).value) || 0), 0);
      o.textContent = String(s); o.dataset.ready = "";
    });
  }
  function wireFields(form) {
    $$(".fld input:not([type=hidden]):not([type=checkbox]), .fld select, .fld textarea", form).forEach((el) => {
      const fld = el.closest(".fld"), err = fld && fld.querySelector(".err");
      if (err) { err.id = el.id + "-err"; el.setAttribute("aria-describedby", err.id); }
      el.addEventListener("blur", () => { if (el.value) check(el); });
    });
    form.addEventListener("input", (e) => { refreshForm(form); if (e.target.closest(".fld.invalid")) check(e.target); });
    form.addEventListener("change", () => refreshForm(form));
    refreshForm(form);
  }
  function firstInvalid(form) {
    const bad = fieldsOf(form).filter((el) => !check(el));
    if (bad.length) { bad[0].scrollIntoView({ block: "center", behavior: reduced() ? "auto" : "smooth" }); bad[0].focus({ preventScroll: true }); }
    return bad.length;
  }

  /* ---------- Enquiry → review → WhatsApp ---------- */
  const dlg = $("#confirm"), go = $("#confirm-go");
  let pending = null;
  const line = () => ($('input[name="line"]:checked', dlg) || {}).value || CONFIG.defaultLine;
  const refresh = () => { if (pending) go.href = waUrl(line(), pending.msg); };
  $$('input[name="line"]', dlg).forEach((r) => r.addEventListener("change", refresh));
  go.addEventListener("click", () => { if (pending) track("form_submit_whatsapp", { service: pending.service, line: line() }); setTimeout(() => dlg.close("sent"), 0); });
  dlg.addEventListener("close", () => { if (dlg.returnValue !== "sent" && pending && pending.back) pending.back(); });
  function review(service, msg, back) {
    pending = { service, msg, back };
    $("#confirm-msg").textContent = msg;
    $$('input[name="line"]', dlg).forEach((r) => (r.checked = r.value === CONFIG.defaultLine));
    dlg.returnValue = "";
    refresh();
    if (typeof dlg.showModal === "function") dlg.showModal(); else window.location.href = go.href;
  }

  $$("form[data-service]").forEach((form) => {
    let started = false;
    form.addEventListener("input", () => { if (!started) { started = true; track("form_start", { service: form.dataset.service }); } });
    wireFields(form);
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const fs = fieldsOf(form);
      if (firstInvalid(form)) return;
      const lines = [];
      const trip = $('input[name="Trip type"]:checked', form);
      if (trip) lines.push("Trip type: " + trip.value);
      fs.forEach((el) => {
        const v = el.value.trim(); if (!v) return;
        if (el.name === "WhatsApp number") { const h = $('input[type="hidden"][name]', form); if (h) lines.push(h.name + ": " + h.value); }
        lines.push(el.name + ": " + (el.type === "date" ? fmtDate(v) : v));
      });
      const service = form.dataset.service;
      review(service, greet("I would like to enquire about *" + service + "*.\n\n" + lines.join("\n") + sent));
    });
  });

  /* ---------- Form engine: builds the FORMS defined above ---------- */
  let uid = 0;
  function buildForm(key) {
    const cfg = FORMS[key], ids = {}, form = document.createElement("form");
    form.noValidate = true; form.dataset.engine = key;
    cfg.groups.forEach((g) => g.fields.forEach((f) => { ids[f.k] = "x" + (uid++); }));
    const attrs = (f, id) => {
      let a = ' id="' + id + '" name="' + esc(f.k) + '"';
      if (f.req !== false) a += " required";
      if (f.auto) a += ' autocomplete="' + f.auto + '"';
      if (f.ph) a += ' placeholder="' + esc(f.ph) + '"';
      if (f.list) a += ' list="' + f.list + '"';
      if (f.airport) a += " data-airport";
      if (f.past) a += " data-past";
      if (f.pattern) a += ' data-pattern="' + esc(f.pattern) + '"';
      if (f.after) a += ' data-after="' + ids[f.after.k] + '"' + (f.after.strict ? " data-strict" : "");
      return a;
    };
    const control = (f, id) => {
      const t = f.type || "text";
      if (t === "select") return "<select" + attrs(f, id) + '><option value="">Select</option>' + f.opt.map((o) => "<option>" + esc(o) + "</option>").join("") + "</select>";
      if (t === "textarea") return "<textarea" + attrs(f, id) + ' rows="3" maxlength="800"></textarea>';
      if (t === "tel") return '<input type="tel" inputmode="tel" autocomplete="tel" data-phone placeholder="+234 801 234 5678"' + attrs(f, id) + ">";
      if (t === "number") return '<input type="number" inputmode="numeric" step="1" min="' + f.min + '"' + (f.max !== undefined ? ' max="' + f.max + '"' : "") + (f.val !== undefined ? ' value="' + f.val + '"' : "") + attrs(f, id) + ">";
      return '<input type="' + t + '" maxlength="120"' + attrs(f, id) + ">";
    };
    const err = (f) => {
      if (f.msg) return f.msg;
      const t = f.type || "text";
      if (t === "tel") return "Enter a WhatsApp number with country code.";
      if (t === "email") return "Enter a valid email address.";
      if (t === "date") return f.past ? "Choose a past date." : "Choose a date from today.";
      if (t === "number") return "Enter a number from " + f.min + (f.max !== undefined ? " to " + f.max : "") + ".";
      return t === "select" ? "Please choose an option." : "Please fill in this field.";
    };
    const field = (f) => {
      const id = ids[f.k], span = "c" + (f.span || (["textarea", "checks"].includes(f.type) ? 12 : cfg.span || 6));
      const show = f.show ? ' data-show="' + ids[f.show.k] + '"' + (f.show.gt !== undefined ? ' data-show-gt="' + f.show.gt + '"' : ' data-show-in="' + esc(f.show.in.join("|")) + '"') + " hidden" : "";
      const lbl = esc(f.k) + (f.req === false ? ' <span class="opt">(optional)</span>' : "");
      if (f.type === "note") return f.text ? '<p class="fnote" id="' + id + '"' + show + ">" + esc(f.text) + "</p>" : '<div class="' + span + ' nb"></div>';
      if (f.type === "checks") return '<div class="fld c12" role="group" aria-labelledby="' + id + '-l"' + show + '><span class="lbl" id="' + id + '-l">' + lbl + '</span><div class="cks" id="' + id + '">' +
        f.opt.map((o) => '<label class="ck"><input type="checkbox" value="' + esc(o) + '"' + ((f.checked || []).includes(o) ? " checked" : "") + "> " + esc(o) + "</label>").join("") + "</div></div>";
      if (f.type === "duration" || f.type === "sum") return '<div class="fld calc ' + span + '"' + show + '><span class="lbl" id="' + id + '-l">' + esc(f.k) + '</span><output id="' + id + '" aria-labelledby="' + id + '-l" aria-live="polite"' +
        (f.type === "duration" ? ' data-from="' + ids[f.from] + '" data-to="' + ids[f.to] + '"' : ' data-sum="' + f.of.map((k) => ids[k]).join(" ") + '"') + "></output></div>";
      return '<div class="fld ' + span + '"' + show + '><label for="' + id + '">' + lbl + "</label>" + control(f, id) + '<span class="err">' + esc(err(f)) + "</span></div>";
    };
    form.innerHTML = '<div class="sh-body">' + cfg.groups.map((g) => '<fieldset class="grp"><legend>' + esc(g.title) + '</legend><div class="row">' + g.fields.map(field).join("") + "</div></fieldset>").join("") +
      '</div><div class="sh-foot"><button class="btn btn--wa" type="submit"><svg class="i" aria-hidden="true"><use href="#i-whatsapp"/></svg> ' + esc(cfg.submit) + "</button></div>";
    $$(".nb", form).forEach((n) => n.remove());
    dateLimits(form);
    $$("[data-airport]", form).forEach(initAirport);
    wireFields(form);
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      if (firstInvalid(form)) return;
      const parts = [];
      cfg.groups.forEach((g) => {
        const rows = [];
        g.fields.forEach((f) => {
          const el = document.getElementById(ids[f.k]);
          if (!el || f.type === "note" || el.closest("[hidden]")) return;
          let v;
          if (f.type === "checks") v = $$("input:checked", el).map((c) => c.value).join(", ");
          else if (el.tagName === "OUTPUT") v = el.hasAttribute("data-ready") ? el.textContent : "";
          else v = el.value.trim();
          if (!v) return;
          if (f.type === "date") v = fmtDate(v);
          rows.push(f.k + ": " + v);
        });
        if (rows.length) parts.push("*" + g.title.toUpperCase() + "*\n" + rows.join("\n"));
      });
      const msg = greet("\n" + cfg.ask + "\n\n" + parts.join("\n\n") + sent);
      const inSheet = !!form.closest("#sheet");
      if (inSheet) sheet.close("review");
      review(cfg.title || "Egypt tour package", msg, inSheet ? () => sheet.showModal() : null);
    });
    form._ids = ids;
    return form;
  }

  const sheet = $("#sheet"), built = {};
  let sheetOpener = null;
  function openSheet(key, opener, fill) {
    const cfg = FORMS[key]; if (!cfg) return;
    if (!built[key]) built[key] = buildForm(key);
    $("#sheet-title").textContent = cfg.title;
    $("#sheet-intro").textContent = cfg.intro || "";
    $("#sheet-mount").replaceChildren(built[key]);
    Object.entries(fill || {}).forEach(([k, v]) => { const el = built[key]._ids[k] && document.getElementById(built[key]._ids[k]); if (el && v) el.value = v; });
    sheet.dataset.key = key;
    sheetOpener = opener || null;
    sheet.showModal();
    $(".sh-body", built[key]).scrollTop = 0;
    const first = fieldsOf(built[key]).find((el) => !el.value) || fieldsOf(built[key])[0];
    if (first) first.focus();
    track("form_open", { form: key });
  }
  $("#sheet-x").addEventListener("click", () => sheet.close());
  sheet.addEventListener("close", () => { if (sheet.returnValue !== "review" && sheetOpener && document.contains(sheetOpener)) sheetOpener.focus(); sheet.returnValue = ""; });
  document.addEventListener("click", (e) => { const b = e.target.closest("[data-form]"); if (b) openSheet(b.dataset.form, b); });

  /* ---------- Tour packages ---------- */
  const pkgHTML = PACKAGES.map((p, i) =>
    '<article class="pkg' + (i === PACKAGES.length - 1 ? " vip" : "") + '"><h3>' + esc(p.name) + '</h3><p class="for">' + esc(p.about) + '</p><p class="price">' + (p.price ? esc(p.price) : "Price on request") + '</p><ul class="check">' +
    p.items.map((x) => '<li><svg class="i" aria-hidden="true"><use href="#i-check"/></svg>' + esc(x) + "</li>").join("") +
    '</ul><button class="btn btn--' + (i === 1 ? "primary" : "line") + '" type="button" data-pkg="' + esc(p.name) + '">Choose ' + esc(p.name) + "</button></article>").join("");
  $$("[data-packages]").forEach((el) => (el.innerHTML = pkgHTML));
  /* Inline forms: <div data-mount="key"> */
  $$("[data-mount]").forEach((m) => { const f = buildForm(m.dataset.mount); f.classList.add("inline-form"); m.appendChild(f); });
  const tourForm = $('form[data-engine="tour"]');
  const pkgSelect = tourForm && tourForm.querySelector('select[name="Preferred package"]');
  const pickPkg = (name) => {
    if (!PACKAGES.some((p) => p.name === name)) return false;
    pkgSelect.value = name; check(pkgSelect); return true;
  };
  if (pkgSelect && params.get("package")) pickPkg(params.get("package"));
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-pkg]"); if (!b) return;
    track("package_select", { package: b.dataset.pkg });
    if (!pkgSelect) { location.href = pageUrl(PAGES.tour) + "?package=" + encodeURIComponent(b.dataset.pkg) + "#tour-package"; return; }
    pickPkg(b.dataset.pkg);
    $("#tour-package").scrollIntoView({ behavior: reduced() ? "auto" : "smooth", block: "start" });
    const first = fieldsOf(tourForm).find((el) => el.required && !el.value);
    setTimeout(() => (first || pkgSelect).focus({ preventScroll: true }), reduced() ? 0 : 500);
  });

  /* ---------- WhatsApp chat widget ---------- */
  const chat = $("#chat"), chatBtn = $("#chat-btn"), mWa = $("#m-wa");
  let chatLine = CONFIG.defaultLine, chatOpener = chatBtn;
  function renderTopics() {
    $("#chat-topics").innerHTML = TOPICS.map((t) =>
      '<a href="' + esc(waUrl(chatLine, greet(t[1]))) + '" target="_blank" rel="noopener" data-track="whatsapp_click" data-label="chat_' + esc(t[0]) + '"><svg class="i" aria-hidden="true"><use href="#i-whatsapp"/></svg>' + esc(t[0]) + "</a>").join("");
  }
  const chatToggle = (open, opener) => {
    chat.classList.toggle("show", open);
    [chatBtn, mWa].forEach((b) => b.setAttribute("aria-expanded", open));
    if (open) { chatOpener = opener || chatBtn; $("#chat-topics a").focus(); track("chat_open"); }
  };
  chatBtn.addEventListener("click", () => chatToggle(!chat.classList.contains("show"), chatBtn));
  mWa.addEventListener("click", () => chatToggle(!chat.classList.contains("show"), mWa));
  const chatClose = () => { chatToggle(false); chatOpener.focus(); };
  $("#chat-x").addEventListener("click", chatClose);
  chat.addEventListener("keydown", (e) => { if (e.key === "Escape") chatClose(); });
  $$(".chat__line button").forEach((b) => b.addEventListener("click", () => { chatLine = b.dataset.line; $$(".chat__line button").forEach((x) => x.setAttribute("aria-pressed", x === b)); renderTopics(); }));
  renderTopics();

  /* ---------- Section views ---------- */
  if ("IntersectionObserver" in window) {
    const seen = new Set();
    const io = new IntersectionObserver((es) => es.forEach((en) => { if (en.isIntersecting && !seen.has(en.target.id)) { seen.add(en.target.id); track("service_view", { section: en.target.id }); } }), { threshold: 0.3 });
    ["visa", "flights", "study", "packages", "hotels", "transfers", "consultation"].forEach((id) => { const el = document.getElementById(id); if (el) io.observe(el); });
  }

  $("#year").textContent = new Date().getFullYear();

  /* ---------- Google Analytics 4 (only if configured AND accepted) ---------- */
  function loadGA() {
    const s = document.createElement("script"); s.async = true;
    s.src = "https://www.googletagmanager.com/gtag/js?id=" + encodeURIComponent(CONFIG.ga4Id);
    document.head.appendChild(s);
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag("js", new Date()); window.gtag("config", CONFIG.ga4Id, { anonymize_ip: true });
  }
  if (CONFIG.ga4Id) {
    $("#privacy-analytics").textContent = "With your consent, this website uses Google Analytics to measure visits and popular services. It never records what you type into the enquiry forms.";
    let c = null; try { c = localStorage.getItem("aw_consent"); } catch (e) {}
    if (c === "yes") loadGA();
    else if (c !== "no") {
      const box = $("#consent"); box.classList.add("show");
      $$("[data-consent]", box).forEach((b) => b.addEventListener("click", () => { try { localStorage.setItem("aw_consent", b.dataset.consent); } catch (e) {} box.classList.remove("show"); if (b.dataset.consent === "yes") loadGA(); }));
    }
  }
})();
