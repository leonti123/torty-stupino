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
tick(); setInterval(tick, 30000);

/* ---------- catalog ---------- */
const PER_KG = 2400;
const CAT = [
  {id: "bento", t: "Бенто-торт", tag: "на 1–3 человека", img: "c-bento", p: "2 000 ₽", d: "Маленький торт в коробочке с вашей надписью или картинкой. Хватит, чтобы вдоволь насладиться вкусом, и не останется кусков, которые засохнут в холодильнике.", l: ["Вес 550–650 г", "Индивидуальная надпись, рисунок или сахарная картинка", "Влажный бисквит, крем-чиз, любая начинка: от ваниль-клубники до сникерса и фисташки-малины", "Упаковка в коробочку"]},
  {id: "yub", t: "Юбилейный торт", tag: "50, 60, 70 лет", img: "c-yubiley", p: "от 2 400 ₽/кг", d: "Торт для большого застолья: золотые цифры, топпер, шоколадные шары, надпись. Подберу вкус, который понравится и старшему поколению, и молодёжи.", l: ["Вес от 1,5 кг, удобно 2–3 кг", "Цифры и акриловый топпер от 250 ₽", "Шоколадные шары, 10 шт, 550 ₽", "Можно разные начинки на разных ярусах"]},
  {id: "crown", t: "Торт с ягодной короной", tag: "клубника и голубика", img: "c-yagody", p: "от 2 400 ₽/кг + ягоды", d: "Мой фирменный декор: корона из свежей клубники, голубики и шоколадных шаров вокруг сахарной картинки с поздравлением.", l: ["Свежие ягоды, стоимость по сезону", "Сахарная картинка с любым текстом, 500 ₽", "Хорошо смотрится на юбилей и для мужчин", "Крем-чиз на сливках, ягоды не тонут"]},
  {id: "kid", t: "Детский торт с героями", tag: "любимый персонаж", img: "c-detskiy", p: "от 2 400 ₽/кг", d: "Roblox, Hello Kitty, Ми-ми-мишки или герой из мультфильма. Внутри то, что любят дети: влажный ванильный бисквит, клубничное конфи и нежный крем-чиз.", l: ["Топперы с героями и цифра возраста", "Имя именинника", "Декор по вашей картинке", "Можно бенто для одноклассников"]},
  {id: "pic", t: "Торт с картинкой и надписью", tag: "логотип, фото, шутка", img: "c-kartinka", p: "от 2 400 ₽/кг", d: "Сахарная картинка с любым изображением: логотип машины, фото, смешная надпись коллеге или признание в любви.", l: ["Сахарная картинка 500 ₽", "Надпись кремом", "Подходит для коллег и друзей", "Печатаю по вашему файлу"]},
  {id: "roll", t: "Меренговый рулет «Ягодная поляна»", tag: "хит, без муки", img: "c-rulet", p: "3 500 ₽", d: "Хрустящая швейцарская меренга снаружи, облако крем-чиза внутри и щедрый слой клубники и голубики. Основа только из белка и сахара.", l: ["Вес 1,3–1,4 кг, 8–10 порций", "Внутрь можно добавить фисташковую пасту, солёную карамель или кокос", "Живые сливки и ягоды, хранится около 72 часов", "Готовлю строго под дату"]},
  {id: "cup", t: "Именные капкейки", tag: "выпускной, коллеги", img: "c-kapkeyki", p: "2 300 ₽ за 6 шт", d: "Шоколадные капкейки с шапочкой крема, клубникой и именем каждого ребёнка или коллеги.", l: ["Набор от 6 штук в подарочной коробке", "Имена на табличках", "Удобно на выпускной в саду и в школе", "Цена по прайсу к 8 марта, уточню на вашу дату"]},
  {id: "dome", t: "Мини-купола набором", tag: "сладкий комплимент", img: "c-kupola", p: "1 100 ₽ за набор", d: "Небольшие десерты под куполом с кремовой розой. Ничего не нужно резать, удобно поздравить сразу нескольких женщин.", l: ["Каждый десерт под прозрачным куполом", "Кремовые розы разных цветов", "Подходит коллегам на 8 марта", "Цена по прайсу к 8 марта, уточню на вашу дату"]},
];
$("#catGrid").innerHTML = CAT.map(c => `<button class="card" type="button" data-id="${c.id}">
  <span class="card__img"><img src="img/${c.img}.jpg" alt="${c.t}" loading="lazy" width="640" height="640"><span class="card__tag">${c.tag}</span></span>
  <span class="card__b"><span class="card__h">${c.t}</span><span class="card__d">${c.d.match(/^[^.]+\./)[0]}</span><span class="card__price"><b>${c.p}</b><span>Подробнее</span></span></span></button>`).join("");

