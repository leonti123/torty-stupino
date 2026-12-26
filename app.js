const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const rub = n => n.toLocaleString("ru-RU").replace(/ /g, " ") + " ₽";

/* ---------- menu ---------- */
const burger = $(".burger"), nav = $("#nav");
burger.addEventListener("click", () => { const o = nav.classList.toggle("open"); burger.setAttribute("aria-expanded", o); });
nav.addEventListener("click", e => { if (e.target.closest("a")) { nav.classList.remove("open"); burger.setAttribute("aria-expanded", false); } });

/* ---------- countdown to the New Year ---------- */
const STOP = new Date("2027-01-01T00:00:00+03:00");
const tick = () => {
  let s = Math.max(0, (STOP - Date.now()) / 1000);
  const d = Math.floor(s / 86400), h = Math.floor(s % 86400 / 3600), m = Math.floor(s % 3600 / 60);
  $('[data-c="d"]').textContent = d; $('[data-c="h"]').textContent = h; $('[data-c="m"]').textContent = m;
};
if (Date.now() >= STOP) $(".stop").remove(); else { tick(); setInterval(tick, 30000); }

/* ---------- catalog ---------- */
const CAT = SITE_DATA.cat;
const esc = value => String(value).replace(/[&<>"']/g, ch => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
$("#catGrid").innerHTML = CAT.map(c => `<button class="card" type="button" data-id="${esc(c.id)}">
  <span class="card__img"><img src="${esc(c.img)}" alt="${esc(c.n)}" loading="lazy" width="640" height="640">${c.tag ? `<span class="card__tag">${esc(c.tag)}</span>` : ""}</span>
  <span class="card__b"><span class="card__h">${esc(c.n)}</span><span class="card__d">${esc((c.d || "").match(/^[^.!?\n]+[.!?]?/)?.[0] || "")}</span><span class="card__price"><b>${esc(c.p)}</b><span>Подробнее</span></span></span></button>`).join("");

const dlg = $("#dlg");
let dlgItem = null;
$("#catGrid").addEventListener("click", e => {
  const b = e.target.closest("[data-id]"); if (!b) return;
  const c = CAT.find(x => x.id === b.dataset.id); dlgItem = c;
  $("#dlgImg").src = c.img; $("#dlgImg").alt = c.n;
  $("#dlgT").textContent = c.n; $("#dlgP").textContent = c.p; $("#dlgD").textContent = c.d;
  $("#dlgL").innerHTML = (c.details || "").split("\n").filter(Boolean).map(x => `<li>${esc(x)}</li>`).join("");
  dlg.showModal();
});
$$("dialog .dlg__x").forEach(b => b.addEventListener("click", () => b.closest("dialog").close()));
dlg.addEventListener("click", e => { if (e.target === dlg) dlg.close(); });

const WHAT = {bento: "Бенто-торт", roll: "Меренговый рулет", vert: "Вертикальный торт"};
let cardComment = "";
function clearCardComment() {
  const comment = $("#form").elements.comment;
  if (cardComment && comment.value.startsWith(cardComment)) comment.value = comment.value.slice(cardComment.length).trimStart();
  cardComment = "";
}
function orderThis(name) {
  const sel = $("#form").elements.what;
  const opt = [...sel.options].find(o => o.text === (WHAT[name] || name));
  sel.value = opt ? opt.text : /бенто/i.test(name) ? "Бенто-торт" : "Торт"; sel.dispatchEvent(new Event("change", {bubbles: true}));
  if (!opt) { const c = $("#form").elements.comment; if (!c.value.includes(name)) { cardComment = name + "."; c.value = (cardComment + " " + c.value).trim(); } }
  $("#zakaz").scrollIntoView({behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth"});
  setTimeout(() => $("#form").elements.name.focus({preventScroll: true}), 600);
}
$("#dlgOrder").addEventListener("click", () => { dlg.close(); orderThis(WHAT[dlgItem.id] ? dlgItem.id : dlgItem.n); });
$$("[data-order]").forEach(b => b.addEventListener("click", () => orderThis(b.dataset.order)));

/* ---------- fillings ---------- */
const FIL = SITE_DATA.fmt;
$("#fillList").innerHTML = FIL.map(f => `<li class="fl-i">${f.img ? `<img class="fl-pic" src="${esc(f.img)}" alt="Разрез: ${esc(f.n)}" width="560" height="382" loading="lazy">` : `<div class="layers" aria-hidden="true">${(f.c || ["#f4dfb4","#fffaf6","#d64262"]).map(c => `<i style="background:${c}"></i>`).join("")}</div>`}<b>${esc(f.n)}</b><span>${esc(f.d)}</span></li>`).join("");
$("#fill").innerHTML = FIL.map((f, i) => `<option value="${i}">${esc(f.n)}</option>`).join("");
$("#formFill").insertAdjacentHTML("beforeend", FIL.map(f => `<option>${esc(f.n)}</option>`).join(""));

/* ---------- calculator ---------- */
const cf = $("#calcForm"), cake = $("#cake");
const ring = (el, n, r, cls) => {
  el.innerHTML = "";
  for (let i = 0; i < n; i++) {
    const a = i / n * Math.PI * 2 - Math.PI / 2, x = Math.cos(a) * r, y = Math.sin(a) * r, k = cls ? cls(i) : "";
    const it = document.createElement("i"); if (k) it.className = k;
    it.style.transform = `translate(${x / (k === "s" ? .15 : k === "b" ? .09 : .075)}%, ${y / (k === "s" ? .15 : k === "b" ? .09 : .075)}%) rotate(${a - Math.PI / 2}rad)`;
    el.appendChild(it);
  }
};
ring($("#crown"), 22, 39, i => i % 2 ? "b" : "s");
const rates = SITE_DATA.rates;
const TIERS = (SITE_DATA.tiers || []).slice().sort((a, b) => a.w - b.w);
$("#wRow").innerHTML = TIERS.map((t, i) => `<label><input type="radio" name="w" value="${i}"${t.w === 2 ? " checked" : ""}><span>${esc(t.n)}<small>${rub(t.p)}</small></span></label>`).join("") +
  `<label><input type="radio" name="w" value="big"><span>Больше 3 кг<small>по договорённости</small></span></label>`;
if (!cf.querySelector('[name="w"]:checked')) cf.querySelector('[name="w"]').checked = true;
let state = {};
function calc() {
  const wv = cf.querySelector('[name="w"]:checked').value, big = wv === "big", tier = big ? null : TIERS[+wv];
  const fmt = cf.fmt.value, w = big ? 4 : tier.w, f = FIL[+$("#fill").value], dec = new Set($$('[name="dec"]:checked').map(x => x.value));
  const del = +cf.get.value ? rates.delivery : 0, ins = $("#insIn").value.trim();
  const bento = fmt === "bento", plain = fmt === "plain";
  $("#wBox").hidden = bento;
  $("#wBox").disabled = bento;
  $("#decBox").hidden = plain;
  $("#decBox").disabled = plain;
  $$('[name="dec"]').forEach(x => {
    x.disabled = bento && x.value !== "pic";
    x.closest(".tg").hidden = x.disabled;
  });
  $("#insIn").closest(".opt").hidden = plain;
  $("#decBox").classList.toggle("single", bento);
  const on = k => !plain && (!bento || k === "pic") && dec.has(k);
  const price = bento ? rates.bento : big ? null : tier.p;
  const title = bento ? "Бенто 650 г" : big ? "Торт больше 3 кг" : "Торт " + tier.n;
  const lines = [[title + ", " + f.n.toLowerCase(), price === null ? "" : rub(price)]];
  if (!plain && ins) lines.push([`Надпись «${ins}»`, ""]);
  const decor = $$('[name="dec"]:checked').filter(x => on(x.value)).map(x => x.closest("label").textContent.trim().toLowerCase()).join(", ");
  if (decor) lines.push(["Декор: " + decor, ""]);
  if (plain) lines.push(["Ровное покрытие без декора", ""]);
  const delivery = cf.get.value !== "0";
  lines.push(delivery ? ["Доставка по Ступино", rub(del)] : ["Самовывоз", ""]);
  $("#checkList").innerHTML = lines.map(([a, b]) => `<li><span>${esc(a)}</span><span>${esc(b)}</span></li>`).join("");
  $(".check__sum span").hidden = price === null;
  $("#sum").textContent = price === null ? "по договорённости" : rub(price + del);
  /* the cake on the plate */
  const d = bento ? 65 : 67 + (w - 1) * 5;
  cake.style.setProperty("--d", d + "%");
  cake.classList.toggle("with-text", !plain && !!ins);
  cake.classList.toggle("is-plain", plain); cake.classList.toggle("is-bento", bento);
  $("#crown").classList.toggle("off", !on("berries"));
  $("#pic").classList.toggle("off", !on("pic")); cake.classList.toggle("has-pic", on("pic"));
  $("#balls").classList.toggle("off", !on("balls"));
  $("#topper").classList.toggle("off", !on("topper") && !on("name"));
  $("#ins").textContent = ins; $("#ins").classList.toggle("off", plain || !ins);
  fitInscription();
  ring($("#balls"), 10, on("berries") ? 29 : 39);
  const g = Math.round(w * 1000 / 150);
  const wn = big ? "больше 3 кг" : tier.n;
  $("#plateW").textContent = bento ? "650 г, на 1–4 человека" : big ? "от 3 кг, ярусы по желанию" : `${wn}, примерно ${g} гостей`;
  $("#wVal").textContent = wn;
  state = {fmt, wv, decorations: [...dec].filter(on), wn: bento ? "650 г" : wn, f: f.n, ins: plain ? "" : ins, price, decor, delivery, bento, plain};
}
// Keep the full inscription inside the icing, including on the smaller bento.
function fitInscription() {
  const label = $("#ins");
  if (!label.textContent || label.classList.contains("off")) return;
  const hasPhoto = cake.classList.contains("has-pic");
  const limit = cake.clientWidth * (hasPhoto ? .35 : .49);
  let size = Math.min(26, Math.round(cake.clientWidth * (hasPhoto ? .09 : .12)));
  label.style.fontSize = size + "px";
  while (size > 11 && label.offsetHeight > limit) label.style.fontSize = --size + "px";
}
if (window.ResizeObserver) new ResizeObserver(fitInscription).observe(cake);
document.fonts?.ready.then(fitInscription);
cf.addEventListener("input", calc); cf.addEventListener("change", calc); calc();

// The order already has separate fields for the filling, inscription and pickup.
let estimate = null;
function updateEstimate() {
  const F = form.elements;
  $("#calcLine").hidden = !estimate;
  if (!estimate) {
    F.calc.value = F.weight.value = "";
    return;
  }
  const {wn, price, decor} = estimate;
  const delivery = F.get.value === "delivery";
  const total = price === null ? "По договорённости" : rub(price + (delivery ? rates.delivery : 0));
  const rows = [[wn, delivery && price !== null ? rub(price) : ""]];
  if (decor) rows.push(["Декор: " + decor, ""]);
  if (delivery) rows.push(["Доставка", rub(rates.delivery)]);
  $("#estimateItems").innerHTML = rows.map(([label, amount]) =>
    `<div><span>${esc(label)}</span><b>${esc(amount)}</b></div>`).join("") +
    `<div class="estimate__total"><span>${price === null ? "Цена" : "Примерно"}</span><b>${esc(total)}</b></div>`;
  const items = [];
  if (decor) items.push("Декор: " + decor);
  if (delivery) items.push("Доставка " + rub(rates.delivery));
  items.push(price === null ? "Цена по договорённости" : "Примерно " + total);
  F.calc.value = items.join(" · ");
}

// Restore the last order even if the visitor has tried another combination since.
const editCalc = $("#editCalc");
editCalc.textContent = "Изменить";
editCalc.addEventListener("click", () => {
  if (!estimate) return;
  const F = form.elements;
  cf.fmt.value = estimate.fmt;
  cf.w.value = estimate.wv;
  cf.get.value = F.get.value === "delivery" ? cf.get[1].value : "0";
  $$('[name="dec"]').forEach(x => x.checked = estimate.decorations.includes(x.value));
  $("#fill").value = String(Math.max(0, FIL.findIndex(f => f.n === (F.filling.value || estimate.f))));
  $("#insIn").value = F.text.value;
  calc();
  cf.scrollIntoView({block: "start"});
  cf.querySelector('[name="fmt"]:checked').focus({preventScroll: true});
});

$("#calcSend").addEventListener("click", () => {
  const F = form.elements;
  F.what.value = state.bento ? "Бенто-торт" : state.plain ? "Торт без декора" : "Торт";
  syncWhat();
  F.filling.value = state.f; F.weight.value = state.wn;
  F.text.value = state.ins;
  F.get.value = state.delivery ? "delivery" : "pickup";
  syncGet();
  estimate = state;
  updateEstimate();
  form.scrollIntoView({block: "start"});
  if (matchMedia("(pointer:fine)").matches) F.name.focus({preventScroll: true});
});

/* ---------- works gallery ---------- */
const G = SITE_DATA.gallery;
const gal = $("#gal"), more = $("#more");
gal.innerHTML = G.map(({img, f, n}) => `<button type="button" data-g="${esc(img)}" data-f="${esc(f)}"><img src="${esc(img)}" alt="${esc(n)}" loading="lazy" width="720" height="960"></button>`).join("");
let gFilter = "all", gAll = false;
function drawGal() {
  let n = 0;
  $$("#gal button").forEach(b => {
    const ok = gFilter === "all" || b.dataset.f.split(" ").includes(gFilter);
    b.classList.toggle("flt", !ok); b.classList.remove("hid");
    if (ok) { n++; if (n > 12 && !gAll) b.classList.add("hid"); }
  });
  more.hidden = gAll || n <= 12;
}
$(".filters").addEventListener("click", e => {
  const b = e.target.closest("button"); if (!b) return;
  $$(".filters button").forEach(x => x.classList.toggle("on", x === b)); gFilter = b.dataset.f; drawGal();
});
more.addEventListener("click", () => { gAll = true; drawGal(); });
drawGal();
const lb = $("#lb");
gal.addEventListener("click", e => { const b = e.target.closest("[data-g]"); if (!b) return; $("#lbImg").src = b.dataset.g; $("#lbImg").alt = b.querySelector("img").alt; lb.showModal(); });
lb.addEventListener("click", e => { if (e.target === lb || e.target.id === "lbImg") lb.close(); });

/* ---------- documents ---------- */
const DOCS = SITE_DATA.docs || [];
$("#dokumenty").hidden = !DOCS.length;
$("#docsGrid").innerHTML = DOCS.map(d => `<button type="button" data-g="${esc(d.img)}"><img src="${esc(d.img)}" alt="${esc(d.n)}" loading="lazy" width="640" height="480"><span>${esc(d.n)}</span></button>`).join("");
$("#docsGrid").addEventListener("click", e => { const b = e.target.closest("[data-g]"); if (!b) return; $("#lbImg").src = b.dataset.g; $("#lbImg").alt = b.querySelector("img").alt; lb.showModal(); });

/* ---------- MAX bot ---------- */
const BOT = "se15284949_bot";
const botLink = p => `https://max.ru/${BOT}?start=${p}`;
$$("[data-bot]").forEach(a => a.href = botLink(a.dataset.bot));

/* ---------- lead form: orders go to the MAX bot (Apps Script), old lead script as a fallback ---------- */
const ORDER_URL = "https://script.google.com/macros/s/AKfycbxkQCZfeDnMsrLfEmbZDQIhj-C9VPyCXkQVbzq9CR_RfB2h1nZ8QNTcezzW62hmBhLjaA/exec";
const LEAD_URL = "https://script.google.com/macros/s/AKfycby3_mdaCfx-Kv0MWD1RiwXnmTO47GtAS9zrH0WZsPcyeEGYHIRrXQjAU_EtMCfIypOW/exec";
const form = $("#form"), sent = $("#sent"), failed = $("#failed"), sendBtn = form.querySelector('[type="submit"]');
form.insertAdjacentHTML("beforeend", '<input type="hidden" name="weight">');
const dateIn = form.elements.date, pad2 = n => String(n).padStart(2, "0");
const ymd = d => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
dateIn.min = ymd(new Date());
const syncGet = () => {
  const d = form.elements.get.value === "delivery";
  $("#addrBox").hidden = !d;
  form.elements.address.required = d;
  if (!d) form.elements.address.setCustomValidity("");
};
/* fillings only for cakes: a meringue roll has its own berries inside */
const NO_FILL = ["Меренговый рулет"];
/* a roll has no inscription either */
const NO_TEXT = ["Меренговый рулет", "Торт без декора"];
const syncWhat = () => { const w = form.elements.what.value, off = NO_FILL.includes(w), noText = NO_TEXT.includes(w);
  const custom = w === "Вертикальный торт" || w === "Свадебный торт";
  $("#customPrice").hidden = !custom;
  clearCardComment();
  estimate = null;
  updateEstimate();
  $("#fillBox").hidden = off; if (off) form.elements.filling.value = "";
  $("#textBox").hidden = noText; if (noText) form.elements.text.value = ""; };
form.addEventListener("change", e => { if (e.target.name === "get") { syncGet(); updateEstimate(); } if (e.target.name === "what") syncWhat(); });
syncGet(); syncWhat();
form.addEventListener("input", e => { if (e.target.setCustomValidity) e.target.setCustomValidity(""); sent.hidden = failed.hidden = true; $("#invalid").hidden = true; });
/* old phones (Safari < 16, Chrome < 103) have no AbortSignal.timeout: build the timeout by hand */
const timeoutSignal = ms => { try { if (typeof AbortController === "undefined") return undefined; const c = new AbortController(); setTimeout(() => c.abort(), ms); return c.signal; } catch { return undefined; } };
const post = (url, body) => fetch(url, {method: "POST", headers: {"Content-Type": "text/plain;charset=utf-8"}, body: JSON.stringify(body), signal: timeoutSignal(25000)})
  .then(r => r.ok ? r.json() : Promise.reject(new Error("http"))).then(j => j.ok === true ? j : Promise.reject(new Error(j.err || "lead")));
form.addEventListener("submit", async e => {
  e.preventDefault(); if (sendBtn.disabled) return;
  const f = form.elements;
  if (f.name.value.trim().length < 2) f.name.setCustomValidity("Укажите имя.");
  if (!/^(?:[78]\d{10}|\d{10})$/.test(f.phone.value.replace(/\D/g, ""))) f.phone.setCustomValidity("Проверьте номер телефона.");
  if (!f.date.value) f.date.setCustomValidity("Выберите дату.");
  else if (f.date.value < dateIn.min) f.date.setCustomValidity("Дата уже прошла.");
  if (f.get.value === "delivery" && f.address.value.trim().length < 5) f.address.setCustomValidity("Укажите адрес доставки.");
  if (!f.agree.checked) f.agree.setCustomValidity("Отметьте согласие, чтобы отправить заявку.");
  const bad = [...form.elements].filter(el => el.willValidate && !el.checkValidity());
  if (bad.length) {
    const LBL = {name: "имя", phone: "телефон", date: "дата", time: "время", address: "адрес доставки", agree: "галочка согласия"};
    const names = bad.map(el => LBL[el.name] || el.name).filter((v, i, a) => a.indexOf(v) === i);
    $("#invalid").textContent = "Заявка ещё не отправлена. Заполните: " + names.join(", ") + ".";
    $("#invalid").hidden = false;
    bad[0].scrollIntoView({block: "center"}); bad[0].focus({preventScroll: true}); form.reportValidity();
    return;
  }
  $("#invalid").hidden = true;
  const comment = f.comment.value.trim().replace(/\s*\n\s*/g, "; ");
  const order = {a: "order", name: f.name.value.trim(), phone: f.phone.value.trim(), what: f.what.value, weight: f.weight.value, filling: f.filling.value,
    text: f.text.value.trim(), date: f.date.value, time: f.time.value, get: f.get.value, address: f.get.value === "delivery" ? f.address.value.trim() : "", remind: f.remind.value,
    contact: f.contact.value, comment, calc: f.calc.value, website: f.website.value};
  const bookEntry = {...order, consent: f.agree.checked};
  sendBtn.disabled = true; sendBtn.textContent = "Отправляем…"; sent.hidden = failed.hidden = true;
  try {
    let res = null;
    if (ORDER_URL) { try { res = await post(ORDER_URL, order); } catch (err) { if (err.message === "bad_contact") throw err; } }
    if (!res || res.fwd) {
      const when = [f.date.value.split("-").reverse().join("."), f.time.value].filter(Boolean).join(" ");
      const details = ["Сайт tortystupino.ru", "что: " + f.what.value, f.weight.value && "вес: " + f.weight.value, "когда: " + when, f.filling.value && "начинка: " + f.filling.value,
        f.text.value.trim() && "надпись: " + f.text.value.trim(), (f.get.value === "delivery" ? "доставка: " + f.address.value.trim() : "самовывоз"),
        "напоминание: " + f.remind.value, f.calc.value && "расчёт: " + f.calc.value, "связь: " + f.contact.value, comment].filter(Boolean).join(", ");
      const lead = post(LEAD_URL, {site: location.hostname, name: order.name, phone: order.phone, details: (res ? "№" + res.id + ", " : "") + details, comment, website: order.website});
      if (res) lead.catch(() => {}); else res = await lead;
    }
    // Keep MAX as the primary channel. Only mirror an accepted form, without resending notifications.
    if (!bookEntry.website) {
      const body = JSON.stringify({...bookEntry, number: String(res.id || "")});
      const mirror = () => fetch("https://nb-book.leontiweb.ru/incoming", {
        method:"POST", headers:{"Content-Type":"application/json"}, credentials:"omit",
        referrerPolicy:"no-referrer", keepalive:true, body
      }).then(r => { if (r.status >= 500) throw Error("inbox"); });
      mirror().catch(() => setTimeout(() => mirror().catch(() => {}), 2500));
    }
    const remindMax = f.remind.value === "MAX";
    form.reset(); syncGet(); syncWhat();
    $("#sentNo").textContent = res.id ? "№" + res.id : "";
    $("#sentBot").hidden = !(remindMax && res.link);
    if (res.link) $("#sentBotA").href = res.link;
    sent.hidden = false;
    if (window.goal) goal("lead");
  } catch { failed.hidden = false; }
  finally { sendBtn.textContent = "Отправить заявку"; sendBtn.disabled = false; }
});

/* ---------- floating button: after the hero, hidden at the calculator and the form ---------- */
const fab = $(".fab");
const fabTick = () => {
  const c = $("#raschet").getBoundingClientRect(), o = $("#zakaz").getBoundingClientRect();
  const near = (c.top < innerHeight && c.bottom > 0) || o.top < innerHeight * .8;
  fab.classList.toggle("show", scrollY > 700 && !near);
};
addEventListener("scroll", fabTick, {passive: true}); fabTick();