const dlg = $("#dlg");
let dlgItem = null;
$("#catGrid").addEventListener("click", e => {
  const b = e.target.closest("[data-id]"); if (!b) return;
  const c = CAT.find(x => x.id === b.dataset.id); dlgItem = c;
  $("#dlgImg").src = `img/${c.img}.jpg`; $("#dlgImg").alt = c.t;
  $("#dlgT").textContent = c.t; $("#dlgP").textContent = c.p; $("#dlgD").textContent = c.d;
  $("#dlgL").innerHTML = c.l.map(x => `<li>${x}</li>`).join("");
  dlg.showModal();
});
$$("dialog .dlg__x").forEach(b => b.addEventListener("click", () => b.closest("dialog").close()));
dlg.addEventListener("click", e => { if (e.target === dlg) dlg.close(); });

const WHAT = {bento: "Бенто-торт", roll: "Меренговый рулет", cup: "Капкейки", dome: "Мини-купола набором"};
function orderThis(name) {
  const sel = $("#form").elements.what;
  const opt = [...sel.options].find(o => o.text === (WHAT[name] || name));
  sel.value = opt ? opt.text : "Торт";
  if (!opt) { const c = $("#form").elements.comment; if (!c.value.includes(name)) c.value = (name + ". " + c.value).trim(); }
  $("#zakaz").scrollIntoView({behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth"});
  setTimeout(() => $("#form").elements.name.focus({preventScroll: true}), 600);
}
$("#dlgOrder").addEventListener("click", () => { dlg.close(); orderThis(WHAT[dlgItem.id] ? dlgItem.id : dlgItem.t); });
$$("[data-order]").forEach(b => b.addEventListener("click", () => orderThis(b.dataset.order)));

/* ---------- fillings ---------- */
const S = "#f4dfb4", C = "#fffaf6", CH = "#5a3027";
const FIL = [
  {n: "Клубничная", d: "ванильный бисквит, клубничное конфи, крем-чиз", k: 2400, c: [S, C, "#e23b4a", C, S]},
  {n: "Воздушная малина", d: "малина со взбитыми сливками", k: 2400, c: [S, "#f7c6d0", "#c8203f", "#f7c6d0", S]},
  {n: "Ягодная", d: "малина и голубика, лёгкая кислинка", k: 2400, c: [S, C, "#6a3a7a", C, S]},
  {n: "Вишня с грецким орехом", d: "шоколадный бисквит, вишня без косточки, обжаренный орех", k: 2400, c: [CH, C, "#8e1b3c", "#b98a5a", CH]},
  {n: "Красный бархат", d: "бархатный бисквит и сливочный крем-чиз", k: 2700, c: ["#a3182f", C, "#a3182f", C, "#a3182f"]},
  {n: "Сникерс", d: "шоколадный бисквит, солёный арахис, карамель", k: 2700, c: [CH, "#d29a4a", C, "#d29a4a", CH]},
  {n: "Чёрный лес", d: "пьяная вишня в коньяке, кофе, тёмный шоколад", k: 2700, c: [CH, "#7a1028", "#3a1b16", "#7a1028", CH]},
  {n: "Экзотик", d: "мусс из манго на крем-чизе, сливочно-ванильный бисквит", k: 2700, c: [S, "#ffb733", C, "#ffb733", S]},
  {n: "Банан-карамель", d: "карамелизированный банан в тягучей карамели", k: 2700, c: [S, "#f3d27a", "#c47a2c", C, S]},
  {n: "Три шоколада", d: "нежная муссовая начинка из трёх шоколадов", k: 2700, c: ["#3a1b16", "#7b4a3a", "#c9a07a", "#f3e6d6", CH]},
  {n: "Фисташка-малина", d: "фисташковый бисквит, малиновая прослойка", k: 3000, c: ["#b5c27a", C, "#d42a4a", C, "#b5c27a"]},
  {n: "Дубайский шоколад", d: "шоколад, фисташковый крем, хрустящее тесто катаифи", k: 3000, c: [CH, "#9fae5c", "#e3c38b", "#9fae5c", CH]},
];
$("#fillList").innerHTML = FIL.map(f => `<li class="fl-i"><div class="layers" aria-hidden="true">${f.c.map(c => `<i style="background:${c}"></i>`).join("")}</div><b>${f.n}</b><span>${f.d}</span></li>`).join("");
$("#fill").innerHTML = FIL.map((f, i) => `<option value="${i}">${f.n}, ${rub(f.k)}/кг</option>`).join("");
$("#formFill").insertAdjacentHTML("beforeend", FIL.map(f => `<option>${f.n}</option>`).join(""));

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
let state = {};
function calc() {
  const fmt = cf.fmt.value, w = +$("#w").value, f = FIL[+$("#fill").value], dec = new Set($$('[name="dec"]:checked').map(x => x.value));
  const del = +cf.get.value, ins = $("#insIn").value.trim();
  const bento = fmt === "bento", plain = fmt === "plain";
  $("#wBox").classList.toggle("is-dis", bento);
  $$('[name="dec"]').forEach(x => x.closest(".tg").classList.toggle("is-dis", plain || (bento && x.value !== "pic")));
  $("#insIn").closest(".opt").classList.toggle("is-dis", plain);
  const on = k => !plain && (!bento || k === "pic") && dec.has(k);
  const lines = []; let min = 0, max = 0;
  if (bento) { lines.push([`Бенто 650 г, ${f.n.toLowerCase()}`, rub(2000)]); min = max = 2000; }
  else { const b = Math.round(w * f.k / 50) * 50; lines.push([`${f.n}, ${String(w).replace(".", ",")} кг × ${rub(f.k)}`, rub(b)]); min = max = b; }
  if (!plain && ins) lines.push([`Надпись «${ins.length > 18 ? ins.slice(0, 18) + "…" : ins}»`, "входит"]);
  if (on("crown")) lines.push(["Ягодная корона", "по сезону"]);
  if (on("pic")) { if (bento) lines.push(["Сахарная картинка", "входит"]); else { lines.push(["Сахарная картинка", rub(500)]); min += 500; max += 500; } }
  if (on("balls")) { lines.push(["Шоколадные шары, 10 шт", rub(550)]); min += 550; max += 550; }
  if (on("topper")) { lines.push(["Топпер «С днём рождения»", "250–500 ₽"]); min += 250; max += 500; }
  if (plain) lines.push(["Ровное покрытие под ваш декор", "входит"]);
  lines.push([del ? "Доставка по Ступино" : "Самовывоз, район школы №5", del ? rub(del) : "0 ₽"]); min += del; max += del;
  $("#checkList").innerHTML = lines.map(([a, b]) => `<li><span>${a}</span><span>${b}</span></li>`).join("");
  $("#sum").textContent = min === max ? rub(min) : `${rub(min).replace(" ₽", "")}–${rub(max)}`;
  /* the cake on the plate */
  const d = bento ? 46 : 52 + (w - 1) * 6.5;
  cake.style.setProperty("--d", d + "%");
  cake.classList.toggle("is-plain", plain); cake.classList.toggle("is-bento", bento);
  $("#crown").classList.toggle("off", !on("crown"));
  $("#pic").classList.toggle("off", !on("pic")); cake.classList.toggle("has-pic", on("pic"));
  $("#balls").classList.toggle("off", !on("balls"));
  $("#topper").classList.toggle("off", !on("topper"));
  $("#ins").textContent = ins; $("#ins").classList.toggle("off", plain || !ins);
  ring($("#balls"), 10, on("crown") ? 29 : 39);
  const g = Math.round(w * 1000 / 150);
  $("#plateW").textContent = bento ? "650 г, на 1–3 человека" : `${String(w).replace(".", ",")} кг, примерно ${g} гостей`;
  $("#wVal").textContent = `${String(w).replace(".", ",")} кг`;
  state = {fmt, w, f: f.n, ins, lines, sum: $("#sum").textContent, bento, plain};
}
cf.addEventListener("input", calc); cf.addEventListener("change", calc); calc();

$("#calcSend").addEventListener("click", () => {
  const F = $("#form").elements;
  F.what.value = state.bento ? "Бенто-торт" : state.plain ? "Торт без декора" : "Торт";
  F.filling.value = state.f;
  if (state.ins && !state.plain) F.text.value = state.ins;
  F.calc.value = state.lines.map(([a, b]) => `${a}: ${b}`).join("; ") + `; итого примерно ${state.sum}`;
  $("#calcLine").hidden = false;
  $("#zakaz").scrollIntoView({behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth"});
  setTimeout(() => F.name.focus({preventScroll: true}), 600);
});

/* ---------- works gallery ---------- */
const G = [
  ["g01", "yub berry", "Торт «С юбилеем 50» с клубникой, голубикой и бабочкой"],
  ["g02", "berry", "Торт с клубничной розой сверху"],
  ["g03", "kid", "Торт на 12 лет с героем на самокате"],
  ["g04", "kid", "Торт Hello Kitty на годик"],
  ["g05", "berry", "Шоколадный торт с вишней и сливками"],
  ["g06", "berry", "Большой меренговый торт с ягодами"],
  ["g07", "kid", "Торт на 4 года с Ми-ми-мишками"],
  ["g08", "kid ins", "Торт «Саша и Федя» с ягодами"],
  ["g09", "yub ins", "Торт «Лучшему мужчине» к 40 годам в коробке"],
  ["g10", "kid", "Торт с морем и облаками"],
  ["g11", "ins", "Торт с надписью «Буду бесить тебя вечно»"],
  ["g12", "yub berry", "Торт к 70-летию с ягодной короной"],
  ["g13", "kid", "Торт Hello Kitty с шарами"],
  ["g14", "berry", "Меренговый торт с ежевикой и клубникой"],
  ["g15", "berry", "Торт с печеньем Орео и клубникой"],
  ["g16", "ins", "Торт с надписью «С днём рождения»"],
  ["g17", "ins", "Торт «Чем больше лет, тем больше счастья»"],
  ["g18", "ins", "Торт с рисунком друзей и надписью"],
  ["g19", "yub ins", "Торт «Лучшему директору 60 лет»"],
  ["g20", "yub", "Торт к 70-летию с золотым топпером"],
  ["g21", "yub berry", "Торт к 60-летию с клубникой"],
  ["g24", "yub berry", "Торт «С юбилеем 50» с клубникой, вид сверху"],
];
const gal = $("#gal"), more = $("#more");
gal.innerHTML = G.map(([g, f, a]) => `<button type="button" data-g="${g}" data-f="${f}"><img src="img/${g}.jpg" alt="${a}" loading="lazy" width="720" height="960"></button>`).join("");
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
gal.addEventListener("click", e => { const b = e.target.closest("[data-g]"); if (!b) return; $("#lbImg").src = `img/${b.dataset.g}.jpg`; $("#lbImg").alt = b.querySelector("img").alt; lb.showModal(); });
lb.addEventListener("click", e => { if (e.target === lb || e.target.id === "lbImg") lb.close(); });

/* ---------- lead form ---------- */
const LEAD_URL = "https://script.google.com/macros/s/AKfycby3_mdaCfx-Kv0MWD1RiwXnmTO47GtAS9zrH0WZsPcyeEGYHIRrXQjAU_EtMCfIypOW/exec";
const form = $("#form"), sent = $("#sent"), failed = $("#failed"), sendBtn = form.querySelector('[type="submit"]');
form.addEventListener("input", e => { if (e.target.setCustomValidity) e.target.setCustomValidity(""); sent.hidden = failed.hidden = true; });
form.addEventListener("submit", async e => {
  e.preventDefault(); if (sendBtn.disabled) return;
  const f = form.elements;
  if (f.name.value.trim().length < 2) f.name.setCustomValidity("Укажите имя.");
  if (!/^(?:[78]\d{10}|\d{10})$/.test(f.phone.value.replace(/\D/g, ""))) f.phone.setCustomValidity("Проверьте номер телефона.");
  if (!f.agree.checked) f.agree.setCustomValidity("Отметьте согласие, чтобы отправить заявку.");
  if (!form.reportValidity()) return;
  const comment = f.comment.value.trim().replace(/\s*\n\s*/g, "; ");
  const details = ["Макет torty-stupino", "что: " + f.what.value, f.when.value.trim() && "когда: " + f.when.value.trim(), f.filling.value && "начинка: " + f.filling.value, f.text.value.trim() && "надпись: " + f.text.value.trim(), f.calc.value && "расчёт: " + f.calc.value, "связь: " + f.contact.value, comment].filter(Boolean).join(", ");
  const payload = {site: location.hostname, name: f.name.value.trim(), phone: f.phone.value.trim(), details, comment, website: f.website.value};
  sendBtn.disabled = true; sendBtn.textContent = "Отправляем…"; sent.hidden = failed.hidden = true;
  try {
    const r = await fetch(LEAD_URL, {method: "POST", headers: {"Content-Type": "text/plain;charset=utf-8"}, body: JSON.stringify(payload), signal: AbortSignal.timeout(20000)});
    if (!r.ok || (await r.json()).ok !== true) throw new Error("lead");
    form.reset(); $("#calcLine").hidden = true; sent.hidden = false;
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
