function _extends() { return _extends = Object.assign ? Object.assign.bind() : function (n) { for (var e = 1; e < arguments.length; e++) { var t = arguments[e]; for (var r in t) ({}).hasOwnProperty.call(t, r) && (n[r] = t[r]); } return n; }, _extends.apply(null, arguments); }
const {
  useState,
  useEffect,
  useRef,
  useMemo
} = React;
function load(key, def) {
  try {
    const v = localStorage.getItem("mh2-" + key);
    return v ? JSON.parse(v) : def;
  } catch (e) {
    return def;
  }
}
function save(key, val) {
  try {
    localStorage.setItem("mh2-" + key, JSON.stringify(val));
  } catch (e) {}
  if (window.mhOnSave) window.mhOnSave(key);
}
/* Перенос сохранений на новые ключи моделей (BIKE_ALIASES в js/data.js).
   Выполняется один раз на устройстве; старые записи вида «Марка Модель» и «Марка Модель|0»
   становятся «Марка НоваяМодель» и «Марка НоваяМодель|номер версии». */
/* a = [новый ключ, номер версии] или [новый ключ, номер версии, [старая версия → новая]] (мопеды-«семьи» v40) */
function aliasVi(a, vi) {
  return a[2] && a[2][vi] != null ? a[2][vi] : a[1];
}
function migrateBikeKeys(flag, A) {
  try {
    if (localStorage.getItem(flag)) return;
    var str = function (s) {
      if (A[s]) return A[s][0];
      if (s.indexOf("|") < 0) return s;
      var p = s.split("|");
      for (var i = 0; i < p.length; i++) if (A[p[i]]) {
        var a = A[p[i]];
        p[i] = a[0];
        if (/^\d+$/.test(p[i + 1] || "")) p[i + 1] = String(aliasVi(a, +p[i + 1]));
      }
      return p.join("|");
    };
    var walk = function (v) {
      if (typeof v === "string") return str(v);
      if (Array.isArray(v)) return v.map(walk);
      if (!v || typeof v !== "object") return v;
      var o = {};
      Object.keys(v).forEach(function (k) { o[str(k)] = walk(v[k]); });
      if (typeof v.key === "string" && A[v.key] && "vi" in v) o.vi = aliasVi(A[v.key], +v.vi || 0);
      return o;
    };
    for (var i = 0; i < localStorage.length; i++) {
      var k = localStorage.key(i);
      if (k.indexOf("mh2-") !== 0 || k === flag) continue;
      var raw = localStorage.getItem(k), val;
      try { val = JSON.parse(raw); } catch (e) { continue; }
      var next = JSON.stringify(walk(val));
      if (next !== raw) localStorage.setItem(k, next);
    }
    localStorage.setItem(flag, "1");
  } catch (e) {}
}
migrateBikeKeys("mh2-keys-v19", typeof BIKE_ALIASES === "object" ? BIKE_ALIASES : {});
/* второй перенос — только новые склейки: у кого v19 уже прошёл, старые ключи v19 второй раз не трогаем
   (там есть «Honda CRF450R» → «Honda CRF450R», версия 2 — повтор испортил бы выбор) */
migrateBikeKeys("mh2-keys-v40", typeof BIKE_ALIASES_V40 === "object" ? BIKE_ALIASES_V40 : {});
/* «2002–2008» → «2002 2003 … 2008», «2023+» → до текущего года: чтобы поиск находил модель по году выпуска */
function bfYears(y) {
  if (!y) return "";
  var m = String(y).match(/((?:19|20)\d\d)\s*(?:[–-]\s*((?:19|20)\d\d)|(\+))?/);
  if (!m) return String(y);
  var a = +m[1], b = m[2] ? +m[2] : m[3] ? new Date().getFullYear() : a, out = [String(y)];
  for (var i = a; i <= b && i - a < 60; i++) out.push(i);
  return out.join(" ");
}
/* один форматтер на всё: создавать Intl.NumberFormat на каждую цену дорого (в длинных списках тормозит) */
let NUM_FMT = null;
function numFmt() {
  return NUM_FMT || (NUM_FMT = new Intl.NumberFormat("ru-RU"));
}
/* «30.10.2026» — как toLocaleDateString("ru-RU"), но без запуска Intl при первой отрисовке */
function ruDate(d) {
  const p = n => (n < 10 ? "0" : "") + n;
  return p(d.getDate()) + "." + p(d.getMonth() + 1) + "." + d.getFullYear();
}
function rub(v) {
  return numFmt().format(Math.round(v || 0)) + " ₽";
}
function num(v) {
  return numFmt().format(Math.round(v || 0));
}
function sub(text, spec) {
  if (!text) return "";
  return text.replace(/\{(\w+)\}/g, (m, k) => spec && spec[k] != null && spec[k] !== "" ? spec[k] : "по мануалу");
}
function plural(n, a, b, c) {
  const m10 = n % 10,
    m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return a;
  if (m10 >= 2 && m10 <= 4 && (m100 < 10 || m100 >= 20)) return b;
  return c;
}
function copyText(text) {
  try {
    if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text).then(() => true, () => fallbackCopy(text));
  } catch (e) {}
  return Promise.resolve(fallbackCopy(text));
}
function fallbackCopy(text) {
  try {
    const t = document.createElement("textarea");
    t.value = text;
    t.style.position = "fixed";
    t.style.opacity = "0";
    document.body.appendChild(t);
    t.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(t);
    return ok;
  } catch (e) {
    return false;
  }
}
function bikeKey(b) {
  return b.brand + " " + b.name;
}
const ICONS = {
  home: "M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z",
  engine: "M4 9h3l2-2h6l2 2h1v3h2v-2h1v6h-1v-2h-2v3h-3l-2 2H9l-2-2H4z",
  diag: "M3 12h4l2-5 4 10 2-5h6",
  tune: "M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0M14 4v4M8 10v4M16 16v4",
  parts: "M3 7l9-4 9 4v10l-9 4-9-4zM3 7l9 4 9-4M12 11v10",
  est: "M8 3h8v3H8zM6 4.5H5V21h14V4.5h-1M8 11h8M8 15h5",
  edit: "M4 20h4L19 9l-4-4L4 16zM14 6l4 4",
  search: "M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13zM20 20l-4.8-4.8",
  close: "M6 6l12 12M18 6L6 18",
  check: "M5 12.5l4.5 4.5L19 7",
  reset: "M4 12a8 8 0 1 0 2.3-5.7M4 4v4h4"
};
function Icon({
  n,
  s
}) {
  return /*#__PURE__*/React.createElement("svg", {
    className: "ico",
    width: s || 20,
    height: s || 20,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: "1.8",
    strokeLinecap: "round",
    strokeLinejoin: "round",
    "aria-hidden": "true"
  }, /*#__PURE__*/React.createElement("path", {
    d: ICONS[n]
  }));
}
const SEV = {
  high: "Серьёзно",
  med: "Важно",
  low: "Мелочь"
};
/* запуск у своего экземпляра: сняли кик (собирали мотор сами) или стартер */
const START_OPTS = {
  estart: "Только электростартер — кика нет",
  kick: "Только кик — электростартера нет",
  both: "Электростартер и кик"
};
const EDITABLE = ["engine", "start", "carbId", "carbName", "jetMain", "jetPilot", "needle", "idle", "spark", "gap", "valveIn", "valveEx", "oil", "oilVol", "fuel", "hp"];

/* Собирает характеристики конкретного мотоцикла с учётом изменений владельца */
function buildSpec(bike, ver, cu) {
  const swapped = cu.engine && cu.engine !== ver.engine && ENGINES[cu.engine];
  const base = ENGINES[swapped ? cu.engine : ver.engine];
  const stock = {
    carb: swapped ? base.carb : ver.carb || base.carb,
    jetMain: base.jetMain,
    jetPilot: base.jetPilot,
    needle: base.needle,
    idle: base.idle,
    spark: base.spark,
    gap: base.gap,
    valveIn: base.valveIn,
    valveEx: base.valveEx,
    oil: base.oil,
    oilVol: base.oilVol,
    fuel: base.fuel,
    hp: swapped ? base.hp : ver.hp || base.hp,
    engine: ver.engine
  };
  const carbObj = cu.carbId ? CARBS.find(c => c.id === cu.carbId) : null;
  const carbName = carbObj ? carbObj.id === "custom" ? cu.carbName || "Свой карбюратор" : carbObj.name : stock.carb;
  const preset = carbObj && carbObj.id !== "custom" ? carbObj : null;
  const s = Object.assign({}, base);
  s.carb = carbName;
  s.carbMm = carbObj ? carbObj.mm || null : null;
  s.jetMain = cu.jetMain || (preset ? preset.main : base.jetMain);
  s.jetPilot = cu.jetPilot || (preset ? preset.pilot : base.jetPilot);
  s.needle = cu.needle || (preset ? preset.needle : base.needle);
  s.jetsFromPreset = !!preset && !cu.jetMain;
  ["idle", "spark", "gap", "valveIn", "valveEx", "oil", "oilVol", "fuel"].forEach(k => {
    if (cu[k]) s[k] = cu[k];
  });
  /* запуск: свой у экземпляра (сняли кик или стартер) — признаки kick / estart пересчитываются */
  if (cu.start && START_OPTS[cu.start]) s.start = cu.start === "estart" ? "Только электро" : cu.start === "kick" ? "Только кик" : "Электро + кик";
  startTags(s);
  /* кроссовую технику и питбайки обслуживают по моточасам, а не по километрам */
  const cls = bike ? bikeClass(bike, base) : "";
  s.cls = cls;
  if (!s.hours && !isEV(s) && (cls === "cross" || cls === "pit" || cls === "kids")) {
    s.hours = true;
    s.hoursAuto = true;
    if (s.stroke !== "2T") {
      s.oilKm = base.oilInt;
      s.valveKm = base.valveInt;
      s.oilInt = base.oilInt ? base.oilInt <= 1000 ? 10 : 15 : 0;
      s.valveInt = base.valveInt ? Math.max(15, Math.min(30, Math.round(base.valveInt / 500) * 5)) : base.valveInt;
    }
  }
  const installed = (cu.installed || []).filter(id => {
    const t = TUNING.find(x => x.id === id);
    return t && tuningFor(t, base).ok;
  });
  const inst = TUNING.filter(t => installed.indexOf(t.id) >= 0);
  /* прибавка — той же формулой, что в тюнинге (tuneGain): иначе шапка, «Обзор» и тюнинг показывали разные л.с. */
  const gain = inst.length ? tuneGain(inst, Object.assign({}, base, {
    stockHp: stock.hp
  })) : 0;
  s.stockHp = stock.hp;
  s.hp = cu.hp ? Number(cu.hp) : Math.round(stock.hp * (1 + gain / 100) * 10) / 10;
  s.gain = gain;
  s.installed = installed;
  s.swapped = !!swapped;
  s.stock = stock;
  s.mods = EDITABLE.filter(k => cu[k]).length + installed.length;
  return s;
}

/* ---------- моточасы ↔ км ----------
   Счётчика моточасов у большинства нет, поэтому пересчитываем по износу мотора, а не по скорости:
   час по бездорожью нагружает мотор как ≈ 50 км по дороге (так считают продавцы эндуро: масло 1500 км ≈ 30 моточ.).
   Эндуро/кросс/питбайк/тур-эндуро ≈ 50 км на моточас, скутер/мопед ≈ 40, дорожные ≈ 60. */
function kmPerHour(eng, bike) {
  const t = bike && bike.type || "";
  if (/Питбайк|Кросс|Эндуро|Мотард|Триал/i.test(t)) return 50;
  if (/Скутер|Мопед/i.test(t) || eng && eng.cvt) return 40;
  if (t) return 60;
  return eng && eng.cc > 300 ? 60 : 50;
}
function roundHours(h) {
  return h >= 20 ? Math.round(h / 5) * 5 : Math.max(1, Math.round(h));
}
/* «6 000 км · ≈ 300 моточ.» — или наоборот, если регламент у мотора в моточасах */
function kmHours(v, eng, bike) {
  if (!v) return "—";
  const k = kmPerHour(eng, bike);
  if (eng && eng.hours) return num(v) + "\u00a0моточ. · ≈\u00a0" + num(Math.round(v * k / 50) * 50 || v * k) + "\u00a0км";
  return num(v) + "\u00a0км · ≈\u00a0" + num(roundHours(v / k)) + "\u00a0моточ.";
}
/* ---------- ТО: статус ---------- */
function maintStatus(eng, mt) {
  const unit = eng.hours ? "моточ." : "км";
  return maintItems(eng).map(it => {
    const last = mt.last && mt.last[it.id] != null ? mt.last[it.id] : null;
    const since = last == null ? null : Math.max(0, (mt.odo || 0) - last);
    const left = since == null ? null : it.every - since;
    const pct = since == null ? null : Math.min(1.2, since / it.every);
    return Object.assign({}, it, {
      last: last,
      since: since,
      left: left,
      pct: pct,
      unit: unit,
      state: pct == null ? "none" : pct >= 1 ? "due" : pct >= 0.8 ? "soon" : "ok"
    });
  });
}
/* диапазоны и единицы не рвём по строкам: «0.6–0.7 мм» целиком, перенос — только на « / » и пробелах между словами */
function nbv(v) {
  return typeof v === "string" ? v.replace(/(\d)\s*([–-])\s*(\d)/g, "$1\u2060$2\u2060$3").replace(/(\d) (мм|л|Н·м|бар|км|см³|л\.с\.|об\/мин|моточ\.|ч)(?![\wа-яё])/g, "$1\u00a0$2") : v;
}
function Val({
  v,
  stock,
  ok,
  risky,
  dis
}) {
  const changed = stock != null && String(v) !== String(stock);
  /* у объёма масла и зазоров клапанов без сверки — видимая пометка «типовое»: от этих цифр зависит жизнь мотора */
  const typ = risky && !ok && !changed && !dis && /\d/.test(String(v || ""));
  return /*#__PURE__*/React.createElement("span", {
    className: changed ? "val changed" : "val",
    title: changed ? "С завода: " + stock : undefined
  }, nbv(v), changed && /*#__PURE__*/React.createElement("small", null, "с завода ", stock), ok && !changed && !dis && /*#__PURE__*/React.createElement(Vf, null), dis && !changed && /*#__PURE__*/React.createElement("i", {
    className: "typ",
    title: "Руководства дают разные значения — сверь со своим мануалом"
  }, "мануалы расходятся"), typ && /*#__PURE__*/React.createElement("i", {
    className: "typ",
    title: "Типовое значение для мотора такого класса — сверь с мануалом"
  }, "типовое"));
}
/* ✓ — цифра сверена с руководством (завода или официального дилера), см. e.ex в data.js */
function Vf() {
  return /*#__PURE__*/React.createElement("i", {
    className: "vf",
    title: "Сверено с руководством",
    "aria-label": "сверено с руководством"
  }, "\u2713");
}
const isEx = (eng, k) => !!(eng && eng.ex && eng.ex[k]);
/* смесь для двухтактника: только где масло льют в бензин (premix), а не в бачок */
const isPremix = eng => eng.stroke === "2T" && /premix/i.test(eng.oil || "");
/* справочник «Неисправности» под мотор: без антифриза у воздушного, карбюратора у инжектора, клапанов у 2Т,
   сцепления и КПП у вариатора, цепи у ремня и кардана */
const faultsFor = eng => !eng ? FAULTS : FAULTS.map(f => {
  const g = x => eng.groups.indexOf(x) >= 0 || x === "cvt" && !!eng.cvt,
    efiOnly = g("efi") && !g("carb"),
    t2 = eng.stroke === "2T";
  if (f.area === "cooling" && /антифриз/i.test(f.s) && !g("liquid")) return null;
  /* only / not — группы мотора, для которых поломка имеет смысл; «Скутер: …» — только вариаторным скутерам, не квадроциклам */
  if (f.only && !f.only.some(g)) return null;
  if (f.not && f.not.some(g)) return null;
  if (/^Скутер/.test(f.s) && !(eng.cvt && !g("atv"))) return null;
  if (/^2T:/.test(f.s) && !t2) return null;
  if ((f.area === "clutch" || f.area === "gearbox") && eng.cvt) return null;
  /* без аккумулятора (только кик, AC-CDI) — ни поломок «садится АКБ», ни причин «разряжен АКБ» */
  const noBat = typeof noBattery === "function" && noBattery(eng);
  if (noBat && /АКБ|аккумулятор|стартер/i.test(f.s)) return null;
  if (isEV(eng) && f.area !== "" && f.area != null) return null;
  const c = f.c.filter(x => !(noBat && /АКБ|аккумулятор|стартер/i.test(x)) && !(/^EFI:/.test(x) && !g("efi")) && !(/^2T:/.test(x) && !t2) && !(efiOnly && /жикл|игла|поплав|подсос|карбюр|ускорительн|винт качества|игольчат/i.test(x)) && !(t2 && /клапан|колпачк|ГРМ|распредв|коромысл/i.test(x)) && !(!g("liquid") && /помп|термостат|антифриз/i.test(x)) && !(/Цепь и звёзды/.test(x) && !hasChain(eng)));
  return c.length ? Object.assign({}, f, {
    c
  }) : null;
}).filter(Boolean);
function Field({
  label,
  k,
  cu,
  setCu,
  stock,
  hint,
  type,
  list
}) {
  const v = cu[k] || "";
  return /*#__PURE__*/React.createElement("label", {
    className: "f" + (v ? " f-changed" : "")
  }, /*#__PURE__*/React.createElement("span", {
    className: "f-label"
  }, label, v && /*#__PURE__*/React.createElement("button", {
    type: "button",
    className: "f-reset",
    onClick: e => {
      e.preventDefault();
      setCu({
        [k]: ""
      });
    },
    "aria-label": "Вернуть заводское: " + label
  }, /*#__PURE__*/React.createElement(Icon, {
    n: "reset",
    s: 14
  }), "как с завода")), /*#__PURE__*/React.createElement("input", {
    type: type || "text",
    value: v,
    placeholder: stock != null ? String(stock) : "",
    list: list,
    onChange: e => setCu({
      [k]: e.target.value
    }),
    inputMode: type === "number" ? "decimal" : undefined
  }));
}
function EditBike({
  eng,
  ver,
  cu,
  setCu,
  resetCu,
  flash,
  bike
}) {
  const S = eng.stock;
  const baseEngine = ENGINES[ver.engine];
  const efi = eng.groups.indexOf("efi") >= 0;
  const [showAllTune, setShowAllTune] = useState(false);
  const range = carbRange(eng);
  const carbSel = cu.carbId || "";
  const carbObj = CARBS.find(c => c.id === carbSel);
  const mm = carbObj && carbObj.mm ? carbObj.mm : null;
  let carbWarn = null;
  if (range && mm) {
    if (mm < range[0]) carbWarn = "Карбюратор " + mm + " мм маловат для " + eng.code + " — мотор будет душиться на верхах. Обычно ставят " + range[0] + "–" + range[1] + " мм.";else if (mm > range[1]) carbWarn = "Карбюратор " + mm + " мм великоват для " + eng.code + " — провалы на низах и сложная настройка. Обычно ставят " + range[0] + "–" + range[1] + " мм.";
  }
  const tuneOk = TUNING.filter(t => tuningFor(t, eng, window.mhBike).ok && t.cat !== "Защита");
  /* моторы для свапа: сначала похожие на штатный (тот же такт и привод, объём ±40 %, самые распространённые первыми),
     дальше — по типу и объёму; скутерные с вариатором отдельно, чтобы на эндуро не предлагались первыми */
  const groups = {};
  const isCvt = e => !!e.cvt || e.groups.indexOf("cvt") >= 0;
  const nB = useMemo(() => {
    const c = {};
    BIKES.forEach(b => b.versions.forEach(v => c[v.engine] = (c[v.engine] || 0) + 1));
    return c;
  }, []);
  const near = e => e.stroke === baseEngine.stroke && isCvt(e) === isCvt(baseEngine) && e.cc && baseEngine.cc && Math.abs(e.cc - baseEngine.cc) / baseEngine.cc <= 0.4;
  const sorted = Object.values(ENGINES).slice().sort((a, b) => (nB[b.id] || 0) - (nB[a.id] || 0) || String(a.code).localeCompare(String(b.code)));
  groups["Похожие на штатный"] = sorted.filter(near).slice(0, 40);
  sorted.forEach(e => {
    if (groups["Похожие на штатный"].indexOf(e) >= 0) return;
    const g = isCvt(e) ? "Скутерные (вариатор)" : e.stroke === "2T" ? "2-тактные" : e.cc < 170 ? "4T до 170 см³" : e.cc <= 320 ? "4T 170–320 см³" : e.cc <= 700 ? "4T 320–700 см³" : "4T больше 700 см³";
    (groups[g] = groups[g] || []).push(e);
  });
  Object.keys(groups).forEach(g => {
    if (g !== "Похожие на штатный") groups[g].sort((a, b) => String(a.code).localeCompare(String(b.code)));
  });
  /* порядок групп: похожие, затем 4Т по объёму, скутерные, 2Т */
  ["4T до 170 см³", "4T 170–320 см³", "4T 320–700 см³", "4T больше 700 см³", "Скутерные (вариатор)", "2-тактные"].forEach(g => {
    if (groups[g]) {
      const L = groups[g];
      delete groups[g];
      groups[g] = L;
    }
  });
  return /*#__PURE__*/React.createElement("div", {
    className: "edit"
  }, /*#__PURE__*/React.createElement("p", {
    className: "muted"
  }, "Меняй только то, что у тебя не как с завода. Пустое поле — заводское значение (подсказано серым). Сохраняется сразу."), /*#__PURE__*/React.createElement("fieldset", null, /*#__PURE__*/React.createElement("legend", null, "\u041C\u043E\u0442\u043E\u0446\u0438\u043A\u043B"), /*#__PURE__*/React.createElement("div", {
    className: "fgrid"
  }, /*#__PURE__*/React.createElement("label", {
    className: "f wide"
  }, /*#__PURE__*/React.createElement("span", {
    className: "f-label"
  }, "\u0421\u0432\u043E\u0451 \u043D\u0430\u0437\u0432\u0430\u043D\u0438\u0435"), /*#__PURE__*/React.createElement("input", {
    value: cu.nick || "",
    placeholder: "\u041D\u0430\u043F\u0440\u0438\u043C\u0435\u0440, \xAB\u0416\u0451\u043B\u0442\u044B\u0439\xBB \u0438\u043B\u0438 \xAB\u041A\u0430\u0439\u043E \u0431\u0440\u0430\u0442\u0430\xBB",
    onChange: e => setCu({
      nick: e.target.value
    })
  })), !isEV(eng) && /*#__PURE__*/React.createElement("div", {
    className: "f wide"
  }, /*#__PURE__*/React.createElement("span", {
    className: "f-label"
  }, "Покраска мотора", cu.engFinish && /*#__PURE__*/React.createElement("button", {
    type: "button",
    className: "f-reset",
    onClick: () => setCu({
      engFinish: ""
    })
  }, /*#__PURE__*/React.createElement(Icon, {
    n: "reset",
    s: 14
  }), "\u043A\u0430\u043A \u043E\u0431\u044B\u0447\u043D\u043E")), /*#__PURE__*/React.createElement("div", {
    className: "seg wrap",
    role: "group",
    "aria-label": "\u041F\u043E\u043A\u0440\u0430\u0441\u043A\u0430 \u0434\u0432\u0438\u0433\u0430\u0442\u0435\u043B\u044F"
  }, [["silver", "Серебро"], ["black", "Чёрный"], ["combo", "Чёрный цилиндр"], ["bronze", "Бронза"]].map(f => /*#__PURE__*/React.createElement("button", {
    key: f[0],
    type: "button",
    className: (cu.engFinish || e3DefaultFinish(eng)) === f[0] ? "on" : "",
    onClick: () => setCu({
      engFinish: f[0]
    })
  }, f[1])))), /*#__PURE__*/React.createElement("label", {
    className: "f"
  }, /*#__PURE__*/React.createElement("span", {
    className: "f-label"
  }, "\u041D\u043E\u043C\u0435\u0440 \u043D\u0430 \u0442\u0430\u0431\u043B\u0438\u0447\u043A\u0435"), /*#__PURE__*/React.createElement("input", {
    value: cu.raceNum || "",
    maxLength: "3",
    inputMode: "numeric",
    placeholder: "\u041D\u0430\u043F\u0440\u0438\u043C\u0435\u0440, 77",
    onChange: e => setCu({
      raceNum: e.target.value.replace(/[^0-9A-Za-z]/g, "").slice(0, 3)
    })
  })), !isEV(eng) && /*#__PURE__*/React.createElement("label", {
    className: "f wide" + (cu.engine ? " f-changed" : "")
  }, /*#__PURE__*/React.createElement("span", {
    className: "f-label"
  }, "\u0414\u0432\u0438\u0433\u0430\u0442\u0435\u043B\u044C", cu.engine && /*#__PURE__*/React.createElement("button", {
    type: "button",
    className: "f-reset",
    onClick: e => {
      e.preventDefault();
      setCu({
        engine: ""
      });
      flash("Вернул штатный мотор");
    }
  }, /*#__PURE__*/React.createElement(Icon, {
    n: "reset",
    s: 14
  }), "как с завода")), /*#__PURE__*/React.createElement("select", {
    value: cu.engine || "",
    onChange: e => {
      setCu({
        engine: e.target.value === ver.engine ? "" : e.target.value,
        carbId: "",
        jetMain: "",
        jetPilot: "",
        needle: ""
      });
      flash("Мотор изменён — параметры взяты из базы");
    }
  }, /*#__PURE__*/React.createElement("option", {
    value: ""
  }, "\u0428\u0442\u0430\u0442\u043D\u044B\u0439: ", baseEngine.code, " \u2014 ", baseEngine.name), Object.keys(groups).map(g => /*#__PURE__*/React.createElement("optgroup", {
    key: g,
    label: g
  }, groups[g].filter(e => e.id !== ver.engine).map(e => /*#__PURE__*/React.createElement("option", {
    key: e.id,
    value: e.id
  }, e.code, " \u2014 ", e.name, ", ", e.cc, " \u0441\u043C\xB3"))))), null), !isEV(eng) && /*#__PURE__*/React.createElement("label", {
    className: "f wide"
  }, /*#__PURE__*/React.createElement("span", {
    className: "f-label"
  }, "Запуск", cu.start && /*#__PURE__*/React.createElement("button", {
    type: "button",
    className: "f-reset",
    onClick: e => {
      e.preventDefault();
      setCu({
        start: ""
      });
    }
  }, /*#__PURE__*/React.createElement(Icon, {
    n: "reset",
    s: 14
  }), "как с завода")), /*#__PURE__*/React.createElement("select", {
    value: cu.start || "",
    onChange: e => setCu({
      start: e.target.value
    })
  }, /*#__PURE__*/React.createElement("option", {
    value: ""
  }, "Как с завода: ", (ENGINES[cu.engine] || baseEngine).start), Object.keys(START_OPTS).map(k => /*#__PURE__*/React.createElement("option", {
    key: k,
    value: k
  }, START_OPTS[k]))), /*#__PURE__*/React.createElement("small", {
    className: "f-hint"
  }, "Сняли кик или стартер — отметь: диагностика, запчасти и ИИ-механик будут это учитывать.")), /*#__PURE__*/React.createElement(Field, {
    label: "\u041C\u043E\u0449\u043D\u043E\u0441\u0442\u044C, \u043B.\u0441.",
    k: "hp",
    cu: cu,
    setCu: setCu,
    stock: eng.gain ? eng.stockHp + " + доработки ≈ " + Math.round(eng.stockHp * (1 + eng.gain / 100) * 10) / 10 : S.hp,
    type: "number",
    hint: "\u041E\u0441\u0442\u0430\u0432\u044C \u043F\u0443\u0441\u0442\u044B\u043C \u2014 \u043F\u043E\u0441\u0447\u0438\u0442\u0430\u0435\u043C \u043F\u043E \u0443\u0441\u0442\u0430\u043D\u043E\u0432\u043B\u0435\u043D\u043D\u044B\u043C \u0434\u043E\u0440\u0430\u0431\u043E\u0442\u043A\u0430\u043C."
  }), /*#__PURE__*/React.createElement(Field, {
    label: "\u0422\u043E\u043F\u043B\u0438\u0432\u043E",
    k: "fuel",
    cu: cu,
    setCu: setCu,
    stock: S.fuel
  }))), !isEV(eng) && !(bike && bike.type === "Квадроцикл") && /*#__PURE__*/React.createElement("fieldset", null, /*#__PURE__*/React.createElement("legend", null, "\u0417\u0432\u0451\u0437\u0434\u044B \u0438 \u043A\u043E\u043B\u0435\u0441\u043E"), /*#__PURE__*/React.createElement("div", {
    className: "fgrid"
  }, /*#__PURE__*/React.createElement(Field, {
    label: "\u041F\u0435\u0440\u0435\u0434\u043D\u044F\u044F \u0437\u0432\u0435\u0437\u0434\u0430",
    k: "sprF",
    cu: cu,
    setCu: setCu,
    stock: defaultSprockets(bike, eng)[0],
    type: "number",
    hint: "Число зубьев. Влияет на максимальную скорость и тягу."
  }), /*#__PURE__*/React.createElement(Field, {
    label: "\u0417\u0430\u0434\u043D\u044F\u044F \u0437\u0432\u0435\u0437\u0434\u0430",
    k: "sprR",
    cu: cu,
    setCu: setCu,
    stock: defaultSprockets(bike, eng)[1],
    type: "number"
  }), /*#__PURE__*/React.createElement(Field, {
    label: "\u0417\u0430\u0434\u043D\u0435\u0435 \u043A\u043E\u043B\u0435\u0441\u043E, \u0434\u044E\u0439\u043C\u044B",
    k: "rim",
    cu: cu,
    setCu: setCu,
    stock: (SPEED_CLS[speedClass(bike, eng)] || SPEED_CLS.enduro).rim,
    type: "number",
    hint: "\u041D\u0430\u043F\u0440\u0438\u043C\u0435\u0440, 18 \u0434\u043B\u044F \u044D\u043D\u0434\u0443\u0440\u043E, 14 \u0434\u043B\u044F \u043F\u0438\u0442\u0431\u0430\u0439\u043A\u0430."
  }), !isEV(eng) && /*#__PURE__*/React.createElement("div", {
    className: "f vmax-mini"
  }, /*#__PURE__*/React.createElement("span", {
    className: "f-label"
  }, "\u041C\u0430\u043A\u0441\u0438\u043C\u0430\u043B\u043A\u0430 \u0441 \u044D\u0442\u0438\u043C\u0438 \u0437\u043D\u0430\u0447\u0435\u043D\u0438\u044F\u043C\u0438"), /*#__PURE__*/React.createElement("b", null, speedFor(eng, bike, cu, TUNING.filter(t => eng.installed.indexOf(t.id) >= 0)).v, " \u043A\u043C/\u0447"), null))), !efi && !isEV(eng) && /*#__PURE__*/React.createElement("fieldset", null, /*#__PURE__*/React.createElement("legend", null, "\u041A\u0430\u0440\u0431\u044E\u0440\u0430\u0442\u043E\u0440 \u0438 \u0441\u043C\u0435\u0441\u044C"), /*#__PURE__*/React.createElement("div", {
    className: "fgrid"
  }, /*#__PURE__*/React.createElement("label", {
    className: "f wide" + (carbSel ? " f-changed" : "")
  }, /*#__PURE__*/React.createElement("span", {
    className: "f-label"
  }, "\u041A\u0430\u0440\u0431\u044E\u0440\u0430\u0442\u043E\u0440", carbSel && /*#__PURE__*/React.createElement("button", {
    type: "button",
    className: "f-reset",
    onClick: e => {
      e.preventDefault();
      setCu({
        carbId: "",
        carbName: "",
        jetMain: "",
        jetPilot: "",
        needle: ""
      });
    }
  }, /*#__PURE__*/React.createElement(Icon, {
    n: "reset",
    s: 14
  }), "как с завода")), /*#__PURE__*/React.createElement("select", {
    value: carbSel,
    onChange: e => {
      setCu({
        carbId: e.target.value,
        jetMain: "",
        jetPilot: "",
        needle: ""
      });
      if (e.target.value) flash("Жиклёры подставлены типовые — уточни по свече");
    }
  }, /*#__PURE__*/React.createElement("option", {
    value: ""
  }, "\u041A\u0430\u043A \u0441 \u0437\u0430\u0432\u043E\u0434\u0430: ", S.carb), CARBS.map(c => /*#__PURE__*/React.createElement("option", {
    key: c.id,
    value: c.id
  }, c.name, c.mm ? ", " + c.mm + " мм" : "")))), carbSel === "custom" && /*#__PURE__*/React.createElement("label", {
    className: "f wide f-changed"
  }, /*#__PURE__*/React.createElement("span", {
    className: "f-label"
  }, "\u041D\u0430\u0437\u0432\u0430\u043D\u0438\u0435 \u043A\u0430\u0440\u0431\u044E\u0440\u0430\u0442\u043E\u0440\u0430"), /*#__PURE__*/React.createElement("input", {
    value: cu.carbName || "",
    placeholder: "\u041D\u0430\u043F\u0440\u0438\u043C\u0435\u0440, Mikuni VM26",
    onChange: e => setCu({
      carbName: e.target.value
    })
  })), carbWarn && /*#__PURE__*/React.createElement("div", {
    className: "callout warn wide"
  }, carbWarn), /*#__PURE__*/React.createElement(Field, {
    label: "\u0413\u043B\u0430\u0432\u043D\u044B\u0439 \u0436\u0438\u043A\u043B\u0451\u0440",
    k: "jetMain",
    cu: cu,
    setCu: setCu,
    stock: carbObj && carbObj.main ? carbObj.main : S.jetMain,
    hint: "\u041D\u043E\u043C\u0435\u0440, \u043A\u043E\u0442\u043E\u0440\u044B\u0439 \u0441\u0442\u043E\u0438\u0442 \u0441\u0435\u0439\u0447\u0430\u0441."
  }), /*#__PURE__*/React.createElement(Field, {
    label: "\u0425\u043E\u043B\u043E\u0441\u0442\u043E\u0439 \u0436\u0438\u043A\u043B\u0451\u0440",
    k: "jetPilot",
    cu: cu,
    setCu: setCu,
    stock: carbObj && carbObj.pilot ? carbObj.pilot : S.jetPilot
  }), /*#__PURE__*/React.createElement(Field, {
    label: "\u0418\u0433\u043B\u0430 (\u043A\u0430\u043D\u0430\u0432\u043A\u0430)",
    k: "needle",
    cu: cu,
    setCu: setCu,
    stock: carbObj && carbObj.needle ? carbObj.needle : S.needle
  }), /*#__PURE__*/React.createElement(Field, {
    label: "\u0425\u043E\u043B\u043E\u0441\u0442\u043E\u0439 \u0445\u043E\u0434, \u043E\u0431/\u043C\u0438\u043D",
    k: "idle",
    cu: cu,
    setCu: setCu,
    stock: S.idle
  }))), !isEV(eng) && /*#__PURE__*/React.createElement("fieldset", null, /*#__PURE__*/React.createElement("legend", null, "\u0417\u0430\u0436\u0438\u0433\u0430\u043D\u0438\u0435, \u043A\u043B\u0430\u043F\u0430\u043D\u044B, \u043C\u0430\u0441\u043B\u043E"), /*#__PURE__*/React.createElement("div", {
    className: "fgrid"
  }, /*#__PURE__*/React.createElement(Field, {
    label: "\u0421\u0432\u0435\u0447\u0430",
    k: "spark",
    cu: cu,
    setCu: setCu,
    stock: S.spark,
    list: "sparks"
  }), /*#__PURE__*/React.createElement(Field, {
    label: "\u0417\u0430\u0437\u043E\u0440 \u0441\u0432\u0435\u0447\u0438",
    k: "gap",
    cu: cu,
    setCu: setCu,
    stock: S.gap
  }), eng.stroke !== "2T" && /*#__PURE__*/React.createElement(Field, {
    label: "\u041A\u043B\u0430\u043F\u0430\u043D \u0432\u043F\u0443\u0441\u043A",
    k: "valveIn",
    cu: cu,
    setCu: setCu,
    stock: S.valveIn
  }), eng.stroke !== "2T" && /*#__PURE__*/React.createElement(Field, {
    label: "\u041A\u043B\u0430\u043F\u0430\u043D \u0432\u044B\u043F\u0443\u0441\u043A",
    k: "valveEx",
    cu: cu,
    setCu: setCu,
    stock: S.valveEx
  }), /*#__PURE__*/React.createElement(Field, {
    label: "\u041C\u0430\u0441\u043B\u043E",
    k: "oil",
    cu: cu,
    setCu: setCu,
    stock: S.oil,
    list: "oils"
  }), /*#__PURE__*/React.createElement(Field, {
    label: "\u041E\u0431\u044A\u0451\u043C \u043C\u0430\u0441\u043B\u0430",
    k: "oilVol",
    cu: cu,
    setCu: setCu,
    stock: S.oilVol
  })), /*#__PURE__*/React.createElement("datalist", {
    id: "sparks"
  }, ["A7TC", "C7HSA", "D8TC", "D8EA", "DR8EA", "DPR8EA-9", "CR7HSA", "CR8E", "CR8EIX", "BR8ES", "BR9ES"].map(s => /*#__PURE__*/React.createElement("option", {
    key: s,
    value: s
  }))), /*#__PURE__*/React.createElement("datalist", {
    id: "oils"
  }, ["10W-40 JASO MA", "10W-50 JASO MA2", "15W-50 JASO MA2", "20W-50 JASO MA", "5W-40 JASO MA2"].map(s => /*#__PURE__*/React.createElement("option", {
    key: s,
    value: s
  })))), !isEV(eng) && /*#__PURE__*/React.createElement("fieldset", null, /*#__PURE__*/React.createElement("legend", null, "\u0427\u0442\u043E \u0443\u0436\u0435 \u0443\u0441\u0442\u0430\u043D\u043E\u0432\u043B\u0435\u043D\u043E"), null, /*#__PURE__*/React.createElement("div", {
    className: "checks"
  }, /* сначала установленное и самое частое — остальное по кнопке «Ещё», чтобы не было стены из 60 кнопок */
  (showAllTune ? tuneOk : tuneOk.filter((t, i) => i < 10 || eng.installed.indexOf(t.id) >= 0)).map(t => {
    const on = eng.installed.indexOf(t.id) >= 0;
    return /*#__PURE__*/React.createElement("button", {
      key: t.id,
      type: "button",
      className: "checkchip" + (on ? " on" : ""),
      "aria-pressed": on,
      onClick: () => {
        const cur = cu.installed || [];
        setCu({
          installed: on ? cur.filter(x => x !== t.id) : cur.concat([t.id])
        });
      }
    }, on && /*#__PURE__*/React.createElement(Icon, {
      n: "check",
      s: 16
    }), t.title, t.power > 0 && /*#__PURE__*/React.createElement("small", null, "+", t.power, "%"));
  }), !showAllTune && tuneOk.length > 10 && /*#__PURE__*/React.createElement("button", {
    type: "button",
    className: "checkchip more",
    onClick: () => setShowAllTune(true)
  }, "Ещё ", tuneOk.filter((t, i) => i >= 10 && eng.installed.indexOf(t.id) < 0).length, " ▾"))), /*#__PURE__*/React.createElement("fieldset", null, /*#__PURE__*/React.createElement("legend", null, "\u0417\u0430\u043C\u0435\u0442\u043A\u0438"), /*#__PURE__*/React.createElement("textarea", {
    rows: "3",
    value: cu.notes || "",
    placeholder: "VIN, \u0433\u0434\u0435 \u043F\u043E\u043A\u0443\u043F\u0430\u043B \u0437\u0430\u043F\u0447\u0430\u0441\u0442\u0438, \u0447\u0442\u043E \u0434\u0435\u043B\u0430\u043B \u0432 \u043F\u043E\u0441\u043B\u0435\u0434\u043D\u0438\u0439 \u0440\u0430\u0437\u2026",
    onChange: e => setCu({
      notes: e.target.value
    })
  })), eng.mods > 0 && /*#__PURE__*/React.createElement("button", {
    className: "btn danger",
    onClick: resetCu
  }, /*#__PURE__*/React.createElement(Icon, {
    n: "reset",
    s: 18
  }), "\u0412\u0435\u0440\u043D\u0443\u0442\u044C \u0432\u0441\u0451 \u043A\u0430\u043A \u0441 \u0437\u0430\u0432\u043E\u0434\u0430"));
}
function Maint({
  eng,
  bike,
  go
}) {
  const st = maintItems(eng);
  const unit = eng.hours ? "моточ." : "км";
  /* что купить к обслуживанию: расходники под этот мотор, со ссылками на магазины */
  const buy = [];
  st.forEach(it => {
    const kit = TO_KITS[it.id];
    if (!kit) return;
    /* дорожным и скутерам — сменный воздушный фильтр, а не пропитка для поролона */
    (it.id === "air" && (/^(sport|naked|cruiser|tour|moped)$/.test(eng.cls || "") || eng.cvt) ? ["airfilter"] : it.id === "oil" && eng.stroke === "2T" ? ["gearoil"] : kit.kinds).forEach(k => {
      const p = partByKind(k, eng);
      if (p && buy.indexOf(p) < 0) buy.push(p);
    });
  });
  return /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("p", {
    className: "plan-note"
  }, eng.hoursAuto ? "Кроссовую технику и питбайки обслуживают по моточасам — км даны для ориентира" : eng.hours ? "Регламент этого мотора — в моточасах; км даны для ориентира" : "Моточасы — для тех, кто ездит по ним", ": 1 моточас ≈ ", kmPerHour(eng, bike), " км (час по бездорожью нагружает мотор сильнее, чем час по дороге). Что наступит раньше — то и срок."), /*#__PURE__*/React.createElement("ul", {
    className: "plan"
  }, st.map(x => {
    const g = go && toGuide(x.id, eng);
    return /*#__PURE__*/React.createElement("li", {
      key: x.id
    }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("b", null, x.t), /*#__PURE__*/React.createElement("span", {
      className: "plan-every"
    }, "\u043A\u0430\u0436\u0434\u044B\u0435 ", kmHours(x.every, eng, bike))), g && /*#__PURE__*/React.createElement("button", {
      className: "btn sm plan-go",
      onClick: () => go("repair", g.id)
    }, /*#__PURE__*/React.createElement(Icon, {
      n: "book",
      s: 15
    }), "Как сделать"));
  })), buy.length > 0 && /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("h2", null, "\u0427\u0442\u043E \u043A\u0443\u043F\u0438\u0442\u044C \u043A \u0422\u041E"), /*#__PURE__*/React.createElement("ul", {
    className: "buy-list"
  }, buy.map(p => /*#__PURE__*/React.createElement("li", {
    key: p.id
  }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("b", null, p.name), /*#__PURE__*/React.createElement(BuyLinks, {
    q: buyQuery(p, eng)
  })), /*#__PURE__*/React.createElement("span", {
    className: "price"
  }, rub(p.price)))))), /*#__PURE__*/React.createElement("h2", null, "\u0411\u0435\u0437 \u043F\u0440\u0438\u0432\u044F\u0437\u043A\u0438 \u043A \u043F\u0440\u043E\u0431\u0435\u0433\u0443"), /*#__PURE__*/React.createElement("table", {
    className: "to-table"
  }, /*#__PURE__*/React.createElement("tbody", null, /*#__PURE__*/React.createElement("tr", null, /*#__PURE__*/React.createElement("th", null, "\u0422\u043E\u0440\u043C\u043E\u0437\u043D\u0430\u044F \u0436\u0438\u0434\u043A\u043E\u0441\u0442\u044C"), /*#__PURE__*/React.createElement("td", null, "\u0440\u0430\u0437 \u0432 \u0433\u043E\u0434")), /*#__PURE__*/React.createElement("tr", null, /*#__PURE__*/React.createElement("th", null, "\u041C\u0430\u0441\u043B\u043E \u0432 \u0432\u0438\u043B\u043A\u0435"), /*#__PURE__*/React.createElement("td", null, "\u0440\u0430\u0437 \u0432 \u0441\u0435\u0437\u043E\u043D")), eng.groups.indexOf("liquid") >= 0 && /*#__PURE__*/React.createElement("tr", null, /*#__PURE__*/React.createElement("th", null, "\u0410\u043D\u0442\u0438\u0444\u0440\u0438\u0437"), /*#__PURE__*/React.createElement("td", null, "\u0440\u0430\u0437 \u0432 1\u20132 \u0441\u0435\u0437\u043E\u043D\u0430")), /*#__PURE__*/React.createElement("tr", null, /*#__PURE__*/React.createElement("th", null, "\u041F\u043E\u0434\u0448\u0438\u043F\u043D\u0438\u043A\u0438 \u0440\u0443\u043B\u0435\u0432\u043E\u0439 \u0438 \u043C\u0430\u044F\u0442\u043D\u0438\u043A\u0430"), /*#__PURE__*/React.createElement("td", null, "\u0441\u043C\u0430\u0437\u043A\u0430 \u043F\u0435\u0440\u0435\u0434 \u0441\u0435\u0437\u043E\u043D\u043E\u043C")))));
}
function Issues({
  eng
}) {
  return /*#__PURE__*/React.createElement("ul", {
    className: "issues"
  }, eng.issues.map((x, i) => /*#__PURE__*/React.createElement("li", {
    key: i,
    className: "sev-" + x.sev
  }, /*#__PURE__*/React.createElement("span", {
    className: "sev"
  }, SEV[x.sev]), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("b", null, x.t), /*#__PURE__*/React.createElement("p", null, x.fix)))));
}

/* ---------- Запчасти ---------- */
/* Где купить: поиск детали на площадках, в новой вкладке. Код мотора добавляется, если деталь под конкретный мотор */
const SHOPS = [["Авито", "https://www.avito.ru/rossiya?q="], ["Ozon", "https://www.ozon.ru/search/?text="], ["WB", "https://www.wildberries.ru/catalog/0/search.aspx?search="], ["Маркет", "https://market.yandex.ru/search?text="], ["AliExpress", "https://aliexpress.ru/wholesale?SearchText="]];
/* Настройки сайта из ai-config.json (один раз на загрузку): партнёрские ссылки магазинов и блок рекламы Яндекса.
   "aff": { "Ozon": "https://партнёрка/…?ulp={url}" } — поиск в магазине идёт через партнёрскую ссылку ({url} — адрес поиска;
   без {url} адрес дописывается в конец). "rsya": { "blockId": "R-A-…" } — показывать рекламный блок РСЯ. */
let SITE_CFG = {};
const siteCfgReady = typeof fetch === "function" ? fetch("ai-config.json", {
  cache: "no-cache"
}).then(r => r.ok ? r.json() : {}).then(j => {
  SITE_CFG = j && typeof j === "object" ? j : {};
  return SITE_CFG;
}).catch(() => SITE_CFG) : Promise.resolve(SITE_CFG);
function shopHref(sh, q) {
  const url = sh[1] + encodeURIComponent(q);
  const a = SITE_CFG.aff && SITE_CFG.aff[sh[0]];
  if (typeof a !== "string" || !/^https:\/\//.test(a)) return url;
  return a.indexOf("{url}") >= 0 ? a.replace("{url}", encodeURIComponent(url)) : a + encodeURIComponent(url);
}
/* маркировка рекламы: у партнёрской ссылки — пометка «реклама» и erid в подсказке */
function shopAd(sh) {
  const a = SITE_CFG.aff && SITE_CFG.aff[sh[0]];
  if (typeof a !== "string" || !/^https:\/\//.test(a)) return null;
  const m = /[?&]erid=([^&]+)/.exec(a);
  return "Реклама. " + sh[0] + (m ? ", erid: " + decodeURIComponent(m[1]) : "");
}
function shopLabel(sh) {
  const ad = shopAd(sh);
  return ad ? [sh[0], /*#__PURE__*/React.createElement("small", {
    key: "ad",
    className: "ad-mark"
  }, " реклама")] : sh[0];
}
/* Запрос в магазин: что за деталь + к чему. Магазины ищут по всем словам, поэтому лишнее только мешает:
   - расходники и детали со своей маркировкой (свечи, масла, смазки, подшипник 6301, покрышка 110/100-18,
     аккумулятор 12V 7Ah) — только название + «мото», без модели (иначе выдаёт наклейки и пластик на эту модель);
   - мотор: у китайцев — код мотора («172FMM», «PR300»), у японцев/европейцев — модель (продавцы пишут так);
   - карбюратор и жиклёры — по модели карбюратора;
   - ходовая — по короткой модели мотоцикла. */
const BUY_BIKE_CATS = ["Подвеска", "Тормоза", "Колёса", "Рама", "Защита"],
  BUY_PLAIN_CATS = ["Инструмент", "Экипировка", "Поход", "Смазки"];
const BUY_PLAIN_KINDS = ["spark", "oil", "oil2", "gearoil", "filteroil", "filterclean", "brakefluid", "brakefluid2", "coolant", "chainlube", "chainclean", "carbcleaner", "brakecleaner", "forkoil", "forkoil2", "forkoil3", "bearing", "tube", "tireF", "tireR", "rimtape", "battery", "battery2", "fuse", "usb", "scanner", "flasher", "chainlock", "chain", "chain2", "fuelhose", "fuelfilter", "radflush", "clamps", "valvecore", "moussegel", "hourmeter"];
const BUY_ENGINE_KINDS = ["stator", "rotor", "starter", "sprag", "regulator", "cdi", "cdi2", "ecu", "coil", "pickup", "starterrelay", "clutchdiscs", "clutchbasket", "clutchsprings", "gears", "shiftforks", "csseal", "reed", "reedpetals", "intake", "intakegasket", "exgasket", "header", "fuelpump", "injector", "tps", "mapsensor", "o2", "pipe2t"];
const BUY_CARB_KINDS = ["carb", "carbkit", "jets", "jets2", "needle", "floatvalve"];
/* модель без лишних слов: «Kayo T2 300 Enduro (2020+)» → «Kayo T2 300» */
function shortModel(bike) {
  if (!bike || bike.brand === "Любая модель") return "";
  const n = bike.name.replace(/\s*\([^)]*\)/g, "").replace(/\b\d{2}\/\d{2}\b/, "").split(" / ")[0].replace(/\s+(Enduro|Motard|Edition|Race Edition|Lux|Road|Street)\b/gi, "").trim();
  return (bike.brand + " " + n).replace(/\s+/g, " ");
}
/* код мотора так, как его пишут продавцы: «ZS172FMM» → «172FMM», «ZS PR300» → «PR300» */
function shopCode(eng) {
  return String(eng.code || "").replace(/\s*\([^)]*\)/g, "").replace(/^ZS\s?(?=\d|[A-Z]{2})/, "").trim();
}
function engForeign(eng) {
  return !!eng.jp || (eng.groups || []).some(g => g === "eu" || g === "jp" || g === "in");
}
/* название детали так, как его пишут продавцы: без скобок, второго варианта и «с …»-уточнений —
   «Масляная сетка + уплотнение» → «Масляная сетка», «Трос/рычаг подсоса» → «Трос подсоса»,
   «Игла карбюратора с распылителем» → «Игла карбюратора». Короткий запрос магазины находят, длинный — часто нет */
const BUY_NAME = {
  oilfilter: "Фильтр масляный сетка",
  spark2: "Свеча иридиевая",
  chainroller: "Ролик цепи",
  adjscrews: "Винт регулировки клапанов",
  drainplug: "Болт сливной магнитный",
  exstuds: "Шпильки выпускного коллектора",
  exspring: "Пружина глушителя",
  sprocketR2: "Звезда задняя стальная"
};
function buyName(p) {
  let n = BUY_NAME[p.kind] || p.name;
  /* аккумулятор — по типоразмеру («YTX9-BS»): так его и ищут */
  const bat = p.kind === "battery" && /\b(Y[A-Z0-9]{2,}-?[A-Z0-9]*)\b/.exec(p.name);
  if (bat) return "Аккумулятор " + bat[1];
  n = n.replace(/\s*\([^)]*\)/g, "").split(" / ")[0].split(" + ")[0].split(":")[0].replace(/[«»"]/g, "");
  n = n.replace(/([А-ЯЁа-яё]+)\/[А-ЯЁа-яё]+/g, "$1").replace(/\s+с\s+.*$/, "");
  return n.replace(/\s+/g, " ").trim();
}
/* к какой технике: продавцы китайских запчастей пишут «питбайк», «эндуро», «мопед», а не модель */
function buyClassWord(bike, eng) {
  const t = bike && bike.type || "";
  if (eng && eng.cvt || t === "Скутер") return "скутер";
  if (t === "Мопед") return "мопед";
  if (t === "Питбайк") return "питбайк";
  if (/эндуро|Мотард|Триал|Кросс/i.test(t)) return "эндуро";
  return "мотоцикл";
}
/* у детали стандартная маркировка (подшипник 6301-2RS, цепь 520, размер шины, свеча NGK) — она и есть запрос */
const BUY_STD = /NGK|Denso|Bosch|Motul|Liqui|Castrol|DID|RK |\b\d{4,5}-2RS|\b\d{4,5}\b.*подшипник|подшипник.*\b\d{4,5}\b|\b4[12]\d\b|\b5[23]0\b|\d{2,3}\/\d{2,3}-\d{2}|\b12V\b|DOT|\d+W-?\d+/i;
function buyQuery(p, eng, bike) {
  bike = bike || window.mhBike;
  const code = shopCode(eng);
  let name = buyName(p);
  if (eng.code && name.slice(-String(eng.code).length) === eng.code) name = name.slice(0, -String(eng.code).length).trim();
  const model = shortModel(bike),
    foreign = engForeign(eng);
  const moto = /мото|скутер|мопед|питбайк|эндуро/i.test(name) ? "" : eng.cvt ? " скутер" : " мото";
  /* иридиевая свеча — по коду штатной: «Свеча иридиевая D8EA» */
  if (p.kind === "spark2") {
    const sp = String(eng.spark || "").replace(/^(NGK|Denso|Bosch|Champion|Torch|LDA)\s+/i, "").split(/[\s\/(;,]/)[0];
    return sp && /\d/.test(sp) ? name + " " + sp : name + moto;
  }
  /* стандартная маркировка или расходник — модель не нужна; у стандартной детали и «мото» лишнее */
  if (BUY_STD.test(p.name) || p.kind === "spark" && /\d/.test(name)) return name;
  if (p.cat === "Инструмент" || p.cat === "Поход") return name;
  if (BUY_PLAIN_KINDS.indexOf(p.kind) >= 0 || BUY_PLAIN_CATS.indexOf(p.cat) >= 0) return name + moto;
  /* карбюратор и его детали — по модели карбюратора: «Жиклёры главные PZ30» */
  if (BUY_CARB_KINDS.indexOf(p.kind) >= 0) {
    const carb = String(eng.carb || "").split(/[\/,]/)[0].replace(/^(Keihin|Mikuni|NIBBI|Dell'Orto|Dellorto)\s+/i, "").replace(/\s*\(.*$/, "").trim();
    if (/[A-Z]{2,3}\s?\d{2}/.test(name)) return name;
    return /инжектор|впрыск/i.test(carb) || !carb ? name + " " + (foreign ? model : code) : name + " " + carb;
  }
  const engineSpecific = (p.fit || []).indexOf(eng.id) >= 0;
  const enginePart = engineSpecific || p.cat === "Двигатель" || BUY_ENGINE_KINDS.indexOf(p.kind) >= 0;
  /* мотор: у китайских — код мотора («Цилиндр 172FMM»), у японцев и европейцев — модель */
  if (enginePart) return name + " " + (foreign && model ? model : code);
  /* ходовая, тормоза, рама: у японцев и европейцев — по модели, у китайской техники — «питбайк / эндуро / мопед» */
  if (foreign && model) return name + " " + model;
  return name + " " + buyClassWord(bike, eng);
}
/* «Где купить»: одна кнопка вместо четырёх ссылок на каждой детали — магазины раскрываются по нажатию */
function BuyLinks({
  q
}) {
  const [open, setOpen] = useState(false);
  if (!open) return /*#__PURE__*/React.createElement("span", {
    className: "pbuy"
  }, /*#__PURE__*/React.createElement("button", {
    type: "button",
    className: "pbuy-t",
    "aria-expanded": "false",
    onClick: e => {
      e.stopPropagation();
      setOpen(true);
    }
  }, "Где купить"));
  return /*#__PURE__*/React.createElement("span", {
    className: "pbuy open"
  }, SHOPS.map(sh => /*#__PURE__*/React.createElement("a", {
    key: sh[0],
    className: "sh-" + ({ "Авито": "av", "Ozon": "oz", "WB": "wb", "Маркет": "ym", "AliExpress": "ali" }[sh[0]] || "x"),
    href: shopHref(sh, q),
    target: "_blank",
    rel: shopAd(sh) ? "sponsored noopener" : "noopener",
    title: shopAd(sh) || undefined
  }, shopLabel(sh))));
}
/* Рекламный блок РСЯ: появляется, только если в ai-config.json задан rsya.blockId; иначе ничего не рисует */
function AdSlot({
  place
}) {
  const [id, setId] = useState(() => SITE_CFG.rsya && SITE_CFG.rsya.blockId || "");
  const box = useRef(null);
  useEffect(() => {
    let live = true;
    siteCfgReady.then(c => live && setId(c.rsya && c.rsya.blockId || ""));
    return () => {
      live = false;
    };
  }, []);
  useEffect(() => {
    if (!id || !box.current) return;
    const el = box.current;
    el.id = "rsya-" + place;
    window.yaContextCb = window.yaContextCb || [];
    if (!document.querySelector("script[data-rsya]")) {
      const sc = document.createElement("script");
      sc.src = "https://yandex.ru/ads/system/context.js";
      sc.async = true;
      sc.dataset.rsya = "1";
      document.head.appendChild(sc);
    }
    window.yaContextCb.push(() => {
      try {
        window.Ya.Context.AdvManager.render({
          blockId: id,
          renderTo: el.id
        });
      } catch (e) {}
    });
  }, [id]);
  if (!id) return null;
  return /*#__PURE__*/React.createElement("div", {
    className: "ad-slot",
    ref: box,
    "aria-label": "Реклама"
  });
}
/* видео по работе: поиск сразу на нескольких площадках (YouTube в России бывает медленным) */
const VIDEO = [["VK Видео", "https://vkvideo.ru/?q=", "vk"], ["Rutube", "https://rutube.ru/search/?query=", "rt"], ["YouTube", "https://www.youtube.com/results?search_query=", "yt"], ["Яндекс Видео", "https://yandex.ru/video/search?text=", "ya"]];
/* Видео: работа по мотору — с кодом мотора (китайцы) или моделью (японцы/европейцы);
   ходовая — у японцев/европейцев с моделью, у китайцев — с типом техники (роликов «на свою модель» почти нет);
   общие темы (мойка, зимовка) — без модели. Длинные заголовки укорачиваем до сути. */
function videoQuery(title, eng, bike, area) {
  const model = shortModel(bike);
  const engineWork = area && typeof AREAS === "object" && AREAS[area];
  const chassisWork = area && typeof CH_AREAS === "object" && CH_AREAS[area];
  const t = title.replace(/\s*\([^)]*\)/g, "").split(/[:—]/)[0].trim();
  const type = bike && bike.type || "";
  const kind = /мото|мопед|скутер|питбайк/i.test(t) ? "" : eng.cvt ? "скутер" : type === "Питбайк" ? "питбайк" : type === "Мопед" ? "мопед" : /эндуро/i.test(type) ? "эндуро" : "мотоцикл";
  const who = engineWork ? engForeign(eng) && model ? model : shopCode(eng) : chassisWork && engForeign(eng) ? model : "";
  return (t + " " + who + " " + kind).replace(/\s+/g, " ").trim();
}
function VideoLinks({
  q
}) {
  return /*#__PURE__*/React.createElement("div", {
    className: "vlinks"
  }, VIDEO.map(v => /*#__PURE__*/React.createElement("a", {
    key: v[2],
    className: "vlink v-" + v[2],
    href: v[1] + encodeURIComponent(q),
    target: "_blank",
    rel: "noopener noreferrer"
  }, /*#__PURE__*/React.createElement(Icon, {
    n: "play",
    s: 14
  }), v[0])));
}
function Parts({
  eng,
  cart,
  toggleCart,
  setCart,
  go,
  q0
}) {
  const [cat, setCat] = useState("Все");
  /* запрос из поиска по сайту: q0 = { q, n } — n меняется при каждом переходе, даже к той же детали */
  const [q, setQ] = useState(q0 ? q0.q : "");
  useEffect(() => {
    if (q0) {
      setQ(q0.q);
      setCat("Все");
    }
  }, [q0 && q0.n]);
  const [onlyFit, setOnlyFit] = useState(true);
  const [lim, setLim] = useState(60);
  /* деталей десятки тысяч: категории и «подходит к мотору» считаем один раз, показываем порциями */
  const cats = useMemo(() => ["Все"].concat(Array.from(new Set(PARTS.map(p => p.cat)))), []);
  /* под мотор и под класс мотоцикла: мусс и эндуро-покрышки — не для дорожного спорта (partFor в data.js) */
  const bk = window.mhBike;
  const mine = useMemo(() => PARTS.filter(p => partFor(p, eng, bk)), [eng, bk]);
  const myGuides = useMemo(() => guidesFor(eng), [eng, GUIDES.length]);
  useEffect(() => setLim(60), [q, cat, onlyFit, eng]);
  /* слова в любом порядке, русская раскладка вместо латиницы, код мотора («174», «182») */
  const toks = srTokens(q);
  /* с запросом — сначала совпадения с начала слова («цепь» → «Цепь привода», а не «Диски сцепления»); середина слова — только если других нет */
  const listAll = useMemo(() => {
    const base = (onlyFit ? mine : PARTS).filter(p => cat === "Все" || p.cat === cat);
    if (!toks.length) return base;
    const sc = base.map((p, i) => [p, srMatch(p.name + " " + p.cat, toks), i]).filter(x => x[1] > 0);
    const strong = sc.filter(x => x[1] >= 2 * toks.length + 2);
    return (strong.length ? strong : sc).sort((a, b) => b[1] - a[1] || a[2] - b[2]).map(x => x[0]);
  }, [onlyFit, mine, cat, q]);
  const list = listAll.slice(0, lim);
  const total = cart.reduce((s, p) => s + p.price, 0);
  return /*#__PURE__*/React.createElement(React.Fragment, null, cart.length > 0 && /*#__PURE__*/React.createElement("section", {
    className: "cart-box"
  }, /*#__PURE__*/React.createElement("h2", null, "\u041A\u043E\u0440\u0437\u0438\u043D\u0430"), /*#__PURE__*/React.createElement("ul", {
    className: "buy-list"
  }, cart.map(c => {
    const p = partById(c.id) || c;
    return /*#__PURE__*/React.createElement("li", {
      key: c.id
    }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("b", null, c.name), /*#__PURE__*/React.createElement(BuyLinks, {
      q: buyQuery(p, eng)
    })), /*#__PURE__*/React.createElement("span", {
      className: "pl-r"
    }, /*#__PURE__*/React.createElement("span", {
      className: "price"
    }, rub(c.price)), /*#__PURE__*/React.createElement("button", {
      className: "mini",
      "aria-label": "\u0423\u0431\u0440\u0430\u0442\u044C \u0438\u0437 \u043A\u043E\u0440\u0437\u0438\u043D\u044B",
      onClick: () => toggleCart(c)
    }, /*#__PURE__*/React.createElement(Icon, {
      n: "close",
      s: 14
    }))));
  }))), /*#__PURE__*/React.createElement("div", {
    className: "toolbar row-gap"
  }, /*#__PURE__*/React.createElement("div", {
    className: "qsearch grow"
  }, /*#__PURE__*/React.createElement(Icon, {
    n: "search"
  }), /*#__PURE__*/React.createElement("input", {
    type: "search",
    value: q,
    onChange: e => setQ(e.target.value),
    placeholder: "\u0421\u0432\u0435\u0447\u0430, \u043F\u043E\u0440\u0448\u043D\u0435\u0432\u0430\u044F, \u0441\u0430\u043B\u044C\u043D\u0438\u043A\u0438\u2026",
    "aria-label": "\u041F\u043E\u0438\u0441\u043A \u0437\u0430\u043F\u0447\u0430\u0441\u0442\u0435\u0439"
  })), /*#__PURE__*/React.createElement("label", {
    className: "check"
  }, /*#__PURE__*/React.createElement("input", {
    type: "checkbox",
    checked: onlyFit,
    onChange: e => setOnlyFit(e.target.checked)
  }), " \u0422\u043E\u043B\u044C\u043A\u043E \u0434\u043B\u044F ", eng.code)), /*#__PURE__*/React.createElement("div", {
    className: "tags scroll"
  }, cats.map(c => /*#__PURE__*/React.createElement("button", {
    key: c,
    className: "chip" + (cat === c ? " on" : ""),
    onClick: () => setCat(c)
  }, c))), /*#__PURE__*/React.createElement("ul", {
    className: "parts"
  }, list.map(p => {
    const inC = cart.find(x => x.id === p.id);
    const ok = partFor(p, eng, bk);
    const isMine = p.kind === "carb" && eng.carb.toLowerCase().indexOf(p.name.replace("Карбюратор ", "").split(" ")[0].toLowerCase()) >= 0;
    return /*#__PURE__*/React.createElement("li", {
      key: p.id,
      className: ok ? "" : "no"
    }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("span", {
      className: "pc"
    }, p.cat), /*#__PURE__*/React.createElement("b", null, p.name), isMine && /*#__PURE__*/React.createElement("span", {
      className: "pmine"
    }, "\u043F\u043E\u0445\u043E\u0436\u0435, \u0441\u0442\u043E\u0438\u0442 \u0443 \u0442\u0435\u0431\u044F"), p.info && /*#__PURE__*/React.createElement("span", {
      className: "pinfo"
    }, p.info), p.note && /*#__PURE__*/React.createElement("span", {
      className: "pnote"
    }, p.note), !ok && /*#__PURE__*/React.createElement("span", {
      className: "pnote"
    }, "\u041D\u0435 \u0434\u043B\u044F ", eng.code), (() => {
      const ii = installInfo(p.kind);
      if (!ii) return null;
      const gd = ii.guide && myGuides.find(g => g.id === ii.guide);
      return /*#__PURE__*/React.createElement("span", {
        className: "pinst"
      }, "\u0423\u0441\u0442\u0430\u043D\u043E\u0432\u043A\u0430: ", /*#__PURE__*/React.createElement("b", {
        className: "diff d-" + (ii.diff === "очень сложно" ? "сложно" : ii.diff)
      }, ii.diff), " \xB7 ", ii.time, gd && go && /*#__PURE__*/React.createElement(React.Fragment, null, " \xB7 ", /*#__PURE__*/React.createElement("button", {
        className: "link inline",
        onClick: () => go("repair", gd.id)
      }, "\u0438\u043D\u0441\u0442\u0440\u0443\u043A\u0446\u0438\u044F")));
    })(), ok && /*#__PURE__*/React.createElement(BuyLinks, {
      q: buyQuery(p, eng)
    })), /*#__PURE__*/React.createElement("span", {
      className: "price"
    }, rub(p.price)), /*#__PURE__*/React.createElement("button", {
      className: "btn sm" + (inC ? "" : " primary"),
      onClick: () => toggleCart(p),
      "aria-label": inC ? "Убрать из корзины" : "В корзину"
    }, inC ? /*#__PURE__*/React.createElement(Icon, {
      n: "check",
      s: 16
    }) : "+"));
  }), listAll.length > lim && /*#__PURE__*/React.createElement("li", {
    className: "more-li"
  }, /*#__PURE__*/React.createElement("button", {
    className: "btn bf-more",
    onClick: () => setLim(lim + 60)
  }, "Показать ещё (", listAll.length - lim, ")")), list.length === 0 && /*#__PURE__*/React.createElement("li", {
    className: "empty"
  }, "\u041D\u0438\u0447\u0435\u0433\u043E \u043D\u0435 \u043D\u0430\u0439\u0434\u0435\u043D\u043E. \u0421\u043D\u0438\u043C\u0438 \u0444\u0438\u043B\u044C\u0442\u0440 \u0441\u043E\u0432\u043C\u0435\u0441\u0442\u0438\u043C\u043E\u0441\u0442\u0438 \u0438\u043B\u0438 \u0438\u0437\u043C\u0435\u043D\u0438 \u0437\u0430\u043F\u0440\u043E\u0441.")), cart.length > 0 && /*#__PURE__*/React.createElement("div", {
    className: "cartbar"
  }, /*#__PURE__*/React.createElement("span", null, cart.length, " ", plural(cart.length, "позиция", "позиции", "позиций"), ", ", /*#__PURE__*/React.createElement("b", null, rub(total))), /*#__PURE__*/React.createElement("button", {
    className: "btn",
    onClick: () => setCart([])
  }, "\u041E\u0447\u0438\u0441\u0442\u0438\u0442\u044C")));
}

/* ---------- Выбор мотоцикла ---------- */
function Picker({
  sel,
  custom,
  onClose,
  onPick,
  start
}) {
  useEffect(() => {
    const h = e => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, []);
  return /*#__PURE__*/React.createElement("div", {
    className: "overlay",
    onClick: onClose
  }, /*#__PURE__*/React.createElement("div", {
    className: "sheet bf-sheet",
    role: "dialog",
    "aria-modal": "true",
    "aria-label": "\u0412\u044B\u0431\u043E\u0440 \u043C\u043E\u0442\u043E\u0446\u0438\u043A\u043B\u0430",
    onClick: e => e.stopPropagation()
  }, /*#__PURE__*/React.createElement("div", {
    className: "sheet-head"
  }, /*#__PURE__*/React.createElement("h2", null, "\u041D\u0430\u0439\u0434\u0438 \u0441\u0432\u043E\u0439 \u043C\u043E\u0442\u043E\u0446\u0438\u043A\u043B"), /*#__PURE__*/React.createElement("button", {
    className: "icon-btn",
    "aria-label": "\u0417\u0430\u043A\u0440\u044B\u0442\u044C",
    onClick: onClose
  }, /*#__PURE__*/React.createElement(Icon, {
    n: "close",
    s: 18
  }))), /*#__PURE__*/React.createElement(BikeFinder, {
    sel: sel,
    custom: custom,
    onPick: onPick,
    start: start
  })));
}
/* ===== v6: статистика, фото, совет дня, достижения ===== */
function bumpStat(k) {
  const s = load("stats", {});
  s[k] = (s[k] || 0) + 1;
  save("stats", s);
  try {
    window.dispatchEvent(new Event("mh-stats"));
  } catch (e) {}
}
function useStats() {
  const [s, setS] = useState(() => load("stats", {}));
  useEffect(() => {
    const h = () => setS(load("stats", {}));
    window.addEventListener("mh-stats", h);
    return () => window.removeEventListener("mh-stats", h);
  }, []);
  return s;
}
function readPhoto(file) {
  return new Promise((res, rej) => {
    const url = URL.createObjectURL(file),
      img = new Image();
    img.onload = () => {
      const draw = (max, q) => {
        const k = Math.min(1, max / Math.max(img.width, img.height));
        const c = document.createElement("canvas");
        c.width = Math.round(img.width * k);
        c.height = Math.round(img.height * k);
        c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
        return c.toDataURL("image/jpeg", q);
      };
      let d = draw(1400, 0.8);
      if (d.length > 900000) d = draw(1100, 0.68);
      if (d.length > 900000) d = draw(900, 0.6);
      URL.revokeObjectURL(url);
      res(d);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      rej(new Error("bad image"));
    };
    img.src = url;
  });
}
const PHOTO_FX = [["none", "Как есть"], ["garage", "Гараж"], ["night", "Ночь"], ["dust", "Пыль"], ["mono", "Чёрно-белое"]];
function PhotoStage({
  vkey,
  running,
  flash,
  eng,
  bike,
  cu
}) {
  const key = "photo|" + vkey;
  const [src, setSrc] = useState(() => load(key, null));
  const [fx, setFx] = useState(() => load("photofx", "garage"));
  const [busy, setBusy] = useState(false);
  const ref = useRef(null),
    fileRef = useRef(null);
  useEffect(() => {
    setSrc(load(key, null));
  }, [vkey]);
  async function onFile(f) {
    if (!f) return;
    setBusy(true);
    try {
      const d = await readPhoto(f);
      try {
        localStorage.setItem("mh2-" + key, JSON.stringify(d));
        setSrc(d);
        bumpStat("photo");
        flash("Фото сохранено");
      } catch (e) {
        flash("Не хватило места в браузере — попробуй фото поменьше");
      }
    } catch (e) {
      flash("Не получилось открыть это фото");
    }
    setBusy(false);
  }
  function move(e) {
    const el = ref.current;
    if (!el || e.pointerType === "touch") return;
    const r = el.getBoundingClientRect();
    el.style.setProperty("--rx", ((e.clientY - r.top) / r.height - 0.5) * -6 + "deg");
    el.style.setProperty("--ry", ((e.clientX - r.left) / r.width - 0.5) * 8 + "deg");
  }
  function leave() {
    const el = ref.current;
    if (el) {
      el.style.setProperty("--rx", "0deg");
      el.style.setProperty("--ry", "0deg");
    }
  }
  return /*#__PURE__*/React.createElement("div", {
    className: "photo-zone"
  }, /*#__PURE__*/React.createElement("input", {
    ref: fileRef,
    type: "file",
    accept: "image/*",
    hidden: true,
    onChange: e => {
      onFile(e.target.files && e.target.files[0]);
      e.target.value = "";
    }
  }), src ? /*#__PURE__*/React.createElement("div", {
    ref: ref,
    className: "photo-card fx-" + fx + (running ? " running" : ""),
    onPointerMove: move,
    onPointerLeave: leave
  }, /*#__PURE__*/React.createElement("div", {
    className: "photo-img",
    style: {
      backgroundImage: "url(" + src + ")"
    }
  }), /*#__PURE__*/React.createElement("div", {
    className: "photo-grade"
  }), /*#__PURE__*/React.createElement("div", {
    className: "photo-shine"
  }), /*#__PURE__*/React.createElement("div", {
    className: "photo-corners"
  }, /*#__PURE__*/React.createElement("i", null), /*#__PURE__*/React.createElement("i", null), /*#__PURE__*/React.createElement("i", null), /*#__PURE__*/React.createElement("i", null)), /*#__PURE__*/React.createElement("div", {
    className: "photo-hud"
  }, /*#__PURE__*/React.createElement("span", {
    className: "ph-tag"
  }, eng.code), /*#__PURE__*/React.createElement("b", null, cu.nick || bike.brand + " " + bike.name), /*#__PURE__*/React.createElement("span", {
    className: "ph-sub"
  }, eng.hp, " \u043B.\u0441. \xB7 ", eng.cc, " \u0441\u043C\xB3 \xB7 ", eng.groups.indexOf("efi") >= 0 ? "инжектор" : eng.carb)), running && /*#__PURE__*/React.createElement("div", {
    className: "photo-smoke"
  }, /*#__PURE__*/React.createElement("span", null), /*#__PURE__*/React.createElement("span", null), /*#__PURE__*/React.createElement("span", null))) : /*#__PURE__*/React.createElement("button", {
    className: "photo-empty",
    onClick: () => fileRef.current && fileRef.current.click(),
    disabled: busy
  }, /*#__PURE__*/React.createElement("span", {
    className: "pe-ico"
  }, /*#__PURE__*/React.createElement(Icon, {
    n: "photo",
    s: 34
  })), /*#__PURE__*/React.createElement("b", null, busy ? "Обрабатываю фото…" : "Добавь фото своего мотоцикла"), /*#__PURE__*/React.createElement("span", null, "\u0421\u0431\u043E\u043A\u0443, \u043D\u0430 \u043F\u0440\u0438\u0440\u043E\u0434\u0435 \u0438\u043B\u0438 \u0432 \u0433\u0430\u0440\u0430\u0436\u0435. \u0424\u043E\u0442\u043E \u0445\u0440\u0430\u043D\u0438\u0442\u0441\u044F \u0442\u043E\u043B\u044C\u043A\u043E \u0432 \u044D\u0442\u043E\u043C \u0431\u0440\u0430\u0443\u0437\u0435\u0440\u0435."), /*#__PURE__*/React.createElement("span", {
    className: "pe-hint"
  }, "\u041D\u0435\u0442 \u0441\u0432\u043E\u0435\u0433\u043E \u0444\u043E\u0442\u043E? \u041A\u043D\u043E\u043F\u043A\u0430 \u043D\u0438\u0436\u0435 \u043F\u043E\u043A\u0430\u0436\u0435\u0442, \u043A\u0430\u043A \u0432\u044B\u0433\u043B\u044F\u0434\u0438\u0442 \u043C\u043E\u0434\u0435\u043B\u044C.")), src && /*#__PURE__*/React.createElement("div", {
    className: "photo-ctrl"
  }, /*#__PURE__*/React.createElement("div", {
    className: "seg dark sm",
    role: "group",
    "aria-label": "\u042D\u0444\u0444\u0435\u043A\u0442"
  }, PHOTO_FX.map(f => /*#__PURE__*/React.createElement("button", {
    key: f[0],
    className: fx === f[0] ? "on" : "",
    onClick: () => {
      setFx(f[0]);
      save("photofx", f[0]);
    }
  }, f[1]))), /*#__PURE__*/React.createElement("button", {
    className: "ctl",
    onClick: () => fileRef.current && fileRef.current.click()
  }, /*#__PURE__*/React.createElement(Icon, {
    n: "photo",
    s: 16
  }), "\u0421\u043C\u0435\u043D\u0438\u0442\u044C"), /*#__PURE__*/React.createElement("button", {
    className: "ctl",
    onClick: () => {
      try {
        localStorage.removeItem("mh2-" + key);
      } catch (e) {}
      setSrc(null);
      flash("Фото удалено");
    }
  }, /*#__PURE__*/React.createElement(Icon, {
    n: "close",
    s: 16
  }), "\u0423\u0434\u0430\u043B\u0438\u0442\u044C")));
}
function TipCard() {
  const day = Math.floor(Date.now() / 86400000);
  const [i, setI] = useState(day % TIPS.length);
  return /*#__PURE__*/React.createElement("div", {
    className: "panel tip"
  }, /*#__PURE__*/React.createElement("div", {
    className: "panel-head"
  }, /*#__PURE__*/React.createElement("h2", null, "\u0421\u043E\u0432\u0435\u0442 \u0434\u043D\u044F"), /*#__PURE__*/React.createElement("button", {
    className: "link",
    onClick: () => setI((i + 1) % TIPS.length)
  }, "\u0415\u0449\u0451 \u0441\u043E\u0432\u0435\u0442")), /*#__PURE__*/React.createElement("p", {
    className: "tip-text",
    key: i
  }, TIPS[i]), /*#__PURE__*/React.createElement("span", {
    className: "tip-n"
  }, i + 1, " / ", TIPS.length));
}
function Badges({
  eng,
  cu,
  mt
}) {
  const s = useStats();
  const x = {
    mods: eng.mods,
    color: cu.color || cu.nick,
    odo: mt.odo || 0
  };
  const got = BADGES.filter(b => b.need(s, x));
  useEffect(() => {
    const seen = load("badgesSeen", null),
      ids = got.map(b => b.id);
    if (seen === null) {
      save("badgesSeen", ids);
      return;
    }
    const fresh = ids.filter(id => seen.indexOf(id) < 0);
    if (fresh.length) {
      save("badgesSeen", ids);
      const b = BADGES.find(z => z.id === fresh[0]);
      confetti(b ? b.icon + " " + b.t : "");
    }
  }, [got.length]);
  return /*#__PURE__*/React.createElement("div", {
    className: "panel badges-panel"
  }, /*#__PURE__*/React.createElement("div", {
    className: "panel-head"
  }, /*#__PURE__*/React.createElement("h2", null, "\u0414\u043E\u0441\u0442\u0438\u0436\u0435\u043D\u0438\u044F"), /*#__PURE__*/React.createElement("span", {
    className: "bp-count"
  }, got.length, " / ", BADGES.length)), /*#__PURE__*/React.createElement("div", {
    className: "badges"
  }, BADGES.map(b => {
    const ok = got.indexOf(b) >= 0;
    return /*#__PURE__*/React.createElement("div", {
      key: b.id,
      className: "badge-it" + (ok ? " got" : ""),
      title: b.d
    }, /*#__PURE__*/React.createElement("span", {
      className: "bi-ico",
      "aria-hidden": "true"
    }, b.icon), /*#__PURE__*/React.createElement("b", null, b.t), /*#__PURE__*/React.createElement("small", null, ok ? "получено" : b.d));
  })));
}

/* салют из конфетти */
function confetti(title) {
  if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const c = document.createElement("canvas");
  c.className = "confetti";
  document.body.appendChild(c);
  const w = c.width = window.innerWidth,
    h = c.height = window.innerHeight,
    x = c.getContext("2d");
  const cols = ["#E5E7EB", "#93C5FD", "#E5533D", "#3C7BD9", "#2F8A4F", "#FFFFFF"],
    P = [];
  for (let i = 0; i < 160; i++) {
    const a = -Math.PI / 2 + (Math.random() - 0.5) * 1.6,
      v = 8 + Math.random() * 10;
    P.push({
      x: w / 2,
      y: h * 0.7,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v,
      r: 4 + Math.random() * 5,
      c: cols[i % cols.length],
      rot: Math.random() * 6,
      vr: (Math.random() - 0.5) * 0.4
    });
  }
  if (title) {
    const t = document.createElement("div");
    t.className = "badge-pop";
    t.innerHTML = "<small>Новое достижение</small><b></b>";
    t.querySelector("b").textContent = title;
    document.body.appendChild(t);
    setTimeout(() => t.remove(), 3200);
  }
  let f = 0;
  const step = () => {
    x.clearRect(0, 0, w, h);
    P.forEach(p => {
      p.vy += 0.28;
      p.vx *= 0.99;
      p.x += p.vx;
      p.y += p.vy;
      p.rot += p.vr;
      x.save();
      x.translate(p.x, p.y);
      x.rotate(p.rot);
      x.fillStyle = p.c;
      x.fillRect(-p.r, -p.r * 0.5, p.r * 2, p.r);
      x.restore();
    });
    if (++f < 150) requestAnimationFrame(step);else c.remove();
  };
  requestAnimationFrame(step);
}
/* ===== ИИ на своём сервере (Cloudflare Worker) ===== */
async function findAiEndpoint() {
  try {
    const v = localStorage.getItem("mh2-aiEndpoint");
    if (v) return JSON.parse(v);
  } catch (e) {}
  try {
    if (location.protocol === "http:" || location.protocol === "https:") {
      const r = await fetch("ai-config.json", {
        cache: "no-store"
      });
      if (r.ok) {
        const j = await r.json();
        if (j && j.endpoint) return String(j.endpoint);
      }
    }
  } catch (e) {}
  return null;
}
/* Умеет ли сервер ИИ смотреть фото: GET на адрес сервера отдаёт {"images": true}. Старый сервер — без фото */
async function probeWorker(url) {
  try {
    const r = await fetch(url, {
      method: "GET",
      cache: "no-store"
    });
    if (!r.ok) return {};
    const j = await r.json();
    return j && typeof j === "object" ? j : {};
  } catch (e) {
    return {};
  }
}
function makeWorkerAI(url) {
  const fn = async (turns, opts) => {
    opts = opts || {};
    const all = turns.map((t, i) => ({
      role: i === 0 ? "system" : t.role,
      content: t.content
    }));
    /* Память разговора: раньше уходили только 4 последних обмена — в долгой диагностике ИИ забывал, что уже
       предлагал, и начинал «по второму кругу». Теперь — до 7 обменов; старые ответы ИИ сокращаем (суть в начале),
       последние два сообщения ИИ — целиком */
    const rest = all.slice(1).slice(-15);
    const lastAi = rest.map(m => m.role).lastIndexOf("assistant");
    const msgs = [all[0]].concat(rest.map((m, i) => m.role === "assistant" && i < lastAi - 2 && String(m.content).length > 700 ? {
      role: m.role,
      content: String(m.content).slice(0, 700) + " …"
    } : m));
    let text = "";
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify(opts.images && opts.images.length ? {
          messages: msgs,
          images: await Promise.all(opts.images.map(f => typeof f === "string" ? f : readPhoto(f)))
        } : {
          messages: msgs
        }),
        signal: opts.signal
      });
      if (!res.ok) {
        let t = "";
        try {
          t = await res.text();
        } catch (e) {}
        throw {
          code: res.status === 429 || /limit|neuron|exceed|quota/i.test(t) ? "rate_limited" : res.status === 403 ? "not_allowed" : "upstream_error"
        };
      }
      const prov = res.headers.get("x-mh-provider");
      if (prov) {
        try {
          window.mhAiProvider = prov;
          window.dispatchEvent(new CustomEvent("mh-ai-provider", {
            detail: prov
          }));
        } catch (e) {}
      }
      const ct = res.headers.get("content-type") || "";
      if (!res.body || ct.indexOf("event-stream") < 0) {
        const j = await res.json();
        text = j.response || j.result && j.result.response || "";
        opts.onText && opts.onText({
          text: text
        });
      } else {
        const reader = res.body.getReader(),
          dec = new TextDecoder();
        let buf = "";
        while (true) {
          const r = await reader.read();
          if (r.done) break;
          buf += dec.decode(r.value, {
            stream: true
          });
          let i;
          while ((i = buf.indexOf("\n")) >= 0) {
            const line = buf.slice(0, i).trim();
            buf = buf.slice(i + 1);
            if (line.indexOf("data:") !== 0) continue;
            const d = line.slice(5).trim();
            if (!d || d === "[DONE]") continue;
            try {
              const j = JSON.parse(d);
              const piece = typeof j.response === "string" ? j.response : j.choices && j.choices[0] && j.choices[0].delta && j.choices[0].delta.content || "";
              if (piece) {
                text += piece;
                opts.onText && opts.onText({
                  text: text,
                  delta: piece
                });
              }
            } catch (e) {}
          }
        }
      }
    } catch (e) {
      if (e && e.name === "AbortError") throw {
        code: "cancelled",
        text: text
      };
      if (e && e.code) throw Object.assign({
        text: text
      }, e);
      throw {
        code: "upstream_error",
        text: text
      };
    }
    if (!text.trim()) throw {
      code: "empty_completion"
    };
    return {
      text: text
    };
  };
  fn.limits = async () => ({
    images: null
  });
  return fn;
}
function AiConnect({
  connectAi
}) {
  const [url, setUrl] = useState("");
  const [st, setSt] = useState("");
  async function test() {
    const u = url.trim();
    if (!/^https:\/\//.test(u)) {
      setSt("Адрес должен начинаться с https://");
      return;
    }
    setSt("Проверяю…");
    try {
      const r = await fetch(u, {
        method: "GET"
      });
      const t = await r.text();
      if (/MotoHelper AI/.test(t)) {
        setSt("");
        connectAi(u);
      } else setSt("Сервер ответил, но это не MotoHelper AI. Проверь код Worker.");
    } catch (e) {
      setSt("Не удалось достучаться до сервера. Проверь адрес или попробуй с VPN.");
    }
  }
  return /*#__PURE__*/React.createElement("div", {
    className: "ai-connect"
  }, /*#__PURE__*/React.createElement("label", {
    className: "f"
  }, /*#__PURE__*/React.createElement("span", {
    className: "f-label"
  }, "\u0410\u0434\u0440\u0435\u0441 \u0418\u0418-\u0441\u0435\u0440\u0432\u0435\u0440\u0430 (Cloudflare Worker)"), /*#__PURE__*/React.createElement("input", {
    type: "url",
    value: url,
    onChange: e => setUrl(e.target.value),
    placeholder: "https://motohelper-ai.\u0438\u043C\u044F.workers.dev"
  })), /*#__PURE__*/React.createElement("div", {
    className: "row-gap"
  }, /*#__PURE__*/React.createElement("button", {
    className: "btn primary",
    onClick: test
  }, "\u041F\u043E\u0434\u043A\u043B\u044E\u0447\u0438\u0442\u044C"), st && /*#__PURE__*/React.createElement("span", {
    className: "muted small"
  }, st)), /*#__PURE__*/React.createElement("p", {
    className: "muted small"
  }, "\u0422\u0430\u043A \u0418\u0418 \u0432\u043A\u043B\u044E\u0447\u0438\u0442\u0441\u044F \u0442\u043E\u043B\u044C\u043A\u043E \u0432 \u044D\u0442\u043E\u043C \u0431\u0440\u0430\u0443\u0437\u0435\u0440\u0435. \u0427\u0442\u043E\u0431\u044B \u043E\u043D \u0440\u0430\u0431\u043E\u0442\u0430\u043B \u0443 \u0432\u0441\u0435\u0445, \u0434\u043E\u0431\u0430\u0432\u044C \u0432 \u0440\u0435\u043F\u043E\u0437\u0438\u0442\u043E\u0440\u0438\u0439 \u0444\u0430\u0439\u043B ", /*#__PURE__*/React.createElement("code", null, "ai-config.json"), " \u0441 \u0430\u0434\u0440\u0435\u0441\u043E\u043C \u0441\u0435\u0440\u0432\u0435\u0440\u0430."));
}
/* ===== Поиск мотоцикла: понятный и терпимый к опечаткам ===== */
const BF_ALIAS = {
  "харлей дэвидсон": "harley-davidson",
  "харлей девидсон": "harley-davidson",
  "харли дэвидсон": "harley-davidson",
  "харли девидсон": "harley-davidson",
  "харлей-дэвидсон": "harley-davidson",
  "харлей-девидсон": "harley-davidson",
  "харли-дэвидсон": "harley-davidson",
  "харли-девидсон": "harley-davidson",
  "харлей дейвидсон": "harley-davidson",
  "роял энфилд": "royal enfield",
  "мото гуцци": "moto guzzi",
  "мото гуци": "moto guzzi",
  "газ газ": "gasgas",
  "африка твин": "africatwin",
  "голд винг": "goldwing",
  "фэт бой": "fatboy",
  "фэт боб": "fatbob",
  "роуд кинг": "roadking",
  "электра глайд": "electraglide",
  "стрит глайд": "streetglide",
  "роуд глайд": "roadglide",
  "стрит боб": "streetbob",
  "супер теннере": "supertenere",
  "супер тенере": "supertenere",
  "дрэг стар": "dragstar",
  "драг стар": "dragstar",
  "харлей": "harley",
  "харли": "harley",
  "дэвидсон": "davidson",
  "девидсон": "davidson",
  "судзуки": "suzuki",
  "сузуки": "suzuki",
  "кавасаки": "kawasaki",
  "кавасак": "kawasaki",
  "ямаха": "yamaha",
  "ямаху": "yamaha",
  "хонда": "honda",
  "хонду": "honda",
  "катээм": "ktm",
  "бэмвэ": "bmw",
  "бмв": "bmw",
  "хусварна": "husqvarna",
  "хускварна": "husqvarna",
  "хуска": "husqvarna",
  "газгаз": "gasgas",
  "дукати": "ducati",
  "априлия": "aprilia",
  "триумф": "triumph",
  "бенелли": "benelli",
  "баджадж": "bajaj",
  "баджай": "bajaj",
  "бажадж": "bajaj",
  "тивиэс": "tvs",
  "хиро": "hero",
  "энфилд": "enfield",
  "гуцци": "guzzi",
  "кейвей": "keeway",
  "кивэй": "keeway",
  "зонгшен": "zongshen",
  "зоншен": "zongshen",
  "лончин": "loncin",
  "лонцин": "loncin",
  "шинерей": "shineray",
  "шайнрей": "shineray",
  "воге": "voge",
  "хаоджуе": "haojue",
  "хьюсонг": "hyosung",
  "хиосунг": "hyosung",
  "хёсунг": "hyosung",
  "даэлим": "daelim",
  "дэлим": "daelim",
  "кимко": "kymco",
  "гр8": "gr8",
  "геон": "geon",
  "балтмоторс": "baltmotors",
  "кьюджей": "qjmotor",
  "цимото": "cfmoto",
  "мотакс": "motax",
  "текен": "tekken",
  "теккен": "tekken",
  "кьюс": "kews",
  "ксмотос": "xmotos",
  "иксмотос": "xmotos",
  "аполло": "apollo",
  "аполо": "apollo",
  "апполо": "apollo",
  "аджера": "ajerra",
  "аджерра": "ajerra",
  "санчез": "sanchez",
  "санчес": "sanchez",
  "куго": "kugoo",
  "кугу": "kugoo",
  "гладиатор": "gladiator",
  "оксо": "oxo",
  "зуумав": "zuumav",
  "зумав": "zuumav",
  "кевс": "kews",
  "брз": "brz",
  "джейэйчэл": "jhl",
  "альмотор": "almotor",
  "сагай": "sagai",
  "джокер": "joker",
  "самурай": "samurai",
  "фалькон": "falcon",
  "туба": "tooba",
  "ямма": "yamma",
  "промакс": "promax",
  "хас": "xas",
  "кольт": "colt",
  "ролиз": "roliz",
  "эконика": "roliz",
  "прайм": "prime",
  "вертекс": "vertex",
  "шинерай": "shineray",
  "шайнерай": "shineray",
  "питонмото": "pitonmoto",
  "процида": "procida",
  "бтм": "btm",
  "саймо": "saimo",
  "улар": "ular",
  "тмбк": "tmbk",
  "кошайн": "koshine",
  "апбит": "upbeat",
  "шорнер": "shorner",
  "форте": "forte",
  "осака": "osaka",
  "шок": "shock",
  "венто": "vento",
  "вента": "vento",
  "скайбайк": "skybike",
  "ямасаки": "yamasaki",
  "ссср": "sssr",
  "зтот": "ztot",
  "мусстанг": "musstang",
  "мустанг": "musstang",
  "рато": "rato",
  "хаски": "hasky",
  "хенджиан": "hengjian",
  "хенгжиан": "hengjian",
  "фиделис": "fidelis",
  "дайкон": "daikon",
  "спитфаер": "spitfire",
  "спитфайр": "spitfire",
  "майами": "miami",
  "хаммер": "hammer",
  "хамер": "hammer",
  "вольф": "wolf",
  "апполино": "apollino",
  "аполлино": "apollino",
  "якота": "yacota",
  "вайпер": "viper",
  "сисимасиси": "sycmcc",
  "сикмсс": "sycmcc",
  "гто": "gto",
  "ланза": "lanza",
  "ниндзя": "ninja",
  "ниндзю": "ninja",
  "хаябуса": "hayabusa",
  "хаябусу": "hayabusa",
  "бандит": "bandit",
  "интрудер": "intruder",
  "спортстер": "sportster",
  "софтейл": "softail",
  "дайна": "dyna",
  "вулкан": "vulcan",
  "версис": "versys",
  "трансальп": "transalp",
  "тенере": "tenere",
  "теннере": "tenere",
  "вираго": "virago",
  "стид": "steed",
  "шэдоу": "shadow",
  "шадоу": "shadow",
  "хорнет": "hornet",
  "бульдог": "bulldog",
  "бонневиль": "bonneville",
  "монстр": "monster",
  "мультистрада": "multistrada",
  "скрэмблер": "scrambler",
  "скремблер": "scrambler",
  "панигале": "panigale",
  "дьявел": "diavel",
  "диавел": "diavel",
  "тайгер": "tiger",
  "тигр": "tiger",
  "дюк": "duke",
  "дюка": "duke",
  "адвенчер": "adventure",
  "джебель": "djebel",
  "джебел": "djebel",
  "сероу": "serow",
  "серов": "serow",
  "фазер": "fazer",
  "бурман": "burgman",
  "джиксер": "gixxer",
  "фрирайд": "freeride",
  "эксцэ": "exc",
  "спортстар": "sportster",
  "самакс": "samax",
  "сэмакс": "samax",
  "шармакс": "sharmax",
  "мотоленд": "motoland",
  "мотолэнд": "motoland",
  "прогаси": "progasi",
  "кайо": "kayo",
  "каё": "kayo",
  "авантис": "avantis",
  "регулмото": "regulmoto",
  "рейсер": "racer",
  "ирбис": "irbis",
  "рокот": "rockot",
  "бсе": "bse",
  "атаки": "ataki",
  "велс": "wels",
  "ктм": "ktm",
  "бета": "beta",
  "шерко": "sherco",
  "стелс": "stels",
  "лифан": "lifan",
  "кове": "kove",
  "сфмото": "cfmoto",
  "цфмото": "cfmoto",
  "альфа": "alpha",
  "зонтес": "zontes",
  "фхмото": "fxmoto",
  "эстиэн": "stn",
  "стн": "stn",
  "кае": "kayo",
  "вистром": "v-strom",
  "ви-стром": "v-strom",
  "драгстар": "dragstar",
  "зефир": "zephyr",
  "ява": "jawa",
  "джава": "jawa",
  "хайсан": "hyosung",
  "хесунг": "hyosung",
  "хьесунг": "hyosung",
  "хусунг": "hyosung",
  "аквила": "aquila",
  "тенере": "tenere",
  "войдж": "voge",
  "вож": "voge",
  "вогэ": "voge",
  "лонсин": "loncin",
  "лончин": "loncin",
  "фуего": "fuego",
  "фксмото": "fxmoto",
  "фикс мото": "fxmoto",
  "ракер": "racer",
  "баджадж": "bajaj",
  "бажадж": "bajaj",
  "баджай": "bajaj",
  "боксер": "boxer",
  "базовый": "basic",
  "ган ": "gn ",
  "дегри": "degree",
  "версис": "versys",
  "вулкан": "vulcan",
  "зонгшен": "zongshen",
  "зонгшэн": "zongshen",
  "дэлим": "daelim",
  "даэлим": "daelim",
  "гуцци": "guzzi",
  "кавасаки": "kawasaki",
  "сибиэр": "cbr",
  "сибиер": "cbr",
  "джог": "jog",
  "кросстрек": "crosstrec",
  "кросстрэк": "crosstrec",
  "джей": "j",
  "хардкор": "hardcore",
  "пантера": "panther",
  "пантер": "panther",
  "рейнджер": "ranger",
  "нитро": "nitro",
  "магнум": "magnum",
  "кайман": "caiman",
  "пальма": "palma",
  "палма": "palma",
  "ибица": "ibiza",
  "гауди": "gaudi",
  "эндуранс": "endurance",
  "супермакс": "supermax",
  "супер макс": "supermax",
  "атлет": "athlete",
  "ралли": "rally",
  "трофи": "trophy",
  "метеор": "meteor",
  "скайвэй": "skyway",
  "дакар": "dakar",
  "эксклюзив": "exclusive",
  "лайт": "lite",
  "люкс": "lux",
  "лакс": "lux",
  "лукс": "lux"
};
/* народные названия моделей: добавляются к словам поиска у подходящих моделей */
const BF_WORDS = [[/GSX-R/i, "gixxer джиксер"], [/Hayabusa|GSX1300R/i, "хаябуса"], [/Drag ?Star/i, "dragstar драгстар"], [/V-Strom/i, "вистром"], [/Ninja/i, "ниндзя"], [/Bandit/i, "бандит"], [/Intruder/i, "интрудер"], [/Africa Twin/i, "африка"], [/Transalp/i, "трансальп"], [/Fat ?Boy/i, "фэтбой фетбой"], [/Sportster/i, "спортстер"], [/Shadow/i, "шадоу шедоу"], [/Steed/i, "стид"], [/Virago/i, "вираго"], [/Serow/i, "серов сероу"], [/Ténéré|Tenere/i, "тенере"], [/Duke/i, "дюк"], [/Monster/i, "монстр"]];
const BF_POPULAR = ["Motoland", "Kayo", "Regulmoto", "BSE", "Avantis", "Progasi", "Racer", "Irbis", "Stels", "Sharmax", "STN", "CFMOTO", "Honda", "Yamaha", "Kawasaki", "Suzuki", "KTM", "Husqvarna"];
const BF_TYPES = ["Эндуро", "Питбайк", "Кросс-эндуро", "Мотард", "Тур-эндуро", "Лёгкий эндуро", "Мопед", "Скутер", "Спорт", "Нейкед", "Турер", "Чоппер", "Триал", "Классика", "Квадроцикл"];
function bfNorm(s) {
  return String(s || "").toLowerCase().replace(/ё/g, "е").replace(/[éèêë]/g, "e").replace(/[áàâä]/g, "a").replace(/[óòôö]/g, "o").replace(/[úùûü]/g, "u").replace(/[íìîï]/g, "i").replace(/[\s\-_.\/«»"]+/g, "");
}
function bfTokens(q) {
  let s = String(q || "").toLowerCase().replace(/ё/g, "е");
  Object.keys(BF_ALIAS).forEach(k => {
    s = s.split(k).join(BF_ALIAS[k] + " ");
  });
  return s.split(/\s+/).filter(w => !BF_STOP[w]).map(bfNorm).filter(Boolean);
}
/* служебные слова в запросе ничего не ищут: «мотор 174mn» = «174mn» */
const BF_STOP = {
  "мотор": 1,
  "мотора": 1,
  "двигатель": 1,
  "двигателя": 1,
  "движок": 1,
  "мотоцикл": 1,
  "мотоцикла": 1,
  "на": 1,
  "с": 1,
  "для": 1
};
/* Опечатки раскладки («лфнщ» → kayo) и русские буквы вместо латинских («тт250» → tt250) */
const BF_RU = "йцукенгшщзхъфывапролджэячсмитьбю",
  BF_EN = "qwertyuiop[]asdfghjkl;'zxcvbnm,.";
const BF_TR = {
  а: "a", б: "b", в: "v", г: "g", д: "d", е: "e", ж: "zh", з: "z", и: "i", й: "y", к: "k", л: "l", м: "m", н: "n", о: "o", п: "p", р: "r", с: "s", т: "t", у: "u", ф: "f", х: "h", ц: "c", ч: "ch", ш: "sh", щ: "sch", ъ: "", ы: "y", ь: "", э: "e", ю: "yu", я: "ya"
};
/* буквы, которые пишут по-русски вместо похожих латинских: «зх6р» = ZX-6R, «сб 400» = CB 400 */
const BF_LOOK = {
  х: "x",
  с: "c",
  б: "b",
  в: "b"
};
function bfAlts(t) {
  if (!/[а-я]/.test(t)) return /ks/.test(t) ? [t, t.replace(/ks/g, "x")] : [t];
  const lay = bfNorm(t.split("").map(c => {
      const i = BF_RU.indexOf(c);
      return i < 0 ? c : BF_EN[i];
    }).join("")),
    tr = t.split("").map(c => BF_TR[c] != null ? BF_TR[c] : c).join(""),
    look = t.split("").map(c => BF_LOOK[c] || (BF_TR[c] != null ? BF_TR[c] : c)).join(""),
    trx = tr.replace(/h/g, "x");
  return [t, lay, tr, look, /х/.test(t) ? trx : "", /кс/.test(t) ? tr.replace(/ks/g, "x") : "", /кс/.test(t) ? look.replace(/ks/g, "x") : ""].filter((x, i, a) => x && a.indexOf(x) === i);
}
/* опечатка в слове: «motolend» → motoland, «kaio» → kayo, «мотоленд» → motoland. Только для слов из 4+ букв:
   1 ошибка (замена, пропуск, лишняя буква или две соседние наоборот), для длинных (7+) — до 2 */
function bfTypo(a, w) {
  if (a.length < 4 || w.length < 3 || !/[a-zа-я]/.test(a)) return false;
  /* удвоенные буквы не считаем ошибкой: «appolo» → apollo, «kuggo» → kugoo */
  const sq = x => x.replace(/(.)\1+/g, "$1");
  if (sq(a) === sq(w)) return true;
  const lim = a.length >= 7 ? 2 : 1;
  if (Math.abs(a.length - w.length) > lim) return false;
  const m = a.length, n = w.length, d = [];
  for (let i = 0; i <= m; i++) { d[i] = [i]; for (let j = 1; j <= n; j++) d[i][j] = i ? 0 : j; }
  for (let i = 1; i <= m; i++) {
    let best = 1e9;
    for (let j = 1; j <= n; j++) {
      const c = a[i - 1] === w[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + c);
      if (i > 1 && j > 1 && a[i - 1] === w[j - 2] && a[i - 2] === w[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
      if (d[i][j] < best) best = d[i][j];
    }
    if (best > lim) return false;
  }
  return d[m][n] <= lim;
}
/* слово запроса совпало с моделью: точно — в строке поиска, иначе — с опечаткой в одном из слов названия */
function bfMatch(x, t, exact) {
  return bfHas(x.s, t) || (!exact && bfAlts(t).some(a => x.w.some(w => bfTypo(a, w))));
}
/* слово похоже на название марки: начало совпадает или отличается на 1–2 буквы («kavasaki» → kawasaki) */
function bfNear(a, b) {
  if (b.indexOf(a) === 0 || a.indexOf(b) === 0) return true;
  const m = a.length, n = b.length;
  if (Math.abs(m - n) > 2) return false;
  let prev = Array.from({
    length: n + 1
  }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    const cur = [i];
    for (let j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[n] <= (n >= 7 ? 2 : 1);
}
function bfHas(s, t) {
  return bfAlts(t).some(a => s.indexOf(a) >= 0);
}
/* Объём мотора: самый простой фильтр, если не помнишь точное название */
const BF_CC = [["Любой объём", 0, 1e4], ["до 125", 0, 125], ["150–200", 126, 200], ["250", 201, 260], ["300", 261, 349], ["400+", 350, 1e4]];
function bfRecent() {
  try {
    return JSON.parse(localStorage.getItem("mh2-recent") || "[]").filter(k => typeof k === "string");
  } catch (e) {
    return [];
  }
}
function bfHl(text, q) {
  const t = String(q || "").trim();
  if (!t) return text;
  const first = t.split(/\s+/).sort((a, b) => b.length - a.length)[0];
  const i = text.toLowerCase().indexOf(first.toLowerCase());
  if (i < 0 || first.length < 2) return text;
  return /*#__PURE__*/React.createElement(React.Fragment, null, text.slice(0, i), /*#__PURE__*/React.createElement("mark", null, text.slice(i, i + first.length)), text.slice(i + first.length));
}
/* «Нет моей модели»: заявка уходит на сервер (воркер), владельцу сайта — сводка в утреннем отчёте в Телеграме.
   Только название модели и, если знает, мотор — без контактов */
/* Заявка всегда идёт на сервер сайта (ai-config.json), а не на «свой ИИ-сервер» из настроек: там заявки некуда записать.
   Обрыв связи — одна повторная попытка; ответ: "ok" | "limit" (лимит заявок с этого IP на сегодня) | "fail" */
async function siteEndpoint() {
  try {
    const r = await fetch("ai-config.json", {
      cache: "no-cache"
    });
    if (r.ok) {
      const j = await r.json();
      if (j && j.endpoint) return String(j.endpoint);
    }
  } catch (e) {}
  return findAiEndpoint();
}
async function sendModelReq(model, engine, q) {
  const ep = await siteEndpoint();
  if (!ep) return "fail";
  const once = async () => {
    const c = typeof AbortController === "function" ? new AbortController() : null;
    const t = setTimeout(() => c && c.abort(), 20000);
    try {
      const r = await fetch(ep, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          modelreq: {
            model: model,
            engine: engine,
            q: q,
            page: location.pathname
          }
        }),
        signal: c ? c.signal : undefined
      });
      const j = await r.json().catch(() => ({}));
      return r.status === 429 ? "limit" : j.ok ? "ok" : "fail";
    } finally {
      clearTimeout(t);
    }
  };
  let res;
  try {
    res = await once();
  } catch (e) {
    res = "fail";
  }
  if (res !== "fail") return res;
  await new Promise(ok => setTimeout(ok, 1500));
  try {
    return await once();
  } catch (e) {
    return "fail";
  }
}
function ModelRequest({
  q,
  big
}) {
  const [open, setOpen] = React.useState(!!big);
  const [model, setModel] = React.useState(q || "");
  const [engine, setEngine] = React.useState("");
  const [st, setSt] = React.useState("");
  React.useEffect(() => {
    if (st !== "ok") setModel(q || "");
  }, [q]);
  if (st === "ok") return /*#__PURE__*/React.createElement("div", {
    className: "mreq ok"
  }, /*#__PURE__*/React.createElement("b", null, "Спасибо! Заявка у нас"), /*#__PURE__*/React.createElement("p", null, "Добавим модель в ближайшие дни, если найдём данные о моторе. Пока можно выбрать мотор по коду с картера — данные по нему уже есть."));
  if (!open) return /*#__PURE__*/React.createElement("button", {
    className: "btn mreq-open",
    onClick: () => setOpen(true)
  }, "Нет моей модели? Напиши — добавим");
  async function go() {
    if (model.trim().length < 3) return;
    setSt("busy");
    try {
      setSt(await sendModelReq(model.trim(), engine.trim(), q || ""));
    } catch (e) {
      setSt("fail");
    }
  }
  return /*#__PURE__*/React.createElement("div", {
    className: "mreq"
  }, /*#__PURE__*/React.createElement("b", null, "Нет твоей модели? Напиши — добавим"), /*#__PURE__*/React.createElement("input", {
    value: model,
    maxLength: 80,
    placeholder: "Марка и модель, например Kayo T4 300",
    onChange: e => setModel(e.target.value)
  }), /*#__PURE__*/React.createElement("input", {
    value: engine,
    maxLength: 40,
    placeholder: "Мотор, если знаешь: 172FMM, NB300…",
    onChange: e => setEngine(e.target.value)
  }), /*#__PURE__*/React.createElement("button", {
    className: "btn primary",
    disabled: st === "busy" || model.trim().length < 3,
    onClick: go
  }, st === "busy" ? "Отправляю…" : "Отправить"), (st === "fail" || st === "limit") && /*#__PURE__*/React.createElement("p", {
    className: "muted small"
  }, st === "limit" ? "Сегодня с этого интернета уже много заявок — попробуй завтра или напиши нам в " : "Не дошло до сервера. Попробуй ещё раз через минуту или напиши модель нам в ", /*#__PURE__*/React.createElement("a", {
    href: "https://t.me/motohelperru",
    target: "_blank",
    rel: "noopener"
  }, "Telegram"), "."));
}
function BikeFinder({
  sel,
  custom,
  onPick,
  compact,
  start
}) {
  const [q, setQ] = useState(""),
    [type, setType] = useState("Все"),
    [brand, setBrand] = useState(null),
    [allBrands, setAllBrands] = useState(false),
    [limit, setLimit] = useState(40),
    [mode, setMode] = useState(start && start.mode || "models"),
    [engF, setEngF] = useState(start && start.engine || null),
    [cc, setCc] = useState(0);
  const pick = (b, i) => {
    try {
      const k = bikeKey(b);
      localStorage.setItem("mh2-recent", JSON.stringify([k].concat(bfRecent().filter(x => x !== k)).slice(0, 6)));
      /* версия, которую выбрали, — чтобы в «Недавних» открывалась она, а не первая */
      const vv = JSON.parse(localStorage.getItem("mh2-recent-vi") || "{}");
      vv[k] = i || 0;
      localStorage.setItem("mh2-recent-vi", JSON.stringify(vv));
    } catch (e) {}
    onPick(b, i);
  };
  const aka = id => typeof ENGINE_AKA === "object" && ENGINE_AKA[id] || "";
  const idx = useMemo(() => BIKES.map(b => ({
    b: b,
    s: bfNorm(b.brand + " " + b.name + " " + (b.aka || []).join(" ") + " " + b.type + " " + BF_WORDS.filter(w => w[0].test(b.name)).map(w => w[1]).join(" ") + " " + b.versions.map(v => bfYears(v.years) + " " + (ENGINES[v.engine] || {}).code + " " + (ENGINES[v.engine] || {}).name + " " + ((ENGINES[v.engine] || {}).maker || "") + " " + aka(v.engine)).join(" ")),
    w: (b.brand + " " + b.name + " " + (b.aka || []).join(" ") + " " + BF_WORDS.filter(w => w[0].test(b.name)).map(w => w[1]).join(" ") + " " + b.versions.map(v => (ENGINES[v.engine] || {}).maker || "").join(" ")).toLowerCase().split(/[\s\/()+,\-]+/).map(bfNorm).filter(w => w.length >= 3).filter((w, i, a) => a.indexOf(w) === i)
  })), []);
  /* Моторы: сколько моделей на каждом, строка для поиска с синонимами («174», «нб300», «зонгшен») */
  const engIdx = useMemo(() => {
    const cnt = {},
      gen = {};
    BIKES.forEach(b => b.versions.forEach(v => {
      if (b.brand === "Любая модель") gen[v.engine] = b;else cnt[v.engine] = (cnt[v.engine] || 0) + 1;
    }));
    /* варианты одного мотора (тот же код, другая КПП или стартер) — одной строкой */
    const by = {};
    Object.keys(ENGINES).filter(id => cnt[id] || gen[id]).forEach(id => {
      const e = ENGINES[id],
        k = (e.code || id).replace(/\s*\(\d ст\.\)$/, ""),
        s = bfNorm(id + " " + e.code + " " + e.name + " " + (e.maker || "") + " " + aka(id));
      const x = by[k];
      if (!x) by[k] = {
        id: id,
        ids: [id],
        e: e,
        n: cnt[id] || 0,
        gen: gen[id] || null,
        s: s
      };else {
        x.ids.push(id);
        x.s += " " + s;
        if ((cnt[id] || 0) > (cnt[x.id] || 0)) {
          x.id = id;
          x.e = e;
        }
        x.n += cnt[id] || 0;
        x.gen = x.gen || gen[id] || null;
      }
    });
    return Object.keys(by).map(k => by[k]).sort((a, b) => b.n - a.n);
  }, []);
  const engMatch = q => {
    const t = bfTokens(q);
    return t.length ? engIdx.filter(x => t.every(k => bfHas(x.s, k))) : engIdx;
  };
  const toks = bfTokens(q);
  const types = ["Все"].concat(BF_TYPES.filter(t => BIKES.some(b => b.type === t)), BIKES.some(b => isEV(ENGINES[b.versions[0].engine])) ? ["Электро"] : []);
  const ccR = BF_CC[cc];
  const pool = idx.filter(x => (type === "Все" || (type === "Электро" ? isEV(ENGINES[x.b.versions[0].engine]) : x.b.type === type)) && x.b.brand !== "Любая модель" && (!cc || x.b.versions.some(v => {
    const c = (ENGINES[v.engine] || {}).cc || 0;
    return c >= ccR[1] && c <= ccR[2];
  })));
  const engCur = engF ? engIdx.find(x => x.ids.indexOf(engF) >= 0) : null;
  const engIds = engCur ? engCur.ids : [engF];
  const okBase = x => (!brand || x.b.brand === brand) && (!engF || x.b.versions.some(v => engIds.indexOf(v.engine) >= 0));
  /* опечатки — только для слов, которых точно нет ни в одной модели («альфа» — это Alpha, а не Alga) */
  const exact = toks.map(t => bfAlts(t).some(a => idx.some(x => x.w.some(w => w.indexOf(a) >= 0))));
  let list = pool.filter(x => okBase(x) && toks.every((t, i) => bfMatch(x, t, exact[i]))).map(x => x.b);
  /* ничего не нашлось: убираем слова, которых нет ни у одной модели, а марку с опечаткой («кавасаки», «хонды») ищем приблизительно */
  let hint = "";
  if (!list.length && toks.length) {
    /* сначала без одного слова, потом без двух — оставляем самый полный запрос, по которому что-то есть */
    const tryDrop = drop => {
      const keep = toks.filter((t, i) => drop.indexOf(i) < 0);
      const r = keep.length ? pool.filter(x => okBase(x) && keep.every(t => bfMatch(x, t, exact[toks.indexOf(t)]))).map(x => x.b) : [];
      if (r.length) {
        list = r;
        hint = "Без «" + drop.map(i => toks[i]).join(", ") + "»";
      }
      return r.length > 0;
    };
    const n = Math.min(toks.length, 6);
    if (n > 1) for (let i = n - 1; i >= 0 && !list.length; i--) tryDrop([i]);
    if (n > 2) for (let i = n - 1; i >= 0 && !list.length; i--) for (let j = i - 1; j >= 0 && !list.length; j--) tryDrop([i, j]);
  }
  if (!list.length && toks.length && !brand) {
    const near = Object.keys(BIKES.reduce((m, b) => (m[b.brand] = 1, m), {})).filter(br => br !== "Любая модель" && toks.some(t => bfAlts(t).some(a => a.length >= 4 && bfNear(a, bfNorm(br)))));
    if (near.length) {
      list = pool.filter(x => near.indexOf(x.b.brand) >= 0).map(x => x.b);
      hint = "Похоже, ты искал " + near.join(", ");
    }
  }
  if (engCur && engCur.gen && !toks.length) list = [engCur.gen].concat(list);
  /* запрос похож на код мотора («174», «NB300», «172») — предложим показать все модели с ним */
  const engHints = toks.length && !engF && toks.join("").length >= 3 ? engMatch(q).filter(x => x.n > 0).slice(0, 3) : [];
  if (toks.length) {
    /* выше — модели, у которых слова запроса есть в самом названии, целыми словами («k1 300» → Kayo K1 300, а не BMW K 1300) */
    const ta = toks.map(bfAlts);
    const sc = b => {
      const split = s => s.toLowerCase().split(/[\s\/()+,]+/).map(bfNorm).filter(Boolean),
        own = split(b.brand + " " + b.name + " " + BF_WORDS.filter(w => w[0].test(b.name)).map(w => w[1]).join(" ")),
        words = own.concat(split((b.aka || []).join(" "))),
        nm = bfNorm(b.brand + " " + b.name);
      /* слово целиком в своём названии — 4, только в другом названии модели (b.aka) — 3.5: «альфа» → сначала сами Альфы, потом Swift («Альфа Свифт») */
      let sum = ta.reduce((sum, alts) => sum + Math.max.apply(null, alts.map(a => own.indexOf(a) >= 0 ? 4 : words.indexOf(a) >= 0 ? 3.5 : words.some(w => w.indexOf(a) === 0) ? 3 : words.some(w => a.indexOf(w) === 0 && w.length >= 2) ? 2 : nm.indexOf(a) >= 0 ? 1 : words.some(w => bfTypo(a, w)) ? 1 : 0)), 0);
      /* два слова подряд вместе — одно слово названия («св 400» → CB400, «мт 09» → MT-09) */
      for (let i = 0; i + 1 < ta.length; i++) if (ta[i].some(a => ta[i + 1].some(c => words.some(w => w.indexOf(a + c) === 0)))) sum += 4;
      /* слово запроса прямо в коде мотора («172fmm») — выше, чем совпадение по синонимам */
      const codes = b.versions.map(v => bfNorm((ENGINES[v.engine] || {}).code || "")).join(" ");
      ta.forEach(alts => {
        if (alts.some(a => a.length >= 4 && /\d/.test(a) && /[a-z]/.test(a) && codes.indexOf(a) >= 0)) sum += 2;
      });
      return sum;
    };
    const m = new Map(list.map(b => [b, sc(b)]));
    list = list.slice().sort((a, b) => m.get(b) - m.get(a));
  }
  const counts = {};
  pool.forEach(x => {
    counts[x.b.brand] = (counts[x.b.brand] || 0) + 1;
  });
  const brands = Object.keys(counts).sort((a, b) => {
    const pa = BF_POPULAR.indexOf(a),
      pb = BF_POPULAR.indexOf(b);
    if (pa >= 0 || pb >= 0) return (pa < 0 ? 99 : pa) - (pb < 0 ? 99 : pb);
    return a.localeCompare(b);
  });
  const mine = BIKES.filter(b => b.versions.some((v, i) => {
    const c = (custom || {})[bikeKey(b) + "|" + i];
    return c && Object.keys(c).length;
  }));
  const recent = bfRecent().map(k => BIKES.find(b => bikeKey(b) === k)).filter(b => b && mine.indexOf(b) < 0 && b.brand !== "Любая модель");
  const generic = BIKES.filter(b => b.brand === "Любая модель");
  const showBrands = !toks.length && !brand && !engF;
  useEffect(() => {
    setLimit(40);
  }, [q, type, brand, engF, mode, cc]);
  const pickEngine = id => {
    setEngF(id);
    setMode("models");
    setQ("");
    setBrand(null);
  };
  const EngCard = ({
    x
  }) => /*#__PURE__*/React.createElement("div", {
    className: "bf-item"
  }, /*#__PURE__*/React.createElement("button", {
    className: "bf-main",
    onClick: () => pickEngine(x.id)
  }, /*#__PURE__*/React.createElement("span", {
    className: "bf-brand-s"
  }, x.e.maker || "Мотор"), /*#__PURE__*/React.createElement("b", null, bfHl(x.e.code, q)), /*#__PURE__*/React.createElement("span", {
    className: "bf-meta"
  }, x.e.name, " \xB7 ", x.e.cc, " \u0441\u043C\xB3 \xB7 ", x.e.hp, " \u043B.\u0441.")), /*#__PURE__*/React.createElement("span", {
    className: "bf-type"
  }, x.n ? x.n + " " + plural(x.n, "модель", "модели", "моделей") : "без модели"));
  const Card = ({
    b
  }) => {
    const v0 = b.versions[0],
      e = ENGINES[v0.engine] || {},
      c0 = (custom || {})[bikeKey(b) + "|0"] || {},
      on = sel && bikeKey(b) === sel.key;
    const th = ownPhoto(b, true);
    return /*#__PURE__*/React.createElement("div", {
      className: "bf-item" + (on ? " on" : "") + (th ? " has-ph" : "")
    }, th && /*#__PURE__*/React.createElement("img", {
      className: "bf-thumb",
      src: th,
      alt: "",
      loading: "lazy",
      decoding: "async"
    }), /*#__PURE__*/React.createElement("button", {
      className: "bf-main",
      onClick: () => pick(b, 0)
    }, /*#__PURE__*/React.createElement("span", {
      className: "bf-brand-s"
    }, b.brand, on ? " · выбран" : ""), /*#__PURE__*/React.createElement("b", null, c0.nick ? "«" + c0.nick + "» " : "", bfHl(b.name, q)), /*#__PURE__*/React.createElement("span", {
      className: "bf-meta"
    }, b.aka && b.versions.length > 1 ? b.versions.length + " " + plural(b.versions.length, "вариант", "варианта", "вариантов") + " — выбери свой ниже" : [e.code, v0.approx ? " ≈" : "", " \xB7 ", v0.hp || e.hp, " \u043B.\u0441. \xB7 ", e.cc, " \u0441\u043C\xB3"])), /*#__PURE__*/React.createElement("span", {
      className: "bf-type"
    }, b.type), b.versions.length > 1 && /*#__PURE__*/React.createElement("div", {
      className: "bf-vers"
    }, b.versions.map((v, i) => {
      const ev = ENGINES[v.engine] || {};
      /* вариант, который совпал с запросом («альфа рх» → версии с RX 11 / RX 125) — подсвечен */
      const nm = bfNorm(b.brand + " " + b.name),
        lb = bfNorm(v.label || ""),
        hit = q && bfTokens(q).some(t => bfAlts(t).some(a => a.length >= 2 && lb.indexOf(a) >= 0 && nm.indexOf(a) < 0));
      return /*#__PURE__*/React.createElement("button", {
        key: i,
        className: "chip" + (hit ? " hit" : ""),
        onClick: () => pick(b, i)
      }, v.label || ev.code);
    })));
  };
  return /*#__PURE__*/React.createElement("div", {
    className: "bf" + (compact ? " compact" : "")
  }, /*#__PURE__*/React.createElement("div", {
    className: "bf-search"
  }, /*#__PURE__*/React.createElement(Icon, {
    n: "search",
    s: 20
  }), /*#__PURE__*/React.createElement("input", {
    type: "search",
    value: q,
    onChange: e => setQ(e.target.value),
    autoFocus: !compact,
    placeholder: mode === "engines" ? "Код мотора, напр. 172FMM" : "Марка, модель или мотор",
    "aria-label": "\u041F\u043E\u0438\u0441\u043A \u043C\u043E\u0442\u043E\u0446\u0438\u043A\u043B\u0430",
    enterKeyHint: "search"
  }), q && /*#__PURE__*/React.createElement("button", {
    className: "bf-clear",
    "aria-label": "\u041E\u0447\u0438\u0441\u0442\u0438\u0442\u044C",
    onClick: () => setQ("")
  }, /*#__PURE__*/React.createElement(Icon, {
    n: "close",
    s: 16
  }))), /*#__PURE__*/React.createElement("div", {
    className: "seg bf-mode",
    role: "group",
    "aria-label": "Искать"
  }, [["models", "Модели"], ["engines", "Моторы"]].map(m => /*#__PURE__*/React.createElement("button", {
    key: m[0],
    className: mode === m[0] ? "on" : "",
    "aria-pressed": mode === m[0],
    onClick: () => {
      setMode(m[0]);
      setEngF(null);
    }
  }, m[1]))), mode === "engines" ? /*#__PURE__*/React.createElement(React.Fragment, null, null, /*#__PURE__*/React.createElement("div", {
    className: "bf-list"
  }, engMatch(q).slice(0, limit).map(x => /*#__PURE__*/React.createElement(EngCard, {
    key: x.id,
    x: x
  }))), engMatch(q).length === 0 && /*#__PURE__*/React.createElement("div", {
    className: "bf-empty"
  }, /*#__PURE__*/React.createElement("b", null, "Такого мотора нет в базе"), /*#__PURE__*/React.createElement("p", null, "Попробуй только цифры с картера (\xAB174\xBB, \xAB172\xBB) или название (\xABNB300\xBB, \xABCB250\xBB).")), engMatch(q).length > limit && /*#__PURE__*/React.createElement("button", {
    className: "btn bf-more",
    onClick: () => setLimit(limit + 40)
  }, "\u041F\u043E\u043A\u0430\u0437\u0430\u0442\u044C \u0435\u0449\u0451 (", engMatch(q).length - limit, ")")) : /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("div", {
    className: "bf-types"
  }, types.map(t => /*#__PURE__*/React.createElement("button", {
    key: t,
    className: "chip" + (type === t ? " on" : ""),
    onClick: () => setType(t)
  }, t))), /*#__PURE__*/React.createElement("div", {
    className: "bf-types bf-cc"
  }, BF_CC.map((c, i) => /*#__PURE__*/React.createElement("button", {
    key: c[0],
    className: "chip" + (cc === i ? " on" : ""),
    onClick: () => setCc(i)
  }, c[0], i > 0 ? " см³" : ""))), engCur && /*#__PURE__*/React.createElement("div", {
    className: "bf-brandhead"
  }, /*#__PURE__*/React.createElement("button", {
    className: "link",
    onClick: () => {
      setEngF(null);
      setMode("engines");
    }
  }, "\u2190 \u0412\u0441\u0435 \u043C\u043E\u0442\u043E\u0440\u044B"), /*#__PURE__*/React.createElement("h3", null, engCur.e.code, " \xB7 ", engCur.n, " ", plural(engCur.n, "модель", "модели", "моделей"))), engHints.length > 0 && /*#__PURE__*/React.createElement("div", {
    className: "bf-enghints"
  }, engHints.map(x => /*#__PURE__*/React.createElement("button", {
    key: x.id,
    className: "chip",
    onClick: () => pickEngine(x.id)
  }, "\u041C\u043E\u0442\u043E\u0440 ", x.e.code, " \u2014 \u0432\u0441\u0435 ", x.n, " ", plural(x.n, "модель", "модели", "моделей")))), brand && !toks.length && /*#__PURE__*/React.createElement("div", {
    className: "bf-brandhead"
  }, /*#__PURE__*/React.createElement("button", {
    className: "link",
    onClick: () => setBrand(null)
  }, "\u2190 \u0412\u0441\u0435 \u043C\u0430\u0440\u043A\u0438"), /*#__PURE__*/React.createElement("h3", null, brand)), showBrands ? /*#__PURE__*/React.createElement(React.Fragment, null, mine.length > 0 && /*#__PURE__*/React.createElement("div", {
    className: "bf-sec"
  }, /*#__PURE__*/React.createElement("h4", null, "\u041C\u043E\u0438 \u043C\u043E\u0442\u043E\u0446\u0438\u043A\u043B\u044B"), /*#__PURE__*/React.createElement("div", {
    className: "bf-list"
  }, mine.slice(0, 6).map(b => /*#__PURE__*/React.createElement(Card, {
    key: bikeKey(b),
    b: b
  })))), recent.length > 0 && /*#__PURE__*/React.createElement("div", {
    className: "bf-sec"
  }, /*#__PURE__*/React.createElement("h4", null, "Недавние"), /*#__PURE__*/React.createElement("div", {
    className: "bf-list"
  }, recent.slice(0, 4).map(b => /*#__PURE__*/React.createElement(Card, {
    key: bikeKey(b),
    b: b
  })))), /*#__PURE__*/React.createElement("h4", {
    className: "bf-h"
  }, "\u0412\u044B\u0431\u0435\u0440\u0438 \u043C\u0430\u0440\u043A\u0443 ", /*#__PURE__*/React.createElement("span", null, "\u0438\u043B\u0438 \u043D\u0430\u0447\u043D\u0438 \u0432\u0432\u043E\u0434\u0438\u0442\u044C \u043D\u0430\u0437\u0432\u0430\u043D\u0438\u0435")), /*#__PURE__*/React.createElement("div", {
    className: "bf-brands"
  }, brands.slice(0, allBrands ? 999 : 18).map(br => /*#__PURE__*/React.createElement("button", {
    key: br,
    className: "bf-brand",
    onClick: () => setBrand(br)
  }, /*#__PURE__*/React.createElement("b", null, br), /*#__PURE__*/React.createElement("span", null, counts[br], " ", plural(counts[br], "модель", "модели", "моделей"))))), !allBrands && brands.length > 18 && /*#__PURE__*/React.createElement("button", {
    className: "btn bf-more",
    onClick: () => setAllBrands(true)
  }, "\u0412\u0441\u0435 \u043C\u0430\u0440\u043A\u0438 (", brands.length, ")")) : /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("p", {
    className: "bf-count"
  }, list.length ? (hint ? hint + " · " : "") + "Найдено: " + list.length : ""), list.length > 0 && /^Без «/.test(hint || "") && /*#__PURE__*/React.createElement(ModelRequest, {
    q: q
  }), list.length === 0 && /*#__PURE__*/React.createElement("div", {
    className: "bf-empty"
  }, /*#__PURE__*/React.createElement("b", null, "\u041D\u0438\u0447\u0435\u0433\u043E \u043D\u0435 \u043D\u0430\u0448\u043B\u043E\u0441\u044C"), /*#__PURE__*/React.createElement(ModelRequest, {
    q: q,
    big: true
  }), /*#__PURE__*/React.createElement("p", null, "\u041F\u043E\u043F\u0440\u043E\u0431\u0443\u0439 \u0442\u043E\u043B\u044C\u043A\u043E \u043C\u043E\u0434\u0435\u043B\u044C (\xABTT250\xBB, \xABK6\xBB) \u0438\u043B\u0438 \u0442\u043E\u043B\u044C\u043A\u043E \u043C\u0430\u0440\u043A\u0443. \u0415\u0441\u043B\u0438 \u0442\u0432\u043E\u0435\u0439 \u043C\u043E\u0434\u0435\u043B\u0438 \u043D\u0435\u0442 \u2014 \u0432\u044B\u0431\u0435\u0440\u0438 \u043F\u043E \u043A\u043E\u0434\u0443 \u043C\u043E\u0442\u043E\u0440\u0430, \u043E\u043D \u0432\u044B\u0431\u0438\u0442 \u043D\u0430 \u043A\u0430\u0440\u0442\u0435\u0440\u0435:"), /*#__PURE__*/React.createElement("div", {
    className: "bf-list"
  }, generic.filter(b => !toks.length || toks.some(t => bfNorm(b.name).indexOf(t) >= 0)).slice(0, 6).concat(toks.length ? [] : []).map(b => /*#__PURE__*/React.createElement(Card, {
    key: bikeKey(b),
    b: b
  }))), generic.filter(b => toks.some(t => bfNorm(b.name).indexOf(t) >= 0)).length === 0 && /*#__PURE__*/React.createElement("div", {
    className: "bf-list"
  }, generic.slice(0, 6).map(b => /*#__PURE__*/React.createElement(Card, {
    key: bikeKey(b),
    b: b
  })))), /*#__PURE__*/React.createElement("div", {
    className: "bf-list"
  }, list.slice(0, limit).map(b => /*#__PURE__*/React.createElement(Card, {
    key: bikeKey(b),
    b: b
  }))), list.length > limit && /*#__PURE__*/React.createElement("button", {
    className: "btn bf-more",
    onClick: () => setLimit(limit + 40)
  }, "\u041F\u043E\u043A\u0430\u0437\u0430\u0442\u044C \u0435\u0449\u0451 (", list.length - limit, ")"), list.length > 0 && toks.length > 0 && !/^Без «/.test(hint || "") && /*#__PURE__*/React.createElement(ModelRequest, {
    q: q
  }))));
}
/* ===== Первый заход: приветствие и «С чего начать» ===== */
const ONB_TILES = [["home", "Главная", "Поиск по всему сайту, быстрые входы, проверка перед выездом и что сделать по сезону — зимой консервация, весной подготовка."], ["wrench", "Ремонт и ТО", "Всё про починку по группам: что сломалось, обслуживание (ТО и сезон), инструкции со схемами — больше 100."], ["ai", "ИИ-механик", "Опиши проблему своими словами — подскажет причину, что проверить и какие детали купить."], ["cart", "Запчасти", "Только детали под твой мотор: аналоги, сложность установки и ссылки на магазины."], ["bike", "Мой мотоцикл", "Объёмная модель мотора: крути, заводи, заглядывай внутрь. Характеристики, свои настройки и тюнинг."]];
/* популярные модели с фото — первым экраном при первом заходе */
const ONB_POPULAR = ["Kayo T2 250", "Motoland TT250", "BSE Z5 250", "Progasi Super Max 250 RR", "Regulmoto Sport-003 PR", "Kayo K1 250", "Motoland XR250", "Kayo T4 250", "BSE M2 250", "Progasi Race 300", "Motoland XT250 HS", "Kove 450 Rally Pro"];
const ONB_WHAT = [["diag", "Поломки", "найти причину"], ["list", "ТО", "масло, свечи, зазоры"], ["cart", "Запчасти", "под твой мотор"], ["ai", "ИИ-механик", "спроси своими словами"]];
/* Первый заход — один экран: «Какой у тебя мотоцикл?» (популярные с фото + поиск). Кнопка «?» — короткая
   памятка по разделам (step0 === "help") */
function Onboarding({
  step0,
  sel,
  custom,
  onPickBike,
  onDone
}) {
  const help = step0 === "help";
  const pop = useMemo(() => ONB_POPULAR.map(k => BIKES.find(b => bikeKey(b) === k)).filter(b => b && ownPhoto(b)), []);
  const pick = (b, vi) => {
    onPickBike(b, vi);
    onDone();
  };
  useEffect(() => {
    const k = e => e.key === "Escape" && onDone();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, []);
  return /*#__PURE__*/React.createElement("div", {
    className: "overlay onb-ov"
  }, /*#__PURE__*/React.createElement("div", {
    className: "sheet onb onb2",
    role: "dialog",
    "aria-modal": "true",
    "aria-label": help ? "Как пользоваться MotoHelper" : "Выбор мотоцикла"
  }, /*#__PURE__*/React.createElement("div", {
    className: "onb2-top"
  }, /*#__PURE__*/React.createElement("span", {
    className: "brand-mark"
  }, "MH"), /*#__PURE__*/React.createElement("b", null, "MotoHelper"), /*#__PURE__*/React.createElement("button", {
    type: "button",
    className: "link onb2-skip",
    onClick: onDone
  }, help ? "Закрыть" : "Пропустить")), help ? /*#__PURE__*/React.createElement("div", {
    className: "onb-body"
  }, /*#__PURE__*/React.createElement("h2", {
    className: "onb2-title"
  }, "Как пользоваться"), /*#__PURE__*/React.createElement("p", {
    className: "onb2-sub"
  }, "Сверху выбран твой мотоцикл — все цифры и советы на сайте под его мотор. Разделы — в меню внизу экрана:"), /*#__PURE__*/React.createElement("ul", {
    className: "onb-tiles"
  }, ONB_TILES.map(t => /*#__PURE__*/React.createElement("li", {
    key: t[0]
  }, /*#__PURE__*/React.createElement("span", {
    className: "onb-ico"
  }, /*#__PURE__*/React.createElement(Icon, {
    n: t[0],
    s: 22
  })), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("b", null, t[1]), /*#__PURE__*/React.createElement("p", null, t[2]))))), /*#__PURE__*/React.createElement(SupportCard, {
    compact: true
  }), /*#__PURE__*/React.createElement("button", {
    className: "btn primary big",
    onClick: onDone
  }, "Понятно")) : /*#__PURE__*/React.createElement("div", {
    className: "onb-body"
  }, /*#__PURE__*/React.createElement("h2", {
    className: "onb2-title"
  }, "Какой у тебя мотоцикл?"), /*#__PURE__*/React.createElement("p", {
    className: "onb2-sub"
  }, "Выбери — и всё на сайте будет под твой мотор:"), /*#__PURE__*/React.createElement("ul", {
    className: "onb2-what"
  }, ONB_WHAT.map(w => /*#__PURE__*/React.createElement("li", {
    key: w[0]
  }, /*#__PURE__*/React.createElement(Icon, {
    n: w[0],
    s: 18
  }), /*#__PURE__*/React.createElement("span", null, /*#__PURE__*/React.createElement("b", null, w[1]), /*#__PURE__*/React.createElement("small", null, w[2]))))), pop.length > 0 && /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("h4", {
    className: "onb2-h"
  }, "Популярные"), /*#__PURE__*/React.createElement("div", {
    className: "onb2-pop"
  }, pop.map(b => /*#__PURE__*/React.createElement("button", {
    key: bikeKey(b),
    type: "button",
    className: "onb2-card",
    onClick: () => pick(b, 0)
  }, /*#__PURE__*/React.createElement("img", {
    src: ownPhoto(b, true),
    alt: "",
    width: 240,
    height: 150,
    decoding: "async",
    loading: "lazy"
  }), /*#__PURE__*/React.createElement("small", null, b.brand), /*#__PURE__*/React.createElement("b", null, b.name))))), /*#__PURE__*/React.createElement("h4", {
    className: "onb2-h"
  }, "Или найди свой"), /*#__PURE__*/React.createElement("div", {
    /* поле поиска — к верху экрана: иначе на телефоне результаты оказываются под клавиатурой и краем */
    onFocusCapture: e => {
      if (e.target && e.target.tagName === "INPUT") setTimeout(() => {
        try {
          e.target.scrollIntoView({
            block: "start",
            behavior: "smooth"
          });
        } catch (x) {}
      }, 250);
    }
  }, /*#__PURE__*/React.createElement(BikeFinder, {
    compact: true,
    sel: sel,
    custom: custom,
    onPick: pick
  })))));
}
function StartGuide({
  mt,
  go,
  setPicker
}) {
  const s = useStats();
  const [hide, setHide] = useState(() => load("startHide", false));
  const items = [[load("picked", false), "Выбери свой мотоцикл", "Выбрать", () => setPicker(true)], [(s.start || 0) > 0 || (s.xray || 0) > 0, "Заведи мотор или загляни внутрь", "К мотору", () => goStage(go)], [(s.diag || 0) > 0 || (s.ai || 0) > 0, "Опиши поломку в «Что сломалось?» или спроси ИИ", "Открыть", () => go("repair", "find")]];
  const done = items.filter(i => i[0]).length;
  if (hide || done === items.length) return null;
  return /*#__PURE__*/React.createElement("div", {
    className: "panel startg"
  }, /*#__PURE__*/React.createElement("div", {
    className: "panel-head"
  }, /*#__PURE__*/React.createElement("h2", null, "\u0421 \u0447\u0435\u0433\u043E \u043D\u0430\u0447\u0430\u0442\u044C"), /*#__PURE__*/React.createElement("button", {
    className: "link",
    onClick: () => {
      save("startHide", true);
      setHide(true);
    }
  }, "\u0421\u043A\u0440\u044B\u0442\u044C")), /*#__PURE__*/React.createElement("div", {
    className: "sg-bar"
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      width: done / items.length * 100 + "%"
    }
  })), /*#__PURE__*/React.createElement("ol", {
    className: "sg-list"
  }, items.map((it, i) => /*#__PURE__*/React.createElement("li", {
    key: i,
    className: it[0] ? "done" : ""
  }, /*#__PURE__*/React.createElement("span", {
    className: "sg-n"
  }, it[0] ? /*#__PURE__*/React.createElement(Icon, {
    n: "check",
    s: 14
  }) : i + 1), /*#__PURE__*/React.createElement("span", {
    className: "sg-t"
  }, it[1]), !it[0] && /*#__PURE__*/React.createElement("button", {
    className: "btn sm",
    onClick: it[3]
  }, it[2])))));
}
/* ===== 3D-фон: извилистая дорога в закат / рассвет ===== */
function roadTexture(kind) {
  const W = 512,
    H = 1024,
    c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const x = c.getContext("2d");
  const R = Math.random,
    dots = (cols, n, s, a) => {
      for (let i = 0; i < n; i++) {
        x.fillStyle = cols[i % cols.length];
        x.globalAlpha = (a || 0.3) + R() * 0.45;
        const r = R() * s + 0.6;
        x.fillRect(R() * W, R() * H, r, r);
      }
      x.globalAlpha = 1;
    };
  if (kind === "asphalt") {
    x.fillStyle = "#2f3134";
    x.fillRect(0, 0, W, H);
    dots(["#44474b", "#232527", "#55585c", "#1b1c1e", "#3b3e42"], 42000, 2.4, 0.25);
    x.fillStyle = "rgba(15,15,16,.35)";
    [[130, 70], [330, 70]].forEach(b => x.fillRect(b[0] - b[1] / 2, 0, b[1], H));
    for (let i = 0; i < 6; i++) {
      x.fillStyle = "rgba(10,10,12," + (0.15 + R() * 0.2) + ")";
      x.beginPath();
      x.ellipse(110 + R() * 300, R() * H, 10 + R() * 25, 18 + R() * 40, R(), 0, 7);
      x.fill();
    }
    for (let i = 0; i < 3; i++) {
      x.fillStyle = "rgba(20,21,23,.55)";
      x.fillRect(60 + R() * 330, R() * H, 40 + R() * 70, 30 + R() * 60);
    }
    x.strokeStyle = "rgba(12,12,13,.8)";
    x.lineWidth = 1.4;
    for (let i = 0; i < 14; i++) {
      x.beginPath();
      let px = 40 + R() * 430,
        py = R() * H;
      x.moveTo(px, py);
      for (let k = 0; k < 6; k++) {
        px += (R() - 0.5) * 30;
        py += R() * 22;
        x.lineTo(px, py);
      }
      x.stroke();
    }
    const line = (lx, w, y0, y1, col) => {
      x.fillStyle = col;
      x.fillRect(lx, y0, w, y1 - y0);
      x.globalAlpha = 0.6;
      dots(["#2f3134"], 0, 1);
      x.globalAlpha = 1;
    };
    line(16, 12, 0, H, "#e6e2d6");
    line(W - 28, 12, 0, H, "#e6e2d6");
    line(W / 2 - 7, 14, 40, 460, "#f0c020");
    line(W / 2 - 7, 14, 552, 972, "#f0c020");
    for (let i = 0; i < 2500; i++) {
      x.fillStyle = "rgba(47,49,52," + (0.3 + R() * 0.5) + ")";
      const yy = R() * H,
        xx = R() < 0.5 ? 14 + R() * 16 : R() < 0.5 ? W - 30 + R() * 16 : W / 2 - 9 + R() * 18;
      x.fillRect(xx, yy, 1.5, 1.5);
    }
  } else {
    const g = x.createLinearGradient(0, 0, W, 0);
    g.addColorStop(0, "#4c5a28");
    g.addColorStop(0.1, "#6d5a3c");
    g.addColorStop(0.5, "#86704f");
    g.addColorStop(0.9, "#6d5a3c");
    g.addColorStop(1, "#4c5a28");
    x.fillStyle = g;
    x.fillRect(0, 0, W, H);
    dots(["#9a8262", "#5d4a33", "#a88f6c", "#4a3a28", "#7d6a4e"], 26000, 2.6, 0.25);
    [[150, 64], [362, 64]].forEach(b => {
      const rg = x.createLinearGradient(b[0] - b[1] / 2, 0, b[0] + b[1] / 2, 0);
      rg.addColorStop(0, "rgba(50,36,22,0)");
      rg.addColorStop(0.5, "rgba(50,36,22,.55)");
      rg.addColorStop(1, "rgba(50,36,22,0)");
      x.fillStyle = rg;
      x.fillRect(b[0] - b[1] / 2, 0, b[1], H);
      x.strokeStyle = "rgba(35,25,15,.5)";
      x.lineWidth = 2;
      for (let y = 0; y < H; y += 14) {
        x.beginPath();
        x.moveTo(b[0] - 14, y);
        x.lineTo(b[0], y + 6);
        x.lineTo(b[0] + 14, y);
        x.stroke();
      }
    });
    for (let i = 0; i < 1800; i++) {
      const r = 1.5 + R() * 3.5,
        px = 40 + R() * 430,
        py = R() * H;
      x.fillStyle = "rgba(30,22,14,.5)";
      x.beginPath();
      x.ellipse(px + 1, py + 1.5, r, r * 0.7, 0, 0, 7);
      x.fill();
      x.fillStyle = ["#b8a585", "#8c7a60", "#cbbd9f", "#9b8a70"][i % 4];
      x.beginPath();
      x.ellipse(px, py, r, r * 0.7, R(), 0, 7);
      x.fill();
    }
    for (let i = 0; i < 2; i++) {
      const px = 140 + R() * 230,
        py = R() * H,
        rw = 14 + R() * 18,
        rh = 22 + R() * 30;
      x.fillStyle = "rgba(40,30,20,.55)";
      x.beginPath();
      x.ellipse(px, py, rw + 4, rh + 5, 0, 0, 7);
      x.fill();
      const pg = x.createLinearGradient(px, py - rh, px, py + rh);
      pg.addColorStop(0, "#8fa3b8");
      pg.addColorStop(1, "#d79a6a");
      x.fillStyle = pg;
      x.globalAlpha = 0.75;
      x.beginPath();
      x.ellipse(px, py, rw, rh, 0, 0, 7);
      x.fill();
      x.globalAlpha = 1;
    }
    for (let i = 0; i < 900; i++) {
      const left = R() < 0.5,
        sx = left ? R() * 55 : W - R() * 55,
        sy = R() * H;
      x.strokeStyle = ["#5d7a2e", "#6f8c38", "#4a6424", "#879a45"][i % 4];
      x.lineWidth = 1.6;
      x.beginPath();
      x.moveTo(sx, sy);
      x.lineTo(sx + (R() - 0.5) * 6, sy - 6 - R() * 12);
      x.stroke();
    }
    for (let i = 0; i < 140; i++) {
      x.strokeStyle = "#5f7a30";
      x.lineWidth = 1.4;
      const sx = W / 2 - 22 + R() * 44,
        sy = R() * H;
      x.beginPath();
      x.moveTo(sx, sy);
      x.lineTo(sx + (R() - 0.5) * 4, sy - 4 - R() * 7);
      x.stroke();
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}
function treeTex(kind) {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 256;
  const x = c.getContext("2d");
  x.fillStyle = "#3a2a1a";
  x.fillRect(60, 190, 8, 66);
  if (kind === 0) {
    for (let i = 0; i < 7; i++) {
      const y = 20 + i * 26,
        w = 18 + i * 10;
      const g = x.createLinearGradient(64 - w, 0, 64 + w, 0);
      g.addColorStop(0, "#1d2e18");
      g.addColorStop(0.6, "#2c4422");
      g.addColorStop(1, "#56663a");
      x.fillStyle = g;
      x.beginPath();
      x.moveTo(64, y - 10);
      for (let k = 0; k <= 8; k++) {
        const t = k / 8;
        x.lineTo(64 - w * t + (k % 2 ? 3 : -3), y + 30 * t);
      }
      x.lineTo(64 + w, y + 30);
      for (let k = 8; k >= 0; k--) {
        const t = k / 8;
        x.lineTo(64 + w * t + (k % 2 ? -3 : 3), y + 30 * t);
      }
      x.fill();
    }
  } else {
    const blob = (cx, cy, r, col) => {
      x.fillStyle = col;
      x.beginPath();
      for (let a = 0; a < 6.3; a += 0.3) {
        const rr = r * (0.85 + Math.random() * 0.2);
        x.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
      }
      x.fill();
    };
    [[64, 110, 52, "#22361c"], [44, 120, 34, "#2a4222"], [86, 116, 36, "#2e4824"], [70, 84, 36, "#3a5428"], [90, 96, 22, "#5a6e36"]].forEach(b => blob(b[0], b[1], b[2], b[3]));
  }
  const t = new THREE.CanvasTexture(c);
  return t;
}
function softTex(stops, size) {
  const c = document.createElement("canvas");
  c.width = c.height = size || 128;
  const x = c.getContext("2d"),
    s = c.width / 2;
  const g = x.createRadialGradient(s, s, 1, s, s, s);
  stops.forEach(st => g.addColorStop(st[0], st[1]));
  x.fillStyle = g;
  x.fillRect(0, 0, c.width, c.width);
  return new THREE.CanvasTexture(c);
}
function grassTex() {
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 128;
  const x = c.getContext("2d");
  for (let i = 0; i < 14; i++) {
    const bx = 8 + Math.random() * 48,
      lean = (Math.random() - 0.5) * 26,
      hgt = 60 + Math.random() * 64;
    const g = x.createLinearGradient(0, 128, 0, 128 - hgt);
    g.addColorStop(0, "#1e2a14");
    g.addColorStop(0.55, ["#4a6224", "#5a7228", "#3e5620"][i % 3]);
    g.addColorStop(1, "#c9b45a");
    x.fillStyle = g;
    x.beginPath();
    x.moveTo(bx - 2.2, 128);
    x.quadraticCurveTo(bx + lean * 0.3, 128 - hgt * 0.55, bx + lean, 128 - hgt);
    x.quadraticCurveTo(bx + lean * 0.3 + 1.5, 128 - hgt * 0.5, bx + 2.2, 128);
    x.fill();
  }
  return new THREE.CanvasTexture(c);
}
/* пасхалка: свой лесной бигфут (оригинальный рисунок) */
function bigfootTex(wave) {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 256;
  const x = c.getContext("2d");
  const fur = (pts, col) => {
    x.fillStyle = col;
    x.beginPath();
    pts.forEach((p, i) => {
      const jx = (Math.random() - 0.5) * 5,
        jy = (Math.random() - 0.5) * 5;
      i ? x.lineTo(p[0] + jx, p[1] + jy) : x.moveTo(p[0], p[1]);
    });
    x.closePath();
    x.fill();
  };
  const body = "#2a1d16",
    rim = "rgba(255,150,80,.55)";
  fur([[64, 22], [80, 28], [86, 48], [98, 62], [104, 100], [100, 140], [94, 160], [88, 210], [92, 246], [74, 248], [70, 206], [64, 172], [58, 206], [54, 248], [36, 246], [40, 210], [34, 160], [28, 140], [24, 100], [30, 62], [42, 48], [48, 28]], body);
  if (wave) fur([[98, 64], [112, 50], [118, 22], [124, 8], [114, 6], [106, 30], [96, 52]], body);else fur([[100, 66], [112, 100], [114, 140], [106, 150], [100, 112], [96, 80]], body);
  fur([[28, 66], [16, 100], [14, 140], [22, 150], [28, 112], [32, 80]], body);
  x.strokeStyle = rim;
  x.lineWidth = 3;
  x.beginPath();
  x.moveTo(48, 28);
  x.lineTo(42, 48);
  x.lineTo(30, 62);
  x.lineTo(24, 100);
  x.lineTo(28, 140);
  x.lineTo(34, 160);
  x.stroke();
  x.strokeStyle = "rgba(255,180,120,.25)";
  x.lineWidth = 1;
  for (let i = 0; i < 160; i++) {
    const px = 30 + Math.random() * 70,
      py = 30 + Math.random() * 200;
    x.beginPath();
    x.moveTo(px, py);
    x.lineTo(px + (Math.random() - 0.5) * 4, py + 6);
    x.stroke();
  }
  x.fillStyle = "#ffcc55";
  x.shadowColor = "#ffaa33";
  x.shadowBlur = 8;
  x.beginPath();
  x.arc(57, 40, 2.4, 0, 7);
  x.arc(71, 40, 2.4, 0, 7);
  x.fill();
  return new THREE.CanvasTexture(c);
}
function SpaceBG({
  kind
}) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || !window.THREE) return;
    if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const T = THREE;
    let renderer;
    try {
      renderer = new T.WebGLRenderer({
        antialias: true,
        alpha: false,
        powerPreference: "low-power"
      });
    } catch (e) {
      return;
    }
    if (!renderer.getContext()) return;
    const mobile = !(window.matchMedia && window.matchMedia("(hover: hover)").matches);
    renderer.setPixelRatio(mobile ? 0.85 : 1);
    renderer.outputEncoding = T.sRGBEncoding;
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.72;
    el.appendChild(renderer.domElement);
    document.documentElement.classList.add("has-space3d");
    el.className = "space3d sunset";
    const scene = new T.Scene(),
      camera = new T.PerspectiveCamera(52, 1, 0.1, 400);
    const FOG = 0x5a3442;
    scene.fog = new T.Fog(FOG, 25, 175);
    const hemi = new T.HemisphereLight(0x6e5a8a, 0x2a1e18, 0.5),
      sunL = new T.DirectionalLight(0xff9a50, 1.5);
    scene.add(hemi);
    scene.add(sunL);
    scene.add(sunL.target);
    /* небо-купол */
    const sunDir = new T.Vector3(0, 0.075, -1).normalize();
    const skyMat = new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        sunDir: {
          value: sunDir
        },
        top: {
          value: new T.Color(0x070914)
        },
        mid: {
          value: new T.Color(0x2a1d40)
        },
        hor: {
          value: new T.Color(0xd2603a)
        },
        sunC: {
          value: new T.Color(0xffc070)
        }
      },
      vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
      fragmentShader: "uniform vec3 sunDir, top, mid, hor, sunC; varying vec3 vP; void main(){ float h = vP.y; float d = max(dot(normalize(vP), sunDir), 0.0);" + "vec3 c = mix(hor, mid, smoothstep(0.0, 0.18, h)); c = mix(c, top, smoothstep(0.15, 0.6, h)); c = mix(c, hor * 0.35, smoothstep(0.0, -0.08, h));" + "c += sunC * (pow(d, 900.0) * 6.0 + pow(d, 60.0) * 0.6 + pow(d, 8.0) * 0.22) + hor * exp(-abs(h) * 14.0) * pow(d, 3.0) * 0.6; gl_FragColor = vec4(c, 1.0); }"
    });
    const sky = new T.Mesh(new T.SphereGeometry(300, 48, 24), skyMat);
    scene.add(sky);
    const NS = 500,
      sp = new Float32Array(NS * 3);
    for (let i = 0; i < NS; i++) {
      const th = Math.random() * Math.PI * 2,
        ph = 0.18 + Math.random() * 1.3,
        r = 280;
      sp[i * 3] = Math.cos(th) * Math.cos(ph) * r;
      sp[i * 3 + 1] = Math.sin(ph) * r;
      sp[i * 3 + 2] = Math.sin(th) * Math.cos(ph) * r;
    }
    const sGeo = new T.BufferGeometry();
    sGeo.setAttribute("position", new T.BufferAttribute(sp, 3));
    const stars = new T.Points(sGeo, new T.PointsMaterial({
      color: 0xfff4e0,
      size: 1.4,
      sizeAttenuation: false,
      transparent: true,
      opacity: 0.75,
      fog: false,
      depthWrite: false
    }));
    scene.add(stars);
    /* хребты гор с воздушной перспективой */
    const ridges = new T.Group();
    scene.add(ridges);
    const fbm = (x, k) => {
      let v = 0,
        a = 1,
        f = 1;
      for (let o = 0; o < 5; o++) {
        v += a * Math.sin(x * f * 0.013 + k * 7.1 + o * 1.7) * Math.sin(x * f * 0.0071 + o * 2.3 + k);
        a *= 0.5;
        f *= 2.1;
      }
      return v;
    };
    [[150, 3, 7, 0x120d18, 0x3a2030], [175, 4.5, 9, 0x1e1424, 0x5a2a34], [205, 6, 11, 0x33202e, 0x8a3e3a], [240, 7.5, 12, 0x55303a, 0xb85a42]].forEach((r, k) => {
      const N = 180,
        pos = [],
        col = [],
        idx = [],
        cb = new T.Color(r[3]),
        ct = new T.Color(r[4]);
      for (let i = 0; i <= N; i++) {
        const x = -420 + i * 840 / N,
          hh = r[1] + fbm(x, k) * r[2] * 0.5 + Math.abs(fbm(x * 1.7, k + 3)) * r[2] * 0.4;
        pos.push(x, hh, -r[0], x, -6, -r[0]);
        const rim = Math.max(0, 1 - Math.abs(x) / 260);
        const tc = cb.clone().lerp(ct, 0.35 + rim * 0.65);
        col.push(tc.r, tc.g, tc.b, cb.r, cb.g, cb.b);
        if (i < N) {
          const a = i * 2;
          idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
        }
      }
      const g = new T.BufferGeometry();
      g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
      g.setAttribute("color", new T.Float32BufferAttribute(col, 3));
      g.setIndex(idx);
      const m = new T.Mesh(g, new T.MeshBasicMaterial({
        vertexColors: true,
        fog: false,
        side: T.DoubleSide
      }));
      m.renderOrder = -1 - k;
      ridges.add(m);
    });
    const curveX = s => Math.sin(s * 0.011) * 16 + Math.sin(s * 0.029 + 1.3) * 6,
      hillY = s => Math.sin(s * 0.016) * 2.2 + Math.sin(s * 0.041 + 0.7) * 0.8;
    const LEN = 200,
      SEG = 200,
      RW = kind === "asphalt" ? 4.6 : 3.8;
    /* дорога */
    const rPos = new Float32Array((SEG + 1) * 2 * 3),
      rUv = new Float32Array((SEG + 1) * 2 * 2),
      rIdx = [];
    for (let i = 0; i < SEG; i++) {
      const a = i * 2;
      rIdx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    const rGeo = new T.BufferGeometry();
    rGeo.setAttribute("position", new T.BufferAttribute(rPos, 3));
    rGeo.setAttribute("uv", new T.BufferAttribute(rUv, 2));
    rGeo.setIndex(rIdx);
    const roadTex = roadTexture(kind);
    roadTex.encoding = T.sRGBEncoding;
    const road = new T.Mesh(rGeo, new T.MeshStandardMaterial({
      map: roadTex,
      bumpMap: roadTex,
      bumpScale: 0.03,
      roughness: kind === "asphalt" ? 0.78 : 0.95,
      metalness: 0
    }));
    scene.add(road);
    /* местность */
    const NX = 60,
      NZ = 64,
      tPos = new Float32Array((NX + 1) * (NZ + 1) * 3),
      tCol = new Float32Array((NX + 1) * (NZ + 1) * 3),
      tIdx = [];
    for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
      const a = j * (NX + 1) + i,
        b = a + 1,
        c2 = a + NX + 1,
        d = c2 + 1;
      tIdx.push(a, b, c2, b, d, c2);
    }
    const tGeo = new T.BufferGeometry();
    tGeo.setAttribute("position", new T.BufferAttribute(tPos, 3));
    tGeo.setAttribute("color", new T.BufferAttribute(tCol, 3));
    tGeo.setIndex(tIdx);
    scene.add(new T.Mesh(tGeo, new T.MeshLambertMaterial({
      vertexColors: true,
      side: T.DoubleSide
    })));
    const nz = (a, b) => Math.sin(a * 1.7 + b * 0.9) * 0.5 + Math.sin(a * 0.63 - b * 1.31) * 0.35 + Math.sin(a * 2.9 + b * 2.3) * 0.15;
    const cNear = new T.Color(kind === "asphalt" ? 0x34421f : 0x3c4c1e),
      cDry = new T.Color(0x5a5230),
      cFar = new T.Color(0x2a2230),
      cVerge = new T.Color(kind === "asphalt" ? 0x4a4842 : 0x5e4c34),
      ctmp = new T.Color();
    /* деревья, трава, столбики */
    const hash = i => {
      const s = Math.sin(i * 127.1 + 311.7) * 43758.5453;
      return s - Math.floor(s);
    };
    const NT = mobile ? 80 : 140,
      treeMats = [new T.SpriteMaterial({
        map: treeTex(0),
        transparent: true,
        alphaTest: 0.3,
        color: 0x6e5c56
      }), new T.SpriteMaterial({
        map: treeTex(1),
        transparent: true,
        alphaTest: 0.3,
        color: 0x6e5c56
      })];
    const trees = [];
    for (let i = 0; i < NT; i++) {
      const s2 = new T.Sprite(treeMats[i % 3 === 0 ? 1 : 0]);
      scene.add(s2);
      trees.push(s2);
    }
    const NG = mobile ? 900 : 2400,
      grass = new T.InstancedMesh(new T.PlaneGeometry(0.6, 0.5).translate(0, 0.25, 0), new T.MeshLambertMaterial({
        map: grassTex(),
        transparent: true,
        alphaTest: 0.35,
        side: T.DoubleSide,
        color: 0xb89a88
      }), NG);
    scene.add(grass);
    const NP = 40,
      posts = new T.InstancedMesh(kind === "asphalt" ? new T.BoxGeometry(0.1, 0.9, 0.1) : new T.CylinderGeometry(0.06, 0.08, 1, 6), new T.MeshLambertMaterial({
        color: kind === "asphalt" ? 0xd9d6cc : 0x5a4026
      }), NP * 2);
    scene.add(posts);
    const refl = new T.InstancedMesh(new T.BoxGeometry(0.11, 0.12, 0.11), new T.MeshBasicMaterial({
      color: 0xff8a2a
    }), NP * 2);
    if (kind === "asphalt") scene.add(refl);
    /* солнце, блики, облака, пыль */
    const sun = new T.Sprite(new T.SpriteMaterial({
      map: softTex([[0, "rgba(255,252,235,1)"], [0.1, "rgba(255,230,160,1)"], [0.3, "rgba(255,160,70,.45)"], [1, "rgba(255,110,40,0)"]], 256),
      transparent: true,
      depthWrite: false,
      fog: false,
      blending: T.AdditiveBlending
    }));
    sun.scale.set(70, 70, 1);
    scene.add(sun);
    const flareTex = softTex([[0, "rgba(255,200,140,.5)"], [0.6, "rgba(255,160,90,.15)"], [1, "rgba(255,160,90,0)"]], 64);
    const flares = [0.35, 0.6, 0.85].map((k, i) => {
      const f = new T.Sprite(new T.SpriteMaterial({
        map: flareTex,
        transparent: true,
        depthWrite: false,
        depthTest: false,
        fog: false,
        blending: T.AdditiveBlending,
        opacity: 0.5
      }));
      f.userData.k = k;
      f.userData.s = [6, 3, 9][i];
      scene.add(f);
      return f;
    });
    const cloudC = document.createElement("canvas");
    cloudC.width = 256;
    cloudC.height = 128;
    const ccx = cloudC.getContext("2d");
    for (let i = 0; i < 40; i++) {
      const g = ccx.createRadialGradient(0, 0, 0, 0, 0, 1);
      const cx = 30 + Math.random() * 196,
        cy = 50 + Math.random() * 40,
        r = 14 + Math.random() * 30;
      const gg = ccx.createRadialGradient(cx, cy, 1, cx, cy, r);
      gg.addColorStop(0, "rgba(255,255,255,.35)");
      gg.addColorStop(1, "rgba(255,255,255,0)");
      ccx.fillStyle = gg;
      ccx.fillRect(0, 0, 256, 128);
    }
    const cloudTex = new T.CanvasTexture(cloudC);
    const clouds = [];
    for (let i = 0; i < 10; i++) {
      const cs = new T.Sprite(new T.SpriteMaterial({
        map: cloudTex,
        transparent: true,
        depthWrite: false,
        fog: false,
        color: 0xff9a80,
        opacity: 0.55
      }));
      cs.scale.set(70 + hash(i) * 60, 20 + hash(i + 9) * 14, 1);
      cs.userData = {
        x: -200 + i * 45 + hash(i) * 20,
        y: 18 + hash(i + 3) * 26,
        z: -230
      };
      scene.add(cs);
      clouds.push(cs);
    }
    const ND = mobile ? 70 : 140,
      dPos = new Float32Array(ND * 3);
    for (let i = 0; i < ND; i++) {
      dPos[i * 3] = (hash(i) - 0.5) * 20;
      dPos[i * 3 + 1] = hash(i + 50) * 5;
      dPos[i * 3 + 2] = -hash(i + 99) * 40;
    }
    const dGeo = new T.BufferGeometry();
    dGeo.setAttribute("position", new T.BufferAttribute(dPos, 3));
    scene.add(new T.Points(dGeo, new T.PointsMaterial({
      map: softTex([[0, "rgba(255,255,255,1)"], [1, "rgba(255,255,255,0)"]], 32),
      color: 0xffd0a0,
      size: 0.08,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      opacity: 0.75
    })));
    const bfTex = [bigfootTex(false), bigfootTex(true)],
      bf = new T.Sprite(new T.SpriteMaterial({
        map: bfTex[0],
        transparent: true,
        alphaTest: 0.2,
        color: 0xe0c4b4
      }));
    bf.visible = false;
    scene.add(bf);
    let bfNext = 25 + Math.random() * 30,
      bfS = 0,
      bfOn = false;
    window.mhBigfoot = () => {
      bfNext = 0;
    };
    window.mhBigfootState = () => ({
      on: bfOn,
      d: Math.round(bfS - travel),
      next: Math.round(bfNext)
    });
    const dum = new T.Object3D();
    let w = 0,
      h = 0;
    const resize = () => {
      w = window.innerWidth;
      h = window.innerHeight;
      renderer.setSize(w, h, false);
      renderer.domElement.style.width = "100%";
      renderer.domElement.style.height = "100%";
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    resize();
    window.addEventListener("resize", resize);
    let travel = 0,
      lastY = window.scrollY,
      mx = 0,
      my = 0,
      raf = 0,
      last = performance.now(),
      acc = 0,
      bob = 0,
      tsec = 0;
    const pm = e => {
      mx = e.clientX / w - 0.5;
      my = e.clientY / h - 0.5;
    };
    window.addEventListener("pointermove", pm, {
      passive: true
    });
    const toW = (s, lat) => [curveX(s) - curveX(travel) + lat, hillY(s) - hillY(travel), -(s - travel)];
    function groundY(s, lat) {
      const f = Math.min(70, Math.max(0, Math.abs(lat) - RW / 2 - 0.8));
      return hillY(s) - hillY(travel) + f * f * 0.0035 + nz(s * 0.035, lat * 0.06) * Math.min(f, 30) * 0.09 - Math.min(f, 1.2) * 0.1;
    }
    const v3 = new T.Vector3();
    function frame(t) {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.05, (t - last) / 1000);
      last = t;
      acc += dt;
      if (document.hidden || acc < 1 / 30) return;
      const step = acc;
      acc = 0;
      tsec += step;
      const sy = window.scrollY,
        ds = Math.abs(sy - lastY);
      lastY = sy;
      const v = 9 + Math.min(45, ds * 1.3);
      travel += v * step;
      bob += step * (2.2 + v * 0.12);
      for (let i = 0; i <= SEG; i++) {
        const d = i / SEG * LEN,
          s = travel + d,
          cx = curveX(s) - curveX(travel),
          cy = hillY(s) - hillY(travel) + 0.02,
          dx = curveX(s + 1) - curveX(s),
          ox = RW / 2 / Math.hypot(dx, 1);
        rPos.set([cx - ox, cy, -d, cx + ox, cy, -d], i * 6);
        rUv.set([0, s / 4, 1, s / 4], i * 4);
      }
      rGeo.attributes.position.needsUpdate = true;
      rGeo.attributes.uv.needsUpdate = true;
      rGeo.computeVertexNormals();
      rGeo.computeBoundingSphere();
      for (let j = 0; j <= NZ; j++) {
        const d = Math.pow(j / NZ, 1.3) * LEN,
          s = travel + d;
        for (let i = 0; i <= NX; i++) {
          const lat = (i / NX - 0.5) * 2 * (36 + d * 0.55),
            k = (j * (NX + 1) + i) * 3,
            p = toW(s, lat);
          tPos[k] = p[0];
          tPos[k + 1] = groundY(s, lat);
          tPos[k + 2] = p[2];
          const f = Math.max(0, Math.abs(lat) - RW / 2),
            m = Math.min(1, f / 45 + d / LEN * 0.7),
            dry = 0.5 + nz(s * 0.05, lat * 0.11) * 0.5;
          ctmp.copy(f < 1.4 ? cVerge : cNear).lerp(cDry, f < 1.4 ? 0 : dry * 0.45).lerp(cFar, m);
          tCol[k] = ctmp.r;
          tCol[k + 1] = ctmp.g;
          tCol[k + 2] = ctmp.b;
        }
      }
      tGeo.attributes.position.needsUpdate = true;
      tGeo.attributes.color.needsUpdate = true;
      tGeo.computeVertexNormals();
      tGeo.computeBoundingSphere();
      const span = 200;
      for (let i = 0; i < NT; i++) {
        let d = (i * (span / NT) - travel) % span;
        if (d < 0) d += span;
        const s2 = travel + d,
          side = hash(i) < 0.5 ? -1 : 1,
          lat = side * (RW / 2 + 5 + hash(i + 7) * 30),
          sc = 3 + hash(i + 3) * 4;
        const p = toW(s2, lat),
          gy = groundY(s2, lat);
        trees[i].position.set(p[0], gy + sc * 0.95, p[2]);
        trees[i].scale.set(sc * 0.55, sc * 2, 1);
      }
      const gspan = 70;
      for (let i = 0; i < NG; i++) {
        let d = (hash(i) * gspan - travel) % gspan;
        if (d < 0) d += gspan;
        const s2 = travel + d + 1.5,
          side = hash(i + 13) < 0.5 ? -1 : 1,
          lat = side * (RW / 2 + 0.15 + Math.pow(hash(i + 29), 1.6) * 9),
          sc = 0.5 + hash(i + 41) * 0.6;
        const p = toW(s2, lat);
        dum.position.set(p[0], groundY(s2, lat) - 0.05, p[2]);
        dum.rotation.set(0, hash(i) * 3.14, Math.sin(tsec * 1.8 + i * 0.37) * 0.12);
        dum.scale.set(sc, sc * (0.8 + hash(i + 3) * 0.6), sc);
        dum.updateMatrix();
        grass.setMatrixAt(i, dum.matrix);
      }
      grass.instanceMatrix.needsUpdate = true;
      dum.rotation.set(0, 0, 0);
      dum.scale.set(1, 1, 1);
      for (let i = 0; i < NP; i++) {
        let d = (i * 5 - travel) % (NP * 5);
        if (d < 0) d += NP * 5;
        const s2 = travel + d;
        [-1, 1].forEach((sd, k) => {
          const lat = sd * (RW / 2 + 0.5),
            p = toW(s2, lat),
            gy = groundY(s2, lat);
          dum.position.set(p[0], gy + 0.45, p[2]);
          dum.updateMatrix();
          posts.setMatrixAt(i * 2 + k, dum.matrix);
          dum.position.y = gy + 0.78;
          dum.updateMatrix();
          refl.setMatrixAt(i * 2 + k, dum.matrix);
        });
      }
      posts.instanceMatrix.needsUpdate = true;
      refl.instanceMatrix.needsUpdate = true;
      for (let i = 0; i < ND; i++) {
        dPos[i * 3 + 2] += v * step * 0.6;
        dPos[i * 3 + 1] += Math.sin(t * 0.001 + i) * 0.003;
        if (dPos[i * 3 + 2] > 4) {
          dPos[i * 3 + 2] = -40;
          dPos[i * 3] = (hash(i + t) - 0.5) * 20;
        }
      }
      dGeo.attributes.position.needsUpdate = true;
      const ahead = 42,
        ax = curveX(travel + ahead) - curveX(travel),
        ay = hillY(travel + ahead) - hillY(travel);
      const gx = parseFloat(document.documentElement.style.getPropertyValue("--gx")) || 0,
        gy = parseFloat(document.documentElement.style.getPropertyValue("--gy")) || 0;
      const tx = (mx + gx * 0.5) * 1.4,
        ty = 2.3 + Math.sin(bob) * 0.025 - (my + gy * 0.5) * 0.45;
      camera.position.x += (tx - camera.position.x) * 0.05;
      camera.position.y += (ty - camera.position.y) * 0.08;
      camera.position.z = 0;
      camera.lookAt(ax * 0.9 + camera.position.x * 0.2, ay + 1.1, -ahead);
      sky.position.copy(camera.position);
      stars.position.copy(camera.position);
      ridges.position.set(camera.position.x * 0.9, 0, 0);
      sunDir.set(ax * 0.004, 0.075, -1).normalize();
      const sunPos = v3.copy(sunDir).multiplyScalar(250).add(camera.position);
      sun.position.copy(sunPos);
      sunL.position.copy(sunPos);
      sunL.target.position.set(0, 0, -20);
      const sp2 = sunPos.clone().project(camera);
      flares.forEach(f => {
        const k = f.userData.k,
          ndc = new T.Vector3(sp2.x * (1 - 2 * k), sp2.y * (1 - 2 * k), 0.5).unproject(camera);
        f.position.copy(ndc);
        const dd = camera.position.distanceTo(ndc);
        f.scale.setScalar(dd * 0.012 * f.userData.s);
      });
      clouds.forEach((c, i) => {
        c.userData.x += step * (0.8 + hash(i));
        if (c.userData.x > 240) c.userData.x = -240;
        c.position.set(camera.position.x + c.userData.x + ax * 0.3, c.userData.y, c.userData.z);
      });
      stars.material.opacity = 0.6 + Math.sin(tsec * 1.3) * 0.1;
      /* бигфут у правой обочины */
      bfNext -= step;
      if (!bfOn && bfNext <= 0) {
        bfOn = true;
        bfS = travel + 55;
      }
      if (bfOn) {
        const d = bfS - travel;
        if (d < -3) {
          bfOn = false;
          bf.visible = false;
          bfNext = 45 + Math.random() * 40;
        } else {
          const lat = RW / 2 + 3.2,
            p = toW(bfS, lat),
            gyb = groundY(bfS, lat);
          bf.visible = true;
          bf.position.set(p[0], gyb + 1.45, p[2]);
          bf.scale.set(1.5, 3, 1);
          bf.material.map = bfTex[d < 32 && Math.floor(tsec * 2.5) % 2 ? 1 : 0];
        }
      }
      renderer.render(scene, camera);
    }
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", pm);
      scene.traverse(o => {
        if (o.geometry) o.geometry.dispose();
        if (o.material) {
          if (o.material.map) o.material.map.dispose();
          o.material.dispose();
        }
      });
      renderer.dispose();
      document.documentElement.classList.remove("has-space3d");
      if (renderer.domElement.parentNode) renderer.domElement.parentNode.removeChild(renderer.domElement);
    };
  }, [kind]);
  return /*#__PURE__*/React.createElement("div", {
    className: "space3d",
    ref: ref,
    "aria-hidden": "true"
  });
}
/* ===== Иллюстрации к инструкциям ===== */
const FG = {
  ink: "#2a2e33",
  mid: "#6b737b",
  metal: "#cfd4d8",
  metal2: "#aeb5bc",
  brass: "#d4ad58",
  yel: "#E5E7EB",
  red: "#d9452f",
  blue: "#3c7bd9",
  rub: "#3a3e43",
  paper: "#f6f3ec",
  green: "#2f8a4f"
};
function Num({
  x,
  y,
  n
}) {
  return /*#__PURE__*/React.createElement("g", null, /*#__PURE__*/React.createElement("circle", {
    cx: x,
    cy: y,
    r: "9",
    fill: FG.yel,
    stroke: FG.ink,
    strokeWidth: "1.2"
  }), /*#__PURE__*/React.createElement("text", {
    x: x,
    y: y + 4,
    textAnchor: "middle",
    fontSize: "11",
    fontWeight: "700",
    fill: FG.ink
  }, n));
}
function Lead({
  x1,
  y1,
  x2,
  y2
}) {
  return /*#__PURE__*/React.createElement("line", {
    x1: x1,
    y1: y1,
    x2: x2,
    y2: y2,
    stroke: FG.mid,
    strokeWidth: "1",
    strokeDasharray: "3 2"
  });
}
function Txt({
  x,
  y,
  t,
  a,
  s,
  c,
  w
}) {
  return /*#__PURE__*/React.createElement("text", {
    x: x,
    y: y,
    textAnchor: a || "start",
    fontSize: s || 11,
    fontWeight: w || 600,
    fill: c || FG.ink
  }, t);
}
function Arrow({
  x1,
  y1,
  x2,
  y2,
  c
}) {
  const a = Math.atan2(y2 - y1, x2 - x1),
    h = 7;
  return /*#__PURE__*/React.createElement("g", {
    stroke: c || FG.red,
    strokeWidth: "2",
    fill: c || FG.red
  }, /*#__PURE__*/React.createElement("line", {
    x1: x1,
    y1: y1,
    x2: x2,
    y2: y2
  }), /*#__PURE__*/React.createElement("path", {
    d: "M" + x2 + "," + y2 + " L" + (x2 - h * Math.cos(a - 0.4)) + "," + (y2 - h * Math.sin(a - 0.4)) + " L" + (x2 - h * Math.cos(a + 0.4)) + "," + (y2 - h * Math.sin(a + 0.4)) + " Z"
  }));
}
function Screw({
  x,
  y,
  l,
  dir
}) {
  const s = [];
  for (let i = 0; i < 6; i++) s.push(/*#__PURE__*/React.createElement("line", {
    key: i,
    x1: x + (dir || 1) * (8 + i * (l - 10) / 6),
    y1: y - 5,
    x2: x + (dir || 1) * (12 + i * (l - 10) / 6),
    y2: y + 5,
    stroke: FG.mid,
    strokeWidth: "1"
  }));
  return /*#__PURE__*/React.createElement("g", null, /*#__PURE__*/React.createElement("rect", {
    x: dir === -1 ? x - l : x,
    y: y - 5,
    width: l,
    height: "10",
    rx: "2",
    fill: FG.metal,
    stroke: FG.ink
  }), s, /*#__PURE__*/React.createElement("rect", {
    x: dir === -1 ? x - l - 8 : x + l,
    y: y - 8,
    width: "8",
    height: "16",
    rx: "2",
    fill: FG.metal2,
    stroke: FG.ink
  }));
}
const FIGS = {
  carb: {
    title: "Карбюратор в разобранном виде",
    legend: ["Крышка", "Пружина золотника", "Золотник (дроссель)", "Игла с клипсой", "Корпус", "Подсос (обогатитель)", "Распылитель", "Главный жиклёр", "Холостой жиклёр", "Винт качества смеси", "Игольчатый клапан", "Поплавок", "Поплавковая камера", "Упорный винт холостых"],
    svg: () => /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("rect", {
      x: "58",
      y: "14",
      width: "54",
      height: "14",
      rx: "4",
      fill: FG.metal,
      stroke: FG.ink
    }), /*#__PURE__*/React.createElement(Num, {
      x: 40,
      y: 21,
      n: 1
    }), /*#__PURE__*/React.createElement("path", {
      d: "M85,32 l-8,4 l16,4 l-16,4 l16,4 l-16,4 l16,4 l-8,4",
      fill: "none",
      stroke: FG.ink,
      strokeWidth: "1.6"
    }), /*#__PURE__*/React.createElement(Num, {
      x: 40,
      y: 50,
      n: 2
    }), /*#__PURE__*/React.createElement("rect", {
      x: "66",
      y: "68",
      width: "38",
      height: "36",
      rx: "4",
      fill: FG.metal,
      stroke: FG.ink
    }), /*#__PURE__*/React.createElement("path", {
      d: "M66,96 L104,92 L104,104 L66,104 Z",
      fill: FG.metal2
    }), /*#__PURE__*/React.createElement(Num, {
      x: 40,
      y: 86,
      n: 3
    }), /*#__PURE__*/React.createElement("line", {
      x1: "85",
      y1: "104",
      x2: "85",
      y2: "152",
      stroke: FG.ink,
      strokeWidth: "2.4"
    }), [110, 114, 118, 122, 126].map(y => /*#__PURE__*/React.createElement("line", {
      key: y,
      x1: "81",
      y1: y,
      x2: "89",
      y2: y,
      stroke: FG.ink
    })), /*#__PURE__*/React.createElement("rect", {
      x: "79",
      y: "116",
      width: "12",
      height: "4",
      rx: "1",
      fill: FG.red
    }), /*#__PURE__*/React.createElement(Num, {
      x: 40,
      y: 130,
      n: 4
    }), /*#__PURE__*/React.createElement(Lead, {
      x1: 49,
      y1: 130,
      x2: 80,
      y2: 130
    }), /*#__PURE__*/React.createElement("rect", {
      x: "128",
      y: "72",
      width: "124",
      height: "58",
      rx: "8",
      fill: FG.metal,
      stroke: FG.ink,
      strokeWidth: "1.4"
    }), /*#__PURE__*/React.createElement("circle", {
      cx: "190",
      cy: "101",
      r: "21",
      fill: "#fff",
      stroke: FG.ink
    }), /*#__PURE__*/React.createElement("rect", {
      x: "116",
      y: "89",
      width: "14",
      height: "24",
      rx: "3",
      fill: FG.metal2,
      stroke: FG.ink
    }), /*#__PURE__*/React.createElement("rect", {
      x: "250",
      y: "89",
      width: "14",
      height: "24",
      rx: "3",
      fill: FG.metal2,
      stroke: FG.ink
    }), /*#__PURE__*/React.createElement(Num, {
      x: 190,
      y: 62,
      n: 5
    }), /*#__PURE__*/React.createElement("rect", {
      x: "140",
      y: "50",
      width: "22",
      height: "22",
      rx: "3",
      fill: FG.metal2,
      stroke: FG.ink
    }), /*#__PURE__*/React.createElement("path", {
      d: "M151,50 l0,-12 l18,-6",
      fill: "none",
      stroke: FG.ink,
      strokeWidth: "2"
    }), /*#__PURE__*/React.createElement(Num, {
      x: 130,
      y: 40,
      n: 6
    }), /*#__PURE__*/React.createElement("rect", {
      x: "185",
      y: "140",
      width: "10",
      height: "20",
      rx: "2",
      fill: FG.brass,
      stroke: FG.ink
    }), /*#__PURE__*/React.createElement(Num, {
      x: 176,
      y: 150,
      n: 7
    }), /*#__PURE__*/React.createElement("polygon", {
      points: "184,164 196,164 199,170 196,176 184,176 181,170",
      fill: FG.brass,
      stroke: FG.ink
    }), /*#__PURE__*/React.createElement(Num, {
      x: 210,
      y: 170,
      n: 8
    }), /*#__PURE__*/React.createElement("rect", {
      x: "221",
      y: "138",
      width: "6",
      height: "26",
      rx: "2",
      fill: FG.brass,
      stroke: FG.ink
    }), /*#__PURE__*/React.createElement(Num, {
      x: 240,
      y: 146,
      n: 9
    }), /*#__PURE__*/React.createElement(Screw, {
      x: 268,
      y: 118,
      l: 34
    }), /*#__PURE__*/React.createElement("path", {
      d: "M276,112 l4,12 l4,-12 l4,12 l4,-12",
      fill: "none",
      stroke: FG.mid
    }), /*#__PURE__*/React.createElement(Num, {
      x: 320,
      y: 118,
      n: 10
    }), /*#__PURE__*/React.createElement("path", {
      d: "M156,140 L164,140 L160,158 Z",
      fill: FG.metal2,
      stroke: FG.ink
    }), /*#__PURE__*/React.createElement(Num, {
      x: 140,
      y: 150,
      n: 11
    }), /*#__PURE__*/React.createElement("rect", {
      x: "142",
      y: "180",
      width: "30",
      height: "16",
      rx: "7",
      fill: "#fff",
      stroke: FG.ink
    }), /*#__PURE__*/React.createElement("rect", {
      x: "206",
      y: "180",
      width: "30",
      height: "16",
      rx: "7",
      fill: "#fff",
      stroke: FG.ink
    }), /*#__PURE__*/React.createElement("line", {
      x1: "172",
      y1: "188",
      x2: "206",
      y2: "188",
      stroke: FG.ink,
      strokeWidth: "2"
    }), /*#__PURE__*/React.createElement(Num, {
      x: 256,
      y: 188,
      n: 12
    }), /*#__PURE__*/React.createElement("path", {
      d: "M132,202 L132,222 Q132,226 136,226 L244,226 Q248,226 248,222 L248,202",
      fill: "none",
      stroke: FG.ink,
      strokeWidth: "1.6"
    }), [136, 244].map(x => /*#__PURE__*/React.createElement("circle", {
      key: x,
      cx: x,
      cy: "204",
      r: "3",
      fill: FG.metal2,
      stroke: FG.ink
    })), /*#__PURE__*/React.createElement(Num, {
      x: 268,
      y: 214,
      n: 13
    }), /*#__PURE__*/React.createElement(Screw, {
      x: 268,
      y: 84,
      l: 30
    }), /*#__PURE__*/React.createElement("rect", {
      x: "298",
      y: "76",
      width: "14",
      height: "16",
      rx: "2",
      fill: FG.metal2,
      stroke: FG.ink
    }), /*#__PURE__*/React.createElement(Num, {
      x: 330,
      y: 84,
      n: 14
    }))
  },
  float: {
    title: "Замер уровня поплавка",
    legend: ["Плоскость корпуса (без прокладки)", "Поплавок", "Язычок — его подгибают", "Игольчатый клапан", "Высота H — уровень поплавка"],
    svg: () => /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("rect", {
      x: "60",
      y: "40",
      width: "240",
      height: "40",
      rx: "6",
      fill: FG.metal,
      stroke: FG.ink,
      strokeWidth: "1.4"
    }), /*#__PURE__*/React.createElement(Txt, {
      x: 180,
      y: 30,
      t: "\u043A\u0430\u0440\u0431\u044E\u0440\u0430\u0442\u043E\u0440 \u043F\u0435\u0440\u0435\u0432\u0451\u0440\u043D\u0443\u0442",
      a: "middle",
      c: FG.mid,
      w: 500
    }), /*#__PURE__*/React.createElement(Num, {
      x: 44,
      y: 60,
      n: 1
    }), /*#__PURE__*/React.createElement("line", {
      x1: "60",
      y1: "80",
      x2: "300",
      y2: "80",
      stroke: FG.blue,
      strokeWidth: "2"
    }), /*#__PURE__*/React.createElement("rect", {
      x: "110",
      y: "120",
      width: "50",
      height: "40",
      rx: "12",
      fill: "#fff",
      stroke: FG.ink
    }), /*#__PURE__*/React.createElement("rect", {
      x: "200",
      y: "120",
      width: "50",
      height: "40",
      rx: "12",
      fill: "#fff",
      stroke: FG.ink
    }), /*#__PURE__*/React.createElement("line", {
      x1: "160",
      y1: "140",
      x2: "200",
      y2: "140",
      stroke: FG.ink,
      strokeWidth: "2"
    }), /*#__PURE__*/React.createElement(Num, {
      x: 270,
      y: 140,
      n: 2
    }), /*#__PURE__*/React.createElement("path", {
      d: "M176,140 L176,96 L186,92",
      fill: "none",
      stroke: FG.brass,
      strokeWidth: "3"
    }), /*#__PURE__*/React.createElement(Num, {
      x: 200,
      y: 104,
      n: 3
    }), /*#__PURE__*/React.createElement("path", {
      d: "M182,80 L192,80 L187,92 Z",
      fill: FG.metal2,
      stroke: FG.ink
    }), /*#__PURE__*/React.createElement(Num, {
      x: 215,
      y: 88,
      n: 4
    }), /*#__PURE__*/React.createElement(Lead, {
      x1: 206,
      y1: 88,
      x2: 193,
      y2: 86
    }), /*#__PURE__*/React.createElement("line", {
      x1: "90",
      y1: "80",
      x2: "90",
      y2: "160",
      stroke: FG.red,
      strokeWidth: "2"
    }), /*#__PURE__*/React.createElement("line", {
      x1: "84",
      y1: "160",
      x2: "110",
      y2: "160",
      stroke: FG.red,
      strokeWidth: "1.5",
      strokeDasharray: "3 2"
    }), /*#__PURE__*/React.createElement(Arrow, {
      x1: 90,
      y1: 118,
      x2: 90,
      y2: 82
    }), /*#__PURE__*/React.createElement(Arrow, {
      x1: 90,
      y1: 122,
      x2: 90,
      y2: 158
    }), /*#__PURE__*/React.createElement(Txt, {
      x: 98,
      y: 124,
      t: "H",
      c: FG.red,
      s: 14,
      w: 800
    }), /*#__PURE__*/React.createElement(Num, {
      x: 70,
      y: 190,
      n: 5
    }), /*#__PURE__*/React.createElement(Txt, {
      x: 120,
      y: 186,
      t: "PZ19\u201327: 12\u201314 \u043C\u043C \xB7 PE/PZ30: 13\u201315 \u043C\u043C",
      c: FG.ink,
      s: 10,
      w: 600
    }), /*#__PURE__*/React.createElement(Txt, {
      x: 120,
      y: 200,
      t: "PWK: 7\u20139 \u043C\u043C",
      c: FG.ink,
      s: 10,
      w: 600
    }), /*#__PURE__*/React.createElement(Txt, {
      x: 120,
      y: 216,
      t: "\u042F\u0437\u044B\u0447\u043E\u043A \u0432\u0432\u0435\u0440\u0445 \u2192 \u0443\u0440\u043E\u0432\u0435\u043D\u044C \u043D\u0438\u0436\u0435, \u0431\u0435\u0434\u043D\u0435\u0435",
      c: FG.mid,
      s: 10,
      w: 500
    }))
  },
  needle: {
    title: "Игла: положение клипсы",
    legend: ["Золотник", "Канавки иглы 1–5 (считаем сверху)", "Клипса", "Распылитель", "Клипса выше — игла ниже — беднее", "Клипса ниже — игла выше — богаче"],
    svg: () => /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("rect", {
      x: "140",
      y: "20",
      width: "80",
      height: "60",
      rx: "6",
      fill: FG.metal,
      stroke: FG.ink
    }), /*#__PURE__*/React.createElement(Num, {
      x: 124,
      y: 36,
      n: 1
    }), /*#__PURE__*/React.createElement("line", {
      x1: "180",
      y1: "44",
      x2: "180",
      y2: "190",
      stroke: FG.ink,
      strokeWidth: "3"
    }), [1, 2, 3, 4, 5].map(i => /*#__PURE__*/React.createElement("g", {
      key: i
    }, /*#__PURE__*/React.createElement("line", {
      x1: "173",
      y1: 46 + i * 8,
      x2: "187",
      y2: 46 + i * 8,
      stroke: FG.ink
    }), /*#__PURE__*/React.createElement(Txt, {
      x: 196,
      y: 50 + i * 8,
      t: String(i),
      s: 9,
      c: FG.mid
    }))), /*#__PURE__*/React.createElement(Num, {
      x: 232,
      y: 60,
      n: 2
    }), /*#__PURE__*/React.createElement("rect", {
      x: "170",
      y: "68",
      width: "20",
      height: "5",
      rx: "1.5",
      fill: FG.red
    }), /*#__PURE__*/React.createElement(Num, {
      x: 150,
      y: 98,
      n: 3
    }), /*#__PURE__*/React.createElement(Lead, {
      x1: 159,
      y1: 95,
      x2: 172,
      y2: 73
    }), /*#__PURE__*/React.createElement("rect", {
      x: "170",
      y: "160",
      width: "20",
      height: "40",
      rx: "3",
      fill: FG.brass,
      stroke: FG.ink
    }), /*#__PURE__*/React.createElement(Num, {
      x: 208,
      y: 180,
      n: 4
    }), /*#__PURE__*/React.createElement(Arrow, {
      x1: 70,
      y1: 90,
      x2: 70,
      y2: 50,
      c: FG.blue
    }), /*#__PURE__*/React.createElement(Txt, {
      x: 40,
      y: 110,
      t: "\u043A\u043B\u0438\u043F\u0441\u0430",
      s: 10
    }), /*#__PURE__*/React.createElement(Txt, {
      x: 40,
      y: 122,
      t: "\u0432\u044B\u0448\u0435 \u2192",
      s: 10
    }), /*#__PURE__*/React.createElement(Txt, {
      x: 40,
      y: 134,
      t: "\u0431\u0435\u0434\u043D\u0435\u0435",
      s: 10,
      c: FG.blue,
      w: 800
    }), /*#__PURE__*/React.createElement(Num, {
      x: 96,
      y: 70,
      n: 5
    }), /*#__PURE__*/React.createElement(Arrow, {
      x1: 300,
      y1: 50,
      x2: 300,
      y2: 90,
      c: FG.red
    }), /*#__PURE__*/React.createElement(Txt, {
      x: 270,
      y: 110,
      t: "\u043A\u043B\u0438\u043F\u0441\u0430",
      s: 10
    }), /*#__PURE__*/React.createElement(Txt, {
      x: 270,
      y: 122,
      t: "\u043D\u0438\u0436\u0435 \u2192",
      s: 10
    }), /*#__PURE__*/React.createElement(Txt, {
      x: 270,
      y: 134,
      t: "\u0431\u043E\u0433\u0430\u0447\u0435",
      s: 10,
      c: FG.red,
      w: 800
    }), /*#__PURE__*/React.createElement(Num, {
      x: 276,
      y: 70,
      n: 6
    }))
  },
  spark: {
    title: "Свеча: зазор и цвет",
    legend: ["Центральный электрод", "Боковой электрод", "Щуп — проходит с лёгким усилием", "Белая — бедная смесь, перегрев", "Светло-коричневая — норма", "Чёрная сухая — богато; мокрая — залило"],
    svg: eng => /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("rect", {
      x: "40",
      y: "30",
      width: "60",
      height: "30",
      fill: FG.metal,
      stroke: FG.ink
    }), /*#__PURE__*/React.createElement("rect", {
      x: "52",
      y: "60",
      width: "36",
      height: "40",
      fill: "#fff",
      stroke: FG.ink
    }), /*#__PURE__*/React.createElement("rect", {
      x: "66",
      y: "100",
      width: "8",
      height: "40",
      fill: FG.metal2,
      stroke: FG.ink
    }), /*#__PURE__*/React.createElement(Num, {
      x: 24,
      y: 120,
      n: 1
    }), /*#__PURE__*/React.createElement(Lead, {
      x1: 33,
      y1: 120,
      x2: 66,
      y2: 125
    }), /*#__PURE__*/React.createElement("path", {
      d: "M100,60 L120,60 L120,150 L80,150",
      fill: "none",
      stroke: FG.ink,
      strokeWidth: "5"
    }), /*#__PURE__*/React.createElement(Num, {
      x: 136,
      y: 110,
      n: 2
    }), /*#__PURE__*/React.createElement("rect", {
      x: "40",
      y: "141",
      width: "70",
      height: "5",
      fill: FG.yel,
      stroke: FG.ink
    }), /*#__PURE__*/React.createElement(Num, {
      x: 24,
      y: 160,
      n: 3
    }), /*#__PURE__*/React.createElement(Lead, {
      x1: 33,
      y1: 158,
      x2: 44,
      y2: 145
    }), /*#__PURE__*/React.createElement(Txt, {
      x: 45,
      y: 185,
      t: "зазор " + (eng && eng.gap || "0.6–0.9 мм"),
      s: 11
    }), [["#efe8dc", 4, "белая"], ["#b98a52", 5, "норма"], ["#2b2b2b", 6, "чёрная"]].map((c, i) => /*#__PURE__*/React.createElement("g", {
      key: i
    }, /*#__PURE__*/React.createElement("circle", {
      cx: 210 + i * 50,
      cy: "90",
      r: "20",
      fill: c[0],
      stroke: FG.ink
    }), /*#__PURE__*/React.createElement("circle", {
      cx: 210 + i * 50,
      cy: "90",
      r: "6",
      fill: FG.metal2,
      stroke: FG.ink
    }), /*#__PURE__*/React.createElement(Txt, {
      x: 210 + i * 50,
      y: 128,
      t: c[2],
      a: "middle",
      s: 10
    }), /*#__PURE__*/React.createElement(Num, {
      x: 210 + i * 50,
      y: 60,
      n: c[1]
    }))))
  },
  valve: {
    title: "Регулировка зазора клапана",
    legend: ["Кулачок распредвала (затылок к коромыслу)", "Коромысло", "Контргайка", "Регулировочный винт", "Щуп между винтом и стержнем клапана", "Клапан с пружиной"],
    svg: () => /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("circle", {
      cx: "90",
      cy: "60",
      r: "28",
      fill: FG.metal,
      stroke: FG.ink
    }), /*#__PURE__*/React.createElement("path", {
      d: "M70,40 Q90,10 110,40",
      fill: FG.metal2,
      stroke: FG.ink
    }), /*#__PURE__*/React.createElement(Num, {
      x: 44,
      y: 40,
      n: 1
    }), /*#__PURE__*/React.createElement("path", {
      d: "M80,92 L240,108 L242,124 L82,108 Z",
      fill: FG.metal2,
      stroke: FG.ink
    }), /*#__PURE__*/React.createElement("circle", {
      cx: "150",
      cy: "108",
      r: "7",
      fill: "#fff",
      stroke: FG.ink
    }), /*#__PURE__*/React.createElement(Num, {
      x: 150,
      y: 140,
      n: 2
    }), /*#__PURE__*/React.createElement("rect", {
      x: "226",
      y: "78",
      width: "22",
      height: "12",
      rx: "2",
      fill: FG.metal,
      stroke: FG.ink
    }), /*#__PURE__*/React.createElement(Num, {
      x: 276,
      y: 78,
      n: 3
    }), /*#__PURE__*/React.createElement(Lead, {
      x1: 267,
      y1: 80,
      x2: 248,
      y2: 84
    }), /*#__PURE__*/React.createElement("rect", {
      x: "232",
      y: "90",
      width: "10",
      height: "44",
      fill: FG.metal,
      stroke: FG.ink
    }), /*#__PURE__*/React.createElement("line", {
      x1: "237",
      y1: "70",
      x2: "237",
      y2: "78",
      stroke: FG.ink,
      strokeWidth: "3"
    }), /*#__PURE__*/React.createElement(Num, {
      x: 276,
      y: 110,
      n: 4
    }), /*#__PURE__*/React.createElement("rect", {
      x: "215",
      y: "135",
      width: "50",
      height: "4",
      fill: FG.yel,
      stroke: FG.ink
    }), /*#__PURE__*/React.createElement(Num, {
      x: 290,
      y: 140,
      n: 5
    }), /*#__PURE__*/React.createElement(Lead, {
      x1: 281,
      y1: 140,
      x2: 265,
      y2: 137
    }), /*#__PURE__*/React.createElement("rect", {
      x: "233",
      y: "140",
      width: "8",
      height: "70",
      fill: FG.metal,
      stroke: FG.ink
    }), /*#__PURE__*/React.createElement("path", {
      d: "M226,150 l22,6 l-22,6 l22,6 l-22,6 l22,6 l-22,6",
      fill: "none",
      stroke: FG.ink
    }), /*#__PURE__*/React.createElement("path", {
      d: "M215,210 L259,210 L245,200 L229,200 Z",
      fill: FG.metal2,
      stroke: FG.ink
    }), /*#__PURE__*/React.createElement(Num, {
      x: 276,
      y: 190,
      n: 6
    }), /*#__PURE__*/React.createElement(Txt, {
      x: 20,
      y: 196,
      t: "\u0422\u043E\u043B\u044C\u043A\u043E \u043D\u0430 \u0445\u043E\u043B\u043E\u0434\u043D\u043E\u043C \u043C\u043E\u0442\u043E\u0440\u0435,",
      s: 10,
      w: 500
    }), /*#__PURE__*/React.createElement(Txt, {
      x: 20,
      y: 210,
      t: "\u043F\u043E\u0440\u0448\u0435\u043D\u044C \u0432 \u0412\u041C\u0422 \u0442\u0430\u043A\u0442\u0430 \u0441\u0436\u0430\u0442\u0438\u044F",
      s: 10,
      w: 500
    }))
  },
  chain: {
    title: "Провис цепи",
    legend: ["Передняя звезда", "Задняя звезда", "Замер провиса посередине — 30–40 мм", "Натяжители: метки слева и справа одинаковые"],
    svg: () => /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("circle", {
      cx: "70",
      cy: "110",
      r: "22",
      fill: FG.metal2,
      stroke: FG.ink,
      strokeDasharray: "4 2"
    }), /*#__PURE__*/React.createElement(Num, {
      x: 70,
      y: 150,
      n: 1
    }), /*#__PURE__*/React.createElement("circle", {
      cx: "290",
      cy: "110",
      r: "44",
      fill: FG.metal2,
      stroke: FG.ink,
      strokeDasharray: "5 2"
    }), /*#__PURE__*/React.createElement("circle", {
      cx: "290",
      cy: "110",
      r: "8",
      fill: "#fff",
      stroke: FG.ink
    }), /*#__PURE__*/React.createElement(Num, {
      x: 290,
      y: 172,
      n: 2
    }), /*#__PURE__*/React.createElement("line", {
      x1: "70",
      y1: "88",
      x2: "290",
      y2: "66",
      stroke: FG.ink,
      strokeWidth: "5",
      strokeDasharray: "5 3"
    }), /*#__PURE__*/React.createElement("path", {
      d: "M70,132 Q180,168 290,154",
      fill: "none",
      stroke: FG.ink,
      strokeWidth: "5",
      strokeDasharray: "5 3"
    }), /*#__PURE__*/React.createElement("line", {
      x1: "180",
      y1: "120",
      x2: "180",
      y2: "190",
      stroke: FG.red,
      strokeWidth: "1.5"
    }), /*#__PURE__*/React.createElement(Arrow, {
      x1: 180,
      y1: 176,
      x2: 180,
      y2: 152
    }), /*#__PURE__*/React.createElement(Arrow, {
      x1: 180,
      y1: 128,
      x2: 180,
      y2: 144
    }), /*#__PURE__*/React.createElement(Txt, {
      x: 188,
      y: 146,
      t: "30\u201340 \u043C\u043C",
      c: FG.red,
      w: 800
    }), /*#__PURE__*/React.createElement(Num, {
      x: 160,
      y: 196,
      n: 3
    }), [0, 1, 2, 3, 4].map(i => /*#__PURE__*/React.createElement("line", {
      key: i,
      x1: 268 + i * 8,
      y1: "196",
      x2: 268 + i * 8,
      y2: i === 2 ? 186 : 190,
      stroke: FG.ink
    })), /*#__PURE__*/React.createElement("rect", {
      x: "284",
      y: "198",
      width: "12",
      height: "6",
      fill: FG.red
    }), /*#__PURE__*/React.createElement(Num, {
      x: 330,
      y: 196,
      n: 4
    }))
  },
  oil: {
    title: "Замена масла",
    legend: ["Заливная пробка / щуп", "Окошко уровня: между MIN и MAX", "Сливная пробка с новой шайбой", "Масляный фильтр (если есть)"],
    svg: () => /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("path", {
      d: "M60,60 Q60,40 90,40 L250,40 Q300,40 300,90 L300,150 Q300,180 260,180 L100,180 Q60,180 60,140 Z",
      fill: FG.metal,
      stroke: FG.ink,
      strokeWidth: "1.4"
    }), /*#__PURE__*/React.createElement("rect", {
      x: "236",
      y: "24",
      width: "20",
      height: "18",
      rx: "3",
      fill: FG.rub
    }), /*#__PURE__*/React.createElement(Arrow, {
      x1: 246,
      y1: 4,
      x2: 246,
      y2: 22,
      c: FG.blue
    }), /*#__PURE__*/React.createElement(Num, {
      x: 276,
      y: 20,
      n: 1
    }), /*#__PURE__*/React.createElement("circle", {
      cx: "200",
      cy: "140",
      r: "16",
      fill: "#cfe3f0",
      stroke: FG.ink
    }), /*#__PURE__*/React.createElement("line", {
      x1: "186",
      y1: "134",
      x2: "214",
      y2: "134",
      stroke: FG.ink
    }), /*#__PURE__*/React.createElement("line", {
      x1: "186",
      y1: "148",
      x2: "214",
      y2: "148",
      stroke: FG.ink
    }), /*#__PURE__*/React.createElement(Txt, {
      x: 220,
      y: 136,
      t: "MAX",
      s: 9
    }), /*#__PURE__*/React.createElement(Txt, {
      x: 220,
      y: 152,
      t: "MIN",
      s: 9
    }), /*#__PURE__*/React.createElement(Num, {
      x: 250,
      y: 146,
      n: 2
    }), /*#__PURE__*/React.createElement("polygon", {
      points: "150,180 166,180 170,188 166,196 150,196 146,188",
      fill: FG.metal2,
      stroke: FG.ink
    }), /*#__PURE__*/React.createElement(Arrow, {
      x1: 158,
      y1: 200,
      x2: 158,
      y2: 224,
      c: FG.ink
    }), /*#__PURE__*/React.createElement(Num, {
      x: 124,
      y: 196,
      n: 3
    }), /*#__PURE__*/React.createElement("circle", {
      cx: "110",
      cy: "110",
      r: "22",
      fill: FG.metal2,
      stroke: FG.ink
    }), [0, 1, 2].map(i => {
      const a = i * 2.09;
      return /*#__PURE__*/React.createElement("circle", {
        key: i,
        cx: 110 + 16 * Math.cos(a),
        cy: 110 + 16 * Math.sin(a),
        r: "3",
        fill: FG.ink
      });
    }), /*#__PURE__*/React.createElement(Num, {
      x: 110,
      y: 78,
      n: 4
    }))
  },
  airfilter: {
    title: "Обслуживание поролонового фильтра",
    legend: ["Промыть в средстве или керосине", "Просушить (не выкручивать!)", "Пропитать специальным маслом", "Отжать лишнее в пакете", "Смазать край консистентной смазкой"],
    svg: () => /*#__PURE__*/React.createElement(React.Fragment, null, [0, 1, 2, 3, 4].map(i => {
      const x = 18 + i * 68;
      return /*#__PURE__*/React.createElement("g", {
        key: i
      }, /*#__PURE__*/React.createElement("rect", {
        x: x,
        y: "50",
        width: "58",
        height: "110",
        rx: "10",
        fill: i === 2 || i === 3 ? "#f7d27a" : "#f4f1e6",
        stroke: FG.ink
      }), /*#__PURE__*/React.createElement(Num, {
        x: x + 29,
        y: 36,
        n: i + 1
      }), i === 0 && /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("path", {
        d: "M" + (x + 10) + ",120 q10,-10 20,0 q10,10 20,0",
        fill: "none",
        stroke: FG.blue,
        strokeWidth: "2"
      }), /*#__PURE__*/React.createElement("path", {
        d: "M" + (x + 10) + ",134 q10,-10 20,0 q10,10 20,0",
        fill: "none",
        stroke: FG.blue,
        strokeWidth: "2"
      })), i === 1 && /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("circle", {
        cx: x + 29,
        cy: "100",
        r: "14",
        fill: "none",
        stroke: FG.yel,
        strokeWidth: "3"
      }), [0, 1, 2, 3, 4, 5].map(k => /*#__PURE__*/React.createElement("line", {
        key: k,
        x1: x + 29 + 18 * Math.cos(k),
        y1: 100 + 18 * Math.sin(k),
        x2: x + 29 + 24 * Math.cos(k),
        y2: 100 + 24 * Math.sin(k),
        stroke: FG.yel,
        strokeWidth: "2"
      }))), i === 2 && /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("rect", {
        x: x + 20,
        y: "60",
        width: "18",
        height: "30",
        rx: "4",
        fill: FG.red
      }), /*#__PURE__*/React.createElement("path", {
        d: "M" + (x + 29) + ",94 l0,14",
        stroke: FG.red,
        strokeWidth: "2"
      }), /*#__PURE__*/React.createElement("circle", {
        cx: x + 29,
        cy: "114",
        r: "3",
        fill: FG.red
      })), i === 3 && /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("path", {
        d: "M" + (x + 10) + ",90 l38,0 M" + (x + 10) + ",120 l38,0",
        stroke: FG.ink,
        strokeWidth: "2"
      }), /*#__PURE__*/React.createElement(Arrow, {
        x1: x + 29,
        y1: 70,
        x2: x + 29,
        y2: 88,
        c: FG.ink
      }), /*#__PURE__*/React.createElement(Arrow, {
        x1: x + 29,
        y1: 142,
        x2: x + 29,
        y2: 122,
        c: FG.ink
      })), i === 4 && /*#__PURE__*/React.createElement("path", {
        d: "M" + (x + 6) + ",56 l46,0",
        stroke: FG.blue,
        strokeWidth: "5",
        strokeLinecap: "round"
      }));
    }))
  },
  bleed: {
    title: "Прокачка тормоза",
    legend: ["Бачок главного цилиндра — не дать опустеть", "Суппорт", "Штуцер прокачки (ключ 8)", "Прозрачная трубка в бутылку", "Порядок: зажал ручку → открыл штуцер → закрыл → отпустил"],
    svg: () => /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("rect", {
      x: "40",
      y: "30",
      width: "70",
      height: "40",
      rx: "6",
      fill: "#cfe3f0",
      stroke: FG.ink
    }), /*#__PURE__*/React.createElement("rect", {
      x: "40",
      y: "30",
      width: "70",
      height: "14",
      rx: "4",
      fill: FG.metal2,
      stroke: FG.ink
    }), /*#__PURE__*/React.createElement("path", {
      d: "M110,56 L170,70",
      stroke: FG.ink,
      strokeWidth: "5"
    }), /*#__PURE__*/React.createElement(Num, {
      x: 24,
      y: 50,
      n: 1
    }), /*#__PURE__*/React.createElement("path", {
      d: "M75,70 C 75,120 140,130 170,160",
      fill: "none",
      stroke: FG.rub,
      strokeWidth: "4"
    }), /*#__PURE__*/React.createElement("rect", {
      x: "160",
      y: "140",
      width: "70",
      height: "56",
      rx: "8",
      fill: FG.metal,
      stroke: FG.ink
    }), /*#__PURE__*/React.createElement("circle", {
      cx: "195",
      cy: "168",
      r: "14",
      fill: FG.metal2,
      stroke: FG.ink
    }), /*#__PURE__*/React.createElement(Num, {
      x: 152,
      y: 208,
      n: 2
    }), /*#__PURE__*/React.createElement("rect", {
      x: "222",
      y: "132",
      width: "10",
      height: "16",
      fill: FG.brass,
      stroke: FG.ink
    }), /*#__PURE__*/React.createElement(Num, {
      x: 246,
      y: 126,
      n: 3
    }), /*#__PURE__*/React.createElement("path", {
      d: "M227,132 C 240,90 280,90 300,130",
      fill: "none",
      stroke: "#9fc4dc",
      strokeWidth: "5"
    }), /*#__PURE__*/React.createElement("rect", {
      x: "286",
      y: "130",
      width: "34",
      height: "56",
      rx: "6",
      fill: "#e9f3f9",
      stroke: FG.ink
    }), /*#__PURE__*/React.createElement("rect", {
      x: "288",
      y: "160",
      width: "30",
      height: "24",
      fill: "#f3d27a"
    }), /*#__PURE__*/React.createElement(Num, {
      x: 334,
      y: 140,
      n: 4
    }), /*#__PURE__*/React.createElement(Num, {
      x: 40,
      y: 208,
      n: 5
    }))
  },
  tube: {
    title: "Замена камеры",
    legend: ["Ниппель — выкрутить золотник", "Бортзамок — ослабить", "Монтажки: маленькими шагами", "Борт в ручей обода — так легче снять"],
    svg: () => /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("circle", {
      cx: "180",
      cy: "120",
      r: "90",
      fill: "none",
      stroke: FG.rub,
      strokeWidth: "18"
    }), /*#__PURE__*/React.createElement("circle", {
      cx: "180",
      cy: "120",
      r: "72",
      fill: "none",
      stroke: FG.metal2,
      strokeWidth: "6"
    }), /*#__PURE__*/React.createElement("circle", {
      cx: "180",
      cy: "120",
      r: "12",
      fill: FG.metal,
      stroke: FG.ink
    }), /*#__PURE__*/React.createElement("rect", {
      x: "176",
      y: "40",
      width: "8",
      height: "18",
      fill: FG.brass,
      stroke: FG.ink
    }), /*#__PURE__*/React.createElement(Num, {
      x: 200,
      y: 36,
      n: 1
    }), /*#__PURE__*/React.createElement("rect", {
      x: "172",
      y: "184",
      width: "16",
      height: "14",
      fill: FG.metal,
      stroke: FG.ink
    }), /*#__PURE__*/React.createElement(Num, {
      x: 204,
      y: 196,
      n: 2
    }), /*#__PURE__*/React.createElement("path", {
      d: "M90,90 L40,60",
      stroke: FG.blue,
      strokeWidth: "6",
      strokeLinecap: "round"
    }), /*#__PURE__*/React.createElement("path", {
      d: "M100,70 L60,30",
      stroke: FG.blue,
      strokeWidth: "6",
      strokeLinecap: "round"
    }), /*#__PURE__*/React.createElement(Num, {
      x: 36,
      y: 90,
      n: 3
    }), /*#__PURE__*/React.createElement(Arrow, {
      x1: 270,
      y1: 120,
      x2: 250,
      y2: 120,
      c: FG.red
    }), /*#__PURE__*/React.createElement(Num, {
      x: 290,
      y: 120,
      n: 4
    }))
  },
  sag: {
    title: "Провис подвески (SAG)",
    legend: ["A — колесо в воздухе", "B — мотоцикл стоит сам", "C — райдер в экипировке в стойке", "Свободный A−B: 25–40 мм; рабочий A−C: 95–105 мм"],
    svg: () => /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("circle", {
      cx: "110",
      cy: "150",
      r: "55",
      fill: "none",
      stroke: FG.rub,
      strokeWidth: "12"
    }), /*#__PURE__*/React.createElement("circle", {
      cx: "110",
      cy: "150",
      r: "5",
      fill: FG.ink
    }), /*#__PURE__*/React.createElement("path", {
      d: "M60,60 L230,50",
      stroke: FG.yel,
      strokeWidth: "10",
      strokeLinecap: "round"
    }), /*#__PURE__*/React.createElement("circle", {
      cx: "70",
      cy: "60",
      r: "4",
      fill: FG.red
    }), /*#__PURE__*/React.createElement("line", {
      x1: "110",
      y1: "150",
      x2: "70",
      y2: "60",
      stroke: FG.red,
      strokeWidth: "1.5",
      strokeDasharray: "4 3"
    }), [["A", 60, 1], ["B", 90, 2], ["C", 120, 3]].map((r, i) => /*#__PURE__*/React.createElement("g", {
      key: i
    }, /*#__PURE__*/React.createElement("rect", {
      x: "230",
      y: r[1],
      width: "110",
      height: "24",
      rx: "6",
      fill: "#fff",
      stroke: FG.ink
    }), /*#__PURE__*/React.createElement(Txt, {
      x: 244,
      y: r[1] + 17,
      t: r[0] + (i === 0 ? " — 600 мм" : i === 1 ? " — 570 мм" : " — 500 мм"),
      s: 11
    }), /*#__PURE__*/React.createElement(Num, {
      x: 220,
      y: r[1] + 12,
      n: r[2]
    }))), /*#__PURE__*/React.createElement(Txt, {
      x: 230,
      y: 170,
      t: "A\u2212B = 30 \u043C\u043C",
      s: 10,
      c: FG.mid,
      w: 500
    }), /*#__PURE__*/React.createElement(Txt, {
      x: 230,
      y: 184,
      t: "A\u2212C = 100 \u043C\u043C \u2014 \u043D\u043E\u0440\u043C\u0430",
      s: 10,
      c: FG.mid,
      w: 500
    }), /*#__PURE__*/React.createElement(Num, {
      x: 220,
      y: 200,
      n: 4
    }))
  },
  multimeter: {
    title: "Проверка мультиметром",
    legend: ["Катушка зажигания", "Первичная обмотка: 0.2–1 Ом", "Вторичная (к колпачку): несколько кОм", "Зарядка на 5000 об/мин: 13.5–14.5 В"],
    svg: () => /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("rect", {
      x: "40",
      y: "60",
      width: "90",
      height: "50",
      rx: "8",
      fill: FG.rub
    }), /*#__PURE__*/React.createElement("rect", {
      x: "36",
      y: "74",
      width: "8",
      height: "22",
      fill: FG.metal2
    }), /*#__PURE__*/React.createElement("path", {
      d: "M130,85 C 170,85 180,40 220,40",
      fill: "none",
      stroke: FG.ink,
      strokeWidth: "3"
    }), /*#__PURE__*/React.createElement("rect", {
      x: "218",
      y: "30",
      width: "20",
      height: "24",
      rx: "6",
      fill: FG.red
    }), /*#__PURE__*/React.createElement(Num, {
      x: 84,
      y: 44,
      n: 1
    }), /*#__PURE__*/React.createElement("rect", {
      x: "160",
      y: "110",
      width: "110",
      height: "90",
      rx: "10",
      fill: FG.yel,
      stroke: FG.ink
    }), /*#__PURE__*/React.createElement("rect", {
      x: "172",
      y: "122",
      width: "86",
      height: "30",
      rx: "4",
      fill: "#dfe8d8",
      stroke: FG.ink
    }), /*#__PURE__*/React.createElement(Txt, {
      x: 215,
      y: 143,
      t: "0.4 \u03A9",
      a: "middle",
      s: 16,
      w: 800
    }), /*#__PURE__*/React.createElement("path", {
      d: "M180,200 C 150,220 60,200 40,90",
      fill: "none",
      stroke: FG.red,
      strokeWidth: "2"
    }), /*#__PURE__*/React.createElement("path", {
      d: "M250,200 C 280,220 300,100 238,48",
      fill: "none",
      stroke: FG.ink,
      strokeWidth: "2"
    }), /*#__PURE__*/React.createElement(Num, {
      x: 110,
      y: 210,
      n: 2
    }), /*#__PURE__*/React.createElement(Num, {
      x: 300,
      y: 150,
      n: 3
    }), /*#__PURE__*/React.createElement(Num, {
      x: 300,
      y: 200,
      n: 4
    }))
  },
  idle: {
    title: "Винты холостого хода",
    legend: ["Упорный винт (обороты): по часовой — выше", "Винт качества (смесь): ищем максимум ровных оборотов", "Выставить {idle} об/мин на прогретом моторе"],
    svg: () => /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("rect", {
      x: "90",
      y: "60",
      width: "180",
      height: "90",
      rx: "10",
      fill: FG.metal,
      stroke: FG.ink,
      strokeWidth: "1.4"
    }), /*#__PURE__*/React.createElement("circle", {
      cx: "180",
      cy: "105",
      r: "28",
      fill: "#fff",
      stroke: FG.ink
    }), /*#__PURE__*/React.createElement(Screw, {
      x: 270,
      y: 80,
      l: 36
    }), /*#__PURE__*/React.createElement("rect", {
      x: "306",
      y: "70",
      width: "16",
      height: "20",
      rx: "3",
      fill: FG.metal2,
      stroke: FG.ink
    }), /*#__PURE__*/React.createElement("path", {
      d: "M330,64 A12,12 0 1,1 330,96",
      fill: "none",
      stroke: FG.red,
      strokeWidth: "2"
    }), /*#__PURE__*/React.createElement(Num, {
      x: 300,
      y: 50,
      n: 1
    }), /*#__PURE__*/React.createElement(Screw, {
      x: 90,
      y: 132,
      l: 30,
      dir: -1
    }), /*#__PURE__*/React.createElement("path", {
      d: "M44,120 A10,10 0 1,0 44,144",
      fill: "none",
      stroke: FG.blue,
      strokeWidth: "2"
    }), /*#__PURE__*/React.createElement(Num, {
      x: 60,
      y: 168,
      n: 2
    }), /*#__PURE__*/React.createElement(Num, {
      x: 180,
      y: 190,
      n: 3
    }))
  },
  tdc: {
    title: "Метки ВМТ и ГРМ",
    legend: ["Смотровое окно на крышке генератора", "Метка «T» на роторе совпала с риской", "Метки на звезде распредвала — вровень с плоскостью головки", "Коромысла с люфтом — это такт сжатия"],
    svg: () => /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("circle", {
      cx: "100",
      cy: "130",
      r: "70",
      fill: FG.metal,
      stroke: FG.ink,
      strokeWidth: "1.4"
    }), /*#__PURE__*/React.createElement("circle", {
      cx: "100",
      cy: "130",
      r: "24",
      fill: "#fff",
      stroke: FG.ink
    }), /*#__PURE__*/React.createElement(Txt, {
      x: 100,
      y: 76,
      t: "T",
      a: "middle",
      s: 16,
      w: 800,
      c: FG.red
    }), /*#__PURE__*/React.createElement("path", {
      d: "M92,52 L100,62 L108,52",
      fill: FG.ink
    }), /*#__PURE__*/React.createElement(Num, {
      x: 40,
      y: 70,
      n: 1
    }), /*#__PURE__*/React.createElement(Num, {
      x: 150,
      y: 70,
      n: 2
    }), /*#__PURE__*/React.createElement("line", {
      x1: "200",
      y1: "150",
      x2: "340",
      y2: "150",
      stroke: FG.blue,
      strokeWidth: "2",
      strokeDasharray: "5 3"
    }), /*#__PURE__*/React.createElement("circle", {
      cx: "270",
      cy: "100",
      r: "44",
      fill: FG.metal2,
      stroke: FG.ink,
      strokeDasharray: "5 2"
    }), /*#__PURE__*/React.createElement("circle", {
      cx: "270",
      cy: "100",
      r: "8",
      fill: "#fff",
      stroke: FG.ink
    }), /*#__PURE__*/React.createElement("circle", {
      cx: "226",
      cy: "100",
      r: "4",
      fill: FG.red
    }), /*#__PURE__*/React.createElement("circle", {
      cx: "314",
      cy: "100",
      r: "4",
      fill: FG.red
    }), /*#__PURE__*/React.createElement("line", {
      x1: "210",
      y1: "100",
      x2: "330",
      y2: "100",
      stroke: FG.red,
      strokeDasharray: "3 3"
    }), /*#__PURE__*/React.createElement(Num, {
      x: 270,
      y: 170,
      n: 3
    }), /*#__PURE__*/React.createElement(Num, {
      x: 330,
      y: 40,
      n: 4
    }))
  }
};
function GuideFig({
  id,
  eng
}) {
  const F = FIGS[id];
  if (!F) return null;
  return /*#__PURE__*/React.createElement("figure", {
    className: "gfig"
  }, /*#__PURE__*/React.createElement("svg", {
    viewBox: "0 0 360 230",
    role: "img",
    "aria-label": F.title
  }, /*#__PURE__*/React.createElement("rect", {
    width: "360",
    height: "230",
    rx: "10",
    fill: FG.paper
  }), F.svg(eng)), /*#__PURE__*/React.createElement("figcaption", null, /*#__PURE__*/React.createElement("b", null, F.title), /*#__PURE__*/React.createElement("ol", null, F.legend.map((l, i) => /*#__PURE__*/React.createElement("li", {
    key: i
  }, eng ? sub(l, eng) : l)))));
}
/* ===== Иллюстрации к инструкциям, часть 2 ===== */
Object.assign(FIGS, {
  piston: {
    title: "ЦПГ в разобранном виде",
    legend: ["Головка цилиндра и прокладка ГБЦ", "Цилиндр (гильза)", "Прокладка цилиндра", "Поршень: стрелка на днище — к выпуску", "Кольца: 2 компрессионных + маслосъёмное", "Поршневой палец", "Стопорные кольца пальца (всегда новые)", "Шатун (верхняя головка)", "Тряпка в горловине картера"],
    svg: () => /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("rect", {
      x: "40",
      y: "14",
      width: "120",
      height: "26",
      rx: "4",
      fill: FG.metal,
      stroke: FG.ink
    }), /*#__PURE__*/React.createElement("rect", {
      x: "44",
      y: "40",
      width: "112",
      height: "4",
      fill: FG.red,
      opacity: ".7"
    }), /*#__PURE__*/React.createElement(Num, {
      x: 24,
      y: 27,
      n: 1
    }), /*#__PURE__*/React.createElement("rect", {
      x: "54",
      y: "56",
      width: "92",
      height: "74",
      rx: "4",
      fill: FG.metal2,
      stroke: FG.ink
    }), [0, 1, 2, 3, 4, 5].map(i => /*#__PURE__*/React.createElement("rect", {
      key: i,
      x: "44",
      y: 60 + i * 11,
      width: "112",
      height: "5",
      rx: "2",
      fill: FG.metal,
      stroke: FG.ink,
      strokeWidth: ".6"
    })), /*#__PURE__*/React.createElement("rect", {
      x: "74",
      y: "56",
      width: "52",
      height: "74",
      fill: "#fff",
      stroke: FG.ink
    }), /*#__PURE__*/React.createElement(Num, {
      x: 24,
      y: 92,
      n: 2
    }), /*#__PURE__*/React.createElement("rect", {
      x: "50",
      y: "134",
      width: "100",
      height: "4",
      fill: FG.red,
      opacity: ".7"
    }), /*#__PURE__*/React.createElement(Num, {
      x: 24,
      y: 136,
      n: 3
    }), /*#__PURE__*/React.createElement("rect", {
      x: "206",
      y: "40",
      width: "70",
      height: "66",
      rx: "6",
      fill: FG.metal,
      stroke: FG.ink
    }), /*#__PURE__*/React.createElement("path", {
      d: "M232,52 l9,-7 l9,7",
      fill: "none",
      stroke: FG.red,
      strokeWidth: "2.4"
    }), /*#__PURE__*/React.createElement(Txt, {
      x: 241,
      y: 64,
      t: "EX",
      a: "middle",
      s: 9,
      c: FG.red
    }), [74, 80, 88].map((y, i) => /*#__PURE__*/React.createElement("rect", {
      key: i,
      x: "203",
      y: y,
      width: "76",
      height: i === 2 ? 5 : 3,
      fill: FG.ink
    })), /*#__PURE__*/React.createElement(Num, {
      x: 300,
      y: 56,
      n: 4
    }), /*#__PURE__*/React.createElement(Num, {
      x: 300,
      y: 82,
      n: 5
    }), /*#__PURE__*/React.createElement("circle", {
      cx: "241",
      cy: "122",
      r: "9",
      fill: "#fff",
      stroke: FG.ink
    }), /*#__PURE__*/React.createElement("rect", {
      x: "200",
      y: "117",
      width: "82",
      height: "10",
      rx: "5",
      fill: FG.metal2,
      stroke: FG.ink,
      transform: "translate(0 0)"
    }), /*#__PURE__*/React.createElement(Num, {
      x: 300,
      y: 122,
      n: 6
    }), /*#__PURE__*/React.createElement("path", {
      d: "M196,113 a6,6 0 1,0 0.1,0",
      fill: "none",
      stroke: FG.blue,
      strokeWidth: "2"
    }), /*#__PURE__*/React.createElement("path", {
      d: "M286,113 a6,6 0 1,0 0.1,0",
      fill: "none",
      stroke: FG.blue,
      strokeWidth: "2"
    }), /*#__PURE__*/React.createElement(Num, {
      x: 196,
      y: 146,
      n: 7
    }), /*#__PURE__*/React.createElement("path", {
      d: "M228,140 L254,140 L262,210 L220,210 Z",
      fill: FG.metal,
      stroke: FG.ink
    }), /*#__PURE__*/React.createElement("circle", {
      cx: "241",
      cy: "146",
      r: "9",
      fill: "#fff",
      stroke: FG.ink
    }), /*#__PURE__*/React.createElement(Num, {
      x: 290,
      y: 180,
      n: 8
    }), /*#__PURE__*/React.createElement("rect", {
      x: "60",
      y: "170",
      width: "80",
      height: "38",
      rx: "6",
      fill: "#e7e1d2",
      stroke: FG.ink,
      strokeDasharray: "4 3"
    }), /*#__PURE__*/React.createElement("path", {
      d: "M70,188 q15,-10 30,0 t30,0",
      fill: "none",
      stroke: FG.mid,
      strokeWidth: "2"
    }), /*#__PURE__*/React.createElement(Num, {
      x: 44,
      y: 190,
      n: 9
    }))
  },
  rings: {
    title: "Кольца: зазор в замке и разводка",
    legend: ["Кольцо в цилиндре на 10–15 мм от верха", "Щуп в замке — зазор по мануалу", "Маркировка кольца — вверх", "Вид сверху: замки через 120°", "Не над пальцем и не над выпуском"],
    svg: () => /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("rect", {
      x: "30",
      y: "30",
      width: "130",
      height: "150",
      rx: "6",
      fill: "#fff",
      stroke: FG.ink,
      strokeWidth: "1.4"
    }), /*#__PURE__*/React.createElement("line", {
      x1: "30",
      y1: "62",
      x2: "160",
      y2: "62",
      stroke: FG.mid,
      strokeDasharray: "4 3"
    }), /*#__PURE__*/React.createElement("rect", {
      x: "40",
      y: "70",
      width: "110",
      height: "6",
      rx: "3",
      fill: FG.ink
    }), /*#__PURE__*/React.createElement(Num, {
      x: 16,
      y: 74,
      n: 1
    }), /*#__PURE__*/React.createElement("rect", {
      x: "92",
      y: "62",
      width: "6",
      height: "20",
      fill: FG.yel,
      stroke: FG.ink
    }), /*#__PURE__*/React.createElement(Num, {
      x: 110,
      y: 100,
      n: 2
    }), /*#__PURE__*/React.createElement(Txt, {
      x: 60,
      y: 92,
      t: "TOP \u25CF",
      s: 10,
      c: FG.red
    }), /*#__PURE__*/React.createElement(Num, {
      x: 56,
      y: 110,
      n: 3
    }), /*#__PURE__*/React.createElement("circle", {
      cx: "268",
      cy: "104",
      r: "62",
      fill: FG.metal,
      stroke: FG.ink,
      strokeWidth: "1.4"
    }), /*#__PURE__*/React.createElement("circle", {
      cx: "268",
      cy: "104",
      r: "48",
      fill: "none",
      stroke: FG.ink,
      strokeDasharray: "2 3"
    }), /*#__PURE__*/React.createElement("path", {
      d: "M262,40 l12,0",
      stroke: FG.paper,
      strokeWidth: "6"
    }), /*#__PURE__*/React.createElement("path", {
      d: "M318,140 l8,-9",
      stroke: FG.paper,
      strokeWidth: "6"
    }), /*#__PURE__*/React.createElement("path", {
      d: "M216,140 l-8,-9",
      stroke: FG.paper,
      strokeWidth: "6"
    }), /*#__PURE__*/React.createElement(Txt, {
      x: 268,
      y: 30,
      t: "1",
      a: "middle",
      s: 11,
      c: FG.red,
      w: 800
    }), /*#__PURE__*/React.createElement(Txt, {
      x: 334,
      y: 150,
      t: "2",
      a: "middle",
      s: 11,
      c: FG.red,
      w: 800
    }), /*#__PURE__*/React.createElement(Txt, {
      x: 200,
      y: 150,
      t: "3",
      a: "middle",
      s: 11,
      c: FG.red,
      w: 800
    }), /*#__PURE__*/React.createElement(Num, {
      x: 268,
      y: 190,
      n: 4
    }), /*#__PURE__*/React.createElement("line", {
      x1: "200",
      y1: "104",
      x2: "336",
      y2: "104",
      stroke: FG.blue,
      strokeWidth: "2",
      strokeDasharray: "5 3"
    }), /*#__PURE__*/React.createElement(Txt, {
      x: 296,
      y: 118,
      t: "\u043F\u0430\u043B\u0435\u0446",
      s: 9,
      c: FG.blue
    }), /*#__PURE__*/React.createElement(Num, {
      x: 330,
      y: 190,
      n: 5
    }))
  },
  compression: {
    title: "Замер компрессии",
    legend: ["Компрессометр вкручен вместо свечи", "Газ открыт полностью", "Крути стартером 5–8 раз до остановки стрелки", "Мало — капни масла и замерь снова"],
    svg: () => /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("path", {
      d: "M60,200 L60,110 L130,96 L200,110 L200,200 Z",
      fill: FG.metal,
      stroke: FG.ink,
      strokeWidth: "1.4"
    }), [0, 1, 2, 3, 4].map(i => /*#__PURE__*/React.createElement("rect", {
      key: i,
      x: "50",
      y: 120 + i * 16,
      width: "160",
      height: "6",
      rx: "3",
      fill: FG.metal2,
      stroke: FG.ink,
      strokeWidth: ".6"
    })), /*#__PURE__*/React.createElement("rect", {
      x: "124",
      y: "70",
      width: "12",
      height: "30",
      fill: FG.metal2,
      stroke: FG.ink
    }), /*#__PURE__*/React.createElement("path", {
      d: "M130,70 C 130,40 180,30 220,46",
      fill: "none",
      stroke: FG.rub,
      strokeWidth: "5"
    }), /*#__PURE__*/React.createElement("circle", {
      cx: "264",
      cy: "60",
      r: "40",
      fill: "#fff",
      stroke: FG.ink,
      strokeWidth: "2"
    }), [0, 1, 2, 3, 4, 5, 6].map(i => {
      const a = Math.PI * (0.8 + i * 0.233);
      return /*#__PURE__*/React.createElement("line", {
        key: i,
        x1: 264 + 30 * Math.cos(a),
        y1: 60 + 30 * Math.sin(a),
        x2: 264 + 36 * Math.cos(a),
        y2: 60 + 36 * Math.sin(a),
        stroke: FG.ink,
        strokeWidth: "1.5"
      });
    }), /*#__PURE__*/React.createElement("line", {
      x1: "264",
      y1: "60",
      x2: "290",
      y2: "44",
      stroke: FG.red,
      strokeWidth: "3"
    }), /*#__PURE__*/React.createElement("circle", {
      cx: "264",
      cy: "60",
      r: "4",
      fill: FG.ink
    }), /*#__PURE__*/React.createElement(Txt, {
      x: 264,
      y: 92,
      t: "\u0431\u0430\u0440",
      a: "middle",
      s: 9
    }), /*#__PURE__*/React.createElement(Num, {
      x: 320,
      y: 30,
      n: 1
    }), /*#__PURE__*/React.createElement(Arrow, {
      x1: 300,
      y1: 150,
      x2: 340,
      y2: 150,
      c: FG.blue
    }), /*#__PURE__*/React.createElement(Txt, {
      x: 270,
      y: 140,
      t: "\u0433\u0430\u0437 100%",
      s: 10,
      c: FG.blue
    }), /*#__PURE__*/React.createElement(Num, {
      x: 300,
      y: 170,
      n: 2
    }), /*#__PURE__*/React.createElement("path", {
      d: "M30,60 A20,20 0 1,1 30,61",
      fill: "none",
      stroke: FG.yel,
      strokeWidth: "3"
    }), /*#__PURE__*/React.createElement(Num, {
      x: 30,
      y: 100,
      n: 3
    }), /*#__PURE__*/React.createElement(Num, {
      x: 200,
      y: 210,
      n: 4
    }))
  },
  valvelap: {
    title: "Притирка клапана",
    legend: ["Присоска-притир на тарелке клапана", "Паста на фаске тонким слоем", "Вращай туда-обратно, приподнимая", "Поясок 1–1.5 мм ровно по кругу — готово"],
    svg: () => /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("path", {
      d: "M60,150 L300,150 L300,200 L60,200 Z",
      fill: FG.metal,
      stroke: FG.ink
    }), /*#__PURE__*/React.createElement("path", {
      d: "M140,150 L160,170 L200,170 L220,150",
      fill: "#fff",
      stroke: FG.ink
    }), /*#__PURE__*/React.createElement("path", {
      d: "M150,150 L210,150 L200,138 L160,138 Z",
      fill: FG.metal2,
      stroke: FG.ink
    }), /*#__PURE__*/React.createElement("rect", {
      x: "176",
      y: "40",
      width: "8",
      height: "98",
      fill: FG.metal2,
      stroke: FG.ink
    }), /*#__PURE__*/React.createElement("rect", {
      x: "170",
      y: "14",
      width: "20",
      height: "30",
      rx: "4",
      fill: FG.rub
    }), /*#__PURE__*/React.createElement("circle", {
      cx: "180",
      cy: "138",
      r: "0"
    }), /*#__PURE__*/React.createElement(Num, {
      x: 210,
      y: 28,
      n: 1
    }), /*#__PURE__*/React.createElement("path", {
      d: "M150,150 L160,138 M210,150 L200,138",
      stroke: FG.yel,
      strokeWidth: "4"
    }), /*#__PURE__*/React.createElement(Num, {
      x: 240,
      y: 140,
      n: 2
    }), /*#__PURE__*/React.createElement("path", {
      d: "M140,50 A40,14 0 0,0 220,50",
      fill: "none",
      stroke: FG.red,
      strokeWidth: "2"
    }), /*#__PURE__*/React.createElement(Arrow, {
      x1: 214,
      y1: 56,
      x2: 222,
      y2: 48
    }), /*#__PURE__*/React.createElement("path", {
      d: "M220,70 A40,14 0 0,1 140,70",
      fill: "none",
      stroke: FG.red,
      strokeWidth: "2"
    }), /*#__PURE__*/React.createElement(Arrow, {
      x1: 146,
      y1: 64,
      x2: 138,
      y2: 72
    }), /*#__PURE__*/React.createElement(Num, {
      x: 110,
      y: 60,
      n: 3
    }), /*#__PURE__*/React.createElement("ellipse", {
      cx: "300",
      cy: "80",
      rx: "34",
      ry: "34",
      fill: FG.metal2,
      stroke: FG.ink
    }), /*#__PURE__*/React.createElement("ellipse", {
      cx: "300",
      cy: "80",
      rx: "26",
      ry: "26",
      fill: "none",
      stroke: "#9aa0a6",
      strokeWidth: "6"
    }), /*#__PURE__*/React.createElement(Num, {
      x: 300,
      y: 130,
      n: 4
    }))
  },
  starter: {
    title: "Стартер: щётки и коллектор",
    legend: ["Коллектор (ламели) — зачистить", "Щётки: меньше 5–6 мм — заменить", "Пружины щёток", "Метки корпуса — совместить при сборке"],
    svg: () => /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("rect", {
      x: "70",
      y: "60",
      width: "200",
      height: "110",
      rx: "20",
      fill: FG.rub
    }), /*#__PURE__*/React.createElement("rect", {
      x: "70",
      y: "60",
      width: "200",
      height: "16",
      rx: "8",
      fill: "#555b61"
    }), /*#__PURE__*/React.createElement("rect", {
      x: "150",
      y: "90",
      width: "90",
      height: "50",
      fill: FG.copper || "#c27b3c",
      stroke: FG.ink
    }), [0, 1, 2, 3, 4, 5, 6, 7].map(i => /*#__PURE__*/React.createElement("line", {
      key: i,
      x1: 156 + i * 11,
      y1: "90",
      x2: 156 + i * 11,
      y2: "140",
      stroke: FG.ink,
      strokeWidth: "1.2"
    })), /*#__PURE__*/React.createElement(Num, {
      x: 196,
      y: 158,
      n: 1
    }), /*#__PURE__*/React.createElement("rect", {
      x: "180",
      y: "64",
      width: "20",
      height: "26",
      fill: "#2b2b2b",
      stroke: FG.ink
    }), /*#__PURE__*/React.createElement("rect", {
      x: "180",
      y: "140",
      width: "20",
      height: "26",
      fill: "#2b2b2b",
      stroke: FG.ink
    }), /*#__PURE__*/React.createElement(Num, {
      x: 228,
      y: 52,
      n: 2
    }), /*#__PURE__*/React.createElement("path", {
      d: "M190,30 l-8,6 l16,6 l-16,6 l16,6 l-8,6",
      fill: "none",
      stroke: FG.ink,
      strokeWidth: "1.6"
    }), /*#__PURE__*/React.createElement(Num, {
      x: 160,
      y: 36,
      n: 3
    }), /*#__PURE__*/React.createElement("rect", {
      x: "276",
      y: "104",
      width: "40",
      height: "22",
      fill: FG.metal2,
      stroke: FG.ink
    }), /*#__PURE__*/React.createElement("path", {
      d: "M270,96 l0,40",
      stroke: FG.red,
      strokeWidth: "3"
    }), /*#__PURE__*/React.createElement(Num, {
      x: 300,
      y: 150,
      n: 4
    }))
  },
  pads: {
    title: "Суппорт и колодки",
    legend: ["Палец колодок (под заглушкой)", "Колодки: остаток накладки ≥ 1–1.5 мм", "Поршни суппорта — утопить перед установкой", "Бачок: следи за уровнем", "Пружинная пластина — правильной стороной"],
    svg: () => /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("circle", {
      cx: "110",
      cy: "120",
      r: "80",
      fill: FG.metal,
      stroke: FG.ink
    }), /*#__PURE__*/React.createElement("circle", {
      cx: "110",
      cy: "120",
      r: "30",
      fill: "#fff",
      stroke: FG.ink
    }), [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(i => {
      const a = i * 0.628;
      return /*#__PURE__*/React.createElement("circle", {
        key: i,
        cx: 110 + 55 * Math.cos(a),
        cy: 120 + 55 * Math.sin(a),
        r: "4",
        fill: FG.ink
      });
    }), /*#__PURE__*/React.createElement("path", {
      d: "M170,60 L240,40 L270,130 L200,150 Z",
      fill: FG.red,
      stroke: FG.ink
    }), /*#__PURE__*/React.createElement("circle", {
      cx: "226",
      cy: "58",
      r: "6",
      fill: FG.metal,
      stroke: FG.ink
    }), /*#__PURE__*/React.createElement(Num, {
      x: 252,
      y: 34,
      n: 1
    }), /*#__PURE__*/React.createElement("rect", {
      x: "188",
      y: "74",
      width: "12",
      height: "60",
      fill: "#2b2b2b",
      transform: "rotate(-17 194 104)"
    }), /*#__PURE__*/React.createElement("rect", {
      x: "200",
      y: "78",
      width: "6",
      height: "56",
      fill: FG.metal2,
      transform: "rotate(-17 203 106)"
    }), /*#__PURE__*/React.createElement(Num, {
      x: 290,
      y: 100,
      n: 2
    }), /*#__PURE__*/React.createElement("circle", {
      cx: "238",
      cy: "108",
      r: "12",
      fill: FG.metal2,
      stroke: FG.ink
    }), /*#__PURE__*/React.createElement(Num, {
      x: 290,
      y: 140,
      n: 3
    }), /*#__PURE__*/React.createElement("rect", {
      x: "290",
      y: "20",
      width: "44",
      height: "34",
      rx: "5",
      fill: "#cfe3f0",
      stroke: FG.ink
    }), /*#__PURE__*/React.createElement("line", {
      x1: "292",
      y1: "38",
      x2: "332",
      y2: "38",
      stroke: FG.ink
    }), /*#__PURE__*/React.createElement(Txt, {
      x: 300,
      y: 34,
      t: "MAX",
      s: 8
    }), /*#__PURE__*/React.createElement(Num, {
      x: 346,
      y: 70,
      n: 4
    }), /*#__PURE__*/React.createElement("path", {
      d: "M200,150 l30,-8",
      stroke: FG.blue,
      strokeWidth: "3"
    }), /*#__PURE__*/React.createElement(Num, {
      x: 240,
      y: 170,
      n: 5
    }))
  },
  fork: {
    title: "Перо вилки в разрезе",
    legend: ["Пробка пера", "Пружина", "Шток (труба) — без забоин", "Пыльник", "Стопорное кольцо", "Сальник", "Уровень масла от края трубы (без пружины)"],
    svg: () => /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("rect", {
      x: "140",
      y: "10",
      width: "40",
      height: "150",
      rx: "6",
      fill: FG.metal,
      stroke: FG.ink
    }), /*#__PURE__*/React.createElement("rect", {
      x: "146",
      y: "10",
      width: "6",
      height: "150",
      fill: "rgba(255,255,255,.7)"
    }), /*#__PURE__*/React.createElement("rect", {
      x: "138",
      y: "4",
      width: "44",
      height: "12",
      rx: "3",
      fill: FG.metal2,
      stroke: FG.ink
    }), /*#__PURE__*/React.createElement(Num, {
      x: 110,
      y: 10,
      n: 1
    }), /*#__PURE__*/React.createElement("path", {
      d: "M160,24 l-12,6 l24,6 l-24,6 l24,6 l-24,6 l24,6 l-24,6 l24,6 l-12,6",
      fill: "none",
      stroke: FG.ink,
      strokeWidth: "1.6"
    }), /*#__PURE__*/React.createElement(Num, {
      x: 110,
      y: 60,
      n: 2
    }), /*#__PURE__*/React.createElement(Num, {
      x: 210,
      y: 100,
      n: 3
    }), /*#__PURE__*/React.createElement("rect", {
      x: "126",
      y: "160",
      width: "68",
      height: "70",
      rx: "6",
      fill: FG.rub
    }), /*#__PURE__*/React.createElement("rect", {
      x: "128",
      y: "150",
      width: "64",
      height: "12",
      rx: "4",
      fill: "#2b2b2b"
    }), /*#__PURE__*/React.createElement(Num, {
      x: 226,
      y: 156,
      n: 4
    }), /*#__PURE__*/React.createElement("rect", {
      x: "130",
      y: "164",
      width: "60",
      height: "3",
      fill: FG.blue
    }), /*#__PURE__*/React.createElement(Num, {
      x: 226,
      y: 176,
      n: 5
    }), /*#__PURE__*/React.createElement("rect", {
      x: "130",
      y: "168",
      width: "60",
      height: "8",
      fill: FG.red,
      opacity: ".8"
    }), /*#__PURE__*/React.createElement(Num, {
      x: 226,
      y: 196,
      n: 6
    }), /*#__PURE__*/React.createElement("line", {
      x1: "250",
      y1: "10",
      x2: "250",
      y2: "80",
      stroke: FG.red,
      strokeWidth: "1.5"
    }), /*#__PURE__*/React.createElement(Arrow, {
      x1: 250,
      y1: 40,
      x2: 250,
      y2: 12
    }), /*#__PURE__*/React.createElement(Arrow, {
      x1: 250,
      y1: 50,
      x2: 250,
      y2: 78
    }), /*#__PURE__*/React.createElement("line", {
      x1: "186",
      y1: "80",
      x2: "262",
      y2: "80",
      stroke: FG.blue,
      strokeDasharray: "4 3"
    }), /*#__PURE__*/React.createElement(Num, {
      x: 286,
      y: 46,
      n: 7
    }))
  },
  clutch: {
    title: "Пакет сцепления",
    legend: ["Корзина сцепления", "Фрикционные диски (с накладками)", "Стальные диски", "Ступица", "Нажимной диск", "Пружины и болты — затягивать крест-накрест"],
    svg: () => /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("path", {
      d: "M40,40 L80,40 L80,190 L40,190 Z",
      fill: FG.metal2,
      stroke: FG.ink
    }), /*#__PURE__*/React.createElement(Num, {
      x: 60,
      y: 210,
      n: 1
    }), [0, 1, 2, 3, 4, 5, 6, 7].map(i => /*#__PURE__*/React.createElement("rect", {
      key: i,
      x: 92 + i * 18,
      y: "44",
      width: "8",
      height: "142",
      rx: "2",
      fill: i % 2 ? FG.metal : "#c27b3c",
      stroke: FG.ink,
      strokeWidth: ".8"
    })), /*#__PURE__*/React.createElement(Num, {
      x: 100,
      y: 30,
      n: 2
    }), /*#__PURE__*/React.createElement(Num, {
      x: 136,
      y: 30,
      n: 3
    }), /*#__PURE__*/React.createElement("rect", {
      x: "90",
      y: "96",
      width: "150",
      height: "38",
      fill: "rgba(0,0,0,.08)",
      stroke: FG.ink,
      strokeDasharray: "4 3"
    }), /*#__PURE__*/React.createElement(Num, {
      x: 170,
      y: 150,
      n: 4
    }), /*#__PURE__*/React.createElement("rect", {
      x: "248",
      y: "50",
      width: "22",
      height: "130",
      rx: "4",
      fill: FG.metal,
      stroke: FG.ink
    }), /*#__PURE__*/React.createElement(Num, {
      x: 259,
      y: 200,
      n: 5
    }), [70, 115, 160].map(y => /*#__PURE__*/React.createElement("path", {
      key: y,
      d: "M280," + y + " l8,-6 l8,12 l8,-12 l8,12 l8,-12 l8,6",
      fill: "none",
      stroke: FG.ink,
      strokeWidth: "1.6"
    })), /*#__PURE__*/React.createElement(Num, {
      x: 334,
      y: 115,
      n: 6
    }))
  },
  lever: {
    title: "Свободный ход рычага",
    legend: ["Рычаг сцепления: ход 10–15 мм до натяжения троса", "Регулятор на рычаге (мелкая подстройка)", "Регулятор у мотора (крупная)", "Ручка газа: люфт 2–3 мм"],
    svg: () => /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("rect", {
      x: "20",
      y: "90",
      width: "200",
      height: "18",
      rx: "9",
      fill: FG.rub
    }), /*#__PURE__*/React.createElement("rect", {
      x: "200",
      y: "84",
      width: "60",
      height: "30",
      rx: "8",
      fill: FG.metal2,
      stroke: FG.ink
    }), /*#__PURE__*/React.createElement("path", {
      d: "M220,110 L320,170",
      stroke: FG.metal,
      strokeWidth: "10",
      strokeLinecap: "round"
    }), /*#__PURE__*/React.createElement("path", {
      d: "M220,110 L330,150",
      stroke: FG.mid,
      strokeWidth: "4",
      strokeDasharray: "5 4",
      strokeLinecap: "round"
    }), /*#__PURE__*/React.createElement("path", {
      d: "M312,160 A40,40 0 0,0 322,146",
      fill: "none",
      stroke: FG.red,
      strokeWidth: "2.5"
    }), /*#__PURE__*/React.createElement(Txt, {
      x: 262,
      y: 186,
      t: "10\u201315 \u043C\u043C",
      s: 10,
      c: FG.red,
      w: 800
    }), /*#__PURE__*/React.createElement(Num, {
      x: 300,
      y: 200,
      n: 1
    }), /*#__PURE__*/React.createElement("rect", {
      x: "256",
      y: "72",
      width: "14",
      height: "12",
      rx: "2",
      fill: FG.metal,
      stroke: FG.ink
    }), /*#__PURE__*/React.createElement("path", {
      d: "M262,72 C 262,40 200,30 120,40",
      fill: "none",
      stroke: FG.ink,
      strokeWidth: "2.5"
    }), /*#__PURE__*/React.createElement(Num, {
      x: 286,
      y: 64,
      n: 2
    }), /*#__PURE__*/React.createElement("rect", {
      x: "40",
      y: "36",
      width: "30",
      height: "12",
      rx: "3",
      fill: FG.metal,
      stroke: FG.ink
    }), /*#__PURE__*/React.createElement(Num, {
      x: 56,
      y: 22,
      n: 3
    }), /*#__PURE__*/React.createElement("rect", {
      x: "20",
      y: "140",
      width: "80",
      height: "22",
      rx: "10",
      fill: FG.rub
    }), /*#__PURE__*/React.createElement("path", {
      d: "M60,130 A30,14 0 0,1 92,138",
      fill: "none",
      stroke: FG.blue,
      strokeWidth: "2"
    }), /*#__PURE__*/React.createElement(Num, {
      x: 60,
      y: 190,
      n: 4
    }))
  },
  coolant: {
    title: "Система охлаждения",
    legend: ["Крышка радиатора — открывать только на холодном моторе", "Радиатор", "Патрубки и хомуты", "Помпа и её дренажное отверстие", "Бачок: уровень между метками"],
    svg: () => /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("rect", {
      x: "30",
      y: "40",
      width: "90",
      height: "160",
      rx: "8",
      fill: "#2b3036",
      stroke: FG.ink
    }), [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(i => /*#__PURE__*/React.createElement("line", {
      key: i,
      x1: "34",
      y1: 50 + i * 14,
      x2: "116",
      y2: 50 + i * 14,
      stroke: "#4a525b",
      strokeWidth: "3"
    })), /*#__PURE__*/React.createElement(Num, {
      x: 75,
      y: 214,
      n: 2
    }), /*#__PURE__*/React.createElement("circle", {
      cx: "75",
      cy: "34",
      r: "10",
      fill: FG.metal,
      stroke: FG.ink
    }), /*#__PURE__*/React.createElement(Num, {
      x: 44,
      y: 20,
      n: 1
    }), /*#__PURE__*/React.createElement("path", {
      d: "M120,70 C 180,60 200,90 240,90",
      fill: "none",
      stroke: FG.rub,
      strokeWidth: "9"
    }), /*#__PURE__*/React.createElement("path", {
      d: "M120,180 C 180,190 200,160 240,160",
      fill: "none",
      stroke: FG.rub,
      strokeWidth: "9"
    }), /*#__PURE__*/React.createElement(Num, {
      x: 180,
      y: 56,
      n: 3
    }), /*#__PURE__*/React.createElement("rect", {
      x: "236",
      y: "60",
      width: "90",
      height: "120",
      rx: "10",
      fill: FG.metal,
      stroke: FG.ink
    }), /*#__PURE__*/React.createElement("circle", {
      cx: "270",
      cy: "150",
      r: "18",
      fill: FG.metal2,
      stroke: FG.ink
    }), /*#__PURE__*/React.createElement("circle", {
      cx: "270",
      cy: "174",
      r: "3",
      fill: FG.blue
    }), /*#__PURE__*/React.createElement(Num, {
      x: 304,
      y: 150,
      n: 4
    }), /*#__PURE__*/React.createElement("rect", {
      x: "290",
      y: "14",
      width: "40",
      height: "40",
      rx: "6",
      fill: "#e9f3f9",
      stroke: FG.ink
    }), /*#__PURE__*/React.createElement("rect", {
      x: "292",
      y: "32",
      width: "36",
      height: "20",
      fill: "#9fd39f",
      opacity: ".7"
    }), /*#__PURE__*/React.createElement(Num, {
      x: 344,
      y: 60,
      n: 5
    }))
  },
  reed: {
    title: "Лепестковый клапан 2T",
    legend: ["Корпус клапана", "Лепестки (пластик или карбон)", "Ограничители хода", "Щель больше 0.2 мм или трещина — менять"],
    svg: () => /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("path", {
      d: "M90,40 L270,40 L230,190 L130,190 Z",
      fill: FG.metal2,
      stroke: FG.ink,
      strokeWidth: "1.4"
    }), /*#__PURE__*/React.createElement(Num, {
      x: 70,
      y: 40,
      n: 1
    }), /*#__PURE__*/React.createElement("path", {
      d: "M120,60 L240,60 L215,170 L145,170 Z",
      fill: FG.ink,
      opacity: ".75"
    }), /*#__PURE__*/React.createElement("path", {
      d: "M128,68 L232,68 L210,162 L150,162 Z",
      fill: "#3a3f45"
    }), /*#__PURE__*/React.createElement(Num, {
      x: 260,
      y: 120,
      n: 2
    }), /*#__PURE__*/React.createElement("path", {
      d: "M110,56 L250,56",
      stroke: FG.metal,
      strokeWidth: "6"
    }), /*#__PURE__*/React.createElement(Num, {
      x: 290,
      y: 56,
      n: 3
    }), /*#__PURE__*/React.createElement("path", {
      d: "M200,172 L206,150",
      stroke: FG.red,
      strokeWidth: "2"
    }), /*#__PURE__*/React.createElement(Arrow, {
      x1: 260,
      y1: 200,
      x2: 210,
      y2: 170
    }), /*#__PURE__*/React.createElement(Num, {
      x: 290,
      y: 204,
      n: 4
    }))
  }
});
/* ===== Интерактивный двигатель v4 ===== */
function rotP(x, y, a) {
  const r = a * Math.PI / 180,
    cx = 300,
    cy = 300;
  return [cx + (x - cx) * Math.cos(r) - (y - cy) * Math.sin(r), cy + (x - cx) * Math.sin(r) + (y - cy) * Math.cos(r)];
}
function gearPath(cx, cy, r, teeth) {
  let d = "";
  for (let i = 0; i < teeth * 2; i++) {
    const ang = i / (teeth * 2) * Math.PI * 2,
      rr = i % 2 === 0 ? r : r - 4;
    const a1 = ang - Math.PI / (teeth * 2) * 0.6,
      a2 = ang + Math.PI / (teeth * 2) * 0.6;
    d += (i === 0 ? "M" : "L") + (cx + rr * Math.cos(a1)).toFixed(1) + "," + (cy + rr * Math.sin(a1)).toFixed(1) + "L" + (cx + rr * Math.cos(a2)).toFixed(1) + "," + (cy + rr * Math.sin(a2)).toFixed(1);
  }
  return d + "Z";
}
function engAngle(eng) {
  return eng.groups.indexOf("horiz") >= 0 ? -78 : -8;
}
function enginePins(eng) {
  const g = eng.groups,
    has = k => g.indexOf(k) >= 0,
    two = eng.stroke === "2T",
    a = engAngle(eng);
  const inst = eng.installed || [],
    pins = [];
  const put = (id, x, y, r) => {
    const p = r ? rotP(x, y, a) : [x, y];
    pins.push({
      id: id,
      x: p[0],
      y: p[1]
    });
  };
  put("head", 300, two ? 122 : 98, true);
  put("spark", two ? 300 : 248, two ? 76 : 84, true);
  put("carb", two ? 386 : 402, two ? 214 : 128, true);
  put("cyl", 300, 198, true);
  if (!two) put("timing", 344, 206, true);
  put("gen", 215, 318, false);
  /* скутер: вместо сцепления и КПП со звездой — вариатор и редуктор */
  if (has("cvt")) put("cvt", 400, 308, false);else put("clutch", 400, 308, false);
  put("oil", 300, 386, false);
  if (!has("cvt")) put("gearbox", 470, 262, false);
  put("exhaust", 540, 392, false);
  if (has("liquid")) put("cooling", 79, 186, false);else if (inst.indexOf("oilcool") >= 0) put("cooling", 90, 80, false);
  return pins;
}

/* --- поршень, клапаны и такты: отдельный компонент с собственной анимацией --- */
function Internals({
  eng,
  running,
  rpm
}) {
  const two = eng.stroke === "2T",
    a = engAngle(eng),
    dohc = eng.groups.indexOf("dohc") >= 0;
  const [phi, setPhi] = useState(30);
  const reduce = useRef(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  useEffect(() => {
    if (reduce.current && !running) return;
    let raf,
      last = performance.now();
    const revPerSec = !running ? 0.35 : rpm < 2500 ? 0.6 : rpm < 5500 ? 1.2 : 2.2;
    const tick = t => {
      raf = requestAnimationFrame(tick);
      if (document.hidden) {
        last = t;
        return;
      }
      const raw = (t - last) / 1000;
      if (raw < 1 / 24) return;
      last = t;
      const dt = Math.min(0.08, raw);
      setPhi(p => (p + dt * revPerSec * 360) % 720);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [running, rpm]);
  const th = phi % 360 * Math.PI / 180,
    r = 22,
    L = 100;
  const pinY = 300 - (r * Math.cos(th) + Math.sqrt(L * L - Math.pow(r * Math.sin(th), 2)));
  const cpX = 300 + r * Math.sin(th),
    cpY = 300 - r * Math.cos(th);
  const top = pinY - 16;
  let phase, chamber, phases, active;
  let inLift = 0,
    exLift = 0,
    spark = false,
    exOpen = false,
    trOpen = false,
    reedOpen = false;
  if (!two) {
    phases = ["Впуск", "Сжатие", "Рабочий ход", "Выпуск"];
    active = Math.floor(phi / 180);
    const lobeLift = b => {
      let d = (b + phi / 2) % 360 - 180;
      d = (d + 540) % 360 - 180;
      return Math.abs(d) < 90 ? Math.pow(Math.cos(d * Math.PI / 180), 2) * 7 : 0;
    };
    inLift = lobeLift(135);
    exLift = lobeLift(225);
    spark = phi > 352 && phi < 386;
    const k = phi % 180 / 180;
    chamber = active === 0 ? "rgba(96,165,250,.45)" : active === 1 ? "rgba(96,165,250," + (0.45 + k * 0.35) + ")" : active === 2 ? "rgba(255," + Math.round(150 - k * 60) + ",40," + (0.85 - k * 0.55) + ")" : "rgba(160,160,160," + (0.55 - k * 0.3) + ")";
  } else {
    phases = ["Сжатие и впуск в картер", "Рабочий ход и продувка"];
    const d = phi % 360;
    active = d < 180 ? 1 : 0;
    exOpen = top > 188;
    trOpen = top > 196;
    reedOpen = d > 220 || d < 20;
    spark = d > 352 || d < 14;
    chamber = trOpen ? "rgba(96,165,250,.45)" : d < 120 ? "rgba(255,130,40," + (0.8 - d / 200) + ")" : "rgba(96,165,250,.6)";
  }
  const dash = -(phi * 0.6);
  const camRot = phi / 2;
  return /*#__PURE__*/React.createElement("g", {
    className: "internals",
    pointerEvents: "none"
  }, /*#__PURE__*/React.createElement("g", {
    transform: "rotate(" + a + " 300 300)"
  }, /*#__PURE__*/React.createElement("rect", {
    x: "266",
    y: "150",
    width: "68",
    height: "94",
    fill: "rgba(10,12,14,.55)"
  }), /*#__PURE__*/React.createElement("rect", {
    x: "268",
    y: "152",
    width: "64",
    height: Math.max(0, top - 152),
    fill: chamber
  }), spark && /*#__PURE__*/React.createElement("circle", {
    cx: two ? 300 : 290,
    cy: "157",
    r: "11",
    fill: "url(#eg-spark)"
  }), /*#__PURE__*/React.createElement("line", {
    x1: "267",
    y1: "150",
    x2: "267",
    y2: "244",
    stroke: "#AEB6BE",
    strokeWidth: "2"
  }), /*#__PURE__*/React.createElement("line", {
    x1: "333",
    y1: "150",
    x2: "333",
    y2: "244",
    stroke: "#AEB6BE",
    strokeWidth: "2"
  }), two && /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("rect", {
    x: "262",
    y: "188",
    width: "7",
    height: "18",
    fill: exOpen ? "rgba(160,160,160,.8)" : "#15181B"
  }), /*#__PURE__*/React.createElement("rect", {
    x: "331",
    y: "196",
    width: "7",
    height: "14",
    fill: trOpen ? "rgba(96,165,250,.8)" : "#15181B"
  }), /*#__PURE__*/React.createElement("rect", {
    x: "262",
    y: "198",
    width: "5",
    height: "10",
    fill: trOpen ? "rgba(96,165,250,.8)" : "transparent"
  }), reedOpen && /*#__PURE__*/React.createElement("path", {
    d: "M360,230 L336,232",
    stroke: "#60A5FA",
    strokeWidth: "3",
    strokeDasharray: "4 5",
    strokeDashoffset: dash
  }), exOpen && /*#__PURE__*/React.createElement("path", {
    d: "M262,198 L230,206",
    stroke: "#B0B0B0",
    strokeWidth: "4",
    strokeDasharray: "5 5",
    strokeDashoffset: dash
  })), !two && /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("g", {
    transform: "translate(0 " + inLift.toFixed(1) + ")"
  }, /*#__PURE__*/React.createElement("rect", {
    x: "316",
    y: "112",
    width: "4",
    height: "38",
    fill: "#C9CED3"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M309,150 L327,150 L323,155 L313,155 Z",
    fill: "#E1E5E8"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M313,120 l10,3 l-10,3 l10,3 l-10,3 l10,3",
    fill: "none",
    stroke: "#8A9199",
    strokeWidth: "1.5",
    transform: "translate(0 " + (-inLift * 0.4).toFixed(1) + ")"
  })), /*#__PURE__*/React.createElement("g", {
    transform: "translate(0 " + exLift.toFixed(1) + ")"
  }, /*#__PURE__*/React.createElement("rect", {
    x: "280",
    y: "112",
    width: "4",
    height: "38",
    fill: "#C9CED3"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M273,150 L291,150 L287,155 L277,155 Z",
    fill: "#E1E5E8"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M277,120 l10,3 l-10,3 l10,3 l-10,3 l10,3",
    fill: "none",
    stroke: "#8A9199",
    strokeWidth: "1.5",
    transform: "translate(0 " + (-exLift * 0.4).toFixed(1) + ")"
  })), inLift > 0.5 && /*#__PURE__*/React.createElement("path", {
    d: "M356,129 C340,129 330,138 320,150",
    fill: "none",
    stroke: "#60A5FA",
    strokeWidth: "4",
    strokeDasharray: "4 6",
    strokeDashoffset: dash
  }), exLift > 0.5 && /*#__PURE__*/React.createElement("path", {
    d: "M282,150 C270,138 258,131 244,130",
    fill: "none",
    stroke: "#B5B5B5",
    strokeWidth: "4",
    strokeDasharray: "4 6",
    strokeDashoffset: dash
  }), (dohc ? [[276, 84, [225]], [324, 84, [135]]] : [[300, 98, [135, 225]]]).map((c, i) => /*#__PURE__*/React.createElement("g", {
    key: i
  }, c[2].map(b => /*#__PURE__*/React.createElement("path", {
    key: b,
    transform: "rotate(" + (b + camRot).toFixed(1) + " " + c[0] + " " + c[1] + ")",
    d: "M" + (c[0] - 7) + "," + c[1] + " A7,7 0 1,0 " + (c[0] + 7) + "," + c[1] + " Q" + c[0] + "," + (c[1] - 15) + " " + (c[0] - 7) + "," + c[1] + " Z",
    fill: b === 135 ? "#D6A93A" : "#E0B860",
    stroke: "#6E5420",
    opacity: c[2].length > 1 && b === 225 ? 0.85 : 1
  })), /*#__PURE__*/React.createElement("circle", {
    cx: c[0],
    cy: c[1],
    r: "2.2",
    fill: "#6E5420"
  })))), /*#__PURE__*/React.createElement("line", {
    x1: "300",
    y1: pinY,
    x2: cpX,
    y2: cpY,
    stroke: "#9AA3AB",
    strokeWidth: "11",
    strokeLinecap: "round"
  }), /*#__PURE__*/React.createElement("line", {
    x1: "300",
    y1: pinY,
    x2: cpX,
    y2: cpY,
    stroke: "#C9D0D6",
    strokeWidth: "4",
    strokeLinecap: "round"
  }), /*#__PURE__*/React.createElement("rect", {
    x: "270",
    y: top,
    width: "60",
    height: "34",
    rx: "3",
    fill: "url(#eg-alu)",
    stroke: "#4E555C"
  }), /*#__PURE__*/React.createElement("line", {
    x1: "270",
    y1: top + 5,
    x2: "330",
    y2: top + 5,
    stroke: "#4E555C",
    strokeWidth: "1.5"
  }), /*#__PURE__*/React.createElement("line", {
    x1: "270",
    y1: top + 9,
    x2: "330",
    y2: top + 9,
    stroke: "#4E555C",
    strokeWidth: "1.5"
  }), /*#__PURE__*/React.createElement("circle", {
    cx: "300",
    cy: pinY,
    r: "4",
    fill: "#4E555C"
  }), /*#__PURE__*/React.createElement("g", {
    transform: "rotate(" + (phi % 360).toFixed(1) + " 300 300)"
  }, /*#__PURE__*/React.createElement("circle", {
    cx: "300",
    cy: "300",
    r: "30",
    fill: "rgba(40,44,49,.92)",
    stroke: "#8A9199",
    strokeWidth: "2"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M276,306 A26,26 0 0,0 324,306 Z",
    fill: "#5E666E"
  }), /*#__PURE__*/React.createElement("circle", {
    cx: "300",
    cy: "278",
    r: "6",
    fill: "#C9D0D6"
  }), /*#__PURE__*/React.createElement("circle", {
    cx: "300",
    cy: "300",
    r: "5",
    fill: "#8A9199"
  }))), /*#__PURE__*/React.createElement("g", {
    className: "phase-bar",
    transform: "translate(300 58)"
  }, phases.map((p, i) => {
    const w = two ? 190 : 98,
      x = (i - (phases.length - 1) / 2) * (w + 6) - w / 2;
    return /*#__PURE__*/React.createElement("g", {
      key: p
    }, /*#__PURE__*/React.createElement("rect", {
      x: x,
      y: "-14",
      width: w,
      height: "26",
      rx: "13",
      className: i === active ? "ph on" : "ph"
    }), /*#__PURE__*/React.createElement("text", {
      x: x + w / 2,
      y: "4",
      textAnchor: "middle",
      className: i === active ? "ph-t on" : "ph-t"
    }, p));
  })));
}
function Bolt({
  x,
  y,
  r,
  rot
}) {
  const R = r || 3.4,
    pts = [];
  for (let i = 0; i < 6; i++) {
    const a = (i * 60 + (rot || 0)) * Math.PI / 180;
    pts.push((x + R * Math.cos(a)).toFixed(1) + "," + (y + R * Math.sin(a)).toFixed(1));
  }
  return /*#__PURE__*/React.createElement("g", null, /*#__PURE__*/React.createElement("polygon", {
    points: pts.join(" "),
    fill: "url(#eg-bolt)",
    stroke: "#3B4248",
    strokeWidth: ".8"
  }), /*#__PURE__*/React.createElement("circle", {
    cx: x,
    cy: y,
    r: R * 0.42,
    fill: "#4A5158"
  }), /*#__PURE__*/React.createElement("circle", {
    cx: x - R * 0.3,
    cy: y - R * 0.35,
    r: R * 0.22,
    fill: "rgba(255,255,255,.7)"
  }));
}
function WormClamp({
  x,
  y,
  h,
  w
}) {
  return /*#__PURE__*/React.createElement("g", null, /*#__PURE__*/React.createElement("rect", {
    x: x,
    y: y,
    width: w || 5,
    height: h,
    rx: "1.5",
    fill: "url(#eg-steel)",
    stroke: "#4E555C",
    strokeWidth: ".6"
  }), /*#__PURE__*/React.createElement("rect", {
    x: x - 2,
    y: y - 4,
    width: (w || 5) + 4,
    height: "5",
    rx: "1.5",
    fill: "url(#eg-steel)",
    stroke: "#4E555C",
    strokeWidth: ".6"
  }), /*#__PURE__*/React.createElement("line", {
    x1: x + (w || 5) / 2,
    y1: y - 3.5,
    x2: x + (w || 5) / 2,
    y2: y,
    stroke: "#4E555C",
    strokeWidth: ".8"
  }));
}
function Fin({
  x,
  y,
  w,
  h,
  i
}) {
  return /*#__PURE__*/React.createElement("g", null, /*#__PURE__*/React.createElement("rect", {
    x: x,
    y: y + 1.2,
    width: w,
    height: h,
    rx: h / 2,
    fill: "rgba(0,0,0,.45)"
  }), /*#__PURE__*/React.createElement("rect", {
    x: x,
    y: y,
    width: w,
    height: h,
    rx: h / 2,
    fill: "url(#eg-fin)"
  }), /*#__PURE__*/React.createElement("rect", {
    x: x + 3,
    y: y + 0.3,
    width: w - 6,
    height: "1.4",
    rx: ".7",
    fill: "rgba(255,255,255,.32)"
  }), /*#__PURE__*/React.createElement("rect", {
    x: x + w - 10,
    y: y + 1,
    width: "7",
    height: h - 2,
    rx: "1",
    fill: "rgba(255,255,255,.08)"
  }));
}
function EngineSVG({
  eng,
  sel,
  onSel,
  running,
  xray,
  rpm
}) {
  const g = eng.groups,
    has = k => g.indexOf(k) >= 0;
  const horiz = has("horiz"),
    liq = has("liquid"),
    two = eng.stroke === "2T",
    dohc = has("dohc"),
    ohv = has("cg"),
    efi = has("efi");
  const filterCover = has("zs4v") || dohc || has("cb") || has("jp");
  const inst = eng.installed || [];
  const elec = /Электро|электро/.test(eng.start),
    kick = /Кик|кик/.test(eng.start);
  const a = engAngle(eng);
  const hl = id => "pa" + (sel === id ? " on" : "") + (xray && (id === "cyl" || id === "head") ? " ghost" : "");
  const click = id => e => {
    e.stopPropagation();
    onSel(id);
  };
  const pins = enginePins(eng);
  const stub = rotP(two ? 222 : 216, two ? 218 : 146, a);
  const exFill = inst.indexOf("full") >= 0 ? "url(#eg-ti)" : "url(#eg-chrome)";
  const muffFill = inst.indexOf("slip") >= 0 || inst.indexOf("full") >= 0 || inst.indexOf("silencer2t") >= 0 ? "url(#eg-carbon)" : "url(#eg-chrome)";
  const outlet = rotP(232, 174, a),
    headFront = rotP(250, 136, a);
  const carbTop = rotP(two ? 386 : 402, two ? 172 : 82, a),
    carbSide = rotP(two ? 410 : 424, two ? 214 : 132, a),
    carbBowl = rotP(two ? 386 : 402, two ? 266 : 176, a);
  const vcTop = rotP(330, 82, a);
  let pipe;
  if (two) pipe = "M" + stub[0] + "," + stub[1] + " C" + (stub[0] - 50) + "," + (stub[1] + 40) + " 150,330 205,392 C 250,420 330,414 400,404 L 472,396";else if (horiz) pipe = "M" + stub[0] + "," + stub[1] + " C" + (stub[0] - 14) + "," + (stub[1] + 50) + " 205,404 290,406 L 472,398";else pipe = "M" + stub[0] + "," + stub[1] + " C 168,190 158,262 182,330 C 202,388 258,404 330,405 L 472,398";
  const shakeDur = rpm < 2500 ? "0.11s" : rpm < 5500 ? "0.07s" : "0.045s";
  const puffDur = rpm < 2500 ? "1.6s" : rpm < 5500 ? "1.05s" : "0.7s";
  const caseD = "M170,250 C200,232 260,228 300,232 L420,236 C460,240 486,262 488,300 C490,340 470,372 430,380 L230,384 C190,384 158,360 152,320 C148,290 152,262 170,250 Z";
  return /*#__PURE__*/React.createElement("svg", {
    className: "engine-svg" + (running ? " running" : "") + (xray ? " xray" : ""),
    viewBox: "22 30 650 406",
    role: "img",
    "aria-label": "Схема двигателя " + eng.code,
    onClick: () => onSel(null),
    style: {
      "--shake": shakeDur,
      "--puff": puffDur
    }
  }, /*#__PURE__*/React.createElement("defs", null, /*#__PURE__*/React.createElement("linearGradient", {
    id: "eg-alu",
    x1: "0",
    y1: "0",
    x2: ".25",
    y2: "1"
  }, /*#__PURE__*/React.createElement("stop", {
    offset: "0",
    stopColor: "#F7F8F9"
  }), /*#__PURE__*/React.createElement("stop", {
    offset: ".22",
    stopColor: "#DCE0E4"
  }), /*#__PURE__*/React.createElement("stop", {
    offset: ".5",
    stopColor: "#B4BBC2"
  }), /*#__PURE__*/React.createElement("stop", {
    offset: ".78",
    stopColor: "#8D969E"
  }), /*#__PURE__*/React.createElement("stop", {
    offset: "1",
    stopColor: "#6C757D"
  })), /*#__PURE__*/React.createElement("radialGradient", {
    id: "eg-cover",
    cx: ".34",
    cy: ".28",
    r: ".8"
  }, /*#__PURE__*/React.createElement("stop", {
    offset: "0",
    stopColor: "#FFFFFF"
  }), /*#__PURE__*/React.createElement("stop", {
    offset: ".18",
    stopColor: "#E9ECEF"
  }), /*#__PURE__*/React.createElement("stop", {
    offset: ".55",
    stopColor: "#B8BFC6"
  }), /*#__PURE__*/React.createElement("stop", {
    offset: ".85",
    stopColor: "#848D96"
  }), /*#__PURE__*/React.createElement("stop", {
    offset: "1",
    stopColor: "#666F78"
  })), /*#__PURE__*/React.createElement("radialGradient", {
    id: "eg-bolt",
    cx: ".35",
    cy: ".3",
    r: ".8"
  }, /*#__PURE__*/React.createElement("stop", {
    offset: "0",
    stopColor: "#FFFFFF"
  }), /*#__PURE__*/React.createElement("stop", {
    offset: ".5",
    stopColor: "#B9C0C6"
  }), /*#__PURE__*/React.createElement("stop", {
    offset: "1",
    stopColor: "#6B737B"
  })), /*#__PURE__*/React.createElement("linearGradient", {
    id: "eg-steel",
    x1: "0",
    y1: "0",
    x2: "0",
    y2: "1"
  }, /*#__PURE__*/React.createElement("stop", {
    offset: "0",
    stopColor: "#E9EDF0"
  }), /*#__PURE__*/React.createElement("stop", {
    offset: ".5",
    stopColor: "#9EA6AD"
  }), /*#__PURE__*/React.createElement("stop", {
    offset: "1",
    stopColor: "#6B737B"
  })), /*#__PURE__*/React.createElement("linearGradient", {
    id: "eg-fin",
    x1: "0",
    y1: "0",
    x2: "0",
    y2: "1"
  }, /*#__PURE__*/React.createElement("stop", {
    offset: "0",
    stopColor: "#5A6168"
  }), /*#__PURE__*/React.createElement("stop", {
    offset: ".45",
    stopColor: "#353A40"
  }), /*#__PURE__*/React.createElement("stop", {
    offset: "1",
    stopColor: "#1A1D21"
  })), /*#__PURE__*/React.createElement("linearGradient", {
    id: "eg-chrome",
    x1: "0",
    y1: "0",
    x2: "0",
    y2: "1"
  }, /*#__PURE__*/React.createElement("stop", {
    offset: "0",
    stopColor: "#FAFBFC"
  }), /*#__PURE__*/React.createElement("stop", {
    offset: ".3",
    stopColor: "#D3D8DC"
  }), /*#__PURE__*/React.createElement("stop", {
    offset: ".45",
    stopColor: "#8E969D"
  }), /*#__PURE__*/React.createElement("stop", {
    offset: ".55",
    stopColor: "#4F565D"
  }), /*#__PURE__*/React.createElement("stop", {
    offset: ".75",
    stopColor: "#B5BCC2"
  }), /*#__PURE__*/React.createElement("stop", {
    offset: "1",
    stopColor: "#E6E9EC"
  })), /*#__PURE__*/React.createElement("linearGradient", {
    id: "eg-heatpipe",
    gradientUnits: "userSpaceOnUse",
    x1: stub[0],
    y1: stub[1],
    x2: horiz ? stub[0] + 150 : stub[0] - 40,
    y2: horiz ? stub[1] + 40 : stub[1] + 140
  }, /*#__PURE__*/React.createElement("stop", {
    offset: "0",
    stopColor: "#C89A5A"
  }), /*#__PURE__*/React.createElement("stop", {
    offset: ".25",
    stopColor: "#7C5BA6"
  }), /*#__PURE__*/React.createElement("stop", {
    offset: ".5",
    stopColor: "#4C78B5"
  }), /*#__PURE__*/React.createElement("stop", {
    offset: ".8",
    stopColor: "#9AA3AB",
    stopOpacity: "0"
  })), /*#__PURE__*/React.createElement("linearGradient", {
    id: "eg-ti",
    x1: "0",
    y1: "0",
    x2: "1",
    y2: "0"
  }, /*#__PURE__*/React.createElement("stop", {
    offset: "0",
    stopColor: "#D9B36C"
  }), /*#__PURE__*/React.createElement("stop", {
    offset: ".35",
    stopColor: "#8F6BB0"
  }), /*#__PURE__*/React.createElement("stop", {
    offset: ".7",
    stopColor: "#4D7FC4"
  }), /*#__PURE__*/React.createElement("stop", {
    offset: "1",
    stopColor: "#A9B6C9"
  })), /*#__PURE__*/React.createElement("linearGradient", {
    id: "eg-carbon",
    x1: "0",
    y1: "0",
    x2: "0",
    y2: "1"
  }, /*#__PURE__*/React.createElement("stop", {
    offset: "0",
    stopColor: "#50565C"
  }), /*#__PURE__*/React.createElement("stop", {
    offset: ".5",
    stopColor: "#1E2226"
  }), /*#__PURE__*/React.createElement("stop", {
    offset: "1",
    stopColor: "#3A3F45"
  })), /*#__PURE__*/React.createElement("pattern", {
    id: "eg-weave",
    width: "6",
    height: "6",
    patternUnits: "userSpaceOnUse",
    patternTransform: "rotate(45)"
  }, /*#__PURE__*/React.createElement("rect", {
    width: "3",
    height: "6",
    fill: "rgba(255,255,255,.06)"
  })), /*#__PURE__*/React.createElement("linearGradient", {
    id: "eg-brass",
    x1: "0",
    y1: "0",
    x2: ".3",
    y2: "1"
  }, /*#__PURE__*/React.createElement("stop", {
    offset: "0",
    stopColor: "#F8E6AE"
  }), /*#__PURE__*/React.createElement("stop", {
    offset: ".3",
    stopColor: "#DDBB6A"
  }), /*#__PURE__*/React.createElement("stop", {
    offset: ".65",
    stopColor: "#B08A3A"
  }), /*#__PURE__*/React.createElement("stop", {
    offset: "1",
    stopColor: "#7C5F22"
  })), /*#__PURE__*/React.createElement("linearGradient", {
    id: "eg-rubber",
    x1: "0",
    y1: "0",
    x2: "0",
    y2: "1"
  }, /*#__PURE__*/React.createElement("stop", {
    offset: "0",
    stopColor: "#4A5056"
  }), /*#__PURE__*/React.createElement("stop", {
    offset: ".4",
    stopColor: "#2A2E33"
  }), /*#__PURE__*/React.createElement("stop", {
    offset: "1",
    stopColor: "#15181B"
  })), /*#__PURE__*/React.createElement("linearGradient", {
    id: "eg-red",
    x1: "0",
    y1: "0",
    x2: "1",
    y2: "0"
  }, /*#__PURE__*/React.createElement("stop", {
    offset: "0",
    stopColor: "#C2392F"
  }), /*#__PURE__*/React.createElement("stop", {
    offset: ".5",
    stopColor: "#9A2A22"
  }), /*#__PURE__*/React.createElement("stop", {
    offset: "1",
    stopColor: "#6E1B16"
  })), /*#__PURE__*/React.createElement("linearGradient", {
    id: "eg-ceramic",
    x1: "0",
    y1: "0",
    x2: "1",
    y2: "0"
  }, /*#__PURE__*/React.createElement("stop", {
    offset: "0",
    stopColor: "#FFFFFF"
  }), /*#__PURE__*/React.createElement("stop", {
    offset: "1",
    stopColor: "#C9CED3"
  })), /*#__PURE__*/React.createElement("linearGradient", {
    id: "eg-pod",
    x1: "0",
    y1: "0",
    x2: "1",
    y2: "0"
  }, /*#__PURE__*/React.createElement("stop", {
    offset: "0",
    stopColor: "#D8452F"
  }), /*#__PURE__*/React.createElement("stop", {
    offset: "1",
    stopColor: "#8E2318"
  })), /*#__PURE__*/React.createElement("radialGradient", {
    id: "eg-spark"
  }, /*#__PURE__*/React.createElement("stop", {
    offset: "0",
    stopColor: "#FFFFFF"
  }), /*#__PURE__*/React.createElement("stop", {
    offset: ".35",
    stopColor: "#FFFFFF"
  }), /*#__PURE__*/React.createElement("stop", {
    offset: "1",
    stopColor: "rgba(255,140,40,0)"
  })), /*#__PURE__*/React.createElement("radialGradient", {
    id: "eg-smoke"
  }, /*#__PURE__*/React.createElement("stop", {
    offset: "0",
    stopColor: "rgba(200,205,210,.55)"
  }), /*#__PURE__*/React.createElement("stop", {
    offset: "1",
    stopColor: "rgba(200,205,210,0)"
  })), /*#__PURE__*/React.createElement("radialGradient", {
    id: "eg-smoke2t"
  }, /*#__PURE__*/React.createElement("stop", {
    offset: "0",
    stopColor: "rgba(150,180,230,.6)"
  }), /*#__PURE__*/React.createElement("stop", {
    offset: "1",
    stopColor: "rgba(150,180,230,0)"
  })), /*#__PURE__*/React.createElement("radialGradient", {
    id: "eg-ao",
    cx: ".5",
    cy: ".5",
    r: ".5"
  }, /*#__PURE__*/React.createElement("stop", {
    offset: ".6",
    stopColor: "rgba(0,0,0,0)"
  }), /*#__PURE__*/React.createElement("stop", {
    offset: "1",
    stopColor: "rgba(0,0,0,.35)"
  })), /*#__PURE__*/React.createElement("linearGradient", {
    id: "eg-heat",
    x1: "0",
    y1: "0",
    x2: "1",
    y2: "1"
  }, /*#__PURE__*/React.createElement("stop", {
    offset: "0",
    stopColor: "rgba(147,197,253,.85)"
  }), /*#__PURE__*/React.createElement("stop", {
    offset: "1",
    stopColor: "rgba(147,197,253,0)"
  })), /*#__PURE__*/React.createElement("linearGradient", {
    id: "eg-glass",
    x1: "0",
    y1: "0",
    x2: "0",
    y2: "1"
  }, /*#__PURE__*/React.createElement("stop", {
    offset: "0",
    stopColor: "#B8D3E3"
  }), /*#__PURE__*/React.createElement("stop", {
    offset: ".55",
    stopColor: "#6E95AD"
  }), /*#__PURE__*/React.createElement("stop", {
    offset: ".56",
    stopColor: "#C99A3A"
  }), /*#__PURE__*/React.createElement("stop", {
    offset: "1",
    stopColor: "#8A6420"
  })), /*#__PURE__*/React.createElement("pattern", {
    id: "eg-mesh",
    width: "6",
    height: "6",
    patternUnits: "userSpaceOnUse"
  }, /*#__PURE__*/React.createElement("path", {
    d: "M0 0L6 6M6 0L0 6",
    stroke: "rgba(255,255,255,.18)",
    strokeWidth: ".8"
  })), /*#__PURE__*/React.createElement("pattern", {
    id: "eg-cast",
    width: "5",
    height: "5",
    patternUnits: "userSpaceOnUse"
  }, /*#__PURE__*/React.createElement("circle", {
    cx: "1",
    cy: "1",
    r: ".55",
    fill: "rgba(0,0,0,.08)"
  }), /*#__PURE__*/React.createElement("circle", {
    cx: "3.5",
    cy: "3",
    r: ".45",
    fill: "rgba(255,255,255,.13)"
  })), /*#__PURE__*/React.createElement("pattern", {
    id: "eg-brush",
    width: "200",
    height: "3",
    patternUnits: "userSpaceOnUse"
  }, /*#__PURE__*/React.createElement("rect", {
    width: "200",
    height: "1",
    fill: "rgba(255,255,255,.12)"
  }), /*#__PURE__*/React.createElement("rect", {
    y: "1.5",
    width: "200",
    height: ".6",
    fill: "rgba(0,0,0,.05)"
  })), /*#__PURE__*/React.createElement("pattern", {
    id: "eg-knurl",
    width: "3",
    height: "3",
    patternUnits: "userSpaceOnUse"
  }, /*#__PURE__*/React.createElement("path", {
    d: "M0 0L3 3M3 0L0 3",
    stroke: "rgba(0,0,0,.35)",
    strokeWidth: ".6"
  })), /*#__PURE__*/React.createElement("pattern", {
    id: "eg-perf",
    width: "7",
    height: "7",
    patternUnits: "userSpaceOnUse"
  }, /*#__PURE__*/React.createElement("rect", {
    width: "7",
    height: "7",
    fill: "#9BA3AA"
  }), /*#__PURE__*/React.createElement("circle", {
    cx: "3.5",
    cy: "3.5",
    r: "1.6",
    fill: "#2B2F34"
  })), /*#__PURE__*/React.createElement("pattern", {
    id: "eg-radfins",
    width: "4",
    height: "5",
    patternUnits: "userSpaceOnUse"
  }, /*#__PURE__*/React.createElement("rect", {
    width: "4",
    height: "5",
    fill: "#2B3036"
  }), /*#__PURE__*/React.createElement("rect", {
    width: "4",
    height: "1.4",
    fill: "#4A525B"
  })), /*#__PURE__*/React.createElement("filter", {
    id: "eg-soft",
    x: "-50%",
    y: "-50%",
    width: "200%",
    height: "200%"
  }, /*#__PURE__*/React.createElement("feGaussianBlur", {
    stdDeviation: "2.2"
  })), /*#__PURE__*/React.createElement("filter", {
    id: "eg-ds",
    x: "-20%",
    y: "-20%",
    width: "140%",
    height: "150%"
  }, /*#__PURE__*/React.createElement("feDropShadow", {
    dx: "0",
    dy: "3",
    stdDeviation: "3",
    floodColor: "#000",
    floodOpacity: ".45"
  })), /*#__PURE__*/React.createElement("filter", {
    id: "eg-ds2",
    x: "-20%",
    y: "-20%",
    width: "140%",
    height: "150%"
  }, /*#__PURE__*/React.createElement("feDropShadow", {
    dx: "0",
    dy: "1.5",
    stdDeviation: "1.2",
    floodColor: "#000",
    floodOpacity: ".5"
  }))), /*#__PURE__*/React.createElement("g", {
    className: "frame",
    fill: "none",
    stroke: "rgba(255,255,255,.045)",
    strokeWidth: "12",
    strokeLinecap: "round"
  }, /*#__PURE__*/React.createElement("path", {
    d: "M110,20 L192,236"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M540,40 C 530,140 520,220 506,300"
  })), /*#__PURE__*/React.createElement("ellipse", {
    cx: "320",
    cy: "424",
    rx: "250",
    ry: "11",
    fill: "rgba(0,0,0,.45)"
  }), /*#__PURE__*/React.createElement("g", {
    className: "lines",
    fill: "none",
    strokeLinecap: "round"
  }, /*#__PURE__*/React.createElement("path", {
    d: "M" + carbTop[0] + "," + carbTop[1] + " C " + (carbTop[0] + 10) + "," + (carbTop[1] - 30) + " 470,40 500,24",
    stroke: "#111316",
    strokeWidth: "3.4"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M" + (carbTop[0] + 6) + "," + carbTop[1] + " C " + (carbTop[0] + 20) + "," + (carbTop[1] - 26) + " 482,46 516,30",
    stroke: "#111316",
    strokeWidth: "3.4"
  }), !efi && /*#__PURE__*/React.createElement("path", {
    d: "M" + carbSide[0] + "," + carbSide[1] + " C " + (carbSide[0] + 30) + "," + (carbSide[1] - 10) + " 440,70 404,34",
    stroke: "rgba(255,190,120,.55)",
    strokeWidth: "4.5"
  }), !efi && /*#__PURE__*/React.createElement("g", {
    transform: "rotate(-48 435 73)"
  }, /*#__PURE__*/React.createElement("rect", {
    x: "430",
    y: "60",
    width: "11",
    height: "26",
    rx: "5.5",
    fill: "rgba(255,210,150,.3)",
    stroke: "rgba(255,255,255,.45)"
  }), /*#__PURE__*/React.createElement("rect", {
    x: "432",
    y: "64",
    width: "7",
    height: "18",
    rx: "3",
    fill: "url(#eg-mesh)"
  })), efi && /*#__PURE__*/React.createElement("path", {
    d: "M" + (carbSide[0] - 20) + "," + (carbSide[1] - 24) + " C 430,70 420,50 404,34",
    stroke: "#1E2226",
    strokeWidth: "5"
  }), !two && /*#__PURE__*/React.createElement("path", {
    d: "M" + vcTop[0] + "," + vcTop[1] + " C " + (vcTop[0] + 20) + "," + (vcTop[1] - 40) + " 380,40 400,30",
    stroke: "#202428",
    strokeWidth: "5.5"
  }), !efi && /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("path", {
    d: "M" + carbBowl[0] + "," + carbBowl[1] + " L" + (carbBowl[0] - 2) + "," + (carbBowl[1] + 44),
    stroke: "rgba(255,255,255,.28)",
    strokeWidth: "2.2"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M" + (carbBowl[0] + 6) + "," + carbBowl[1] + " L" + (carbBowl[0] + 6) + "," + (carbBowl[1] + 38),
    stroke: "rgba(255,255,255,.18)",
    strokeWidth: "2"
  })), /*#__PURE__*/React.createElement("path", {
    d: "M200,276 C 170,250 150,236 132,200",
    stroke: "#D4B13C",
    strokeWidth: "2.2"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M206,274 C 178,248 158,232 140,196",
    stroke: "#E8E8E8",
    strokeWidth: "2.2"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M212,273 C 186,246 166,228 148,192",
    stroke: "#5BAE6A",
    strokeWidth: "2.2"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M132,200 L120,176",
    stroke: "#1E2226",
    strokeWidth: "7"
  }), /*#__PURE__*/React.createElement("rect", {
    x: "110",
    y: "160",
    width: "18",
    height: "14",
    rx: "2",
    fill: "#2A2E33",
    stroke: "#111"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M330,372 C 300,396 240,400 200,390",
    stroke: "#3C7BD9",
    strokeWidth: "1.8"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M452,250 C 486,234 506,196 548,168",
    stroke: "#111316",
    strokeWidth: "3.4"
  })), /*#__PURE__*/React.createElement("g", {
    className: "body"
  }, liq && /*#__PURE__*/React.createElement("g", {
    className: hl("cooling"),
    onClick: click("cooling"),
    filter: "url(#eg-ds)"
  }, /*#__PURE__*/React.createElement("rect", {
    x: "40",
    y: "110",
    width: "78",
    height: "152",
    rx: "8",
    fill: "url(#eg-radfins)",
    stroke: "#59616A",
    strokeWidth: "2"
  }), /*#__PURE__*/React.createElement("rect", {
    x: "40",
    y: "110",
    width: "78",
    height: "152",
    rx: "8",
    fill: "url(#eg-ao)"
  }), /*#__PURE__*/React.createElement("rect", {
    x: "40",
    y: "110",
    width: "78",
    height: "14",
    rx: "6",
    fill: "url(#eg-alu)"
  }), /*#__PURE__*/React.createElement("rect", {
    x: "40",
    y: "248",
    width: "78",
    height: "14",
    rx: "6",
    fill: "url(#eg-alu)"
  }), /*#__PURE__*/React.createElement("circle", {
    cx: "79",
    cy: "104",
    r: "8",
    fill: "url(#eg-cover)",
    stroke: "#6B737B"
  }), /*#__PURE__*/React.createElement("circle", {
    cx: "79",
    cy: "104",
    r: "8",
    fill: "url(#eg-knurl)"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M" + outlet[0] + "," + outlet[1] + " C 160," + (outlet[1] - 10) + " 140,128 118,130",
    fill: "none",
    stroke: "url(#eg-rubber)",
    strokeWidth: "11",
    strokeLinecap: "round"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M325,372 C 250,392 150,330 118,252",
    fill: "none",
    stroke: "#24282C",
    strokeWidth: "10",
    strokeLinecap: "round"
  }), /*#__PURE__*/React.createElement(WormClamp, {
    x: 112,
    y: 124,
    h: 13,
    w: 6
  }), /*#__PURE__*/React.createElement(WormClamp, {
    x: 112,
    y: 246,
    h: 13,
    w: 6
  }), inst.indexOf("fan") >= 0 && /*#__PURE__*/React.createElement("circle", {
    cx: "79",
    cy: "186",
    r: "26",
    fill: "none",
    stroke: "#E5E7EB",
    strokeWidth: "2",
    strokeDasharray: "6 5",
    opacity: ".8",
    className: running ? "spin" : ""
  })), !liq && inst.indexOf("oilcool") >= 0 && /*#__PURE__*/React.createElement("g", {
    className: hl("cooling"),
    onClick: click("cooling"),
    filter: "url(#eg-ds)"
  }, /*#__PURE__*/React.createElement("path", {
    d: "M" + headFront[0] + "," + headFront[1] + " C 160,130 130,110 126,96",
    fill: "none",
    stroke: "#24282C",
    strokeWidth: "5"
  }), /*#__PURE__*/React.createElement("rect", {
    x: "54",
    y: "58",
    width: "74",
    height: "42",
    rx: "6",
    fill: "url(#eg-radfins)",
    stroke: "#59616A",
    strokeWidth: "2"
  }), /*#__PURE__*/React.createElement("rect", {
    x: "54",
    y: "54",
    width: "74",
    height: "8",
    rx: "3",
    fill: "url(#eg-alu)"
  }), /*#__PURE__*/React.createElement(Bolt, {
    x: 60,
    y: 58,
    r: 2.6
  }), /*#__PURE__*/React.createElement(Bolt, {
    x: 122,
    y: 58,
    r: 2.6
  })), /*#__PURE__*/React.createElement("g", {
    className: hl("gearbox"),
    onClick: click("gearbox")
  }, /*#__PURE__*/React.createElement("path", {
    d: "M470,244 L640,232",
    stroke: "#2C3036",
    strokeWidth: "7",
    strokeDasharray: "5 3",
    className: running ? "chain-run" : ""
  }), /*#__PURE__*/React.createElement("path", {
    d: "M470,280 L640,292",
    stroke: "#2C3036",
    strokeWidth: "7",
    strokeDasharray: "5 3",
    className: running ? "chain-run" : ""
  }), /*#__PURE__*/React.createElement("path", {
    d: gearPath(470, 262, 19, 14),
    fill: "#4E555C",
    stroke: "#1C2023",
    strokeWidth: "1.2"
  }), /*#__PURE__*/React.createElement("circle", {
    cx: "470",
    cy: "262",
    r: "12",
    fill: "#3A4046"
  }), /*#__PURE__*/React.createElement("circle", {
    cx: "470",
    cy: "262",
    r: "7",
    fill: "#2A2E33"
  }), /*#__PURE__*/React.createElement(Bolt, {
    x: 470,
    y: 262,
    r: 4
  })), /*#__PURE__*/React.createElement("g", {
    className: hl("exhaust"),
    onClick: click("exhaust")
  }, two ? /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("path", {
    d: pipe,
    fill: "none",
    stroke: "#24282C",
    strokeWidth: "31",
    strokeLinecap: "round"
  }), /*#__PURE__*/React.createElement("path", {
    d: pipe,
    fill: "none",
    stroke: exFill,
    strokeWidth: "27",
    strokeLinecap: "round"
  }), /*#__PURE__*/React.createElement("path", {
    d: pipe,
    fill: "none",
    stroke: "url(#eg-heatpipe)",
    strokeWidth: "27",
    strokeLinecap: "round",
    opacity: ".7"
  }), /*#__PURE__*/React.createElement("path", {
    d: pipe,
    fill: "none",
    stroke: "rgba(255,255,255,.4)",
    strokeWidth: "3",
    strokeLinecap: "round",
    transform: "translate(0,-8)"
  }), /*#__PURE__*/React.createElement("path", {
    d: pipe,
    fill: "none",
    stroke: "rgba(0,0,0,.25)",
    strokeWidth: "1",
    strokeDasharray: "1 34"
  })) : /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("path", {
    d: pipe,
    fill: "none",
    stroke: "#24282C",
    strokeWidth: "17",
    strokeLinecap: "round"
  }), /*#__PURE__*/React.createElement("path", {
    d: pipe,
    fill: "none",
    stroke: exFill,
    strokeWidth: "13",
    strokeLinecap: "round"
  }), inst.indexOf("full") < 0 && /*#__PURE__*/React.createElement("path", {
    d: pipe,
    fill: "none",
    stroke: "url(#eg-heatpipe)",
    strokeWidth: "13",
    strokeLinecap: "round",
    opacity: ".75"
  }), /*#__PURE__*/React.createElement("path", {
    d: pipe,
    fill: "none",
    stroke: "rgba(255,255,255,.45)",
    strokeWidth: "2",
    strokeLinecap: "round",
    transform: "translate(0,-4)"
  }), !horiz && /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("path", {
    d: "M176,250 C 172,280 176,306 186,330",
    fill: "none",
    stroke: "url(#eg-perf)",
    strokeWidth: "19",
    strokeLinecap: "round",
    opacity: ".92"
  }), /*#__PURE__*/React.createElement(Bolt, {
    x: 175,
    y: 262,
    r: 2.4
  }), /*#__PURE__*/React.createElement(Bolt, {
    x: 183,
    y: 322,
    r: 2.4
  }))), /*#__PURE__*/React.createElement("path", {
    d: pipe,
    fill: "none",
    stroke: "url(#eg-heat)",
    strokeWidth: "14",
    strokeLinecap: "round",
    className: "heat"
  }), /*#__PURE__*/React.createElement("g", {
    transform: "rotate(-7 540 394)",
    filter: "url(#eg-ds2)"
  }, /*#__PURE__*/React.createElement("path", {
    d: "M476,404 L470,422",
    stroke: "#2A2E33",
    strokeWidth: "5"
  }), /*#__PURE__*/React.createElement("rect", {
    x: "462",
    y: "418",
    width: "18",
    height: "6",
    rx: "2",
    fill: "#2A2E33"
  }), /*#__PURE__*/React.createElement("rect", {
    x: "468",
    y: "376",
    width: "140",
    height: "34",
    rx: "16",
    fill: muffFill,
    stroke: "#24282C",
    strokeWidth: "2"
  }), muffFill === "url(#eg-carbon)" && /*#__PURE__*/React.createElement("rect", {
    x: "468",
    y: "376",
    width: "140",
    height: "34",
    rx: "16",
    fill: "url(#eg-weave)"
  }), /*#__PURE__*/React.createElement("rect", {
    x: "482",
    y: "380",
    width: "110",
    height: "5",
    rx: "2.5",
    fill: "rgba(255,255,255,.32)"
  }), [492, 584].map(x => /*#__PURE__*/React.createElement("g", {
    key: x
  }, /*#__PURE__*/React.createElement("rect", {
    x: x,
    y: "374",
    width: "5",
    height: "38",
    rx: "2",
    fill: "#2B2F34",
    opacity: ".75"
  }), [380, 393, 406].map(y => /*#__PURE__*/React.createElement("circle", {
    key: y,
    cx: x + 2.5,
    cy: y,
    r: "1.1",
    fill: "#9BA3AA"
  })))), /*#__PURE__*/React.createElement("path", {
    d: "M600,384 L604,384 M600,402 L604,402",
    stroke: "#2B2F34",
    strokeWidth: "2"
  }), /*#__PURE__*/React.createElement("rect", {
    x: "598",
    y: "383",
    width: "20",
    height: "20",
    rx: "5",
    fill: "url(#eg-alu)",
    stroke: "#24282C"
  }), /*#__PURE__*/React.createElement("circle", {
    cx: "618",
    cy: "393",
    r: "5.5",
    fill: "#141619"
  }), /*#__PURE__*/React.createElement("circle", {
    cx: "617",
    cy: "391.5",
    r: "2",
    fill: "rgba(255,255,255,.15)"
  })), running && /*#__PURE__*/React.createElement("circle", {
    cx: "618",
    cy: "393",
    r: "6",
    fill: "#93C5FD",
    className: "exflick"
  })), /*#__PURE__*/React.createElement("g", {
    filter: "url(#eg-ds)"
  }, /*#__PURE__*/React.createElement("path", {
    d: caseD,
    fill: "url(#eg-alu)",
    stroke: "#545C64",
    strokeWidth: "2"
  }), /*#__PURE__*/React.createElement("path", {
    d: caseD,
    fill: "url(#eg-cast)"
  }), /*#__PURE__*/React.createElement("path", {
    d: caseD,
    fill: "url(#eg-ao)",
    opacity: ".7"
  })), /*#__PURE__*/React.createElement("path", {
    d: "M176,258 C210,242 260,240 300,242 L416,246",
    fill: "none",
    stroke: "rgba(255,255,255,.65)",
    strokeWidth: "2"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M158,330 C 200,346 400,348 482,322",
    fill: "none",
    stroke: "rgba(0,0,0,.14)",
    strokeWidth: "1.5"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M164,300 C 190,296 236,294 262,296",
    fill: "none",
    stroke: "rgba(0,0,0,.1)",
    strokeWidth: "3"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M338,296 C 346,296 352,300 356,306",
    fill: "none",
    stroke: "rgba(255,255,255,.3)",
    strokeWidth: "2"
  }), [[176, 250], [478, 340], [300, 384]].map((p, i) => /*#__PURE__*/React.createElement("g", {
    key: i
  }, /*#__PURE__*/React.createElement("path", {
    d: "M" + (p[0] - 12) + "," + (p[1] - 7) + " l24,0 l0,14 l-24,0 Z",
    fill: "url(#eg-steel)",
    stroke: "#3B4248",
    opacity: ".9"
  }), /*#__PURE__*/React.createElement(Bolt, {
    x: p[0],
    y: p[1],
    r: 4.4
  }))), filterCover && /*#__PURE__*/React.createElement("g", null, /*#__PURE__*/React.createElement("circle", {
    cx: "300",
    cy: "300",
    r: "17",
    fill: "url(#eg-cover)",
    stroke: "#545C64",
    strokeWidth: "1.5"
  }), /*#__PURE__*/React.createElement("circle", {
    cx: "300",
    cy: "300",
    r: "10",
    fill: "none",
    stroke: "rgba(0,0,0,.15)"
  }), [0, 120, 240].map(d => {
    const r = d * Math.PI / 180;
    return /*#__PURE__*/React.createElement(Bolt, {
      key: d,
      x: 300 + 13 * Math.cos(r - 1.2),
      y: 300 + 13 * Math.sin(r - 1.2),
      r: 2.6
    });
  })), /*#__PURE__*/React.createElement("text", {
    x: "432",
    y: "228",
    textAnchor: "middle",
    className: "eng-emb"
  }, "OIL"), [[180, 286, 216, 276], [182, 352, 214, 366], [452, 266, 474, 288], [450, 350, 470, 330]].map((l, i) => /*#__PURE__*/React.createElement("path", {
    key: i,
    d: "M" + l[0] + "," + l[1] + " Q" + ((l[0] + l[2]) / 2 + 6) + "," + ((l[1] + l[3]) / 2 - 6) + " " + l[2] + "," + l[3],
    fill: "none",
    stroke: "rgba(0,0,0,.12)",
    strokeWidth: "2.5",
    strokeLinecap: "round"
  })), /*#__PURE__*/React.createElement("text", {
    x: liq ? 286 : 300,
    y: "362",
    textAnchor: "middle",
    className: "eng-stamp",
    style: liq ? {
      fontSize: "11px"
    } : null
  }, eng.code), /*#__PURE__*/React.createElement("text", {
    x: liq ? 286 : 300,
    y: "362",
    textAnchor: "middle",
    className: "eng-stamp-hi",
    style: liq ? {
      fontSize: "11px"
    } : null
  }, eng.code), elec && /*#__PURE__*/React.createElement("g", {
    className: hl("gen"),
    onClick: click("gen"),
    filter: "url(#eg-ds2)"
  }, /*#__PURE__*/React.createElement("rect", {
    x: "334",
    y: "216",
    width: "58",
    height: "24",
    rx: "12",
    fill: "url(#eg-fin)",
    stroke: "#1C2023"
  }), [344, 352, 360].map(x => /*#__PURE__*/React.createElement("rect", {
    key: x,
    x: x,
    y: "217",
    width: "2",
    height: "22",
    fill: "rgba(255,255,255,.12)"
  })), /*#__PURE__*/React.createElement("circle", {
    cx: "390",
    cy: "228",
    r: "12",
    fill: "url(#eg-cover)",
    stroke: "#545C64"
  }), /*#__PURE__*/React.createElement(Bolt, {
    x: 390,
    y: 228,
    r: 3
  }), /*#__PURE__*/React.createElement("path", {
    d: "M340,222 C 330,212 320,212 312,218",
    fill: "none",
    stroke: "#B4342B",
    strokeWidth: "3.2"
  }), /*#__PURE__*/React.createElement("circle", {
    cx: "338",
    cy: "223",
    r: "2.4",
    fill: "#C9A24E"
  })), /*#__PURE__*/React.createElement("g", {
    className: hl("oil"),
    onClick: click("oil")
  }, /*#__PURE__*/React.createElement("rect", {
    x: "291",
    y: "379",
    width: "18",
    height: "11",
    rx: "2",
    fill: "url(#eg-bolt)",
    stroke: "#3B4248"
  }), /*#__PURE__*/React.createElement("rect", {
    x: "289",
    y: "377",
    width: "22",
    height: "3",
    rx: "1",
    fill: "#C38B3E"
  }), /*#__PURE__*/React.createElement("rect", {
    x: "425",
    y: "246",
    width: "14",
    height: "10",
    rx: "3",
    fill: "#2A2E33"
  }), /*#__PURE__*/React.createElement("rect", {
    x: "419",
    y: "238",
    width: "26",
    height: "9",
    rx: "3",
    fill: "url(#eg-alu)",
    stroke: "#545C64"
  }), /*#__PURE__*/React.createElement("rect", {
    x: "419",
    y: "238",
    width: "26",
    height: "9",
    rx: "3",
    fill: "url(#eg-knurl)"
  }), /*#__PURE__*/React.createElement("rect", {
    x: "428",
    y: "232",
    width: "8",
    height: "7",
    rx: "2",
    fill: "url(#eg-alu)",
    stroke: "#545C64"
  })), /*#__PURE__*/React.createElement("g", {
    className: hl("gen"),
    onClick: click("gen"),
    filter: "url(#eg-ds2)"
  }, /*#__PURE__*/React.createElement("circle", {
    cx: "215",
    cy: "318",
    r: "47",
    fill: "url(#eg-cover)",
    stroke: "#545C64",
    strokeWidth: "2"
  }), /*#__PURE__*/React.createElement("circle", {
    cx: "215",
    cy: "318",
    r: "47",
    fill: "url(#eg-brush)",
    opacity: ".5"
  }), /*#__PURE__*/React.createElement("circle", {
    cx: "215",
    cy: "318",
    r: "33",
    fill: "none",
    stroke: "rgba(0,0,0,.2)",
    strokeWidth: "2"
  }), /*#__PURE__*/React.createElement("circle", {
    cx: "215",
    cy: "318",
    r: "34.5",
    fill: "none",
    stroke: "rgba(255,255,255,.35)",
    strokeWidth: "1"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M184,296 A38,38 0 0,1 236,284",
    fill: "none",
    stroke: "rgba(255,255,255,.8)",
    strokeWidth: "3",
    strokeLinecap: "round"
  }), [0, 1, 2, 3, 4, 5].map(i => {
    const an = i * Math.PI / 3 + .3;
    return /*#__PURE__*/React.createElement(Bolt, {
      key: i,
      x: 215 + 41 * Math.cos(an),
      y: 318 + 41 * Math.sin(an),
      r: 3.2,
      rot: i * 13
    });
  }), /*#__PURE__*/React.createElement("circle", {
    cx: "215",
    cy: "318",
    r: "9",
    fill: "url(#eg-alu)",
    stroke: "#545C64"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M210,318 L220,318",
    stroke: "#3B4248",
    strokeWidth: "2.2"
  }), /*#__PURE__*/React.createElement("circle", {
    cx: "238",
    cy: "300",
    r: "6",
    fill: "url(#eg-alu)",
    stroke: "#545C64"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M235,300 L241,300",
    stroke: "#3B4248",
    strokeWidth: "1.8"
  }), /*#__PURE__*/React.createElement("circle", {
    cx: "196",
    cy: "362",
    r: "7",
    fill: "url(#eg-steel)",
    stroke: "#3B4248"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M193,366 L136,384",
    stroke: "url(#eg-fin)",
    strokeWidth: "8",
    strokeLinecap: "round"
  }), /*#__PURE__*/React.createElement("rect", {
    x: "124",
    y: "378",
    width: "20",
    height: "11",
    rx: "4",
    fill: "#1E2125",
    transform: "rotate(-16 133 383)"
  }), /*#__PURE__*/React.createElement("rect", {
    x: "126",
    y: "380",
    width: "16",
    height: "7",
    rx: "3",
    fill: "url(#eg-knurl)",
    transform: "rotate(-16 133 383)"
  }), /*#__PURE__*/React.createElement(Bolt, {
    x: 196,
    y: 362,
    r: 2.6
  })), /*#__PURE__*/React.createElement("g", {
    className: hl("clutch"),
    onClick: click("clutch"),
    filter: "url(#eg-ds2)"
  }, /*#__PURE__*/React.createElement("circle", {
    cx: "400",
    cy: "308",
    r: "62",
    fill: "url(#eg-cover)",
    stroke: "#545C64",
    strokeWidth: "2"
  }), /*#__PURE__*/React.createElement("circle", {
    cx: "400",
    cy: "308",
    r: "62",
    fill: "url(#eg-brush)",
    opacity: ".45"
  }), /*#__PURE__*/React.createElement("circle", {
    cx: "400",
    cy: "308",
    r: "42",
    fill: "url(#eg-cover)",
    stroke: "rgba(0,0,0,.22)",
    strokeWidth: "2"
  }), /*#__PURE__*/React.createElement("circle", {
    cx: "400",
    cy: "308",
    r: "43.5",
    fill: "none",
    stroke: "rgba(255,255,255,.35)",
    strokeWidth: "1"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M358,282 A50,50 0 0,1 430,262",
    fill: "none",
    stroke: "rgba(255,255,255,.85)",
    strokeWidth: "3",
    strokeLinecap: "round"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M440,330 A50,50 0 0,1 400,358",
    fill: "none",
    stroke: "rgba(0,0,0,.15)",
    strokeWidth: "3",
    strokeLinecap: "round"
  }), [0, 1, 2, 3, 4, 5, 6, 7, 8].map(i => {
    const an = i * Math.PI * 2 / 9;
    return /*#__PURE__*/React.createElement(Bolt, {
      key: i,
      x: 400 + 54 * Math.cos(an),
      y: 308 + 54 * Math.sin(an),
      r: 3.2,
      rot: i * 17
    });
  }), /*#__PURE__*/React.createElement("circle", {
    cx: "372",
    cy: "350",
    r: "8.5",
    fill: "url(#eg-alu)",
    stroke: "#545C64"
  }), /*#__PURE__*/React.createElement("circle", {
    cx: "372",
    cy: "350",
    r: "6",
    fill: "url(#eg-glass)"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M366,347 L378,347 M366,353 L378,353",
    stroke: "rgba(255,255,255,.7)",
    strokeWidth: ".8"
  }), /*#__PURE__*/React.createElement("rect", {
    x: "440",
    y: "246",
    width: "18",
    height: "7",
    rx: "3",
    fill: "url(#eg-alu)",
    stroke: "#545C64",
    transform: "rotate(-30 448 250)"
  }), /*#__PURE__*/React.createElement("rect", {
    x: "450",
    y: "244",
    width: "10",
    height: "5",
    rx: "2",
    fill: "url(#eg-steel)",
    transform: "rotate(-30 455 246)"
  }), kick && /*#__PURE__*/React.createElement("g", null, /*#__PURE__*/React.createElement("circle", {
    cx: "451",
    cy: "296",
    r: "7",
    fill: "url(#eg-steel)",
    stroke: "#3B4248"
  }), /*#__PURE__*/React.createElement("rect", {
    x: "446",
    y: "292",
    width: "10",
    height: "72",
    rx: "5",
    fill: "url(#eg-fin)",
    transform: "rotate(-24 451 296)"
  }), /*#__PURE__*/React.createElement("rect", {
    x: "462",
    y: "350",
    width: "22",
    height: "10",
    rx: "4",
    fill: "#1E2125",
    transform: "rotate(-24 451 296)"
  }), /*#__PURE__*/React.createElement(Bolt, {
    x: 451,
    y: 296,
    r: 2.6
  }))), liq && /*#__PURE__*/React.createElement("g", {
    className: hl("cooling"),
    onClick: click("cooling"),
    filter: "url(#eg-ds2)"
  }, /*#__PURE__*/React.createElement("circle", {
    cx: "338",
    cy: "370",
    r: "16",
    fill: "url(#eg-cover)",
    stroke: "#545C64",
    strokeWidth: "1.5"
  }), [0, 120, 240].map(d => {
    const r = d * Math.PI / 180;
    return /*#__PURE__*/React.createElement(Bolt, {
      key: d,
      x: 338 + 11 * Math.cos(r),
      y: 370 + 11 * Math.sin(r),
      r: 2
    });
  }), /*#__PURE__*/React.createElement("circle", {
    cx: "338",
    cy: "370",
    r: "4",
    fill: "#545C64"
  }), /*#__PURE__*/React.createElement(WormClamp, {
    x: 316,
    y: 362,
    h: 13,
    w: 5
  })), inst.indexOf("skid") >= 0 && /*#__PURE__*/React.createElement("g", {
    opacity: ".97",
    filter: "url(#eg-ds2)"
  }, /*#__PURE__*/React.createElement("path", {
    d: "M150,390 L474,390 L456,414 L172,414 Z",
    fill: "url(#eg-alu)",
    stroke: "#545C64",
    strokeWidth: "1.5"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M150,390 L474,390 L456,414 L172,414 Z",
    fill: "url(#eg-brush)"
  }), [210, 260, 310, 360, 410].map(x => /*#__PURE__*/React.createElement("ellipse", {
    key: x,
    cx: x,
    cy: "402",
    rx: "7",
    ry: "5",
    fill: "#3B4248"
  }))), /*#__PURE__*/React.createElement("g", {
    transform: "rotate(" + a + " 300 300)"
  }, /*#__PURE__*/React.createElement("g", {
    className: hl("cyl"),
    onClick: click("cyl")
  }, /*#__PURE__*/React.createElement("rect", {
    x: "264",
    y: "150",
    width: "72",
    height: "92",
    fill: "#16191C"
  }), liq ? /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("rect", {
    x: "256",
    y: "150",
    width: "88",
    height: "90",
    rx: "10",
    fill: "url(#eg-alu)",
    stroke: "#545C64",
    strokeWidth: "2"
  }), /*#__PURE__*/React.createElement("rect", {
    x: "256",
    y: "150",
    width: "88",
    height: "90",
    rx: "10",
    fill: "url(#eg-cast)"
  }), /*#__PURE__*/React.createElement("rect", {
    x: "256",
    y: "150",
    width: "88",
    height: "90",
    rx: "10",
    fill: "url(#eg-ao)",
    opacity: ".6"
  }), /*#__PURE__*/React.createElement("rect", {
    x: "262",
    y: "160",
    width: "76",
    height: "3",
    rx: "1.5",
    fill: "rgba(255,255,255,.55)"
  }), /*#__PURE__*/React.createElement("rect", {
    x: "226",
    y: "166",
    width: "36",
    height: "15",
    rx: "6",
    fill: "url(#eg-rubber)"
  }), /*#__PURE__*/React.createElement(WormClamp, {
    x: 244,
    y: 164,
    h: 19,
    w: 5
  })) : [0, 1, 2, 3, 4, 5, 6, 7].map(i => /*#__PURE__*/React.createElement(Fin, {
    key: i,
    x: 240 - i % 2 + i * 0.6,
    y: 152 + i * 11,
    w: 120 + i % 2 * 2 - i * 1.2,
    h: 6.8,
    i: i
  })), /*#__PURE__*/React.createElement("rect", {
    x: "254",
    y: "238",
    width: "92",
    height: "7",
    rx: "2",
    fill: "url(#eg-alu)",
    stroke: "#545C64"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M254,245 L346,245",
    stroke: "rgba(0,0,0,.4)",
    strokeWidth: "1.2"
  }), [258, 342].map(x => /*#__PURE__*/React.createElement(Bolt, {
    key: x,
    x: x,
    y: 240,
    r: 3.6
  }))), !two && !liq && !horiz && /*#__PURE__*/React.createElement("g", {
    className: hl("oil"),
    onClick: click("oil")
  }, /*#__PURE__*/React.createElement("path", {
    d: "M354,240 C 372,214 374,178 356,150",
    fill: "none",
    stroke: "#1a1d20",
    strokeWidth: "5",
    strokeLinecap: "round"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M354,240 C 372,214 374,178 356,150",
    fill: "none",
    stroke: "url(#eg-chrome)",
    strokeWidth: "3.4",
    strokeLinecap: "round"
  }), /*#__PURE__*/React.createElement(Bolt, {
    x: 354,
    y: 240,
    r: 3.6
  }), /*#__PURE__*/React.createElement(Bolt, {
    x: 356,
    y: 150,
    r: 3.6
  })), !two && /*#__PURE__*/React.createElement("g", {
    className: hl("timing"),
    onClick: click("timing")
  }, /*#__PURE__*/React.createElement("rect", {
    x: liq ? 342 : 336,
    y: "195",
    width: "18",
    height: "18",
    rx: "3",
    fill: "url(#eg-cover)",
    stroke: "#545C64"
  }), /*#__PURE__*/React.createElement(Bolt, {
    x: liq ? 351 : 345,
    y: 204,
    r: 4.2
  }), ohv && /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("rect", {
    x: "340",
    y: "104",
    width: "9",
    height: "134",
    rx: "4",
    fill: "url(#eg-alu)",
    stroke: "#545C64"
  }), /*#__PURE__*/React.createElement("rect", {
    x: "339",
    y: "104",
    width: "11",
    height: "6",
    rx: "2",
    fill: "url(#eg-steel)"
  }), /*#__PURE__*/React.createElement("rect", {
    x: "339",
    y: "230",
    width: "11",
    height: "6",
    rx: "2",
    fill: "url(#eg-steel)"
  }))), /*#__PURE__*/React.createElement("g", {
    className: hl("head"),
    onClick: click("head")
  }, two ? /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("path", {
    d: "M248,152 L352,152 C352,124 330,104 300,104 C270,104 248,124 248,152 Z",
    fill: liq ? "url(#eg-alu)" : "url(#eg-fin)",
    stroke: "#545C64",
    strokeWidth: "2"
  }), [0, 1, 2].map(i => /*#__PURE__*/React.createElement("path", {
    key: i,
    d: "M" + (258 + i * 4) + "," + (140 - i * 12) + " L" + (342 - i * 4) + "," + (140 - i * 12),
    stroke: "rgba(0,0,0,.28)",
    strokeWidth: "2"
  })), /*#__PURE__*/React.createElement("path", {
    d: "M262,118 C 278,108 300,106 320,110",
    fill: "none",
    stroke: "rgba(255,255,255,.35)",
    strokeWidth: "2"
  }), [256, 280, 320, 344].map(x => /*#__PURE__*/React.createElement(Bolt, {
    key: x,
    x: x,
    y: 146,
    r: 3.4
  }))) : /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("path", {
    d: "M246,152 L354,152 L358,112 L242,112 Z",
    fill: "url(#eg-alu)",
    stroke: "#545C64",
    strokeWidth: "2"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M246,152 L354,152 L358,112 L242,112 Z",
    fill: "url(#eg-cast)"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M248,114 L356,114",
    stroke: "rgba(255,255,255,.5)",
    strokeWidth: "1.5"
  }), !liq && [0, 1, 2].map(i => /*#__PURE__*/React.createElement(Fin, {
    key: i,
    x: 234,
    y: 118 + i * 11,
    w: 132,
    h: 5.4,
    i: i
  })), [250, 350].map(x => /*#__PURE__*/React.createElement("g", {
    key: x
  }, /*#__PURE__*/React.createElement("rect", {
    x: x - 6,
    y: "143",
    width: "12",
    height: "9",
    rx: "1.5",
    fill: "url(#eg-bolt)",
    stroke: "#3B4248"
  }), /*#__PURE__*/React.createElement("rect", {
    x: x - 2,
    y: "140",
    width: "4",
    height: "4",
    fill: "url(#eg-steel)"
  }))), dohc ? /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("rect", {
    x: "250",
    y: "70",
    width: "100",
    height: "44",
    rx: "14",
    fill: "url(#eg-alu)",
    stroke: "#545C64",
    strokeWidth: "2"
  }), /*#__PURE__*/React.createElement("rect", {
    x: "250",
    y: "70",
    width: "100",
    height: "44",
    rx: "14",
    fill: "url(#eg-brush)",
    opacity: ".6"
  }), /*#__PURE__*/React.createElement("circle", {
    cx: "276",
    cy: "82",
    r: "13",
    fill: "url(#eg-cover)",
    stroke: "#545C64"
  }), /*#__PURE__*/React.createElement("circle", {
    cx: "324",
    cy: "82",
    r: "13",
    fill: "url(#eg-cover)",
    stroke: "#545C64"
  }), [[256, 76], [344, 76], [256, 108], [344, 108], [300, 74], [300, 110]].map((b, i) => /*#__PURE__*/React.createElement(Bolt, {
    key: i,
    x: b[0],
    y: b[1],
    r: 2.8
  })), /*#__PURE__*/React.createElement("text", {
    x: "300",
    y: "100",
    textAnchor: "middle",
    className: "eng-tiny"
  }, "DOHC")) : ohv ? /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("rect", {
    x: "262",
    y: "88",
    width: "76",
    height: "26",
    rx: "9",
    fill: "url(#eg-alu)",
    stroke: "#545C64",
    strokeWidth: "2"
  }), [270, 330].map(x => /*#__PURE__*/React.createElement(Bolt, {
    key: x,
    x: x,
    y: 101,
    r: 3
  }))) : /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("rect", {
    x: "254",
    y: "82",
    width: "92",
    height: "32",
    rx: "11",
    fill: "url(#eg-alu)",
    stroke: "#545C64",
    strokeWidth: "2"
  }), /*#__PURE__*/React.createElement("rect", {
    x: "254",
    y: "82",
    width: "92",
    height: "32",
    rx: "11",
    fill: "url(#eg-brush)",
    opacity: ".6"
  }), /*#__PURE__*/React.createElement("circle", {
    cx: "280",
    cy: "98",
    r: "9.5",
    fill: "url(#eg-cover)",
    stroke: "#545C64"
  }), /*#__PURE__*/React.createElement("circle", {
    cx: "320",
    cy: "98",
    r: "9.5",
    fill: "url(#eg-cover)",
    stroke: "#545C64"
  }), /*#__PURE__*/React.createElement(Bolt, {
    x: 280,
    y: 98,
    r: 4,
    rot: 8
  }), /*#__PURE__*/React.createElement(Bolt, {
    x: 320,
    y: 98,
    r: 4,
    rot: 22
  }), [[260, 88], [340, 88], [260, 108], [340, 108]].map((b, i) => /*#__PURE__*/React.createElement(Bolt, {
    key: i,
    x: b[0],
    y: b[1],
    r: 2.6
  }))))), /*#__PURE__*/React.createElement("g", {
    className: hl("exhaust"),
    onClick: click("exhaust")
  }, two ? /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("rect", {
    x: "249",
    y: "189",
    width: "14",
    height: "28",
    rx: "3",
    fill: "url(#eg-cover)",
    stroke: "#545C64"
  }), /*#__PURE__*/React.createElement(Bolt, {
    x: 256,
    y: 194,
    r: 2.4
  }), /*#__PURE__*/React.createElement(Bolt, {
    x: 256,
    y: 212,
    r: 2.4
  }), /*#__PURE__*/React.createElement("path", {
    d: "M256,203 C236,203 226,210 222,218",
    fill: "none",
    stroke: exFill,
    strokeWidth: "18",
    strokeLinecap: "round"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M248,196 L246,210",
    stroke: "rgba(255,255,255,.35)",
    strokeWidth: "1.5"
  })) : /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("rect", {
    x: "236",
    y: "117",
    width: "14",
    height: "26",
    rx: "3",
    fill: "url(#eg-cover)",
    stroke: "#545C64"
  }), /*#__PURE__*/React.createElement(Bolt, {
    x: 243,
    y: 121,
    r: 2.8
  }), /*#__PURE__*/React.createElement(Bolt, {
    x: 243,
    y: 139,
    r: 2.8
  }), /*#__PURE__*/React.createElement("path", {
    d: "M244,130 C230,130 220,136 216,146",
    fill: "none",
    stroke: exFill,
    strokeWidth: "13",
    strokeLinecap: "round"
  }), inst.indexOf("full") < 0 && /*#__PURE__*/React.createElement("path", {
    d: "M244,130 C230,130 220,136 216,146",
    fill: "none",
    stroke: "#B58A4E",
    strokeWidth: "13",
    strokeLinecap: "round",
    opacity: ".45"
  }))), /*#__PURE__*/React.createElement("g", {
    className: hl("spark"),
    onClick: click("spark")
  }, /*#__PURE__*/React.createElement("g", {
    filter: "url(#eg-ds2)"
  }, /*#__PURE__*/React.createElement("rect", {
    x: "182",
    y: "128",
    width: "40",
    height: "24",
    rx: "4",
    fill: "url(#eg-fin)",
    stroke: "#1C2023"
  }), [0, 1, 2, 3].map(i => /*#__PURE__*/React.createElement("rect", {
    key: i,
    x: 186 + i * 9,
    y: "131",
    width: "4",
    height: "18",
    rx: "2",
    fill: "rgba(255,255,255,.12)"
  })), /*#__PURE__*/React.createElement("rect", {
    x: "178",
    y: "134",
    width: "5",
    height: "10",
    rx: "1",
    fill: "url(#eg-steel)"
  }), /*#__PURE__*/React.createElement("rect", {
    x: "221",
    y: "134",
    width: "5",
    height: "10",
    rx: "1",
    fill: "url(#eg-steel)"
  }), /*#__PURE__*/React.createElement("rect", {
    x: "196",
    y: "122",
    width: "12",
    height: "7",
    rx: "2",
    fill: "#2A2E33"
  })), two ? /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("path", {
    d: "M300,74 C296,40 230,60 212,128",
    fill: "none",
    stroke: "#141619",
    strokeWidth: "4.5"
  }), /*#__PURE__*/React.createElement("rect", {
    x: "292",
    y: "70",
    width: "16",
    height: "34",
    rx: "7",
    fill: "url(#eg-red)"
  }), /*#__PURE__*/React.createElement("rect", {
    x: "295",
    y: "74",
    width: "3",
    height: "24",
    rx: "1.5",
    fill: "rgba(255,255,255,.3)"
  })) : /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("path", {
    d: "M242,80 C220,64 196,96 210,128",
    fill: "none",
    stroke: "#141619",
    strokeWidth: "4.5"
  }), /*#__PURE__*/React.createElement("g", {
    transform: "translate(262 108) rotate(-35)"
  }, /*#__PURE__*/React.createElement("rect", {
    x: "-6",
    y: "-2",
    width: "12",
    height: "7",
    fill: "url(#eg-steel)"
  }), /*#__PURE__*/React.createElement("rect", {
    x: "-4.5",
    y: "-14",
    width: "9",
    height: "13",
    rx: "2",
    fill: "url(#eg-ceramic)"
  }), /*#__PURE__*/React.createElement("rect", {
    x: "-8",
    y: "-40",
    width: "16",
    height: "30",
    rx: "7",
    fill: "url(#eg-red)"
  }), /*#__PURE__*/React.createElement("rect", {
    x: "-5",
    y: "-37",
    width: "3",
    height: "22",
    rx: "1.5",
    fill: "rgba(255,255,255,.3)"
  }), /*#__PURE__*/React.createElement("rect", {
    x: "-8",
    y: "-24",
    width: "16",
    height: "2",
    fill: "rgba(0,0,0,.25)"
  })))), /*#__PURE__*/React.createElement("g", {
    className: hl("carb"),
    onClick: click("carb"),
    filter: "url(#eg-ds2)"
  }, two ? /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("rect", {
    x: "334",
    y: "204",
    width: "28",
    height: "28",
    rx: "5",
    fill: "url(#eg-rubber)"
  }), /*#__PURE__*/React.createElement(WormClamp, {
    x: 340,
    y: 202,
    h: 32,
    w: 5
  }), /*#__PURE__*/React.createElement("rect", {
    x: "360",
    y: "198",
    width: "52",
    height: "40",
    rx: "9",
    fill: "url(#eg-brass)",
    stroke: "#6E5420"
  }), /*#__PURE__*/React.createElement("rect", {
    x: "374",
    y: "172",
    width: "24",
    height: "28",
    rx: "6",
    fill: "url(#eg-brass)",
    stroke: "#6E5420"
  }), /*#__PURE__*/React.createElement("rect", {
    x: "376",
    y: "168",
    width: "20",
    height: "6",
    rx: "2",
    fill: "#8A6A2A"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M366,238 L406,238 L403,260 C400,268 372,268 369,260 Z",
    fill: "url(#eg-brass)",
    stroke: "#6E5420"
  }), [370, 400].map(x => /*#__PURE__*/React.createElement("circle", {
    key: x,
    cx: x,
    cy: "246",
    r: "1.8",
    fill: "#6E5420"
  })), /*#__PURE__*/React.createElement("rect", {
    x: "412",
    y: "200",
    width: "42",
    height: "36",
    rx: "7",
    fill: inst.indexOf("filter") >= 0 ? "url(#eg-pod)" : "url(#eg-rubber)"
  })) : efi ? /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("rect", {
    x: "352",
    y: "118",
    width: "30",
    height: "22",
    rx: "5",
    fill: "url(#eg-rubber)"
  }), /*#__PURE__*/React.createElement(WormClamp, {
    x: 357,
    y: 116,
    h: 26,
    w: 5
  }), /*#__PURE__*/React.createElement("g", {
    transform: "rotate(14 361 106)"
  }, /*#__PURE__*/React.createElement("rect", {
    x: "356",
    y: "92",
    width: "11",
    height: "28",
    rx: "4",
    fill: "#2C3036",
    stroke: "#111"
  }), /*#__PURE__*/React.createElement("rect", {
    x: "358",
    y: "86",
    width: "7",
    height: "7",
    rx: "2",
    fill: "#3C7BD9"
  }), /*#__PURE__*/React.createElement("rect", {
    x: "354",
    y: "100",
    width: "15",
    height: "4",
    fill: "#C9A24E"
  })), /*#__PURE__*/React.createElement("rect", {
    x: "380",
    y: "112",
    width: "42",
    height: "34",
    rx: "8",
    fill: "url(#eg-alu)",
    stroke: "#545C64"
  }), /*#__PURE__*/React.createElement("circle", {
    cx: "400",
    cy: "129",
    r: "11",
    fill: "url(#eg-cover)",
    stroke: "#545C64"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M400,129 L408,122",
    stroke: "#3B4248",
    strokeWidth: "2"
  }), /*#__PURE__*/React.createElement("rect", {
    x: "418",
    y: "121",
    width: "13",
    height: "17",
    rx: "2",
    fill: "#1E2125"
  }), /*#__PURE__*/React.createElement("rect", {
    x: "420",
    y: "124",
    width: "9",
    height: "4",
    rx: "1",
    fill: "#3C7BD9"
  }), /*#__PURE__*/React.createElement("rect", {
    x: "422",
    y: "114",
    width: "44",
    height: "32",
    rx: "6",
    fill: "url(#eg-rubber)"
  }), [434, 446, 458].map(x => /*#__PURE__*/React.createElement("path", {
    key: x,
    d: "M" + x + ",114 L" + x + ",146",
    stroke: "rgba(255,255,255,.08)",
    strokeWidth: "2"
  })), /*#__PURE__*/React.createElement("rect", {
    x: "466",
    y: "106",
    width: "36",
    height: "48",
    rx: "7",
    fill: "#2A2E33",
    stroke: "#444B52"
  })) : /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("rect", {
    x: "350",
    y: "118",
    width: "30",
    height: "22",
    rx: "5",
    fill: "url(#eg-rubber)"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M358,118 L358,140 M366,118 L366,140",
    stroke: "rgba(255,255,255,.12)",
    strokeWidth: "2"
  }), /*#__PURE__*/React.createElement("rect", {
    x: "348",
    y: "114",
    width: "7",
    height: "30",
    rx: "2",
    fill: "url(#eg-alu)",
    stroke: "#545C64"
  }), /*#__PURE__*/React.createElement(Bolt, {
    x: 351.5,
    y: 119,
    r: 2.2
  }), /*#__PURE__*/React.createElement(Bolt, {
    x: 351.5,
    y: 139,
    r: 2.2
  }), /*#__PURE__*/React.createElement(WormClamp, {
    x: 372,
    y: 116,
    h: 26,
    w: 5
  }), /*#__PURE__*/React.createElement("rect", {
    x: "378",
    y: "110",
    width: "48",
    height: "38",
    rx: "9",
    fill: "url(#eg-brass)",
    stroke: "#6E5420"
  }), /*#__PURE__*/React.createElement("rect", {
    x: "384",
    y: "114",
    width: "36",
    height: "3",
    rx: "1.5",
    fill: "rgba(255,255,255,.4)"
  }), /*#__PURE__*/React.createElement("rect", {
    x: "390",
    y: "86",
    width: "24",
    height: "27",
    rx: "6",
    fill: "url(#eg-brass)",
    stroke: "#6E5420"
  }), /*#__PURE__*/React.createElement("rect", {
    x: "392",
    y: "80",
    width: "20",
    height: "8",
    rx: "3",
    fill: "#8A6A2A"
  }), /*#__PURE__*/React.createElement(Bolt, {
    x: 396,
    y: 84,
    r: 1.8
  }), /*#__PURE__*/React.createElement(Bolt, {
    x: 408,
    y: 84,
    r: 1.8
  }), /*#__PURE__*/React.createElement("rect", {
    x: "399",
    y: "70",
    width: "6",
    height: "11",
    rx: "1.5",
    fill: "url(#eg-steel)"
  }), /*#__PURE__*/React.createElement("rect", {
    x: "397",
    y: "74",
    width: "10",
    height: "3",
    rx: "1",
    fill: "#4E555C"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M384,148 L420,148 L417,168 C414,177 390,177 387,168 Z",
    fill: "url(#eg-brass)",
    stroke: "#6E5420"
  }), [[388, 151], [416, 151], [390, 166], [414, 166]].map((b, i) => /*#__PURE__*/React.createElement("circle", {
    key: i,
    cx: b[0],
    cy: b[1],
    r: "1.8",
    fill: "#6E5420",
    stroke: "#F4DE9C",
    strokeWidth: ".4"
  })), /*#__PURE__*/React.createElement("circle", {
    cx: "402",
    cy: "175",
    r: "2.8",
    fill: "url(#eg-steel)"
  }), /*#__PURE__*/React.createElement("circle", {
    cx: "380",
    cy: "132",
    r: "4.4",
    fill: "url(#eg-brass)",
    stroke: "#6E5420"
  }), /*#__PURE__*/React.createElement("circle", {
    cx: "380",
    cy: "132",
    r: "4.4",
    fill: "url(#eg-knurl)"
  }), /*#__PURE__*/React.createElement("rect", {
    x: "381",
    y: "118",
    width: "10",
    height: "5",
    rx: "2",
    fill: "#2A2E33",
    transform: "rotate(-25 386 120)"
  }), /*#__PURE__*/React.createElement("rect", {
    x: "424",
    y: "128",
    width: "10",
    height: "5",
    rx: "2",
    fill: "#8A6A2A"
  }), inst.indexOf("filter") >= 0 ? /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("rect", {
    x: "426",
    y: "114",
    width: "16",
    height: "30",
    rx: "4",
    fill: "url(#eg-rubber)"
  }), /*#__PURE__*/React.createElement(WormClamp, {
    x: 430,
    y: 112,
    h: 34,
    w: 5
  }), /*#__PURE__*/React.createElement("path", {
    d: "M440,110 L494,100 C510,100 512,158 494,158 L440,148 Z",
    fill: "url(#eg-pod)"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M440,110 L494,100 C510,100 512,158 494,158 L440,148 Z",
    fill: "url(#eg-mesh)"
  }), /*#__PURE__*/React.createElement("ellipse", {
    cx: "500",
    cy: "129",
    rx: "7",
    ry: "27",
    fill: "rgba(0,0,0,.25)"
  })) : /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("rect", {
    x: "426",
    y: "114",
    width: "42",
    height: "32",
    rx: "6",
    fill: "url(#eg-rubber)"
  }), [436, 446, 456].map(x => /*#__PURE__*/React.createElement("path", {
    key: x,
    d: "M" + x + ",114 L" + x + ",146",
    stroke: "rgba(255,255,255,.1)",
    strokeWidth: "2"
  })), /*#__PURE__*/React.createElement(WormClamp, {
    x: 430,
    y: 112,
    h: 36,
    w: 5
  }), /*#__PURE__*/React.createElement("rect", {
    x: "468",
    y: "104",
    width: "36",
    height: "52",
    rx: "7",
    fill: "#2A2E33",
    stroke: "#444B52"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M472,110 L500,110",
    stroke: "rgba(255,255,255,.08)",
    strokeWidth: "2"
  })))))), (eng.layout || "single") !== "single" && /*#__PURE__*/React.createElement("text", {
    x: "40",
    y: "52",
    className: "eng-tiny-note"
  }, "\u0421\u0445\u0435\u043C\u0430 \u043E\u0434\u043D\u043E\u0433\u043E \u0446\u0438\u043B\u0438\u043D\u0434\u0440\u0430 \u0438\u0437 ", {
    twin: 2,
    vtwin: 2,
    boxer: 2,
    i3: 3,
    i4: 4
  }[eng.layout] || 2, ". Полный мотор — во вкладке «Мотор»"), xray && /*#__PURE__*/React.createElement(Internals, {
    eng: eng,
    running: running,
    rpm: rpm
  }), !running && !xray && pins.map(p => /*#__PURE__*/React.createElement("g", {
    key: p.id,
    className: "pin" + (sel === p.id ? " on" : ""),
    transform: "translate(" + p.x.toFixed(1) + " " + p.y.toFixed(1) + ")",
    role: "button",
    tabIndex: "0",
    "aria-label": AREAS[p.id].t,
    onClick: click(p.id),
    onKeyDown: e => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        onSel(p.id);
      }
    }
  }, /*#__PURE__*/React.createElement("title", null, AREAS[p.id].t), /*#__PURE__*/React.createElement("circle", {
    className: "pin-hit",
    r: "22"
  }), /*#__PURE__*/React.createElement("circle", {
    className: "pin-dot",
    r: sel === p.id ? "9" : "6"
  }))));
}

/* --- дым из выхлопа: отдельный слой поверх схемы, анимируется без перерисовки самой схемы --- */
function Smoke({
  two,
  rpm,
  back,
  style
}) {
  const dur = rpm < 2500 ? 1.6 : rpm < 5500 ? 1.05 : 0.7;
  return /*#__PURE__*/React.createElement("div", {
    className: "smoke-ov" + (two ? " two" : "") + (back ? " back" : ""),
    "aria-hidden": "true",
    style: Object.assign({
      "--puff": dur + "s"
    }, style || {})
  }, /*#__PURE__*/React.createElement("b", {
    className: "flame"
  }), [0, 1, 2, 3, 4, 5].map(i => /*#__PURE__*/React.createElement("i", {
    key: i,
    style: {
      width: (back ? 2.2 : 3.1) + i % 3 * 1.2 + "%",
      animationDelay: (i * dur / 6).toFixed(2) + "s",
      "--dx": (back ? -(90 + i * 37 % 120) : 50 + i * 37 % 100) + "%",
      "--dy": (back ? -60 - i * 53 % 90 : -150 - i * 53 % 150) + "%"
    }
  })));
}

/* --- тахометр --- */
function Tacho({
  eng,
  rpm,
  running,
  api
}) {
  const pk = enginePeak(eng),
    max = pk.max,
    ang = v => -120 + 240 * Math.min(1, v / max);
  const needle = useRef(null),
    val = useRef(null);
  useEffect(() => {
    if (!api) return;
    let shown = 0;
    api.current = v => {
      if (needle.current) needle.current.style.transform = "rotate(" + ang(v) + "deg)";
      /* цифры — не чаще 10 раз в секунду: смена текста заставляет браузер пересчитывать раскладку */
      const now = performance.now();
      if (val.current && now - shown > 100) {
        shown = now;
        val.current.textContent = Math.round(v / 50) * 50;
      }
    };
    return () => {
      api.current = null;
    };
  });
  const ticks = [];
  for (let v = 0; v <= max; v += 1000) ticks.push(v);
  const p = (v, r) => {
    const t = (ang(v) - 90) * Math.PI / 180;
    return [60 + r * Math.cos(t), 60 + r * Math.sin(t)];
  };
  const arc = (v1, v2, r) => {
    const s = p(v1, r),
      e = p(v2, r);
    return "M" + s[0] + "," + s[1] + " A" + r + "," + r + " 0 " + (ang(v2) - ang(v1) > 180 ? 1 : 0) + ",1 " + e[0] + "," + e[1];
  };
  /* шкала — неподвижная картинка; стрелка — отдельный слой, поворачивается без перерисовки шкалы */
  return /*#__PURE__*/React.createElement("div", {
    className: "tacho-box" + (running ? " on" : ""),
    role: "img",
    "aria-label": "Тахометр, " + (running ? rpm : 0) + " об/мин"
  }, /*#__PURE__*/React.createElement("svg", {
    className: "tacho" + (running ? " on" : ""),
    viewBox: "0 0 120 104",
    "aria-hidden": "true"
  }, /*#__PURE__*/React.createElement("path", {
    d: arc(0, max, 50),
    fill: "none",
    stroke: "rgba(255,255,255,.12)",
    strokeWidth: "6"
  }), /*#__PURE__*/React.createElement("path", {
    d: arc(pk.red, max, 50),
    fill: "none",
    stroke: "#E5533D",
    strokeWidth: "6"
  }), ticks.map(v => {
    const a = p(v, 43),
      b = p(v, 50),
      c = p(v, 34);
    return /*#__PURE__*/React.createElement("g", {
      key: v
    }, /*#__PURE__*/React.createElement("line", {
      x1: a[0],
      y1: a[1],
      x2: b[0],
      y2: b[1],
      stroke: "rgba(255,255,255,.55)",
      strokeWidth: "1.5"
    }), v % 2000 === 0 && /*#__PURE__*/React.createElement("text", {
      x: c[0],
      y: c[1] + 3,
      textAnchor: "middle",
      className: "tacho-n"
    }, v / 1000));
  }), /*#__PURE__*/React.createElement("text", {
    ref: val,
    x: "60",
    y: "88",
    textAnchor: "middle",
    className: "tacho-v"
  }, running ? rpm : 0), /*#__PURE__*/React.createElement("text", {
    x: "60",
    y: "100",
    textAnchor: "middle",
    className: "tacho-u"
  }, "об/мин · шкала ×1000")), /*#__PURE__*/React.createElement("i", {
    ref: needle,
    className: "tacho-needle",
    style: {
      transform: "rotate(" + ang(running ? rpm : 0) + "deg)"
    }
  }), /*#__PURE__*/React.createElement("i", {
    className: "tacho-hub"
  }));
}

/* --- звук мотора: синтез под конкретный двигатель и выхлоп --- */
function soundProfile(eng, exOverride) {
  const L = eng.layout || "single",
    two = eng.stroke === "2T",
    inst = eng.installed || [];
  let ex = "stock";
  if (inst.indexOf("full") >= 0) ex = "full";else if (inst.indexOf("slip") >= 0 || inst.indexOf("silencer2t") >= 0) ex = "slip";else if (inst.indexOf("pipe") >= 0) ex = "pipe";
  if (exOverride && exOverride !== "mine") ex = exOverride;
  let fire = [0];
  if (L === "twin") fire = two ? [0, 180] : [0, eng.crankPhase || 270];else if (L === "vtwin") fire = [0, 360 + (eng.vAngle || (/90/.test(eng.name || "") ? 90 : 75))];else if (L === "i4") fire = [0, 180, 360, 540];else if (L === "i3") fire = [0, 240, 480];else if (L === "boxer") fire = [0, 360];
  const cc = eng.cc || 250;
  return {
    two: two,
    ex: ex,
    fire: fire,
    cycle: two ? 360 : 720,
    cc: cc,
    vc: cc / fire.length,
    air: eng.groups.indexOf("liquid") < 0
  };
}
const EX_LABEL = {
  stock: "заводской",
  slip: "прямоток (slip-on)",
  full: "полная система",
  pipe: "тюнинг-труба"
};
/* короткая вибрация телефона в такт мотору (запуск, отсечка), если телефон умеет */
function buzz(p) {
  try {
    if (navigator.vibrate && !reduceMotion()) navigator.vibrate(p);
  } catch (e) {}
}
function reduceMotion() {
  return !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
}
function engineSoundLegacy(eng) {
  let ctx = null,
    timer = null,
    P = null,
    rpm = 1500,
    target = 1500,
    held = false,
    red = 9000,
    popUntil = 0,
    popRate = 0,
    cutT = 0,
    noise = null,
    N = {},
    lastHigh = 0;
  function mkNoise() {
    const b = ctx.createBuffer(1, ctx.sampleRate * 0.8, ctx.sampleRate),
      d = b.getChannelData(0);
    let br = 0;
    for (let i = 0; i < d.length; i++) {
      const w = Math.random() * 2 - 1;
      br = (br + 0.02 * w) / 1.02;
      d[i] = w * 0.5 + br * 3.4;
    }
    return b;
  }
  /* форма волны одного цикла двигателя: импульс выхлопа на каждую вспышку */
  function cycleWave() {
    const M = 2048,
      H = 96,
      sig = new Float32Array(M),
      sharp = P.ex === "stock" ? 1 : P.ex === "full" ? 1.6 : 1.35;
    const per = P.two ? 1 : 2,
      w = (P.two ? 0.06 : 0.045) / sharp * per / 2,
      lam = (P.two ? 0.05 : 0.07) / sharp * per / 2;
    P.fire.forEach((a, n) => {
      const f = a / P.cycle,
        amp = 1 + n % 2 * 0.12;
      for (let k = 0; k < M; k++) {
        let x = k / M - f;
        if (x < 0) x += 1;
        sig[k] += amp * Math.exp(-x / w) * (Math.sin(2 * Math.PI * x / lam) + 0.5 * Math.sin(4 * Math.PI * x / lam) * Math.exp(-x / (w * 0.6)));
      }
    });
    const re = new Float32Array(H),
      im = new Float32Array(H);
    for (let h = 1; h < H; h++) {
      let c = 0,
        s = 0;
      for (let k = 0; k < M; k++) {
        const ph = 2 * Math.PI * h * k / M;
        c += sig[k] * Math.cos(ph);
        s += sig[k] * Math.sin(ph);
      }
      re[h] = c / M;
      im[h] = s / M;
    }
    return ctx.createPeriodicWave(re, im);
  }
  function cycleHz(r) {
    return r / 60 / (P.two ? 1 : 2);
  }
  function tone() {
    const t = ctx.currentTime,
      ex = P.ex,
      vc = P.vc;
    const wave = cycleWave();
    N.osc.setPeriodicWave(wave);
    N.am.setPeriodicWave(wave);
    N.bass.gain.setTargetAtTime({
      stock: 3,
      slip: 9,
      full: 11,
      pipe: 6
    }[ex], t, 0.05);
    N.bass.frequency.setTargetAtTime(110 * Math.pow(250 / vc, 0.25), t, 0.05);
    N.body.frequency.setTargetAtTime(P.two ? 1300 * Math.pow(125 / vc, 0.25) : 520 * Math.pow(250 / vc, 0.3), t, 0.05);
    N.body.gain.setTargetAtTime(ex === "stock" ? 4 : 8, t, 0.05);
    N.lpBase = {
      stock: 650,
      slip: 1500,
      full: 2100,
      pipe: 1800
    }[ex];
    N.lpK = ex === "stock" ? 0.12 : 0.25;
    N.exGain = {
      stock: 0.55,
      slip: 0.85,
      full: 1,
      pipe: 0.85
    }[ex] * (P.two ? 2.2 : 1);
    N.popK = {
      stock: 0.35,
      slip: 1,
      full: 1.3,
      pipe: 0.9
    }[ex];
  }
  function build() {
    const out = ctx.createGain();
    out.gain.value = 0.0001;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.ratio.value = 6;
    comp.attack.value = 0.002;
    comp.release.value = 0.1;
    const bass = ctx.createBiquadFilter();
    bass.type = "lowshelf";
    const body = ctx.createBiquadFilter();
    body.type = "peaking";
    body.Q.value = 1.1;
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.Q.value = 0.9;
    const osc = ctx.createOscillator(),
      oscG = ctx.createGain();
    oscG.gain.value = 0.9;
    osc.connect(oscG);
    oscG.connect(bass);
    bass.connect(body);
    body.connect(lp);
    lp.connect(comp);
    comp.connect(out);
    out.connect(ctx.destination);
    /* шум сгорания в такт вспышкам */
    const nz = ctx.createBufferSource();
    nz.buffer = noise;
    nz.loop = true;
    const nbp = ctx.createBiquadFilter();
    nbp.type = "bandpass";
    nbp.Q.value = 0.8;
    const nG = ctx.createGain();
    nG.gain.value = 0.02;
    const am = ctx.createOscillator(),
      amG = ctx.createGain();
    amG.gain.value = 0.05;
    am.connect(amG);
    amG.connect(nG.gain);
    nz.connect(nbp);
    nbp.connect(nG);
    nG.connect(bass);
    /* лёгкое «дыхание» — второй тон чуть расстроен */
    const osc2 = ctx.createOscillator(),
      o2G = ctx.createGain();
    o2G.gain.value = 0.18;
    osc2.connect(o2G);
    o2G.connect(bass);
    N = {
      out: out,
      comp: comp,
      bass: bass,
      body: body,
      lp: lp,
      osc: osc,
      oscG: oscG,
      osc2: osc2,
      am: am,
      nbp: nbp,
      nG: nG,
      nz: nz
    };
    tone();
    osc2.setPeriodicWave(cycleWave());
    const f = cycleHz(rpm);
    [osc, am].forEach(o => o.frequency.setValueAtTime(f, ctx.currentTime));
    osc2.frequency.setValueAtTime(f * 1.004, ctx.currentTime);
    osc.start();
    am.start();
    osc2.start();
    nz.start();
  }
  let pops = 0;
  function pop(t, big) {
    pops++;
    const k = N.popK * (big ? 1.2 : 0.8);
    const s = ctx.createBufferSource();
    s.buffer = noise;
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.value = 1100 + Math.random() * 1600;
    bp.Q.value = 0.7;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.001, 1.1 * k), t + 0.0015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.045);
    s.connect(bp);
    bp.connect(g);
    g.connect(N.comp);
    s.start(t, Math.random() * 0.5, 0.06);
    const o = ctx.createOscillator();
    o.type = "sine";
    o.frequency.setValueAtTime(140, t);
    o.frequency.exponentialRampToValueAtTime(45, t + 0.06);
    const og = ctx.createGain();
    og.gain.setValueAtTime(0.0001, t);
    og.gain.exponentialRampToValueAtTime(Math.max(0.001, 1.2 * k), t + 0.002);
    og.gain.exponentialRampToValueAtTime(0.0001, t + 0.08);
    o.connect(og);
    og.connect(N.comp);
    o.start(t);
    o.stop(t + 0.1);
  }
  function loop() {
    const now = ctx.currentTime,
      prev = rpm;
    rpm += (target - rpm) * 0.5;
    const f = cycleHz(rpm),
      jit = 1 + (Math.random() - 0.5) * (rpm < 2300 && !P.two ? 0.05 : 0.012);
    N.osc.frequency.setTargetAtTime(f * jit, now, 0.02);
    N.am.frequency.setTargetAtTime(f * jit, now, 0.02);
    N.osc2.frequency.setTargetAtTime(f * 1.004, now, 0.04);
    N.lp.frequency.setTargetAtTime(N.lpBase + rpm * N.lpK, now, 0.04);
    N.nbp.frequency.setTargetAtTime(700 + rpm / 4, now, 0.05);
    const load = held ? 1 : 0.65;
    let g = N.exGain * (0.45 + Math.min(0.55, rpm / red * 0.6)) * load;
    /* отсечка: ограничитель рвёт зажигание */
    if (held && rpm > red * 0.95) {
      cutT += 0.025;
      if (cutT * 12 % 1 < 0.35) {
        g *= 0.18;
        if (Math.random() < 0.55) pop(now + Math.random() * 0.02, true);
      }
    }
    N.out.gain.setTargetAtTime(g, now, 0.02);
    if (rpm > red * 0.55) lastHigh = now;
    /* сброс газа с высоких — отстрелы */
    if (!held && prev - rpm > 25 && now - lastHigh < 0.5) {
      popUntil = now + 1.4;
      popRate = 0.35;
    }
    if (now < popUntil && Math.random() < popRate * N.popK) {
      pop(now + Math.random() * 0.025, false);
      if (Math.random() < 0.4) pop(now + 0.03 + Math.random() * 0.03, false);
    }
    popRate *= 0.97;
  }
  return {
    start(r, exOverride) {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return false;
        ctx = new AC();
        P = soundProfile(eng, exOverride);
        red = typeof enginePeak === "function" ? enginePeak(eng).red : 9000;
        noise = mkNoise();
        rpm = target = r;
        build();
        timer = setInterval(loop, 25);
        return true;
      } catch (e) {
        return false;
      }
    },
    setRpm(r) {
      target = r;
    },
    setThrottle(on) {
      held = !!on;
    },
    setExhaust(x) {
      if (!ctx) return;
      P = soundProfile(eng, x);
      tone();
      N.osc2.setPeriodicWave(cycleWave());
    },
    label() {
      return P ? EX_LABEL[P.ex] : "";
    },
    pops() {
      return pops;
    },
    stop() {
      clearInterval(timer);
      timer = null;
      if (ctx) {
        const c = ctx,
          o = N.out;
        try {
          o.gain.setTargetAtTime(0.0001, c.currentTime, 0.05);
        } catch (e) {}
        setTimeout(() => {
          try {
            c.close();
          } catch (e) {}
        }, 300);
      }
      ctx = null;
    }
  };
}
/* Звук двигателя: синтез в AudioWorklet (js/engine-worklet.js), если браузер не умеет — старый синтезатор.
   Кроме оборотов и газа умеет стартер и зажигание (запуск и заглушка), отдаёт громкость для тряски 3D-мотора. */
function engineSound(eng) {
  let ctx = null,
    node = null,
    legacy = null,
    P = null,
    lvl = 0,
    popsN = 0,
    gainN = null;
  const queued = {};
  function send(m) {
    Object.assign(queued, m);
    if (node) {
      node.port.postMessage(Object.assign({}, queued));
      Object.keys(queued).forEach(k => delete queued[k]);
    }
  }
  function useLegacy(r, ex) {
    legacy = engineSoundLegacy(eng);
    if (!legacy.start(r || 1600, ex)) legacy = null;
  }
  return {
    start(r, exOverride, opts) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      const o = opts || {};
      if (!window.AudioWorkletNode) {
        useLegacy(r, exOverride);
        return !!legacy;
      }
      try {
        ctx = new AC({
          latencyHint: "interactive"
        });
      } catch (e) {
        return false;
      }
      P = soundProfile(eng, exOverride);
      const red = enginePeak(eng).red;
      const c = ctx;
      gainN = c.createGain();
      gainN.gain.value = 1.15;
      gainN.connect(c.destination);
      if (c.state === "suspended") c.resume().catch(() => {});
      c.audioWorklet.addModule("js/engine-worklet.js").then(() => {
        if (ctx !== c) return;
        node = new AudioWorkletNode(c, "mh-engine", {
          numberOfInputs: 0,
          numberOfOutputs: 1,
          outputChannelCount: [1],
          processorOptions: {
            two: P.two,
            cycle: P.cycle,
            fire: P.fire,
            vc: P.vc,
            air: P.air,
            ex: P.ex,
            red: red,
            rpm: o.crank ? 0 : r,
            ign: !o.crank
          }
        });
        node.port.onmessage = e => {
          lvl = e.data.l || 0;
          if (e.data.p != null) popsN = e.data.p;
        };
        node.connect(gainN);
        send({});
      }).catch(() => {
        if (ctx !== c) return;
        try {
          c.close();
        } catch (e) {}
        ctx = null;
        useLegacy(r, exOverride);
      });
      if (o.crank) send({
        starter: true,
        ign: false,
        rpm: 0
      });else send({
        rpm: r
      });
      return true;
    },
    setRpm(r) {
      if (legacy) return legacy.setRpm(Math.max(900, r));
      send({
        rpm: r
      });
    },
    setThrottle(on) {
      if (legacy) return legacy.setThrottle(on);
      send({
        thr: on ? 1 : 0
      });
    },
    setIgnition(on) {
      if (!legacy) send({
        ign: !!on
      });
    },
    setStarter(on) {
      if (!legacy) send({
        starter: !!on
      });
    },
    setExhaust(x) {
      if (legacy) return legacy.setExhaust(x);
      P = soundProfile(eng, x);
      send({
        ex: P.ex
      });
    },
    label() {
      if (legacy) return legacy.label();
      return P ? EX_LABEL[P.ex] : "";
    },
    pops() {
      return legacy ? legacy.pops ? legacy.pops() : -1 : popsN;
    },
    level() {
      return legacy ? -1 : lvl;
    },
    stop() {
      if (legacy) {
        legacy.stop();
        legacy = null;
        return;
      }
      const c = ctx;
      ctx = null;
      if (!c) return;
      if (node) node.port.postMessage({
        vol: 0
      });
      setTimeout(() => {
        try {
          c.close();
        } catch (e) {}
      }, 250);
      node = null;
    }
  };
}
/* ===== 3D-двигатель (three.js r128, процедурная модель) ===== */
function e3Layout(eng) {
  if (eng.layout) return eng.layout;
  return "single";
}
function e3RoundRect(w, h, r) {
  const s = new THREE.Shape(),
    x = -w / 2,
    y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  return s;
}
function e3Extrude(shape, depth, bevel, segs) {
  const g = new THREE.ExtrudeGeometry(shape, {
    depth: depth,
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: bevel >= 0.05 ? 4 : 2,
    curveSegments: segs || 10
  });
  g.translate(0, 0, -depth / 2);
  g.computeVertexNormals();
  return g;
}
function e3Gear(r, teeth, thick, hole) {
  const td = Math.min(0.055, r * 0.16),
    s = new THREE.Shape(),
    st = Math.PI * 2 / teeth;
  for (let i = 0; i < teeth; i++) {
    const a = i * st,
      P = (ang, rr) => [Math.cos(ang) * rr, Math.sin(ang) * rr];
    const pts = [P(a, r - td), P(a + st * 0.2, r), P(a + st * 0.45, r), P(a + st * 0.65, r - td)];
    pts.forEach((p, j) => {
      if (i === 0 && j === 0) s.moveTo(p[0], p[1]);else s.lineTo(p[0], p[1]);
    });
  }
  s.closePath();
  if (hole) {
    const h = new THREE.Path();
    h.absarc(0, 0, hole, 0, Math.PI * 2, true);
    s.holes.push(h);
  }
  return e3Extrude(s, thick, 0.006, 4);
}
function e3GearT(t, m, thick, hole) {
  const rp = m * t / 2,
    tip = rp + 0.9 * m,
    root = rp - 1.15 * m,
    s = new THREE.Shape(),
    st = Math.PI * 2 / t;
  for (let i = 0; i < t; i++) {
    const a = i * st,
      P = (ang, rr) => [Math.cos(ang) * rr, Math.sin(ang) * rr];
    [P(a, root), P(a + st * 0.12, root), P(a + st * 0.24, tip), P(a + st * 0.41, tip), P(a + st * 0.53, root)].forEach((p, j) => {
      if (i === 0 && j === 0) s.moveTo(p[0], p[1]);else s.lineTo(p[0], p[1]);
    });
  }
  s.closePath();
  if (hole) {
    const h = new THREE.Path();
    h.absarc(0, 0, hole, 0, Math.PI * 2, true);
    s.holes.push(h);
  }
  return e3Extrude(s, thick, 0.005, 2);
}
/* начальный поворот ведомой шестерни, чтобы зуб попадал во впадину */
function e3Mesh(alpha, t1, t2) {
  const c1 = 0.325 * 2 * Math.PI / t1,
    c2 = 0.325 * 2 * Math.PI / t2,
    st2 = 2 * Math.PI / t2;
  return alpha + Math.PI - c2 - st2 / 2 + t1 / t2 * (alpha - c1);
}
function e3Wrap(a) {
  a = (a + Math.PI) % (2 * Math.PI);
  if (a < 0) a += 2 * Math.PI;
  return a - Math.PI;
}
function e3Cover(R, H) {
  const pts = [new THREE.Vector2(0.001, H), new THREE.Vector2(R * 0.5, H), new THREE.Vector2(R * 0.78, H * 0.9), new THREE.Vector2(R * 0.92, H * 0.6), new THREE.Vector2(R, H * 0.25), new THREE.Vector2(R, 0)];
  const g = new THREE.LatheGeometry(pts, 48);
  g.rotateX(Math.PI / 2);
  return g;
}
function e3Bolt(r, h) {
  const g = new THREE.CylinderGeometry(r, r, h || r * 0.8, 6);
  g.rotateX(Math.PI / 2);
  return g;
}
function e3Cyl(r, h, seg, axis) {
  const g = new THREE.CylinderGeometry(r, r, h, seg || 24);
  if (axis === "x") g.rotateZ(Math.PI / 2);
  if (axis === "z") g.rotateX(Math.PI / 2);
  return g;
}
function e3CaseShape() {
  const f = (x, y) => [(x - 300) / 100, -(y - 300) / 100],
    s = new THREE.Shape();
  const m = (x, y) => {
      const p = f(x, y);
      s.moveTo(p[0], p[1]);
    },
    l = (x, y) => {
      const p = f(x, y);
      s.lineTo(p[0], p[1]);
    };
  const c = (a, b, cc, d, e, g) => {
    const p1 = f(a, b),
      p2 = f(cc, d),
      p3 = f(e, g);
    s.bezierCurveTo(p1[0], p1[1], p2[0], p2[1], p3[0], p3[1]);
  };
  m(170, 250);
  c(200, 232, 260, 228, 300, 232);
  l(420, 236);
  c(460, 240, 486, 262, 488, 300);
  c(490, 340, 470, 372, 430, 380);
  l(230, 384);
  c(190, 384, 158, 360, 152, 320);
  c(148, 290, 152, 262, 170, 250);
  return s;
}
function e3LoopPoints(c1, r1, c2, r2, n) {
  const pts = [],
    add = (c, r, a0, a1, k) => {
      for (let i = 0; i <= k; i++) {
        const a = a0 + (a1 - a0) * i / k;
        pts.push(new THREE.Vector3(c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r, 0));
      }
    };
  add(c1, r1, Math.PI, Math.PI * 2, n);
  add(c2, r2, 0, Math.PI, n);
  return pts;
}
function e3Arch(eng) {
  const L = e3Layout(eng);
  if (L !== "single") return L;
  const has = k => eng.groups.indexOf(k) >= 0;
  if (has("horiz")) return "cub";
  if (eng.stroke === "2T") return has("liquid") ? "2tl" : "2ta";
  if (has("liquid")) return "liq";
  if (has("cg")) return "cg";
  return "vert";
}
function e3DefaultFinish(eng) {
  const a = e3Arch(eng);
  return a === "cub" ? "black" : a === "vert" || a === "cg" ? "combo" : "silver";
}
const E3ARCH = {
  vert: {
    tilt: 0.17,
    depth: 0.9,
    clutch: [0.62, -0.15],
    out: [1.18, 0.32],
    gen: 0.5,
    caseP: [[-0.55, 0.52], [0.1, 0.6], [0.75, 0.66], [1.3, 0.5], [1.62, 0.1], [1.55, -0.42], [1.15, -0.78], [0.35, -0.86], [-0.45, -0.82], [-0.92, -0.5], [-1.0, -0.05], [-0.85, 0.32]],
    coverP: [[-0.62, 0.3], [0.1, 0.44], [0.9, 0.4], [1.28, 0.05], [1.18, -0.5], [0.62, -0.76], [-0.1, -0.74], [-0.6, -0.42]]
  },
  cg: null,
  liq: {
    tilt: 0.3,
    depth: 0.82,
    clutch: [0.6, -0.12],
    out: [1.12, 0.3],
    gen: 0.45,
    caseP: [[-0.5, 0.5], [0.2, 0.56], [0.85, 0.6], [1.3, 0.42], [1.5, 0.02], [1.4, -0.45], [1.0, -0.74], [0.3, -0.8], [-0.45, -0.76], [-0.85, -0.45], [-0.9, -0.02], [-0.75, 0.32]],
    coverP: [[-0.55, 0.28], [0.15, 0.4], [0.85, 0.36], [1.18, 0.02], [1.08, -0.46], [0.6, -0.7], [-0.05, -0.68], [-0.52, -0.38]]
  },
  "2tl": {
    tilt: 0.25,
    depth: 0.8,
    clutch: [0.58, -0.15],
    out: [1.08, 0.28],
    gen: 0.4,
    caseP: [[-0.48, 0.45], [0.2, 0.5], [0.85, 0.55], [1.25, 0.35], [1.42, -0.05], [1.3, -0.48], [0.9, -0.72], [0.25, -0.76], [-0.45, -0.7], [-0.82, -0.4], [-0.85, 0.0], [-0.7, 0.3]],
    coverP: [[-0.5, 0.25], [0.15, 0.36], [0.8, 0.32], [1.12, 0.0], [1.02, -0.44], [0.58, -0.66], [-0.05, -0.64], [-0.48, -0.36]]
  },
  cub: {
    tilt: 1.48,
    depth: 0.78,
    clutch: [0.55, -0.05],
    out: [1.05, 0.42],
    gen: 0.5,
    caseP: [[-0.6, 0.42], [-0.2, 0.62], [0.5, 0.72], [1.1, 0.62], [1.42, 0.3], [1.45, -0.2], [1.2, -0.58], [0.6, -0.72], [-0.1, -0.7], [-0.5, -0.5], [-0.62, -0.1]],
    coverP: [[-0.5, 0.35], [0.3, 0.56], [1.0, 0.5], [1.3, 0.15], [1.25, -0.36], [0.8, -0.62], [0.05, -0.62], [-0.45, -0.3]]
  }
};
E3ARCH.cg = E3ARCH.vert;
E3ARCH["2ta"] = Object.assign({}, E3ARCH["2tl"], {
  tilt: 0.2,
  depth: 0.85
});
E3ARCH.twin = Object.assign({}, E3ARCH.liq, {
  depth: 1.55,
  tilt: 0.3
});
E3ARCH.i3 = Object.assign({}, E3ARCH.liq, {
  depth: 1.95,
  tilt: 0.38
});
E3ARCH.i4 = Object.assign({}, E3ARCH.liq, {
  depth: 2.5,
  tilt: 0.45
});
E3ARCH.vtwin = Object.assign({}, E3ARCH.liq, {
  depth: 1.0
});
E3ARCH.boxer = Object.assign({}, E3ARCH.liq, {
  depth: 1.1
});
function e3Spline(pts, k) {
  const s = new THREE.Shape();
  s.moveTo(pts[0][0] * (k || 1), pts[0][1] * (k || 1));
  s.splineThru(pts.slice(1).concat([pts[0]]).map(p => new THREE.Vector2(p[0] * (k || 1), p[1] * (k || 1))));
  return s;
}
/* мягкая круглая точка для частиц (смесь, бензин, газы) */
let E3_SOFT = null;
function e3Soft() {
  if (E3_SOFT) return E3_SOFT;
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const x = c.getContext("2d"),
    g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.35, "rgba(255,255,255,.7)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  x.fillStyle = g;
  x.fillRect(0, 0, 64, 64);
  E3_SOFT = new THREE.CanvasTexture(c);
  return E3_SOFT;
}
/* поток частиц вдоль трубы: смесь (mist), бензин (fuel), горячие газы (hot, светятся) */
function e3Flow(n, kind) {
  const T = THREE,
    geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.BufferAttribute(new Float32Array(n * 3), 3));
  geo.setAttribute("color", new T.BufferAttribute(new Float32Array(n * 3), 3));
  const m = new T.Points(geo, new T.PointsMaterial({
    size: kind === "fuel" ? 0.09 : kind === "hot" ? 0.4 : kind === "air" ? 0.12 : 0.24,
    map: e3Soft(),
    vertexColors: true,
    transparent: true,
    opacity: kind === "mist" ? 0.6 : kind === "air" ? 0.45 : 1,
    depthWrite: false,
    blending: kind === "hot" ? T.AdditiveBlending : T.NormalBlending
  }));
  m.visible = false;
  m.frustumCulled = false;
  m.renderOrder = 3;
  m.userData.kind = kind;
  m.userData.rnd = Array.from({
    length: n
  }, () => [Math.random(), Math.random() * 2 - 1, Math.random() * 2 - 1, 0.65 + Math.random() * 0.7]);
  return m;
}
/* складчатый конусный фильтр «нулевик» */
function e3Pleated(r0, r1, h, n) {
  const g = new THREE.CylinderGeometry(r0, r1, h, n * 2, 8, true),
    P = g.attributes.position,
    row = n * 2 + 1;
  for (let i = 0; i < P.count; i++) {
    const seg = i % row,
      y = P.getY(i);
    if (seg % 2 && Math.abs(y) < h / 2 - h * 0.08) {
      P.setX(i, P.getX(i) * 0.9);
      P.setZ(i, P.getZ(i) * 0.9);
    }
  }
  g.computeVertexNormals();
  return g;
}
let E3_BUMP = null;
function e3Bump() {
  if (E3_BUMP) return E3_BUMP;
  const s = document.createElement("canvas");
  s.width = s.height = 96;
  const sx = s.getContext("2d");
  const im = sx.createImageData(96, 96);
  for (let i = 0; i < im.data.length; i += 4) {
    const v = 128 + (Math.random() - 0.5) * 50;
    im.data[i] = im.data[i + 1] = im.data[i + 2] = v;
    im.data[i + 3] = 255;
  }
  sx.putImageData(im, 0, 0);
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const x = c.getContext("2d");
  x.imageSmoothingEnabled = true;
  x.drawImage(s, 0, 0, 256, 256);
  E3_BUMP = new THREE.CanvasTexture(c);
  E3_BUMP.wrapS = E3_BUMP.wrapT = THREE.RepeatWrapping;
  E3_BUMP.repeat.set(1.6, 1.6);
  return E3_BUMP;
}
/* шлифованный металл крышек: тонкие горизонтальные штрихи шероховатости */
let E3_BRUSH = null;
function e3Brushed() {
  if (E3_BRUSH) return E3_BRUSH;
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const x = c.getContext("2d");
  x.fillStyle = "rgb(110,110,110)";
  x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 900; i++) {
    const v = 80 + Math.random() * 90;
    x.fillStyle = "rgba(" + v + "," + v + "," + v + ",0.35)";
    x.fillRect(Math.random() * 256, Math.random() * 256, 40 + Math.random() * 160, 1);
  }
  E3_BRUSH = new THREE.CanvasTexture(c);
  E3_BRUSH.wrapS = E3_BRUSH.wrapT = THREE.RepeatWrapping;
  return E3_BRUSH;
}
/* побежалость приёмной трубы: у головки синева, дальше золото, к концу — обычная сталь */
let E3_HEAT = null;
function e3HeatTint() {
  if (E3_HEAT) return E3_HEAT;
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 4;
  const x = c.getContext("2d"),
    g = x.createLinearGradient(0, 0, 256, 0);
  [[0, "#5b4a9e"], [0.18, "#7b5fb8"], [0.38, "#b8864a"], [0.55, "#d8b26a"], [0.78, "#c9ced3"], [1, "#d7dbdf"]].forEach(s => g.addColorStop(s[0], s[1]));
  x.fillStyle = g;
  x.fillRect(0, 0, 256, 4);
  E3_HEAT = new THREE.CanvasTexture(c);
  E3_HEAT.encoding = THREE.sRGBEncoding;
  return E3_HEAT;
}
function buildEngine3D(eng, finish) {
  const T = THREE,
    root = new T.Group(),
    internals = new T.Group(),
    outer = new T.Group();
  root.add(outer);
  root.add(internals);
  const has = k => eng.groups.indexOf(k) >= 0;
  const two = eng.stroke === "2T",
    liq = has("liquid"),
    dohc = has("dohc"),
    efi = has("efi"),
    horiz = has("horiz"),
    bal = has("balancer"),
    ohv = has("cg");
  const inst = eng.installed || [];
  const layout = e3Layout(eng),
    arch = e3Arch(eng),
    A = E3ARCH[arch] || E3ARCH.vert;
  const elec = /Электро|электро/.test(eng.start),
    kick = /Кик|кик/.test(eng.start),
    semi = /полуавтомат/.test(eng.gearbox);
  const fin = finish || e3DefaultFinish(eng);
  const bump = e3Bump(), brushed = e3Brushed();
  const caseCol = fin === "black" ? 0x1f2124 : fin === "bronze" ? 0x8a6c3e : 0x8c939a;
  const coverCol = fin === "black" ? 0x2a2d31 : fin === "bronze" ? 0xa8875a : 0xe2e5e8;
  const finCol = fin === "silver" ? 0xb8bec4 : fin === "bronze" ? 0x6e5432 : 0x22252a;
  const BASE = {
    cast: new T.MeshStandardMaterial({
      color: caseCol,
      metalness: fin === "black" ? 0.35 : 0.78,
      roughness: fin === "black" ? 0.6 : 0.52,
      bumpMap: bump,
      bumpScale: 0.012,
      roughnessMap: bump
    }),
    polish: new T.MeshStandardMaterial({
      color: coverCol,
      metalness: fin === "black" ? 0.4 : 0.95,
      roughness: fin === "black" ? 0.4 : 0.3,
      roughnessMap: fin === "black" ? null : brushed
    }),
    fin: new T.MeshStandardMaterial({
      color: finCol,
      metalness: fin === "silver" ? 0.75 : 0.4,
      roughness: 0.5
    }),
    black: new T.MeshStandardMaterial({
      color: 0x1d2024,
      metalness: 0.4,
      roughness: 0.55
    }),
    chrome: new T.MeshStandardMaterial({
      color: 0xffffff,
      metalness: 1,
      roughness: 0.06
    }),
    heat: new T.MeshStandardMaterial({
      color: 0xffffff,
      map: e3HeatTint(),
      metalness: 1,
      roughness: 0.2
    }),
    ti: new T.MeshStandardMaterial({
      color: 0x8aa6d8,
      metalness: 1,
      roughness: 0.2
    }),
    carbon: new T.MeshStandardMaterial({
      color: 0x24282c,
      metalness: 0.3,
      roughness: 0.28
    }),
    brass: new T.MeshStandardMaterial({
      color: 0xd4ad58,
      metalness: 1,
      roughness: 0.27
    }),
    zinc: new T.MeshStandardMaterial({
      color: 0xc9ccc4,
      metalness: 0.9,
      roughness: 0.35
    }),
    rubber: new T.MeshStandardMaterial({
      color: 0x1b1d20,
      metalness: 0,
      roughness: 0.88
    }),
    steel: new T.MeshStandardMaterial({
      color: 0xb4bbc2,
      metalness: 1,
      roughness: 0.28
    }),
    gear: new T.MeshStandardMaterial({
      color: 0x9aa2aa,
      metalness: 1,
      roughness: 0.32
    }),
    gold: new T.MeshStandardMaterial({
      color: 0xf0c040,
      metalness: 1,
      roughness: 0.25,
      emissive: 0x3a2800
    }),
    copper: new T.MeshStandardMaterial({
      color: 0xc27b3c,
      metalness: 1,
      roughness: 0.35
    }),
    red: new T.MeshStandardMaterial({
      color: 0xa82c22,
      metalness: 0.1,
      roughness: 0.5
    }),
    ceramic: new T.MeshStandardMaterial({
      color: 0xf4f4f2,
      metalness: 0,
      roughness: 0.25
    }),
    pod: new T.MeshStandardMaterial({
      color: 0xc8402c,
      metalness: 0,
      roughness: 0.75
    }),
    podBlack: new T.MeshStandardMaterial({
      color: 0x2b2e33,
      metalness: 0,
      roughness: 0.85
    }),
    blue: new T.MeshStandardMaterial({
      color: 0x3c7bd9,
      metalness: 0.2,
      roughness: 0.4
    }),
    glass: new T.MeshStandardMaterial({
      color: 0x9fc4dc,
      metalness: 0,
      roughness: 0.05,
      transparent: true,
      opacity: 0.6
    }),
    fire: new T.MeshBasicMaterial({
      color: 0xff8a2a,
      transparent: true,
      opacity: 0
    }),
    /* фрезерованные кромки рёбер: у чёрного цилиндра — светлый металл по краю */
    finEdge: new T.MeshStandardMaterial({
      color: fin === "black" ? 0x8d939a : fin === "bronze" ? 0xd8b680 : 0xe4e7ea,
      metalness: 0.95,
      roughness: 0.18,
      roughnessMap: brushed
    }),
    fuelLiq: new T.MeshStandardMaterial({
      color: 0xf2a428,
      metalness: 0,
      roughness: 0.08,
      transparent: true,
      opacity: 0.82,
      emissive: 0x3a1e00
    }),
    clear: new T.MeshStandardMaterial({
      color: 0xdfe9ee,
      metalness: 0,
      roughness: 0.06,
      transparent: true,
      opacity: 0.3,
      depthWrite: false
    }),
    paper: new T.MeshStandardMaterial({
      color: 0xf1ead8,
      metalness: 0,
      roughness: 0.9
    })
  };
  BASE.heat.name = "heat";
  const cache = {},
    meshes = [];
  function mat(area, key, shell) {
    const k = area + "|" + key + (shell ? "|s" : "");
    if (!cache[k]) {
      cache[k] = BASE[key].clone();
      cache[k].userData = {
        area: area,
        shell: !!shell,
        baseOpacity: cache[k].opacity,
        baseTransparent: cache[k].transparent
      };
    }
    return cache[k];
  }
  function M(geo, area, key, parent, shell) {
    const m = new T.Mesh(geo, mat(area, key, shell));
    m.castShadow = m.receiveShadow = true;
    m.userData.area = area;
    (parent || outer).add(m);
    meshes.push(m);
    return m;
  }
  function MF(geo, area, k1, k2, parent, shell) {
    const m = new T.Mesh(geo, [mat(area, k1, shell), mat(area, k2, shell)]);
    m.castShadow = m.receiveShadow = true;
    m.userData.area = area;
    (parent || outer).add(m);
    meshes.push(m);
    return m;
  }
  function tag(o, det) {
    o.traverse(x => {
      if (x.isMesh) x.userData.det = det;
    });
    return o;
  }
  function bolt(area, x, y, z, r, parent, axis) {
    const g = e3Bolt(r || 0.032, (r || 0.032) * 0.9);
    if (axis === "x") g.rotateY(Math.PI / 2);
    const b = M(g, area, "steel", parent);
    b.position.set(x, y, z);
    return b;
  }

  /* ---------- картер и крышки ---------- */
  const caseDepth = A.depth,
    zR = caseDepth / 2 + 0.05,
    zL = -caseDepth / 2 - 0.05;
  M(e3Extrude(e3Spline(A.caseP), caseDepth, 0.045, 48), "oil", "cast", outer, true);
  /* литые рёбра жёсткости по картеру — с обеих сторон, вдоль контура */
  [1, -1].forEach(sd => {
    const rib = new THREE.CatmullRomCurve3(A.caseP.map(p => new T.Vector3(p[0] * 0.8 + 0.1, p[1] * 0.8 - 0.03, sd * (caseDepth / 2 + 0.035))), true);
    M(new T.TubeGeometry(rib, 90, 0.018, 6, true), "oil", "cast", outer, true);
  });
  /* линия разъёма половин картера */
  M(e3Extrude(e3Spline(A.caseP, 1.004), 0.012, 0, 40), "oil", "black", outer, true);
  const clutchC = A.clutch,
    outC = A.out;
  /* правая крышка: плоская часть + купол сцепления */
  const rc = M(e3Extrude(e3Spline(A.coverP), 0.07, 0.025, 40), "clutch", "polish", outer, true);
  rc.position.z = zR;
  const rim = new THREE.CatmullRomCurve3(A.coverP.map(p => new T.Vector3(p[0] * 0.985, p[1] * 0.985, zR + 0.07)), true);
  M(new T.TubeGeometry(rim, 80, 0.022, 8, true), "clutch", "polish", outer, true);
  const dome = M(e3Cover(0.45, 0.26), "clutch", "polish", outer, true);
  dome.position.set(clutchC[0], clutchC[1], zR + 0.05);
  const domeRing = M(new T.TorusGeometry(0.43, 0.02, 8, 48), "clutch", "black", outer);
  domeRing.position.set(clutchC[0], clutchC[1], zR + 0.06);
  for (let i = 0; i < A.coverP.length; i++) {
    const p = A.coverP[i],
      q = A.coverP[(i + 1) % A.coverP.length];
    [0, 0.5].forEach(t => bolt("clutch", (p[0] + (q[0] - p[0]) * t) * 0.93, (p[1] + (q[1] - p[1]) * t) * 0.93, zR + 0.06, 0.03));
  }
  for (let i = 0; i < 5; i++) {
    const a = i / 5 * Math.PI * 2 + 0.4;
    bolt("clutch", clutchC[0] + Math.cos(a) * 0.34, clutchC[1] + Math.sin(a) * 0.34, zR + 0.2, 0.026);
  }
  if (!two && arch !== "cub") {
    const sight = tag(M(e3Cyl(0.055, 0.03, 24, "z"), "oil", "glass"), "filler");
    sight.position.set(clutchC[0] - 0.35, clutchC[1] - 0.42, zR + 0.06);
  }
  const fillerX = arch === "cub" ? 0.95 : 1.0,
    fillerY = arch === "cub" ? 0.45 : 0.3;
  const filler = tag(M(e3Cyl(0.075, 0.12, 20), "oil", "black"), "filler");
  filler.position.set(fillerX, fillerY + 0.1, zR - 0.02);
  tag(M(e3Cyl(0.03, 0.12, 12, "x"), "oil", "black"), "filler").position.set(fillerX, fillerY + 0.17, zR - 0.02);
  if (!two && (has("cb") || has("zs4v") || dohc || has("jp") || has("eu"))) {
    const fc = tag(M(e3Cover(0.15, 0.05), "oil", "polish"), "oilfilter");
    fc.position.set(-0.25, -0.35, zR + 0.06);
    for (let i = 0; i < 3; i++) {
      const a = i / 3 * Math.PI * 2 + 0.5;
      tag(bolt("oil", -0.25 + Math.cos(a) * 0.11, -0.35 + Math.sin(a) * 0.11, zR + 0.11, 0.022), "oilfilter");
    }
  }
  /* левая крышка генератора */
  const gR = A.gen;
  const gc = M(e3Cover(gR, 0.24), "gen", "polish", outer, true);
  gc.position.set(0, 0, zL);
  gc.rotation.y = Math.PI;
  for (let i = 0; i < 6; i++) {
    const a = i / 6 * Math.PI * 2 + 0.3;
    bolt("gen", Math.cos(a) * (gR - 0.06), Math.sin(a) * (gR - 0.06), zL - 0.05, 0.03);
  }
  const cap = M(e3Cyl(0.11, 0.06, 32, "z"), "gen", "chrome");
  cap.position.set(0, 0, zL - 0.26);
  M(e3Cyl(0.05, 0.04, 6, "z"), "gen", "steel").position.set(0.22, 0.2, zL - 0.15);
  /* левая крышка звезды */
  const spc = M(e3Extrude(e3RoundRect(0.62, 0.46, 0.14), 0.06, 0.015, 10), "gearbox", "polish");
  spc.position.set(outC[0] - 0.12, outC[1] - 0.02, zL - 0.02);
  spc.rotation.z = 0.15;
  [[-0.2, 0.15], [0.12, 0.17], [-0.25, -0.15]].forEach(p => bolt("gearbox", outC[0] - 0.12 + p[0], outC[1] + p[1], zL - 0.07, 0.025));
  /* провода генератора */
  M(new T.TubeGeometry(new T.CatmullRomCurve3([new T.Vector3(0.25, 0.4, zL - 0.08), new T.Vector3(0.45, 0.75, zL - 0.15), new T.Vector3(0.3, 1.2, zL - 0.2)]), 20, 0.035, 8), "gen", "black");
  /* сливная пробка, крепления */
  const drain = tag(M(new T.CylinderGeometry(0.06, 0.06, 0.08, 6), "oil", "steel"), "drain");
  drain.position.set(0.3, A.caseP.reduce((m, p) => Math.min(m, p[1]), 0) - 0.04, 0);
  [[A.caseP[0][0] + 0.15, A.caseP[0][1] - 0.15], [1.3, -0.35], [0.4, -0.7]].forEach(p => {
    const b = M(e3Cyl(0.055, caseDepth + 0.24, 6, "z"), "oil", "steel");
    b.position.set(p[0], p[1], 0);
  });
  /* стартер */
  if (elec) {
    const sp = arch === "cub" ? [0.25, -0.62] : [0.55, 0.66];
    tag(M(e3Cyl(0.13, 0.6, 28, "z"), "gen", "black"), "starter").position.set(sp[0], sp[1], -0.05);
    tag(M(e3Cyl(0.135, 0.07, 28, "z"), "gen", "polish"), "starter").position.set(sp[0], sp[1], -0.36);
    M(new T.TubeGeometry(new T.CatmullRomCurve3([new T.Vector3(sp[0], sp[1] + 0.12, 0.15), new T.Vector3(sp[0] - 0.1, sp[1] + 0.35, 0.3), new T.Vector3(sp[0] - 0.4, sp[1] + 0.5, 0.35)]), 16, 0.03, 8), "gen", "red");
  }
  /* переключение передач и подножки */
  if (semi) {
    const lever = tag(M(new T.BoxGeometry(1.5, 0.06, 0.06), "gearbox", "black"), "shift");
    lever.position.set(0.2, -0.82, zL - 0.2);
    lever.rotation.z = -0.08;
    [-0.5, 0.9].forEach((x, i) => {
      const pad = tag(M(e3Cyl(0.05, 0.22, 12, "z"), "gearbox", "rubber"), "shift");
      pad.position.set(x, -0.82 + (i ? -0.11 : 0.06), zL - 0.32);
    });
    M(e3Cyl(0.035, 0.12, 12, "z"), "gearbox", "steel").position.set(0.2, -0.78, zL - 0.12);
    const bar = tag(M(e3Cyl(0.05, caseDepth + 2.0, 16, "z"), "oil", "black"), "pegs");
    bar.position.set(0.45, -0.88, 0);
    [-1, 1].forEach(s => {
      const peg = tag(M(e3Cyl(0.075, 0.42, 16, "z"), "oil", "rubber"), "pegs");
      peg.position.set(0.45, -0.88, s * (caseDepth / 2 + 0.95));
    });
  } else {
    const sh = tag(M(new T.BoxGeometry(0.62, 0.06, 0.05), "gearbox", "black"), "shift");
    sh.position.set(outC[0] - 0.85, outC[1] - 0.9, zL - 0.14);
    sh.rotation.z = 0.35;
    tag(M(e3Cyl(0.05, 0.18, 12, "z"), "gearbox", "rubber"), "shift").position.set(outC[0] - 1.13, outC[1] - 1.0, zL - 0.2);
  }
  const carm = M(new T.BoxGeometry(0.06, 0.2, 0.05), "clutch", "steel");
  carm.position.set(clutchC[0] + 0.3, clutchC[1] + 0.48, zR - 0.02);
  carm.rotation.z = -0.5;
  M(new T.TubeGeometry(new T.CatmullRomCurve3([new T.Vector3(clutchC[0] + 0.36, clutchC[1] + 0.58, zR - 0.02), new T.Vector3(clutchC[0] + 0.3, clutchC[1] + 1.1, zR + 0.05), new T.Vector3(clutchC[0] - 0.1, clutchC[1] + 1.9, zR + 0.1)]), 20, 0.022, 8), "clutch", "black");
  if (kick) {
    const kg = new T.Group();
    kg.position.set(clutchC[0] + 0.45, clutchC[1] + 0.05, zR + 0.12);
    outer.add(kg);
    const k1 = M(new T.BoxGeometry(0.08, 0.72, 0.06), "clutch", "black", kg);
    k1.position.y = -0.33;
    kg.rotation.z = -0.5;
    M(e3Cyl(0.06, 0.12, 12, "z"), "clutch", "steel", kg);
    const kp = M(e3Cyl(0.045, 0.22, 12, "z"), "clutch", "rubber", kg);
    kp.position.set(0, -0.68, 0.08);
    tag(kg, "kick");
  }

  /* ---------- цилиндры ---------- */
  const cyls = [];
  const tilt = A.tilt;
  const D2R = Math.PI / 180;
  const cfgs = layout === "i4" ? [[-0.93, 0], [-0.31, 180], [0.31, 540], [0.93, 360]].map(c => ({
    tilt: tilt,
    z: c[0],
    ph: c[1] * D2R
  })) : layout === "i3" ? [[-0.62, 0], [0, 240], [0.62, 480]].map(c => ({
    tilt: tilt,
    z: c[0],
    ph: c[1] * D2R
  })) : layout === "twin" ? [{
    tilt: tilt,
    z: -0.42,
    ph: 0
  }, {
    tilt: tilt,
    z: 0.42,
    ph: (eng.crankPhase || 270) * Math.PI / 180
  }] : layout === "vtwin" ? [{
    tilt: 0.4,
    z: -0.08,
    ph: 0.4
  }, {
    tilt: -0.4,
    z: 0.08,
    ph: -0.4
  }] : layout === "boxer" ? [{
    boxer: 1,
    z: 0,
    ph: 0
  }, {
    boxer: -1,
    z: 0,
    ph: 0
  }] : [{
    tilt: tilt,
    z: 0,
    ph: 0
  }];
  const finW = arch === "cub" ? 1.0 : arch === "2ta" ? 1.3 : 1.22,
    finD = arch === "cub" ? 0.96 : arch === "2ta" ? 1.12 : 1.0,
    finR = arch === "cub" ? 0.12 : 0.18;
  cfgs.forEach((cf, ci) => {
    const G = new T.Group(),
      I = new T.Group();
    if (cf.boxer) {
      const Y = new T.Vector3(0, 0, cf.boxer),
        Z = new T.Vector3(1, 0, 0),
        X = new T.Vector3().crossVectors(Y, Z);
      G.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(X, Y, Z));
      G.position.set(0, 0.25, 0);
    } else {
      G.rotation.z = cf.tilt;
      G.position.z = cf.z;
    }
    outer.add(G);
    G.add(I);
    I.visible = false;
    /* цилиндр */
    if (liq) {
      M(e3Extrude(e3RoundRect(0.88, 0.8, 0.14), 0.88, 0.04).rotateX(Math.PI / 2).translate(0, 1.04, 0), "cyl", "cast", G, true);
      M(e3Cyl(0.07, 0.18, 16, "x"), "cooling", "cast", G).position.set(-0.5, 1.25, 0.15);
    } else {
      M(e3Cyl(0.36, 0.95, 32), "cyl", "fin", G, true).position.y = 1.04;
      const n = 16;
      for (let i = 0; i < n; i++) {
        const k = 1 - i * 0.008;
        const f = MF(e3Extrude(e3RoundRect(finW * k, finD * k, finR), 0.012, 0.004, 4).rotateX(Math.PI / 2), "cyl", "fin", "finEdge", G, true);
        f.position.y = 0.66 + i * 0.054;
      }
      if (ohv) {
        M(e3Cyl(0.06, 1.05, 16), "head", "polish", G).position.set(0.12, 1.12, 0.52);
        [0.62, 1.62].forEach(y => M(e3Cyl(0.075, 0.05, 16), "head", "steel", G).position.set(0.12, y, 0.52));
      }
    }
    M(e3Extrude(e3RoundRect(0.98, 0.9, 0.1), 0.06, 0.012).rotateX(Math.PI / 2), "cyl", "cast", G, true).position.y = 0.6;
    [[-0.38, 0.38], [0.38, 0.38], [-0.38, -0.38], [0.38, -0.38]].forEach(p => {
      const nn = M(new T.CylinderGeometry(0.042, 0.042, 0.05, 6), "cyl", "steel", G);
      nn.position.set(p[0], 0.66, p[1]);
    });
    /* головка */
    if (two) {
      if (liq) {
        M(e3Extrude(e3RoundRect(0.92, 0.84, 0.16), 0.24, 0.04).rotateX(Math.PI / 2), "head", "cast", G, true).position.y = 1.58;
        M(e3Cyl(0.08, 0.16, 16), "cooling", "cast", G).position.set(0, 1.78, 0.25);
        const pv = M(new T.BoxGeometry(0.3, 0.26, 0.2), "exhaust", "cast", G, true);
        pv.position.set(-0.25, 0.95, -0.5);
        bolt("exhaust", -0.25, 0.95, -0.62, 0.03, G);
      } else {
        for (let i = 0; i < 5; i++) {
          const k = 1 - i * 0.08;
          MF(e3Extrude(e3RoundRect(finW * 1.05 * k, finD * 1.05 * k, 0.2), 0.03, 0.009, 6).rotateX(Math.PI / 2), "head", "fin", "finEdge", G, true).position.y = 1.52 + i * 0.07;
        }
        M(new T.SphereGeometry(0.42, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.55, 1), "head", "fin", G, true).position.y = 1.5;
      }
      [-0.38, 0.38].forEach(x => [-0.34, 0.34].forEach(z => {
        const nn = M(new T.CylinderGeometry(0.04, 0.04, 0.06, 6), "head", "steel", G);
        nn.position.set(x, 1.52, z);
      }));
    } else {
      M(e3Extrude(e3RoundRect(1.1, 0.96, 0.12), 0.4, 0.035).rotateX(Math.PI / 2), "head", "cast", G, true).position.y = 1.72;
      if (!liq) for (let i = 0; i < 6; i++) MF(e3Extrude(e3RoundRect(finW * 1.04, finD * 1.04, finR), 0.012, 0.004, 4).rotateX(Math.PI / 2), "head", "fin", "finEdge", G, true).position.y = 1.53 + i * 0.056;
      if (ohv) {
        tag(M(e3Extrude(e3RoundRect(0.86, 0.7, 0.12), 0.18, 0.035).rotateX(Math.PI / 2), "head", "polish", G, true), "valvecover").position.y = 2.02;
        [-0.24, 0.24].forEach(x => M(new T.CylinderGeometry(0.05, 0.05, 0.08, 6), "head", "steel", G).position.set(x, 2.14, 0));
      } else if (dohc) {
        tag(M(e3Extrude(e3RoundRect(0.98, 0.84, 0.2), 0.3, 0.05, 14).rotateX(Math.PI / 2), "head", "polish", G, true), "valvecover").position.y = 2.08;
        [-0.22, 0.22].forEach(x => {
          const b = M(e3Cyl(0.15, 0.86, 32, "z"), "head", "polish", G, true);
          b.position.set(x, 2.2, 0);
        });
        [[-0.42, 2.0], [0.42, 2.0], [-0.42, 2.18], [0.42, 2.18], [0, 2.3]].forEach(p => bolt("head", p[0], p[1], 0.43, 0.026, G));
      } else {
        tag(M(e3Extrude(e3RoundRect(0.94, 0.82, 0.22), 0.26, 0.05, 14).rotateX(Math.PI / 2), "head", "polish", G, true), "valvecover").position.y = 2.05;
        [[-0.5, 1], [0.5, -1]].forEach(s => {
          const capT = tag(M(e3Cyl(0.13, 0.08, 32, "x"), "head", "polish", G), "valvecover");
          capT.position.set(s[0], 1.95, 0);
          const hx = M(new T.CylinderGeometry(0.05, 0.05, 0.06, 6).rotateZ(Math.PI / 2), "head", "steel", G);
          hx.position.set(s[0] * 1.1, 1.95, 0);
        });
        [[-0.38, 0.38], [0.38, 0.38], [-0.38, -0.38], [0.38, -0.38]].forEach(p => bolt("head", p[0], 2.19, p[1], 0.026, G, null));
      }
      if (liq) {
        const outl = M(e3Cyl(0.075, 0.2, 16, "z"), "cooling", "cast", G);
        outl.position.set(-0.2, 1.72, 0.55);
      }
      const ct = M(new T.BoxGeometry(0.14, 0.16, 0.16), "timing", "cast", G);
      ct.position.set(0.44, 1.15, -0.28);
      bolt("timing", 0.53, 1.15, -0.28, 0.045, G, "x");
    }
    /* свеча (слева, у 2T — сверху) */
    const plug = new T.Group();
    G.add(plug);
    if (two) plug.position.set(0, liq ? 1.83 : 1.75, 0);else {
      plug.position.set(-0.05, 1.82, -0.48);
      plug.rotation.x = -Math.PI / 2 + 0.25;
    }
    M(new T.CylinderGeometry(0.05, 0.05, 0.06, 6), "spark", "steel", plug);
    M(new T.CylinderGeometry(0.04, 0.045, 0.14, 16), "spark", "ceramic", plug).position.y = 0.09;
    M(new T.CylinderGeometry(0.075, 0.07, 0.34, 16), "spark", "red", plug).position.y = 0.3;
    const lead = new T.CatmullRomCurve3([new T.Vector3(0, 0.46, 0), new T.Vector3(0.1, 0.8, 0.2), new T.Vector3(0.6, 1.0, 0.4)]);
    M(new T.TubeGeometry(lead, 16, 0.025, 8), "spark", "black", plug);
    /* выпускной порт */
    const exP = two ? new T.Vector3(-0.5, 1.02, 0) : new T.Vector3(-0.57, 1.72, 0);
    M(e3Cyl(0.14, 0.08, 24, "x"), "exhaust", "polish", G).position.copy(exP);
    [-0.1, 0.1].forEach(dz => bolt("exhaust", exP.x - 0.05, exP.y + (dz > 0 ? 0.11 : -0.11), dz * 0.5, 0.028, G, "x"));
    /* впуск и карбюратор */
    const inP = two ? new T.Vector3(0.48, 0.82, 0) : new T.Vector3(0.57, 1.72, 0);
    const inPort = inP.clone();
    if (arch === "cub" && !two) {
      const man = new T.CatmullRomCurve3([inP.clone(), inP.clone().add(new T.Vector3(0.2, 0, 0)), inP.clone().add(new T.Vector3(0.35, 0.15, 0)), inP.clone().add(new T.Vector3(0.4, 0.35, 0))]);
      M(new T.TubeGeometry(man, 20, 0.11, 16), "carb", "cast", G);
      inP.add(new T.Vector3(0.4, 0.42, 0));
    }
    const ax = arch === "cub" && !two ? "y" : "x",
      dir = ax === "y" ? new T.Vector3(0, 1, 0) : new T.Vector3(1, 0, 0);
    const at = d => inP.clone().add(dir.clone().multiplyScalar(d));
    const geoAx = (r, h) => ax === "y" ? e3Cyl(r, h, 24) : e3Cyl(r, h, 24, "x");
    tag(M(geoAx(0.14, 0.24), "carb", "rubber", G), "intake").position.copy(at(0.12));
    [0.03, 0.21].forEach(d => {
      const cl = M(new T.TorusGeometry(0.145, 0.012, 6, 24), "carb", "steel", G);
      if (ax === "x") cl.rotation.y = Math.PI / 2;else cl.rotation.x = Math.PI / 2;
      cl.position.copy(at(d));
    });
    if (efi && !two) {
      tag(M(geoAx(0.17, 0.36), "carb", "cast", G), "throttlebody").position.copy(at(0.42));
      const inj = M(e3Cyl(0.05, 0.24, 16), "carb", "black", G);
      inj.position.copy(at(0.2)).add(new T.Vector3(0, 0.2, 0.15));
      inj.rotation.z = -0.4;
    } else {
      /* корпус карбюратора — литой цинк (PE/PZ серебристые), PWK — тёмный анод */
      const cm = inst.indexOf("pwk") >= 0 || inst.indexOf("pwk28") >= 0 ? "black" : "zinc";
      const body = M(geoAx(0.17, 0.42), "carb", cm, G);
      body.position.copy(at(0.44));
      /* фланцы на входе и выходе */
      [0.24, 0.64].forEach(d => M(geoAx(0.205, 0.045), "carb", cm, G).position.copy(at(d)));
      const tw = M(e3Cyl(0.13, 0.3, 28), "carb", cm, G);
      tw.position.copy(at(0.44)).add(ax === "y" ? new T.Vector3(0.28, 0, 0) : new T.Vector3(0, 0.28, 0));
      if (ax === "y") tw.rotation.z = Math.PI / 2;
      const twCap = M(e3Cover(0.14, 0.07), "carb", "chrome", G);
      twCap.rotation.x = -Math.PI / 2;
      twCap.position.copy(at(0.44)).add(ax === "y" ? new T.Vector3(0.44, 0, 0) : new T.Vector3(0, 0.43, 0));
      if (ax === "y") twCap.rotation.set(0, 0, -Math.PI / 2);
      /* регулятор троса газа на крышке башни */
      const adj = M(e3Cyl(0.035, 0.12, 12), "carb", "steel", G);
      adj.position.copy(at(0.44)).add(ax === "y" ? new T.Vector3(0.52, 0, 0) : new T.Vector3(0, 0.51, 0));
      if (ax === "y") adj.rotation.z = Math.PI / 2;
      /* поплавковая камера: литой короб с четырьмя винтами, снизу — сливной винт и дренажные трубки */
      if (ax === "x") {
        const bowl = M(e3Extrude(e3RoundRect(0.36, 0.32, 0.08), 0.24, 0.025, 8).rotateX(Math.PI / 2), "carb", cm, G);
        bowl.position.copy(at(0.44)).add(new T.Vector3(0, -0.26, 0));
        [[-0.14, -0.13], [0.14, -0.13], [-0.14, 0.13], [0.14, 0.13]].forEach(q => bolt("carb", at(0.44).x + q[0], at(0.44).y - 0.17, at(0.44).z + q[1], 0.018, G));
        M(e3Cyl(0.03, 0.05, 6), "carb", "steel", G).position.copy(at(0.44)).add(new T.Vector3(0.06, -0.41, 0));
        [-0.05, 0.05].forEach((dz, k) => {
          const o = at(0.44).add(new T.Vector3(-0.06 + k * 0.03, -0.38, dz));
          M(new T.TubeGeometry(new T.CatmullRomCurve3([o, o.clone().add(new T.Vector3(-0.02, -0.25, 0.02)), o.clone().add(new T.Vector3(-0.08, -0.62, 0.05 + k * 0.04))]), 12, 0.014, 6), "carb", "clear", G);
        });
        /* рычажок подсоса и винт холостых с пружиной */
        const ch = M(new T.BoxGeometry(0.16, 0.035, 0.025), "carb", "black", G);
        ch.position.copy(at(0.3)).add(new T.Vector3(0, 0.05, 0.21));
        ch.rotation.z = 0.5;
        const idl = M(e3Cyl(0.022, 0.16, 10, "z"), "carb", "brass", G);
        idl.position.copy(at(0.52)).add(new T.Vector3(0, -0.08, 0.24));
        const spr = M(new T.TorusGeometry(0.026, 0.006, 5, 10), "carb", "steel", G);
        spr.position.copy(at(0.52)).add(new T.Vector3(0, -0.08, 0.2));
      } else {
        const bowl = M(e3Cyl(0.16, 0.2, 28), "carb", cm, G);
        bowl.position.copy(at(0.44)).add(new T.Vector3(-0.27, 0, 0));
        bowl.rotation.z = Math.PI / 2;
        M(e3Cyl(0.035, 0.06, 6), "carb", "steel", G).position.copy(at(0.44)).add(new T.Vector3(-0.4, 0, 0));
      }
      M(e3Cyl(0.03, 0.08, 12, "z"), "carb", "steel", G).position.copy(at(0.36)).add(new T.Vector3(0, 0, 0.22));
    }
    tag(M(geoAx(0.2, 0.36), "carb", "rubber", G), "airbox").position.copy(at(0.84));
    if (inst.indexOf("filter") >= 0 || !efi && ax === "x") {
      const pod = tag(M(e3Pleated(0.2, 0.3, 0.42, 26), "carb", inst.indexOf("filter") >= 0 ? "pod" : "podBlack", G), "airbox");
      pod.material.side = T.DoubleSide;
      if (ax === "x") pod.rotation.z = -Math.PI / 2;
      pod.position.copy(at(1.2));
      const capE = tag(M(new T.CylinderGeometry(0.205, 0.205, 0.03, 32), "carb", "chrome", G), "airbox");
      if (ax === "x") capE.rotation.z = -Math.PI / 2;
      capE.position.copy(at(1.42));
      const capB = tag(M(new T.CylinderGeometry(0.3, 0.3, 0.04, 32), "carb", "rubber", G), "airbox");
      if (ax === "x") capB.rotation.z = -Math.PI / 2;
      capB.position.copy(at(0.99));
    } else {
      /* корпус воздушного фильтра — скруглённый пластик */
      const bx = e3Extrude(e3RoundRect(ax === "x" ? 0.42 : 0.58, ax === "x" ? 0.58 : 0.42, 0.12), 0.6, 0.05, 10);
      const box = tag(M(bx, "carb", "rubber", G), "airbox");
      box.position.copy(at(1.22));
    }

    /* тросы, бензошланг, сапун, маслотрубка */
    const towerTop = at(0.44).add(ax === "y" ? new T.Vector3(0.45, 0, 0) : new T.Vector3(0, 0.46, 0));
    if (!efi || two) M(new T.TubeGeometry(new T.CatmullRomCurve3([towerTop, towerTop.clone().add(new T.Vector3(-0.05, 0.35, 0.05)), towerTop.clone().add(new T.Vector3(-0.35, 1.0, 0.25))]), 20, 0.022, 8), "carb", "black", G);
    const nip = efi && !two ? at(0.2).add(new T.Vector3(0, 0.36, 0.15)) : at(0.36).add(new T.Vector3(0, 0, 0.26));
    const fuelCurve = new T.CatmullRomCurve3([nip.clone().add(new T.Vector3(-0.1, 0.95, 0.3)), nip.clone().add(new T.Vector3(0.06, 0.4, 0.22)), nip.clone()]);
    /* бензошланг прозрачный: видно, как идёт бензин; сверху кран, посередине фильтр-колбочка */
    const fuelHose = new T.Mesh(new T.TubeGeometry(fuelCurve, 30, 0.034, 10), mat("carb", "clear"));
    fuelHose.renderOrder = 2;
    G.add(fuelHose);
    tag(M(new T.TubeGeometry(fuelCurve, 30, 0.02, 8), "carb", "fuelLiq", G), "fuelhose");
    const tapP = fuelCurve.getPoint(0),
      tapB = tag(M(new T.BoxGeometry(0.14, 0.12, 0.1), "carb", "black", G), "fuelhose");
    tapB.position.copy(tapP).add(new T.Vector3(0, 0.07, 0));
    const tapL = tag(M(new T.BoxGeometry(0.18, 0.03, 0.03), "carb", "black", G), "fuelhose");
    tapL.position.copy(tapP).add(new T.Vector3(0.06, 0.08, 0.07));
    tapL.rotation.z = 0.4;
    const fpos = fuelCurve.getPoint(0.42),
      ftan = fuelCurve.getTangent(0.42),
      fq = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), ftan);
    const fglass = tag(M(new T.CylinderGeometry(0.06, 0.06, 0.18, 16), "carb", "clear", G), "fuelhose");
    fglass.position.copy(fpos);
    fglass.quaternion.copy(fq);
    fglass.renderOrder = 2;
    const fpaper = tag(M(new T.CylinderGeometry(0.038, 0.038, 0.13, 16), "carb", "paper", G), "fuelhose");
    fpaper.position.copy(fpos);
    fpaper.quaternion.copy(fq);
    const fliq = tag(M(new T.CylinderGeometry(0.055, 0.055, 0.09, 16), "carb", "fuelLiq", G), "fuelhose");
    fliq.position.copy(fpos).addScaledVector(ftan, -0.04);
    fliq.quaternion.copy(fq);
    if (!two) M(new T.TubeGeometry(new T.CatmullRomCurve3([new T.Vector3(0.3, 2.3, 0), new T.Vector3(0.8, 2.45, 0.05), new T.Vector3(1.2, 2.0, 0.15)]), 20, 0.03, 8), "head", "rubber", G);
    if (!two && !liq && arch !== "cub" && (arch === "vert" || arch === "cg")) {
      const oc = new T.CatmullRomCurve3([new T.Vector3(0.48, 0.66, 0.4), new T.Vector3(0.62, 1.15, 0.46), new T.Vector3(0.5, 1.78, 0.44)]);
      M(new T.TubeGeometry(oc, 24, 0.022, 8), "oil", "chrome", G);
      [oc.getPoint(0), oc.getPoint(1)].forEach(pp => {
        const bj = M(e3Bolt(0.04, 0.05), "oil", "steel", G);
        bj.position.copy(pp);
      });
    }
    const flowPts = two ? [at(1.22), at(0.84), at(0.44), at(0.12), inPort.clone(), new T.Vector3(0.2, 0.5, 0)] : arch === "cub" ? [at(1.22), at(0.84), at(0.44), at(0.12), inPort.clone().add(new T.Vector3(0.38, 0.3, 0)), inPort.clone().add(new T.Vector3(0.18, 0.02, 0)), inPort.clone(), new T.Vector3(0.3, 1.66, 0), new T.Vector3(0.17, 1.56, 0)] : [at(1.22), at(0.84), at(0.44), at(0.12), inPort.clone(), new T.Vector3(0.3, 1.66, 0), new T.Vector3(0.17, 1.56, 0)];
    const mkFlow = (n, parent, kind) => {
      const m = e3Flow(n, kind || "mist");
      parent.add(m);
      return m;
    };
    /* воздух снаружи затягивает в фильтр */
    const mouth = at(1.46),
      airPts = [mouth.clone().add(new T.Vector3(ax === "y" ? 0.2 : 1.1, ax === "y" ? 1.0 : 0.25, 0.15)), mouth.clone().add(new T.Vector3(ax === "y" ? 0.08 : 0.55, ax === "y" ? 0.5 : 0.1, 0.05)), mouth.clone()];

    /* внутренности: поршень, шатун, клапаны с кулачками */
    const RC = 0.29;
    const piston = new T.Group();
    I.add(piston);
    M(e3Cyl(0.33, 0.32, 32), "cyl", "cast", piston);
    [0.11, 0.07, 0.03].forEach(y => {
      const r = M(new T.TorusGeometry(0.332, 0.008, 6, 32).rotateX(Math.PI / 2), "cyl", "steel", piston);
      r.position.y = y;
    });
    M(e3Cyl(0.06, 0.5, 16, "z"), "cyl", "steel", piston);
    const rod = tag(M(new T.BoxGeometry(0.1, 1, 0.08), "cyl", "steel", I), "rod");
    const chamber = tag(M(e3Cyl(0.33, 0.1, 32), "cyl", "fire", I), "piston");
    chamber.position.y = 1.44;
    tag(piston, "piston");
    chamber.material = chamber.material.clone();
    const parts = {
      G: G,
      I: I,
      piston: piston,
      rod: rod,
      chamber: chamber,
      ph: cf.ph,
      valves: [],
      cams: [],
      inOpen: 0,
      exOpen: 0,
      inFlow: {
        curve: new T.CatmullRomCurve3(flowPts),
        mesh: mkFlow(84, G, "mist"),
        s: 0
      },
      fuel: {
        curve: fuelCurve,
        mesh: mkFlow(16, G, "fuel"),
        s: 0
      },
      airIn: {
        curve: new T.CatmullRomCurve3(airPts),
        mesh: mkFlow(26, G, "air"),
        s: 0
      }
    };
    if (!two) {
      const four = /4 клап|8 клап|RFVC/.test(eng.cam) || has("zs4v") || dohc;
      const zs = four ? [-0.12, 0.12] : [0];
      const LMAX = 0.11;
      const mt = 2 * 0.13 / 14;
      const makeCam = (cx, lobes) => {
        const cam = new T.Group();
        I.add(cam);
        cam.position.set(cx, 2.06, 0);
        M(e3Cyl(0.04, 0.9, 12, "z"), "head", "steel", cam);
        lobes.forEach(lb => {
          const lob = new T.Shape();
          lob.absarc(0, 0, 0.07, Math.PI * 0.1, Math.PI * 0.9, true);
          lob.quadraticCurveTo(0, 0.18, 0.07 * Math.cos(Math.PI * 0.1), 0.07 * Math.sin(Math.PI * 0.1));
          const lm = M(e3Extrude(lob, 0.05, 0.004), "head", "gold", cam);
          lm.position.z = lb.z;
          lm.rotation.z = lb.beta - Math.PI / 2;
        });
        M(e3GearT(28, mt, 0.04, 0.05), "timing", "gear", cam).position.z = -0.36;
        tag(cam, "cam");
        parts.cams.push(cam);
        return cam;
      };
      const BETA = {
        in: -Math.PI / 4,
        ex: 5 * Math.PI / 4
      };
      if (dohc) {
        makeCam(0.17, zs.map(z => ({
          z: z,
          beta: BETA.in
        })));
        makeCam(-0.17, zs.map(z => ({
          z: z,
          beta: BETA.ex
        })));
      } else {
        makeCam(0, [{
          z: 0.07,
          beta: BETA.in
        }, {
          z: -0.07,
          beta: BETA.ex
        }]);
      }
      [["in", 0.17, 1], ["ex", -0.17, -1]].forEach(v => {
        const vg = new T.Group();
        I.add(vg);
        zs.forEach(z => {
          M(e3Cyl(0.02, 0.43, 10), "head", "steel", vg).position.set(v[1], 1.72, z);
          M(new T.CylinderGeometry(four ? 0.09 : 0.11, 0.07, 0.03, 24), "head", "steel", vg).position.set(v[1], 1.51, z);
          for (let k = 0; k < 4; k++) {
            const t = M(new T.TorusGeometry(0.055, 0.01, 6, 16).rotateX(Math.PI / 2), "head", "gold", vg);
            t.position.set(v[1], 1.76 + k * 0.035, z);
          }
          if (dohc) M(e3Cyl(0.065, 0.06, 20), "head", "polish", vg).position.set(v[1], 1.955, z);else M(e3Cyl(0.035, 0.02, 12), "head", "polish", vg).position.set(v[1], 1.935, z);
        });
        tag(vg, "valves");
        let finger = null;
        if (!dohc) {
          finger = new T.Group();
          finger.position.set(v[2] * 0.34, 1.985, 0);
          I.add(finger);
          const fb = M(new T.BoxGeometry(0.33, 0.035, four ? 0.36 : 0.12), "head", "steel", finger);
          fb.position.set(-v[2] * 0.165, -0.02, 0);
          M(e3Cyl(0.035, four ? 0.4 : 0.16, 12, "z"), "head", "polish", finger);
          tag(finger, "valves");
        }
        parts.valves.push({
          g: vg,
          kind: v[0],
          beta: BETA[v[0]],
          finger: finger,
          side: v[2]
        });
      });
      parts.lmax = LMAX;
      if (ci === 0) {
        const curve = new T.CatmullRomCurve3(e3LoopPoints([0, 0], 0.13, [0, 2.06], 0.26, 14), true);
        const len = curve.getLength(),
          pitch = 2 * Math.PI * 0.13 / 14,
          N = Math.floor(len / pitch);
        const links = new T.InstancedMesh(new T.BoxGeometry(pitch * 0.85, 0.028, 0.04), mat("timing", "steel"), N);
        links.userData.area = "timing";
        links.userData.det = "camchain";
        links.position.z = -0.36;
        I.add(links);
        meshes.push(links);
        parts.chain = {
          curve: curve,
          mesh: links,
          N: N,
          len: len,
          pitch: pitch
        };
        const tg = tag(M(e3GearT(14, mt, 0.05, 0.04), "timing", "gear", I), "camchain");
        tg.position.z = -0.36;
        parts.crankSproc = tg;
      }
    }
    if (ci === 0 || layout === "twin" || layout === "i3" || layout === "i4") {
      const crank = new T.Group();
      I.add(crank);
      [-0.14, 0.14].forEach(z => {
        const w = new T.Shape();
        w.absarc(0, 0, 0.42, Math.PI * 0.2, Math.PI * 0.8, true);
        w.lineTo(-0.11, RC);
        w.quadraticCurveTo(0, RC + 0.11, 0.11, RC);
        w.closePath();
        M(e3Extrude(w, 0.07, 0.01, 16), "cyl", "steel", crank).position.z = z;
      });
      M(e3Cyl(0.075, 0.36, 16, "z"), "cyl", "polish", crank).position.y = RC;
      M(e3Cyl(0.08, ci === 0 ? 1.0 : 0.6, 16, "z"), "cyl", "steel", crank);
      tag(crank, "crank");
      parts.crank = crank;
    }
    cyls.push(parts);
  });

  /* ---------- выпуск ---------- */
  const exG = new T.Group();
  outer.add(exG);
  outer.updateMatrixWorld(true);
  const zx = caseDepth / 2 + 0.22;
  cyls.forEach((c, i) => {
    const p0 = new T.Vector3(two ? -0.5 : -0.57, two ? 1.02 : 1.72, 0);
    c.G.localToWorld(p0);
    const z1 = layout === "twin" ? zx - (i ? 0 : 0.2) : zx;
    let pts;
    if (layout === "boxer") pts = [p0, p0.clone().add(new T.Vector3(-0.3, -0.3, 0)), new T.Vector3(-0.6, -1.0, p0.z * 0.6), new T.Vector3(0.6, -1.05, z1), new T.Vector3(1.6, -0.75, z1)];else if (arch === "cub") pts = [p0, p0.clone().add(new T.Vector3(-0.05, -0.4, 0.05)), new T.Vector3(p0.x + 0.15, -0.85, z1 * 0.6), new T.Vector3(0.4, -0.95, z1), new T.Vector3(1.5, -0.62, z1)];else if (two) pts = [p0, p0.clone().add(new T.Vector3(-0.35, -0.1, 0.05)), new T.Vector3(-1.15, -0.2, z1 * 0.6), new T.Vector3(-0.9, -0.95, z1), new T.Vector3(0.4, -0.95, z1), new T.Vector3(1.4, -0.45, z1)];else pts = [p0, p0.clone().add(new T.Vector3(-0.38, -0.12, 0.05)), new T.Vector3(-1.15, 0.15, z1 * 0.55), new T.Vector3(-1.05, -0.75, z1), new T.Vector3(0.2, -0.96, z1), new T.Vector3(1.45, -0.6, z1)];
    const curve = new T.CatmullRomCurve3(pts),
      r = two ? 0.1 : 0.08;
    const v0 = new T.Vector3(two ? -0.3 : -0.17, two ? 1.02 : 1.56, 0);
    c.G.localToWorld(v0);
    const mEnd = new T.Vector3(2.25 + 0.85 * Math.cos(0.32), -0.35 + 0.85 * Math.sin(0.32), zx),
      mStart = new T.Vector3(2.25 - 0.7 * Math.cos(0.32), -0.35 - 0.7 * Math.sin(0.32), zx);
    const exFlowCurve = new T.CatmullRomCurve3([v0].concat(pts).concat([mStart, mEnd]), false, "centripetal");
    const exm = e3Flow(120, "hot");
    exG.add(exm);
    c.exFlow = {
      curve: exFlowCurve,
      mesh: exm,
      s: 0
    };
    const hm = inst.indexOf("full") >= 0 ? "ti" : "chrome";
    M(new T.TubeGeometry(curve, 90, r, 16, false), "exhaust", hm, exG);
    if (!two && inst.indexOf("full") < 0) M(new T.TubeGeometry(new T.CatmullRomCurve3(pts.slice(0, 3)), 30, r + 0.003, 16, false), "exhaust", "heat", exG);
    if (two) M(new T.TubeGeometry(new T.CatmullRomCurve3([pts[1], pts[2], pts[3], pts[4]]), 40, 0.2, 18, false), "exhaust", hm, exG);
  });
  const mm = inst.indexOf("slip") >= 0 || inst.indexOf("full") >= 0 ? "carbon" : "chrome";
  const muff = new T.Group();
  muff.position.set(2.25, -0.35, zx);
  muff.rotation.z = 0.32;
  exG.add(muff);
  const mbody = M(new T.CylinderGeometry(0.2, 0.17, 1.45, 36), "exhaust", mm, muff);
  mbody.rotation.z = Math.PI / 2;
  [-0.62, 0.62].forEach(x => M(e3Cyl(x > 0 ? 0.205 : 0.175, 0.07, 36, "x"), "exhaust", "black", muff).position.x = x);
  /* экран от ожогов — сверху, с отверстиями */
  const shield = M(new T.CylinderGeometry(0.235, 0.215, 0.85, 28, 1, true, Math.PI * 0.15, Math.PI * 0.7), "exhaust", "black", muff);
  shield.rotation.z = Math.PI / 2;
  shield.position.x = -0.05;
  shield.material.side = T.DoubleSide;
  for (let i = 0; i < 7; i++) {
    const h = M(e3Cyl(0.03, 0.02, 12), "exhaust", "steel", muff);
    h.position.set(-0.4 + i * 0.12, 0.225, 0);
  }
  const cap2 = M(e3Cover(0.2, 0.08), "exhaust", "steel", muff);
  cap2.rotation.y = Math.PI / 2;
  cap2.position.x = 0.66;
  M(e3Cyl(0.065, 0.16, 20, "x"), "exhaust", "steel", muff).position.x = 0.8;
  const smokeO = new T.Object3D();
  smokeO.position.set(0.9, 0, 0);
  muff.add(smokeO);

  /* ---------- охлаждение ---------- */
  if (liq) {
    const rad = M(new T.BoxGeometry(0.14, 1.6, 1.15), "cooling", "black", outer);
    rad.position.set(-2.15, 0.85, 0);
    for (let i = 0; i < 14; i++) M(new T.BoxGeometry(0.15, 0.02, 1.1), "cooling", "fin", outer).position.set(-2.15, 0.15 + i * 0.1, 0);
    M(e3Cyl(0.08, 0.08, 20), "cooling", "polish", outer).position.set(-2.15, 1.7, 0.3);
    const p0 = new T.Vector3(-0.2, 1.72, 0.65);
    cyls[0].G.localToWorld(p0);
    M(new T.TubeGeometry(new T.CatmullRomCurve3([p0, new T.Vector3(-1.2, 1.6, 0.4), new T.Vector3(-2.05, 1.45, 0.2)]), 30, 0.065, 12), "cooling", "rubber", outer);
    M(new T.TubeGeometry(new T.CatmullRomCurve3([new T.Vector3(0.0, -0.45, zR + 0.05), new T.Vector3(-1.1, -0.6, 0.4), new T.Vector3(-2.05, 0.2, 0.2)]), 30, 0.065, 12), "cooling", "rubber", outer);
    const pump = tag(M(e3Cover(0.16, 0.08), "cooling", "polish", outer), "pump");
    pump.position.set(0.0, -0.45, zR + 0.05);
  } else if (inst.indexOf("oilcool") >= 0) {
    M(new T.BoxGeometry(0.1, 0.45, 0.8), "cooling", "black", outer).position.set(-1.9, 1.8, 0);
  }

  /* ---------- звезда и цепь ---------- */
  const sprocketR = 0.18,
    TS = 14;
  const sprocket = M(e3GearT(TS, 2 * sprocketR / TS, 0.07, 0.05), "gearbox", "gear", outer);
  sprocket.position.set(outC[0], outC[1], zL - 0.12);
  bolt("gearbox", outC[0], outC[1], zL - 0.18, 0.05);
  const chainPts = [new T.Vector3(outC[0] + 1.35, outC[1] + sprocketR + 0.04, 0), new T.Vector3(outC[0] + 0.4, outC[1] + sprocketR, 0)];
  for (let i = 0; i <= 16; i++) {
    const a = Math.PI / 2 + i / 16 * Math.PI;
    chainPts.push(new T.Vector3(outC[0] + Math.cos(a) * sprocketR, outC[1] + Math.sin(a) * sprocketR, 0));
  }
  chainPts.push(new T.Vector3(outC[0] + 0.4, outC[1] - sprocketR - 0.01, 0));
  chainPts.push(new T.Vector3(outC[0] + 1.35, outC[1] - sprocketR - 0.1, 0));
  const chainCurve = new T.CatmullRomCurve3(chainPts, false, "centripetal");
  const chainPitch = 2 * Math.PI * sprocketR / TS,
    CN = Math.floor(chainCurve.getLength() / chainPitch);
  const chain = new T.InstancedMesh(new T.BoxGeometry(chainPitch * 0.9, 0.032, 0.055), mat("gearbox", "black"), CN);
  chain.userData.area = "gearbox";
  chain.userData.det = "chain";
  chain.position.z = zL - 0.12;
  outer.add(chain);
  meshes.push(chain);

  /* ---------- внутренности картера: всё в зацеплении ---------- */
  const IC = new T.Group();
  internals.add(IC);
  IC.visible = false;
  const distP = Math.hypot(clutchC[0], clutchC[1]),
    TP = 19,
    TB = 57,
    mp = 2 * distP / (TP + TB),
    rB = mp * TB / 2;
  const primD = tag(M(e3GearT(TP, mp, 0.08, 0.06), "clutch", "gear", IC), "primary");
  primD.position.z = 0.28;
  const basket = new T.Group();
  basket.position.set(clutchC[0], clutchC[1], 0.28);
  IC.add(basket);
  M(e3GearT(TB, mp, 0.07, 0.1), "clutch", "gear", basket);
  const shellB = M(new T.CylinderGeometry(rB * 0.8, rB * 0.8, 0.22, 32, 1, true).rotateX(Math.PI / 2), "clutch", "steel", basket);
  shellB.position.z = 0.14;
  shellB.material.side = T.DoubleSide;
  for (let k = 0; k < 8; k++) {
    const sl = M(new T.BoxGeometry(0.03, 0.06, 0.2), "clutch", "steel", basket);
    const a = k / 8 * Math.PI * 2;
    sl.position.set(Math.cos(a) * rB * 0.8, Math.sin(a) * rB * 0.8, 0.14);
    sl.rotation.z = a;
  }
  for (let k = 0; k < 6; k++) M(e3Cyl(rB * 0.74, 0.016, 32, "z"), "clutch", k % 2 ? "copper" : "steel", basket).position.z = 0.05 + k * 0.032;
  tag(basket, "clutch");
  const phP = e3Mesh(Math.atan2(clutchC[1], clutchC[0]), TP, TB);
  const inC = clutchC,
    outS = outC,
    dIO = Math.hypot(outS[0] - inC[0], outS[1] - inC[1]),
    alphaIO = Math.atan2(outS[1] - inC[1], outS[0] - inC[0]);
  const SUM = 44,
    mg = 2 * dIO / SUM,
    TIN = [11, 14, 17, 19, 21, 22];
  const nGears = /6 ст/.test(eng.gearbox) ? 6 : /4 ст/.test(eng.gearbox) ? 4 : /3 ст/.test(eng.gearbox) ? 3 : 5;
  const inShaft = new T.Group(),
    outShaft = new T.Group();
  inShaft.position.set(inC[0], inC[1], 0);
  outShaft.position.set(outS[0], outS[1], 0);
  IC.add(inShaft);
  IC.add(outShaft);
  M(e3Cyl(0.045, caseDepth, 12, "z"), "gearbox", "steel", inShaft);
  M(e3Cyl(0.045, caseDepth + 0.1, 12, "z"), "gearbox", "steel", outShaft).position.z = -0.05;
  const gearPairs = [];
  for (let i = 0; i < nGears; i++) {
    const z = -caseDepth / 2 + 0.12 + i * Math.min(0.1, (caseDepth - 0.34) / nGears),
      ti = TIN[i],
      to = SUM - ti;
    const gi = M(e3GearT(ti, mg, 0.055, 0.045), "gearbox", "gear", inShaft);
    gi.position.z = z;
    const holder = new T.Group();
    holder.position.set(outS[0], outS[1], z);
    IC.add(holder);
    const go = M(e3GearT(to, mg, 0.055, 0.045), "gearbox", "gear", holder);
    gearPairs.push({
      gi: gi,
      go: go,
      holder: holder,
      ratio: ti / to,
      ph: e3Mesh(alphaIO, ti, to)
    });
  }
  inShaft.traverse(x => {
    if (x.isMesh) x.userData.det = "gearbox";
  });
  gearPairs.forEach(gp => tag(gp.holder, "gearbox"));
  tag(outShaft, "gearbox");
  const rotor = new T.Group();
  rotor.position.set(0, 0, -caseDepth / 2 + 0.05);
  IC.add(rotor);
  const rr = Math.min(0.36, A.gen - 0.08);
  M(new T.CylinderGeometry(rr, rr, 0.12, 40, 1, true).rotateX(Math.PI / 2), "gen", "steel", rotor).material.side = T.DoubleSide;
  for (let k = 0; k < 8; k++) {
    const a = k / 8 * Math.PI * 2,
      mg2 = M(new T.BoxGeometry(0.06, 0.11, 0.1), "gen", "black", rotor);
    mg2.position.set(Math.cos(a) * (rr - 0.04), Math.sin(a) * (rr - 0.04), 0);
    mg2.rotation.z = a;
  }
  for (let k = 0; k < 12; k++) {
    const a = k / 12 * Math.PI * 2,
      co = M(new T.BoxGeometry(0.06, 0.07, 0.09), "gen", "copper", IC);
    co.position.set(Math.cos(a) * (rr - 0.15), Math.sin(a) * (rr - 0.15), -caseDepth / 2 + 0.05);
    co.rotation.z = a;
    co.userData.det = "stator";
  }
  tag(rotor, "rotor");
  let balancer = null,
    balPh = 0;
  if (bal) {
    const TBL = 22,
      mb = 0.025,
      db = mb * TBL,
      ab = Math.atan2(-0.32, -0.48);
    balancer = new T.Group();
    balancer.position.set(Math.cos(ab) * db, Math.sin(ab) * db, 0.16);
    IC.add(balancer);
    M(e3GearT(TBL, mb, 0.06, 0.05), "cyl", "gear", balancer);
    const w = new T.Shape();
    w.absarc(0, 0, 0.22, Math.PI * 1.15, Math.PI * 1.85, false);
    w.lineTo(0, 0);
    w.closePath();
    M(e3Extrude(w, 0.1, 0.01), "cyl", "steel", balancer).position.z = -0.12;
    const bd = tag(M(e3GearT(TBL, mb, 0.06, 0.05), "cyl", "gear", IC), "balancer");
    bd.position.z = 0.16;
    balancer.userData.drive = bd;
    tag(balancer, "balancer");
    balPh = e3Mesh(ab, TBL, TBL);
  }

  /* тень */
  const cv = document.createElement("canvas");
  cv.width = cv.height = 128;
  const cx = cv.getContext("2d");
  const gr = cx.createRadialGradient(64, 64, 4, 64, 64, 64);
  gr.addColorStop(0, "rgba(0,0,0,.6)");
  gr.addColorStop(1, "rgba(0,0,0,0)");
  cx.fillStyle = gr;
  cx.fillRect(0, 0, 128, 128);
  const shadow = new T.Mesh(new T.PlaneGeometry(6.5, 3.2), new T.MeshBasicMaterial({
    map: new T.CanvasTexture(cv),
    transparent: true,
    depthWrite: false
  }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.set(0.3, -1.12, 0);
  root.add(shadow);
  const DEFDET = {
    oil: "crankcase",
    clutch: "clutchcover",
    gen: "gencover",
    gearbox: "sprocket",
    exhaust: "exhaust",
    carb: "carb",
    spark: "spark",
    cyl: "cylinder",
    head: "head",
    timing: "tensioner",
    cooling: "radiator"
  };
  meshes.forEach(m => {
    if (!m.userData.det) m.userData.det = DEFDET[m.userData.area] || null;
  });
  if (eng.groups.indexOf("efi") >= 0) meshes.forEach(m => {
    if (m.userData.det === "carb") m.userData.det = "throttlebody";
  });
  const vc = eng.cc / (layout === "single" ? 1 : layout === "i4" ? 4 : layout === "i3" ? 3 : 2),
    scale = Math.max(0.62, Math.min(1.3, Math.cbrt(vc / 250)));
  const ratioP = TP / TB;
  const exMats = Object.values(cache).filter(m => m.userData.area === "exhaust" && m.emissive && (m.name === "heat" || m.color.getHex() === 0xb48ad8 || m.color.getHex() === 0x8aa6d8));
  return {
    smokeO: smokeO,
    exMats: exMats,
    scale: scale,
    phP: phP,
    balPh: balPh,
    chainPitch: chainPitch,
    root: root,
    internals: internals,
    IC: IC,
    cyls: cyls,
    meshes: meshes,
    cache: cache,
    primD: primD,
    basket: basket,
    ratioP: ratioP,
    inShaft: inShaft,
    outShaft: outShaft,
    gearPairs: gearPairs,
    rotor: rotor,
    balancer: balancer,
    sprocket: sprocket,
    chain: chain,
    chainCurve: chainCurve,
    CN: CN,
    sprocketR: sprocketR,
    nGears: nGears,
    two: two
  };
}
/* Three.js (≈600 КБ) грузится только когда открывают 3D-вид мотора */
let threeLoading = null;
function loadThree() {
  if (window.THREE) return Promise.resolve(window.THREE);
  if (!threeLoading) threeLoading = new Promise((ok, fail) => {
    const sc = document.createElement("script");
    sc.src = "vendor/three.min.js";
    sc.onload = () => window.THREE ? ok(window.THREE) : fail(new Error("three"));
    sc.onerror = () => {
      threeLoading = null;
      fail(new Error("three"));
    };
    document.head.appendChild(sc);
  });
  return threeLoading;
}
function Engine3D({
  eng,
  running,
  rpm,
  rpmLive,
  cut,
  gear,
  sel,
  det,
  onPick,
  onFail,
  finish
}) {
  const mount = useRef(null),
    live = useRef({});
  const [threeOk, setThreeOk] = useState(!!window.THREE);
  useEffect(() => {
    if (threeOk) return;
    let alive = true;
    loadThree().then(() => alive && setThreeOk(true), () => alive && onFail && onFail());
    return () => {
      alive = false;
    };
  }, []);
  live.current = {
    running: running,
    rpm: rpm,
    rpmLive: rpmLive,
    cut: cut,
    gear: gear,
    sel: sel,
    det: det,
    onPick: onPick
  };
  const wakeRef = useRef(null);
  useEffect(() => {
    if (wakeRef.current) wakeRef.current();
  });
  const key = eng.id + "|" + (eng.installed || []).join(",") + "|" + eng.carb + "|" + (finish || "");
  useEffect(() => {
    const el = mount.current;
    if (!threeOk) return;
    if (!el || !window.THREE) {
      onFail && onFail();
      return;
    }
    const T = THREE;
    let renderer;
    try {
      renderer = new T.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: "high-performance"
      });
    } catch (e) {
      onFail && onFail();
      return;
    }
    if (!renderer.getContext()) {
      onFail && onFail();
      return;
    }
    /* чёткость: рисуем в разрешении экрана (до 2×); если телефон не успевает — ступенчато снижаем */
    let pr = Math.min(window.devicePixelRatio || 1, 2),
      slowN = 0;
    renderer.setPixelRatio(pr);
    renderer.outputEncoding = T.sRGBEncoding;
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.0;
    /* тени деталей друг на друга — главное, что делает модель «настоящей» */
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = T.PCFSoftShadowMap;
    el.appendChild(renderer.domElement);
    const scene = new T.Scene();
    /* студийное окружение для отражений */
    const env = new T.Scene();
    env.background = new T.Color(0x16191c);
    const room = new T.Mesh(new T.BoxGeometry(30, 16, 30), new T.MeshBasicMaterial({
      color: 0x1c2024,
      side: T.BackSide
    }));
    env.add(room);
    [[0, 7, 0, 10, 5, 2.4], [-12, 3, 4, 2, 8, 2.0], [12, 2, -4, 2, 6, 1.2], [0, 2, 13, 8, 2, 0.8]].forEach(s => {
      const m = new T.Mesh(new T.PlaneGeometry(s[3], s[4]), new T.MeshBasicMaterial({
        color: new T.Color(1, 0.97, 0.92).multiplyScalar(s[5]),
        side: T.DoubleSide
      }));
      m.position.set(s[0], s[1], s[2]);
      m.lookAt(0, 0, 0);
      env.add(m);
    });
    const pmrem = new T.PMREMGenerator(renderer);
    const envRT = pmrem.fromScene(env, 0.03);
    scene.environment = envRT.texture;
    scene.add(new T.HemisphereLight(0xdfe8f0, 0x2a2c30, 0.35));
    const key2 = new T.DirectionalLight(0xfff6ec, 1.25);
    key2.position.set(3, 6, 5);
    key2.castShadow = true;
    key2.shadow.mapSize.set(1024, 1024);
    Object.assign(key2.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 0.5, far: 20 });
    key2.shadow.bias = -0.0006;
    key2.shadow.normalBias = 0.02;
    key2.shadow.radius = 3;
    scene.add(key2);
    /* контровой свет — светлая кромка по рёбрам и крышкам */
    const rim = new T.DirectionalLight(0xcfe0ff, 0.55);
    rim.position.set(-5, 3, -4);
    scene.add(rim);
    const fireL = new T.PointLight(0xff8a2a, 0, 3);
    scene.add(fireL);
    let lastAct = performance.now(),
      dirty = 3;
    const E = buildEngine3D(eng, finish);
    E.root.scale.setScalar(E.scale);
    const holder = new T.Group();
    holder.add(E.root);
    scene.add(holder);
    const box = new T.Box3().setFromObject(E.root),
      ctr = box.getCenter(new T.Vector3());
    E.root.position.sub(new T.Vector3(ctr.x, 0, ctr.z));
    E.root.position.y -= 0.1;
    /* мягкая тень на «полу» под мотором */
    const floor = new T.Mesh(new T.PlaneGeometry(14, 14), new T.ShadowMaterial({ opacity: 0.32 }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = box.min.y - 0.1 - 0.02;
    floor.receiveShadow = true;
    holder.add(floor);
    const camera = new T.PerspectiveCamera(30, 1.5, 0.1, 100);
    const view = {
      yaw: 0.6,
      pitch: 0.2,
      dist: 8.6,
      tY: (box.max.y + box.min.y) / 2 - 0.1,
      idle: 0
    };
    function placeCam() {
      camera.position.set(Math.sin(view.yaw) * Math.cos(view.pitch) * view.dist, view.tY + Math.sin(view.pitch) * view.dist, Math.cos(view.yaw) * Math.cos(view.pitch) * view.dist);
      camera.lookAt(0, view.tY, 0);
    }
    function resize() {
      dirty = 3;
      lastAct = performance.now();
      const w = el.clientWidth,
        h = Math.max(260, Math.min(560, Math.round(w * 0.66)));
      renderer.setSize(w, h);
      camera.aspect = w / h;
      view.dist = (w < 520 ? 9.8 : 8.6) * (0.55 + 0.45 * E.scale);
      camera.updateProjectionMatrix();
    }
    resize();
    placeCam();
    const ro = new ResizeObserver(resize);
    ro.observe(el);
    /* управление: вращение, щипок, колесо, выбор */
    const ptrs = new Map();
    let drag = 0,
      pinch0 = 0,
      dist0 = 0;
    const cvs = renderer.domElement;
    cvs.style.touchAction = "none";
    const down = e => {
      wake();
      cvs.setPointerCapture(e.pointerId);
      ptrs.set(e.pointerId, [e.clientX, e.clientY]);
      drag = 0;
      view.idle = 0;
      if (ptrs.size === 2) {
        const v = Array.from(ptrs.values());
        pinch0 = Math.hypot(v[0][0] - v[1][0], v[0][1] - v[1][1]);
        dist0 = view.dist;
      }
    };
    const move = e => {
      if (!ptrs.has(e.pointerId)) return;
      wake();
      const p = ptrs.get(e.pointerId),
        dx = e.clientX - p[0],
        dy = e.clientY - p[1];
      ptrs.set(e.pointerId, [e.clientX, e.clientY]);
      if (ptrs.size === 2) {
        const v = Array.from(ptrs.values());
        const d = Math.hypot(v[0][0] - v[1][0], v[0][1] - v[1][1]);
        view.dist = Math.max(6, Math.min(18, dist0 * pinch0 / d));
      } else {
        drag += Math.abs(dx) + Math.abs(dy);
        view.yaw -= dx * 0.008;
        view.pitch = Math.max(-0.35, Math.min(1.2, view.pitch + dy * 0.006));
      }
      view.idle = 0;
    };
    const ray = new T.Raycaster(),
      ndc = new T.Vector2();
    const up = e => {
      const wasTap = ptrs.size === 1 && drag < 6;
      ptrs.delete(e.pointerId);
      if (wasTap) {
        const r = cvs.getBoundingClientRect();
        ndc.set((e.clientX - r.left) / r.width * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
        ray.setFromCamera(ndc, camera);
        const hits = ray.intersectObjects(E.meshes.filter(m => m.visible && m.parent && isVis(m)), false);
        const h = hits.find(x => {
          const mm = Array.isArray(x.object.material) ? x.object.material[0] : x.object.material;
          return x.object.userData.area && !(live.current.cut && mm.userData && mm.userData.shell);
        });
        live.current.onPick && live.current.onPick(h ? h.object.userData.area : null, h ? h.object.userData.det : null);
      }
    };
    function isVis(o) {
      while (o) {
        if (!o.visible) return false;
        o = o.parent;
      }
      return true;
    }
    const wheel = e => {
      wake();
      e.preventDefault();
      view.dist = Math.max(6, Math.min(18, view.dist * (e.deltaY > 0 ? 1.08 : 0.93)));
      view.idle = 0;
    };
    cvs.addEventListener("pointerdown", down);
    cvs.addEventListener("pointermove", move);
    cvs.addEventListener("pointerup", up);
    cvs.addEventListener("pointercancel", up);
    cvs.addEventListener("wheel", wheel, {
      passive: false
    });
    let visible = true;
    const io = new IntersectionObserver(en => {
      visible = en[0].isIntersecting;
      if (visible) wake();
    });
    io.observe(el);
    function wake() {
      lastAct = performance.now();
      dirty = Math.max(dirty, 2);
      if (!raf) {
        last = performance.now() - 30;
        raf = requestAnimationFrame(tick);
      }
    }
    wakeRef.current = wake;
    const onVis = () => {
      if (!document.hidden) wake();
    };
    document.addEventListener("visibilitychange", onVis);
    /* анимация */
    const dummy = new T.Object3D(),
      Y = new T.Vector3(0, 1, 0);
    let phi = 0,
      outAng = 0,
      chainS = 0,
      timS = 0,
      lastSel = null,
      lastCut = null,
      lastDet = null,
      raf = 0,
      last = performance.now();
    function setDet(d) {
      setSel(null);
      E.meshes.forEach(m => {
        if (m.userData.origD) {
          m.material = m.userData.origD;
          m.userData.origD = null;
        }
        if (d && m.userData.det === d && m.material) {
          const hl = x => {
            if (!x.emissive) return x;
            const c = x.clone();
            c.emissive = new T.Color(0x8a5c00);
            return c;
          };
          if (Array.isArray(m.material)) {
            m.userData.origD = m.material;
            m.material = m.material.map(hl);
          } else if (m.material.emissive) {
            m.userData.origD = m.material;
            m.material = hl(m.material);
          }
        }
      });
    }
    const reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    function setCut(c) {
      Object.values(E.cache).forEach(m => {
        const sh = m.userData.shell,
          see = m.userData.area === "exhaust" || m.userData.area === "carb";
        if (sh || see) {
          m.transparent = c ? true : m.userData.baseTransparent;
          m.opacity = c ? sh ? 0.13 : 0.28 : m.userData.baseOpacity;
          m.depthWrite = !c;
          m.needsUpdate = true;
        }
      });
      E.IC.visible = c;
      E.cyls.forEach(cy => {
        cy.I.visible = c;
      });
      /* в разрезе прозрачные корпуса не должны затенять внутренности */
      E.root.traverse(o => {
        const mu = o.isMesh && o.material ? (Array.isArray(o.material) ? o.material[0] : o.material).userData : null;
        if (mu && (mu.shell || mu.area === "exhaust" || mu.area === "carb")) o.castShadow = !c;
      });
    }
    function setSel(s) {
      Object.values(E.cache).forEach(m => {
        if (m.emissive && !m.userData.isGold) {
          m.emissive.setHex(m.userData.area === s ? 0x6a4a00 : m.userData.baseEm || 0);
        }
      });
    }
    Object.values(E.cache).forEach(m => {
      if (m.emissive) m.userData.baseEm = m.emissive.getHex();
    });
    const FLOW_AIR = new T.Color(0xdfeaf5),
      FLOW_MIX = new T.Color(0x9cc8ff),
      FLOW_FUEL = new T.Color(0xffb52a),
      FLOW_HOT = new T.Color(0xff7a2a),
      FLOW_SMOKE = new T.Color(0x3a3d40),
      FLOW_TMP = new T.Color();
    const red = enginePeak(eng).red;
    /* поток: частицы бегут по трубе с небольшим разбросом поперёк; у горячих газов яркость — это и прозрачность */
    function placeFlow(f, colorAt, rad, fadeEnds) {
      const g = f.mesh.geometry,
        pos = g.attributes.position,
        col = g.attributes.color,
        R = f.mesh.userData.rnd,
        n = R.length;
      for (let i = 0; i < n; i++) {
        const r = R[i],
          t = ((i + r[0] * 0.9) / n + f.s) % 1,
          p = f.curve.getPointAt(t),
          j = rad(t);
        pos.setXYZ(i, p.x + r[1] * j, p.y + r[2] * j, p.z + r[1] * r[2] * j);
        const c = colorAt(t),
          k = (fadeEnds ? Math.min(1, t * 10, (1 - t) * 6) : 1) * r[3];
        col.setXYZ(i, c.r * k, c.g * k, c.b * k);
      }
      pos.needsUpdate = true;
      col.needsUpdate = true;
    }
    function placeChain(mesh, curve, n, offset, len, pitch) {
      const step = pitch || len / n;
      for (let i = 0; i < n; i++) {
        let t = (i * step + offset) % len / len;
        if (t < 0) t += 1;
        const p = curve.getPointAt(t),
          tg = curve.getTangentAt(t);
        dummy.position.copy(p);
        dummy.quaternion.setFromUnitVectors(new T.Vector3(1, 0, 0), tg);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
    }
    const outLen = E.chainCurve.getLength();
    const scv = document.createElement("canvas");
    scv.width = scv.height = 64;
    const sx = scv.getContext("2d");
    const sg = sx.createRadialGradient(32, 32, 2, 32, 32, 32);
    sg.addColorStop(0, "rgba(255,255,255,.85)");
    sg.addColorStop(0.5, "rgba(255,255,255,.35)");
    sg.addColorStop(1, "rgba(255,255,255,0)");
    sx.fillStyle = sg;
    sx.fillRect(0, 0, 64, 64);
    const smokeTex = new T.CanvasTexture(scv),
      smoke = [],
      smokeCol = E.two ? 0xbfcdf0 : 0xd9dde0;
    for (let i = 0; i < 56; i++) {
      const sp = new T.Sprite(new T.SpriteMaterial({
        map: smokeTex,
        color: smokeCol,
        transparent: true,
        depthWrite: false,
        opacity: 0
      }));
      sp.visible = false;
      sp.userData = {
        age: 0,
        life: 1,
        v: new T.Vector3()
      };
      scene.add(sp);
      smoke.push(sp);
    }
    let spawnAcc = 0,
      heat = 0,
      flashEx = 0;
    /* отстрелы: язык пламени из глушителя, искры, отсвет и толчок; со звуком — ровно на хлопках звука */
    const fcv = document.createElement("canvas");
    fcv.width = fcv.height = 64;
    const fcx = fcv.getContext("2d"),
      fgr = fcx.createRadialGradient(32, 32, 0, 32, 32, 32);
    fgr.addColorStop(0, "rgba(255,255,235,1)");
    fgr.addColorStop(0.22, "rgba(255,214,120,.95)");
    fgr.addColorStop(0.55, "rgba(255,110,30,.4)");
    fgr.addColorStop(1, "rgba(255,60,0,0)");
    fcx.fillStyle = fgr;
    fcx.fillRect(0, 0, 64, 64);
    const flameTex = new T.CanvasTexture(fcv),
      flames = [],
      sparks = [];
    const mkSpr = c => {
      const s = new T.Sprite(new T.SpriteMaterial({
        map: flameTex,
        color: c,
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
        opacity: 0
      }));
      s.visible = false;
      s.renderOrder = 5;
      scene.add(s);
      return s;
    };
    for (let i = 0; i < 24; i++) flames.push(mkSpr(0xffffff));
    for (let i = 0; i < 40; i++) sparks.push(mkSpr(0xffd27a));
    const popL = new T.PointLight(0xff7a20, 0, 6, 2);
    scene.add(popL);
    let popT = 9,
      popKick = 0,
      lastPops = -1,
      wasHeld = false,
      popUntil = 0,
      popRate = 0;
    function backfire(power, slow) {
      const sl = slow || 1;
      E.smokeO.getWorldPosition(sp0);
      E.smokeO.getWorldQuaternion(sq);
      ax.set(1, 0, 0).applyQuaternion(sq);
      const k = E.scale * (0.75 + power * 0.55);
      for (let i = 0; i < 6; i++) {
        const f = flames.find(x => !x.visible);
        if (!f) break;
        f.visible = true;
        f.userData = {
          age: 0,
          life: (0.12 + Math.random() * 0.14 + i * 0.015) * sl,
          off: (0.02 + i * 0.12) * k,
          s0: (0.55 - i * 0.06) * k,
          base: sp0.clone(),
          dir: ax.clone(),
          jit: new T.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(0.07 * k)
        };
        f.material.color.setHex(i === 0 ? 0x8fb0ff : i < 3 ? 0xffe6a8 : 0xff8a34);
      }
      const ns = 6 + Math.round(power * 8);
      for (let i = 0; i < ns; i++) {
        const sp = sparks.find(x => !x.visible);
        if (!sp) break;
        sp.visible = true;
        sp.position.copy(sp0);
        sp.userData = {
          age: 0,
          life: (0.22 + Math.random() * 0.35) * sl,
          v: ax.clone().multiplyScalar((2.2 + Math.random() * 3.2) * k).add(new T.Vector3((Math.random() - 0.5) * 1.8, Math.random() * 1.5, (Math.random() - 0.5) * 1.8).multiplyScalar(k)),
          s: (0.03 + Math.random() * 0.04) * k
        };
      }
      popT = 0;
      popL.position.copy(sp0).addScaledVector(ax, 0.35 * k);
      popKick = Math.max(popKick, 0.035 * (0.6 + power * 0.8));
      flashEx = 1;
      wake();
    }
    /* для автопроверки: вызвать отстрел вручную */
    renderer.domElement.__backfire = (p, slow) => {
      backfire(p, slow);
      return flames.filter(f => f.visible).length + "/" + sparks.filter(f => f.visible).length;
    };
    const sq = new T.Quaternion(),
      sp0 = new T.Vector3(),
      ax = new T.Vector3();
    function tick(t) {
      raf = requestAnimationFrame(tick);
      const raw = (t - last) / 1000;
      if (raw < 1 / 40) return;
      last = t;
      if (raw > 0.048 && raw < 0.5) slowN++;else if (slowN > 0) slowN--;
      if (slowN > 24 && pr > 1) {
        pr = Math.max(1, pr - 0.5);
        renderer.setPixelRatio(pr);
        slowN = 0;
        dirty = 3;
      } else if (slowN > 24 && renderer.shadowMap.enabled) {
        /* и в низком разрешении не успевает — выключаем тени */
        renderer.shadowMap.enabled = false;
        scene.traverse(o => {
          if (o.material) o.material.needsUpdate = true;
        });
        slowN = 0;
        dirty = 3;
      }
      const dt = Math.min(0.05, raw);
      if (!visible || document.hidden) {
        cancelAnimationFrame(raf);
        raf = 0;
        return;
      }
      const L = live.current;
      if (L.cut !== lastCut) {
        setCut(!!L.cut);
        lastCut = L.cut;
        dirty = 3;
      }
      if (L.det !== lastDet) {
        setDet(L.det);
        lastDet = L.det;
        dirty = 3;
      } else if (L.sel !== lastSel && !L.det) {
        setSel(L.sel);
        lastSel = L.sel;
        dirty = 3;
      }
      if (!L.running && !L.cut && performance.now() - lastAct > 1500 && dirty <= 0 && popT > 0.5) {
        cancelAnimationFrame(raf);
        raf = 0;
        return;
      }
      dirty--;
      const G = L.rpmLive && L.rpmLive.current,
        R = G && G.phase && G.phase !== "off" ? G.r : L.rpm;
      /* скорость анимации растёт с реальными оборотами (замедленно): стартер, холостые, отсечка, остановка — синхронно со звуком */
      const vis = R < 600 ? 0.3 * R / 600 : 0.3 + 1.4 * Math.pow((R - 600) / 9000, 0.8);
      /* мотор запускают кнопкой сами, поэтому он крутится и при системном «уменьшить движение» */
      const speed = L.running ? vis : L.cut && !reduce ? 0.2 : 0;
      /* мотор трясётся в такт звуку: громче (газ, отсечка, отстрелы) — сильнее */
      if (L.running) {
        const lv = G && G.level ? G.level() : -1,
          amp = (lv >= 0 ? 0.003 + lv * 0.035 : 0.003 + Math.min(1, R / 9000) * 0.012) * (G && G.phase === "crank" ? 1.6 : 1);
        holder.position.set((Math.random() - 0.5) * amp, (Math.random() - 0.5) * amp * 1.4, (Math.random() - 0.5) * amp * 0.6);
      } else if (holder.position.x || holder.position.y) holder.position.set(0, 0, 0);
      const w = speed * Math.PI * 2;
      phi += w * dt;
      placeCam();
      /* цилиндры: поршень, шатун, коленвал, кулачки → клапаны */
      E.cyls.forEach((c, ci) => {
        const th = phi + c.ph,
          r = 0.29,
          Lr = 1.0;
        const pinY = r * Math.cos(th) + Math.sqrt(Lr * Lr - Math.pow(r * Math.sin(th), 2));
        c.piston.position.set(0, pinY + 0.02, 0);
        const cp = new T.Vector3(r * Math.sin(th), r * Math.cos(th), 0),
          pp = new T.Vector3(0, pinY, 0);
        c.rod.position.copy(cp).add(pp).multiplyScalar(0.5);
        c.rod.quaternion.setFromUnitVectors(Y, pp.clone().sub(cp).normalize());
        c.rod.scale.y = cp.distanceTo(pp);
        if (c.crank) c.crank.rotation.z = -th;
        c.cams.forEach(cm => {
          cm.rotation.z = -th / 2;
        });
        c.valves.forEach(v => {
          const nose = v.beta - th / 2,
            d = e3Wrap(nose + Math.PI / 2);
          const lc = Math.abs(d) < Math.PI / 2 ? Math.pow(Math.cos(d), 2) * c.lmax : 0;
          if (v.finger) {
            v.finger.rotation.z = v.side * Math.atan2(lc, 0.31);
            v.g.position.y = -lc * 0.55;
          } else v.g.position.y = -lc * 0.6;
        });
        if (!E.two && c.valves.length) {
          let li = 0,
            le = 0;
          c.valves.forEach(v => {
            const nose = v.beta - th / 2,
              d = e3Wrap(nose + Math.PI / 2),
              lc = Math.abs(d) < Math.PI / 2 ? Math.pow(Math.cos(d), 2) : 0;
            if (v.kind === "in") li = lc;else le = lc;
          });
          c.inOpen = li;
          c.exOpen = le;
        }
        if (E.two) {
          const d2 = (th * 180 / Math.PI % 360 + 360) % 360;
          c.exOpen = d2 > 100 && d2 < 260 ? Math.sin(Math.PI * (d2 - 100) / 160) : 0;
          c.inOpen = d2 > 200 || d2 < 30 ? 0.8 : 0.1;
        }
        const flowOn = L.running || L.cut,
          sf = Math.max(0.18, speed),
          thrK = G && G.held ? 0.5 + 0.5 * (G.amt == null ? 1 : G.amt) : 0.35;
        /* бензин в прозрачном шланге виден всегда; смесь во впуске и газы в выпуске — в разрезе (корпуса прозрачные);
           снаружи видно, как воздух затягивает в фильтр */
        c.fuel.mesh.visible = flowOn;
        c.inFlow.mesh.visible = !!L.cut;
        if (c.exFlow) c.exFlow.mesh.visible = !!L.cut;
        c.airIn.mesh.visible = L.running && !L.cut;
        if (flowOn) {
          c.inFlow.s += dt * sf * (0.04 + 0.55 * c.inOpen) * (0.6 + thrK);
          c.fuel.s += dt * sf * 0.12 * (0.5 + thrK);
          c.airIn.s += dt * sf * (0.12 + 0.5 * c.inOpen) * (0.5 + thrK);
          if (c.exFlow) c.exFlow.s += dt * sf * (0.03 + 0.9 * c.exOpen);
          placeFlow(c.inFlow, t => t < 0.33 ? FLOW_AIR : FLOW_MIX, t => (t < 0.33 ? 0.09 : 0.06) * (t > 0.85 ? 0.6 : 1), false);
          placeFlow(c.fuel, () => FLOW_FUEL, () => 0.008, false);
          placeFlow(c.airIn, () => FLOW_AIR, t => 0.22 * (1 - t) + 0.02, true);
          if (c.exFlow) {
            /* горячо у клапана, к глушителю остывает; при отстреле — вспышка по всей трубе */
            const hot = Math.min(1, 0.55 + 0.45 * R / red + flashEx);
            placeFlow(c.exFlow, t => FLOW_TMP.copy(FLOW_HOT).lerp(FLOW_SMOKE, Math.min(1, t / 0.75)).multiplyScalar(hot * (1.2 - 0.6 * t)), t => 0.04 + t * 0.07, true);
          }
        }
        const deg = (th * 180 / Math.PI % 720 + 720) % 720;
        let fire = 0;
        if (E.two) {
          const dd = (th * 180 / Math.PI % 360 + 360) % 360;
          fire = dd < 90 ? 1 - dd / 90 : 0;
        } else fire = deg >= 360 && deg < 450 ? 1 - (deg - 360) / 90 : 0;
        if (L.cut) {
          const cm = c.chamber.material;
          if (fire > 0.05) {
            cm.color.setHex(0xff8a2a);
            cm.opacity = fire * 0.85;
          } else if (E.two) {
            cm.color.setHex(0x7fb8ff);
            cm.opacity = 0.25;
          } else if (deg < 360) {
            cm.color.setHex(0x7fb8ff);
            cm.opacity = deg < 180 ? 0.12 + 0.18 * deg / 180 : 0.3 + 0.2 * (deg - 180) / 180;
          } else if (deg < 540) {
            cm.color.setHex(0xff9a50);
            cm.opacity = 0.35 * (1 - (deg - 450) / 90);
          } else {
            cm.color.setHex(0x9aa0a6);
            cm.opacity = 0.28 * (1 - (deg - 540) / 180);
          }
        } else c.chamber.material.opacity = 0;
        c.chamber.position.y = Math.max(pinY + 0.25, 1.2) + 0.03;
        if (ci === 0) {
          fireL.intensity = L.cut && speed > 0 ? fire * 3 : 0;
          const wp = new T.Vector3(0, 1.4, 0);
          c.G.localToWorld(wp);
          fireL.position.copy(wp);
        }
        if (c.crankSproc) c.crankSproc.rotation.z = -th;
        if (c.chain && L.cut) placeChain(c.chain.mesh, c.chain.curve, c.chain.N, -th * 0.13, c.chain.len, c.chain.pitch);
      });
      /* первичка → корзина → первичный вал → шестерни КПП (каждая со своей скоростью) */
      const aCrank = -phi,
        aBasket = -E.ratioP * aCrank + E.phP;
      if (E.IC.visible) {
        E.primD.rotation.z = aCrank;
        E.basket.rotation.z = aBasket;
        E.inShaft.rotation.z = aBasket;
        E.rotor.rotation.z = aCrank;
        if (E.balancer) {
          E.balancer.userData.drive.rotation.z = aCrank;
          E.balancer.rotation.z = -aCrank + E.balPh;
        }
        E.gearPairs.forEach((gp, i) => {
          gp.holder.rotation.z = -gp.ratio * aBasket + gp.ph;
          const on = L.gear === i + 1;
          gp.gi.material = mat2(gp.gi, on);
          gp.go.material = mat2(gp.go, on);
        });
      }
      /* вторичный вал и звезда: скорость включённой передачи; цепь — тот же шаг, что у звезды */
      const g = L.gear > 0 && L.gear <= E.gearPairs.length ? E.gearPairs[L.gear - 1] : null;
      const wOut = g ? -g.ratio * -E.ratioP * -w : 0;
      outAng += wOut * dt;
      E.outShaft.rotation.z = outAng;
      E.sprocket.rotation.z = outAng;
      placeChain(E.chain, E.chainCurve, E.CN, outAng * E.sprocketR, outLen, E.chainPitch);
      /* выхлопные газы и нагрев коллектора */
      /* коллектор греется от оборотов: на высоких — тёмно-красное свечение; отстрел даёт вспышку */
      const hT = L.running ? Math.min(1, 0.22 + 0.78 * Math.pow(R / red, 1.6)) : 0;
      heat += (hT - heat) * Math.min(1, dt / (hT > heat ? 5 : 12));
      flashEx = Math.max(0, flashEx - dt * 4);
      const hg = heat * heat * 0.8 + flashEx * 0.6;
      E.exMats.forEach(m => m.emissive.setRGB(1.0 * hg, 0.26 * hg, 0.04 * hg));
      if (L.running) {
        spawnAcc += dt * (5 + R / 330) * (E.two ? 1.4 : 1);
        E.smokeO.getWorldPosition(sp0);
        E.smokeO.getWorldQuaternion(sq);
        ax.set(1, 0, 0).applyQuaternion(sq);
        while (spawnAcc >= 1) {
          spawnAcc -= 1;
          const p = smoke.find(s => !s.visible);
          if (!p) break;
          p.visible = true;
          p.position.copy(sp0);
          p.userData.age = 0;
          p.userData.life = 1.1 + Math.random() * 0.9;
          const sp = (0.6 + R / 4200) * E.scale;
          p.userData.v.copy(ax).multiplyScalar(sp).add(new T.Vector3((Math.random() - 0.5) * 0.35, 0.15 + Math.random() * 0.25, (Math.random() - 0.5) * 0.35));
          p.userData.s0 = (0.18 + Math.random() * 0.12) * E.scale;
          p.userData.op = (E.two ? 0.5 : 0.32) * (0.7 + Math.random() * 0.5);
        }
      }
      /* отстрелы: со звуком — по счётчику хлопков звукового движка, без звука — по тем же правилам здесь */
      const pc = G && G.pops ? G.pops() : -1;
      if (pc >= 0) {
        if (lastPops >= 0 && pc > lastPops && L.running) backfire(Math.min(1, 0.35 + (pc - lastPops) * 0.3));
        lastPops = pc;
      } else if (L.running && G && G.phase === "run") {
        const now = performance.now() / 1000,
          held = !!G.held;
        if (wasHeld && !held && R > red * 0.5) {
          popUntil = now + 1.3;
          popRate = 7;
        }
        wasHeld = held;
        if (now < popUntil && Math.random() < popRate * dt) backfire(0.3 + Math.random() * 0.7);
        popRate *= Math.pow(0.35, dt);
        if (held && R > red * 0.93 && Math.random() < 2.2 * dt) backfire(0.5 + Math.random() * 0.5);
      }
      popT += dt;
      popL.intensity = popT < 0.18 ? 9 * Math.pow(1 - popT / 0.18, 2) : 0;
      if (popKick > 0.0005) {
        holder.position.x += (Math.random() - 0.5) * popKick;
        holder.position.y += (Math.random() - 0.3) * popKick;
        popKick *= Math.pow(0.02, dt);
      }
      flames.forEach(f => {
        if (!f.visible) return;
        const u = f.userData;
        u.age += dt;
        const k = u.age / u.life;
        if (k >= 1) {
          f.visible = false;
          f.material.opacity = 0;
          return;
        }
        f.position.copy(u.base).addScaledVector(u.dir, u.off * (1 + k * 0.9)).add(u.jit);
        const s = u.s0 * (0.5 + Math.sin(Math.PI * Math.min(1, k * 1.5)) * 0.9);
        f.scale.set(s, s, s);
        f.material.opacity = Math.min(1, (1 - k) * 1.4);
      });
      sparks.forEach(sp => {
        if (!sp.visible) return;
        const u = sp.userData;
        u.age += dt;
        const k = u.age / u.life;
        if (k >= 1) {
          sp.visible = false;
          sp.material.opacity = 0;
          return;
        }
        u.v.y -= dt * 4 * E.scale;
        u.v.multiplyScalar(1 - dt * 1.2);
        sp.position.addScaledVector(u.v, dt);
        sp.scale.set(u.s, u.s, u.s);
        sp.material.opacity = 1 - k;
      });
      smoke.forEach(p => {
        if (!p.visible) return;
        const u = p.userData;
        u.age += dt;
        const k = u.age / u.life;
        if (k >= 1) {
          p.visible = false;
          p.material.opacity = 0;
          return;
        }
        u.v.multiplyScalar(1 - dt * 1.4);
        u.v.y += dt * 0.45;
        p.position.addScaledVector(u.v, dt);
        const s = u.s0 * (1 + k * 4.5);
        p.scale.set(s, s, s);
        p.material.opacity = u.op * (1 - k) * Math.min(1, k * 6);
      });
      renderer.render(scene, camera);
    }
    const goldM = new T.MeshStandardMaterial({
      color: 0xf0c040,
      metalness: 1,
      roughness: 0.25,
      emissive: 0x3a2800
    });
    goldM.userData = {
      area: "gearbox",
      isGold: true
    };
    function mat2(mesh, on) {
      if (!mesh.userData.orig) mesh.userData.orig = mesh.material;
      return on ? goldM : mesh.userData.orig;
    }
    placeChain(E.chain, E.chainCurve, E.CN, 0, outLen, E.chainPitch);
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      document.removeEventListener("visibilitychange", onVis);
      cvs.removeEventListener("pointerdown", down);
      cvs.removeEventListener("pointermove", move);
      cvs.removeEventListener("pointerup", up);
      cvs.removeEventListener("pointercancel", up);
      cvs.removeEventListener("wheel", wheel);
      scene.traverse(o => {
        if (o.geometry) o.geometry.dispose();
        if (o.isSprite) o.material.dispose();
      });
      smokeTex.dispose();
      flameTex.dispose();
      Object.values(E.cache).forEach(m => m.dispose());
      goldM.dispose();
      envRT.dispose();
      pmrem.dispose();
      renderer.dispose();
      if (cvs.parentNode) cvs.parentNode.removeChild(cvs);
    };
  }, [key, threeOk]);
  return /*#__PURE__*/React.createElement("div", {
    className: "e3d",
    ref: mount,
    "aria-label": "3D-модель двигателя " + eng.code + ". Крути пальцем, щипок — приближение, касание — выбрать узел."
  });
}
/* ===== Мотоцикл целиком v7: внешний вид зависит от класса и комплектации ===== */
function bikeClass(bike, eng) {
  const t = bike.type;
  if (t === "Мопед" || t === "Скутер") return "moped";
  if (t === "Спорт") return "sport";
  if (t === "Чоппер") return "cruiser";
  if (t === "Нейкед") return "naked";
  if (t === "Триал") return "trial";
  if (t === "Питбайк") return eng.cc <= 115 ? "kids" : "pit";
  if (t === "Мотард") return "motard";
  if (t === "Тур-эндуро" || t === "Турер") return "tour";
  if (t === "Лёгкий эндуро" || t === "Классика") return "light";
  if (t === "Кросс-эндуро" || eng.stroke === "2T") return "cross";
  return "enduro";
}
const GEO = {
  enduro: {
    s: 1,
    dx: 0,
    dy: 0,
    rr: 92,
    rf: 100
  },
  cross: {
    s: 1,
    dx: 0,
    dy: 0,
    rr: 92,
    rf: 100
  },
  tour: {
    s: 1,
    dx: 0,
    dy: 0,
    rr: 92,
    rf: 100
  },
  motard: {
    s: 1,
    dx: 0,
    dy: 8,
    rr: 84,
    rf: 92
  },
  light: {
    s: 0.95,
    dx: 16,
    dy: 23,
    rr: 84,
    rf: 92
  },
  pit: {
    s: 0.88,
    dx: 40,
    dy: 58,
    rr: 70,
    rf: 78
  },
  sport: {
    s: 1,
    dx: 0,
    dy: 8,
    rr: 84,
    rf: 92
  },
  naked: {
    s: 1,
    dx: 0,
    dy: 8,
    rr: 84,
    rf: 92
  },
  cruiser: {
    s: 0.95,
    dx: 16,
    dy: 23,
    rr: 84,
    rf: 92
  },
  trial: {
    s: 0.95,
    dx: 16,
    dy: 18,
    rr: 88,
    rf: 96
  },
  moped: {
    s: 0.88,
    dx: 40,
    dy: 58,
    rr: 74,
    rf: 74
  },
  kids: {
    s: 0.72,
    dx: 90,
    dy: 120,
    rr: 56,
    rf: 62
  }
};
function bikeLook(bike, eng, cu) {
  const cls = bikeClass(bike, eng),
    h = hashStr(bike.brand + bike.name);
  const road = ["light", "tour", "moped", "motard"].indexOf(cls) >= 0;
  const L0 = {
    cls: cls,
    g: GEO[cls],
    h: h,
    knobby: ["motard", "moped"].indexOf(cls) < 0,
    usd: ["enduro", "cross", "motard", "tour"].indexOf(cls) >= 0 && (eng.groups.indexOf("dohc") >= 0 || eng.groups.indexOf("zs4v") >= 0 || eng.groups.indexOf("liquid") >= 0 || h % 3 !== 0),
    lights: cls === "cross" ? "none" : cls === "tour" ? "fairing" : cls === "light" || cls === "moped" ? "round" : "mask",
    mirrors: road,
    signals: road,
    rack: cls === "tour",
    pannier: cls === "tour" && h % 2 === 0,
    tank: cls === "tour" ? "big" : cls === "light" || cls === "moped" ? "classic" : "slim",
    shrouds: ["light", "moped"].indexOf(cls) < 0,
    twinShock: cls === "moped",
    exhaust: eng.stroke === "2T" ? "pipe2t" : cls === "light" || cls === "moped" ? "low" : "high",
    fenderLow: cls === "motard" || cls === "light" || cls === "moped",
    horiz: eng.groups.indexOf("horiz") >= 0,
    plates: ["enduro", "cross", "pit", "kids", "motard"].indexOf(cls) >= 0,
    shapeV: h % 3,
    sideV: (h >>> 3) % 3,
    stripe: ["#FFFFFF", "#1B1F22", "#E5E7EB", "#E5533D"][(h >>> 5) % 4],
    frameCol: ["#2C323A", "#1E2226", "#33384A"][(h >>> 7) % 3],
    swingAlu: ["enduro", "cross", "motard", "tour"].indexOf(cls) >= 0,
    num: cu && cu.raceNum || (bike.name.match(/\d+/) || [""])[0].slice(0, 3) || String(10 + h % 89)
  };
  if (cls === "sport") Object.assign(L0, {
    knobby: false,
    usd: true,
    lights: "fairing",
    mirrors: true,
    signals: true,
    tank: "big",
    shrouds: false,
    twinShock: false,
    exhaust: eng.stroke === "2T" ? "pipe2t" : "low",
    fenderLow: true,
    plates: false,
    swingAlu: true
  });
  if (cls === "naked") Object.assign(L0, {
    knobby: false,
    usd: true,
    lights: "round",
    mirrors: true,
    signals: true,
    tank: "big",
    shrouds: false,
    exhaust: "low",
    fenderLow: true,
    plates: false,
    swingAlu: true
  });
  if (cls === "cruiser") Object.assign(L0, {
    knobby: false,
    usd: false,
    lights: "round",
    mirrors: true,
    signals: true,
    tank: "classic",
    shrouds: false,
    twinShock: true,
    exhaust: "low",
    fenderLow: true,
    plates: false,
    swingAlu: false
  });
  if (cls === "trial") Object.assign(L0, {
    knobby: true,
    usd: false,
    lights: "none",
    mirrors: false,
    signals: false,
    tank: "slim",
    shrouds: true,
    exhaust: eng.stroke === "2T" ? "pipe2t" : "high",
    fenderLow: false,
    plates: false
  });
  return L0;
}
const BIKE_PINS = {
  engine: [404, 252],
  fork: [508, 200],
  shock: [316, 206],
  brakes: [531, 294],
  wheels: [150, 236],
  chain: [252, 290],
  cockpit: [446, 92],
  electric: [512, 140],
  frame: [268, 176]
};
function bikePins(bike, eng, cu) {
  const L = bikeLook(bike, eng, cu),
    g = L.g;
  return Object.keys(BIKE_PINS).filter(id => id !== "chain" || hasChain(eng)).map(id => {
    let p = BIKE_PINS[id];
    if (id === "shock" && L.twinShock) p = [204, 222];
    return {
      id: id,
      x: p[0] * g.s + g.dx,
      y: p[1] * g.s + g.dy
    };
  });
}
function shade(hex, k) {
  const n = parseInt(hex.slice(1), 16);
  let r = n >> 16,
    g = n >> 8 & 255,
    b = n & 255;
  const f = v => Math.max(0, Math.min(255, Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k)));
  return "#" + [f(r), f(g), f(b)].map(v => v.toString(16).padStart(2, "0")).join("");
}
function sprocketPath(cx, cy, r, t) {
  let d = "";
  const st = Math.PI * 2 / t;
  for (let i = 0; i < t; i++) {
    const a = i * st;
    [[a, r - 3.5], [a + st * 0.2, r + 1.5], [a + st * 0.45, r + 1.5], [a + st * 0.65, r - 3.5]].forEach((p, j) => {
      d += (i === 0 && j === 0 ? "M" : "L") + (cx + p[1] * Math.cos(p[0])).toFixed(1) + "," + (cy + p[1] * Math.sin(p[0])).toFixed(1);
    });
  }
  return d + "Z";
}
/* ===== Мотоцикл: настоящее фото модели (своё вырезанное или из поиска картинок) ===== */

/* Настоящее фото модели — Wikimedia Commons (свободные лицензии). Ищем по точному названию
   марки и модели в имени файла; результат (и «не нашли») запоминаем, чтобы не спрашивать каждый раз */
const PHOTO_DROP = ["enduro"];
function photoWords(s) {
  return String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[-.\/'’]/g, "").replace(/[^a-z0-9]+/g, " ").trim().split(" ").filter(Boolean);
}
function photoModelWords(name) {
  const clean = String(name).replace(/\([^)]*\)/g, " ").replace(/\b\d{2}\/\d{2}\b/g, " ").replace(/[А-Яа-яЁё]+/g, " ");
  return photoWords(clean).filter(w => PHOTO_DROP.indexOf(w) < 0);
}
const PHOTO_BAD = ["engine", "motor", "dashboard", "cockpit", "speedometer", "instrument", "instruments", "logo", "emblem", "badge", "detail", "details", "closeup", "interior", "crash", "wreck", "accident", "exhaust", "muffler", "seat", "tank", "wheel", "brake", "headlight", "taillight", "fork", "frame", "toy", "lego", "drawing", "sketch", "poster", "brochure", "sticker", "rally", "adventure", "supermoto", "motard", "scrambler", "tracker", "cafe", "police", "concept", "prototype", "custom", "electric", "sidecar", "rider", "riding", "jump"];
function photoPick(pages, brandW, modelW) {
  let best = null;
  (pages || []).forEach(pg => {
    const ii = pg.imageinfo && pg.imageinfo[0];
    if (!ii || !/jpe?g|png|webp/.test(ii.mime || "") || !ii.thumburl) return;
    const t = photoWords(String(pg.title).replace(/^File:/i, "").replace(/\.[a-z0-9]+$/i, ""));
    if (!brandW.every(w => t.indexOf(w) >= 0) || !modelW.every(w => t.indexOf(w) >= 0)) return;
    if (t.some(w => PHOTO_BAD.indexOf(w) >= 0 && modelW.indexOf(w) < 0)) return;
    const a = ii.width / Math.max(1, ii.height);
    let sc = (ii.width >= 1200 ? 2 : ii.width >= 800 ? 1 : -1) + (a >= 1.25 && a <= 2.1 ? 2 : a >= 1.05 ? 1 : -3);
    if (t.some(w => ["side", "profile", "left", "right", "studio"].indexOf(w) >= 0)) sc += 1;
    if (t.length - brandW.length - modelW.length > 7) sc -= 1;
    if (!best || sc > best.sc) best = {
      sc: sc,
      u: ii.thumburl,
      w: ii.thumbwidth,
      h: ii.thumbheight,
      page: ii.descriptionurl,
      by: String(ii.extmetadata && ii.extmetadata.Artist && ii.extmetadata.Artist.value || "").replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim().slice(0, 48),
      lic: String(ii.extmetadata && ii.extmetadata.LicenseShortName && ii.extmetadata.LicenseShortName.value || "").slice(0, 24)
    };
  });
  return best && best.sc >= 1 ? best : null;
}
async function findModelPhoto(bike) {
  const brandW = photoWords(bike.brand),
    modelW = photoModelWords(bike.name);
  if (!modelW.length) return null;
  const terms = [bike.brand].concat(String(bike.name).replace(/\([^)]*\)/g, " ").replace(/\b\d{2}\/\d{2}\b/g, " ").replace(/[А-Яа-яЁё]+/g, " ").split(/\s+/).filter(w => w && PHOTO_DROP.indexOf(w.toLowerCase()) < 0));
  const q = "filetype:bitmap " + terms.map(w => 'intitle:"' + w.replace(/"/g, "") + '"').join(" ");
  const url = "https://commons.wikimedia.org/w/api.php?action=query&format=json&formatversion=2&origin=*&generator=search&gsrnamespace=6&gsrlimit=30&gsrsearch=" + encodeURIComponent(q) + "&prop=imageinfo&iiprop=url%7Csize%7Cmime%7Cextmetadata&iiurlwidth=1280&iiextmetadatafilter=Artist%7CLicenseShortName";
  const ctl = new AbortController(),
    tm = setTimeout(() => ctl.abort(), 7000);
  let r;
  try {
    r = await fetch(url, {
      signal: ctl.signal
    });
  } finally {
    clearTimeout(tm);
  }
  if (!r.ok) throw new Error("commons " + r.status);
  const j = await r.json();
  return photoPick(j && j.query && j.query.pages, brandW, modelW);
}
function photoCache(key, val) {
  try {
    const m = JSON.parse(localStorage.getItem("mh2-mphoto") || "{}");
    if (val === undefined) {
      const v = m[key];
      return v && Date.now() - v.t < (v.u ? 60 : 14) * 864e5 ? v : null;
    }
    m[key] = Object.assign({
      t: Date.now()
    }, val || {});
    const ks = Object.keys(m);
    if (ks.length > 300) ks.sort((x, y) => m[x].t - m[y].t).slice(0, ks.length - 300).forEach(x => delete m[x]);
    localStorage.setItem("mh2-mphoto", JSON.stringify(m));
  } catch (e) {}
  return null;
}
/* У китайских марок на Commons почти ничего нет — для всех моделей есть фото из поиска картинок Bing
   по названию. Несколько запросов дают несколько разных снимков: «Другое фото» листает их, выбор запоминается.
   Картинка грузится прямо с сервера Bing и на сайте не хранится; не загрузилась — показываем рисунок */
const PHOTO_WIKI = /^(Honda|Yamaha|Kawasaki|Suzuki|KTM|Husqvarna|Husaberg|GasGas|Beta|Sherco|TM Racing|Fantic|Rieju|Montesa|Scorpa|BMW|Triumph|Ducati|Aprilia|Cagiva|Moto Guzzi|Benelli|Harley-Davidson|Royal Enfield|Bajaj|TVS|Hero|Jawa|CFMOTO)$/;
const PHOTO_KIND = {
  "Питбайк": ["питбайк", "pit bike"],
  "Мопед": ["мопед", "moped"],
  "Скутер": ["скутер", "scooter"],
  "Кросс-эндуро": ["мотоцикл", "кроссовый мотоцикл"],
  "Мотард": ["мотоцикл", "мотард"],
  "Спорт": ["мотоцикл", "спортбайк"],
  "Нейкед": ["мотоцикл", "нейкед"],
  "Чоппер": ["мотоцикл", "чоппер"],
  "Турер": ["мотоцикл", "турер"],
  "Триал": ["мотоцикл", "триал"],
  "Классика": ["мотоцикл", "классика"]
};
function photoQueries(bike, ver) {
  if (bike.brand === "Любая модель") return [];
  const name = String(bike.name).replace(/\([^)]*\)/g, " ").replace(/\b\d{2}\/\d{2}\b/g, " ").replace(/\s+/g, " ").trim();
  const base = (name.toLowerCase().indexOf(bike.brand.toLowerCase()) === 0 ? "" : bike.brand + " ") + name;
  const kw = PHOTO_KIND[bike.type] || ["мотоцикл", "эндуро"];
  /* у поколений первое фото — с годом начала выпуска, чтобы мотоцикл был своего поколения */
  const yr = (String(ver && ver.label || "").match(/\b(19[5-9]\d|20[0-4]\d)\b/) || [])[1];
  const qs = (yr ? [base + " " + yr + " " + kw[0]] : []).concat([base + " " + kw[0], base + " " + kw[1], base + " motorcycle"], yr ? [] : [base + " фото"]);
  return qs.filter((q, i) => qs.indexOf(q) === i);
}
function webPhoto(q) {
  let h = 0;
  for (let i = 0; i < q.length; i++) h = h * 31 + q.charCodeAt(i) | 0;
  return {
    id: "q:" + q,
    web: true,
    u: "https://tse" + (1 + Math.abs(h) % 4) + ".mm.bing.net/th?q=" + encodeURIComponent(q) + "&w=1200&p=0",
    page: "https://www.bing.com/images/search?q=" + encodeURIComponent(q)
  };
}
const PHOTO_SEEN = {};
/* свои фото моделей (img/bikes, список — BIKE_PHOTOS в data.js): снимок сбоку без фона, грузится с сайта */
const OWN_PHOTO = new Set(typeof BIKE_PHOTOS === "object" ? BIKE_PHOTOS : []);
function ownPhoto(bike, small) {
  const k = bikeKey(bike);
  return OWN_PHOTO.has(k) ? "img/bikes/" + (small ? "s/" : "") + bikePhotoSlug(k) + ".webp" : "";
}
/* фото грузим, когда страница уже загрузилась (но не ждём дольше 4 с):
   если сервер картинок не отвечает, сайт не «висит» в загрузке */
function usePageLoaded() {
  const [ok, setOk] = useState(() => document.readyState === "complete");
  useEffect(() => {
    if (ok) return;
    const on = () => setOk(true),
      t = setTimeout(on, 4000);
    if (document.readyState === "complete") on();else window.addEventListener("load", on);
    return () => {
      clearTimeout(t);
      window.removeEventListener("load", on);
    };
  }, []);
  return ok;
}
function useModelPhotos(bike, ver) {
  const key = bikeKey(bike),
    wikiOn = PHOTO_WIKI.test(bike.brand);
  const [tick, setTick] = useState(0);
  const wiki = useMemo(() => !wikiOn ? {} : PHOTO_SEEN[key] || photoCache(key), [key, tick]);
  useEffect(() => {
    if (wiki) return;
    let alive = true;
    findModelPhoto(bike).then(p => {
      PHOTO_SEEN[key] = p || {};
      photoCache(key, p || {});
    }, () => {
      PHOTO_SEEN[key] = {};
    }).then(() => alive && setTick(t => t + 1));
    return () => {
      alive = false;
    };
  }, [key, !wiki]);
  const vl = ver && ver.label || "";
  const web = useMemo(() => photoQueries(bike, ver).map(webPhoto), [key, vl]);
  const own = ownPhoto(bike);
  return {
    wait: !wiki && !own,
    list: (own ? [{
      id: "own",
      own: true,
      u: own,
      cr: typeof PHOTO_CREDIT === "object" ? PHOTO_CREDIT[key] : null
    }] : []).concat(wiki && wiki.u ? [Object.assign({
      id: "wiki"
    }, wiki)] : []).concat(web)
  };
}
function BikeView(props) {
  const {
    bike,
    ver,
    running
  } = props;
  const key = bikeKey(bike);
  const ph = useModelPhotos(bike, ver),
    loaded = usePageLoaded();
  const [pick, setPick] = useState(() => load("mphoto-pick2", {})[key] || "");
  const [bad, setBad] = useState({});
  const [okU, setOkU] = useState("");
  useEffect(() => {
    setPick(load("mphoto-pick2", {})[key] || "");
    setBad({});
  }, [key]);
  const live = ph.list.filter(p => !bad[p.u]);
  /* пока ищем на Commons, ничего не грузим — иначе мелькнёт другое фото */
  const pending = ph.wait || !loaded;
  const cur = pending ? null : live.find(p => p.id === pick) || live[0] || null;
  const curU = cur ? cur.u : "",
    ok = !!curU && okU === curU;
  const hasPhoto = !!cur || pending && live.length > 0;
  const showPhoto = hasPhoto;
  function fail(p) {
    if (!p.web) {
      PHOTO_SEEN[key] = {};
      photoCache(key, {});
    }
    setBad(b => Object.assign({}, b, {
      [p.u]: 1
    }));
  }
  /* сервер картинок молчит 12 с — значит, недоступен: остальные фото оттуда тоже не ждём */
  useEffect(() => {
    if (!showPhoto || !cur || ok) return;
    const t = setTimeout(() => setBad(b => {
      const n = Object.assign({}, b);
      ph.list.forEach(p => {
        if (!!p.web === !!cur.web) n[p.u] = 1;
      });
      return n;
    }), 12000);
    return () => clearTimeout(t);
  }, [curU, ok, showPhoto]);
  function another() {
    const n = live[(live.indexOf(cur) + 1) % live.length];
    setPick(n.id);
    const m = load("mphoto-pick2", {});
    delete m[key];
    m[key] = n.id;
    const ks = Object.keys(m);
    if (ks.length > 200) delete m[ks[0]];
    save("mphoto-pick2", m);
  }
  return /*#__PURE__*/React.createElement("div", {
    className: "bike-view"
  }, showPhoto ? /*#__PURE__*/React.createElement("figure", {
    className: "model-photo" + (ok ? " ok" : "") + (running ? " running" : "") + (cur && cur.own ? " own" : "")
  }, cur && /*#__PURE__*/React.createElement("img", {
    key: "bg" + curU,
    className: "mp-bg",
    src: curU,
    alt: "",
    "aria-hidden": "true",
    referrerPolicy: "no-referrer"
  }), cur && /*#__PURE__*/React.createElement("img", {
    key: curU,
    className: "mp-img",
    src: curU,
    alt: bike.brand + " " + bike.name,
    referrerPolicy: "no-referrer",
    onLoad: e => {
      const im = e.currentTarget;
      if (im.naturalWidth < 120 || im.naturalHeight < 80) fail(cur);else setOkU(curU);
    },
    onError: () => fail(cur)
  }), !ok && /*#__PURE__*/React.createElement("div", {
    className: "mp-wait",
    role: "status"
  }, /*#__PURE__*/React.createElement("span", {
    className: "mp-spin"
  }), "Ищу фото ", bike.brand, " ", bike.name, "…"), ok && (!cur.own || cur.cr) && /*#__PURE__*/React.createElement("figcaption", null, /*#__PURE__*/React.createElement("a", {
    href: cur.cr ? cur.cr[1] : cur.page,
    target: "_blank",
    rel: "noopener noreferrer"
  }, cur.cr ? "Фото: " + cur.cr[0] + " · Wikimedia Commons" : cur.web ? "Фото из интернета · Bing" : "Фото: " + (cur.by || "Wikimedia Commons") + (cur.lic ? " · " + cur.lic : ""))), ok && live.length > 1 && /*#__PURE__*/React.createElement("button", {
    type: "button",
    className: "mp-next",
    onClick: another
  }, /*#__PURE__*/React.createElement(Icon, {
    n: "reset",
    s: 15
  }), "Другое фото")) : /*#__PURE__*/React.createElement("div", {
    className: "model-photo none"
  }, /*#__PURE__*/React.createElement(Icon, {
    n: "photo",
    s: 30
  }), /*#__PURE__*/React.createElement("p", {
    className: "bv-note"
  }, "Фото ", bike.brand, " ", bike.name, " не загрузилось."), ph.list.length > 0 && /*#__PURE__*/React.createElement("button", {
    type: "button",
    className: "btn ghost sm",
    onClick: () => setBad({})
  }, /*#__PURE__*/React.createElement(Icon, {
    n: "reset",
    s: 15
  }), "Попробовать ещё раз")));
}
function ChassisPanel({
  area,
  eng,
  go,
  ai,
  askAi,
  addToCart,
  cart,
  onClose,
  flash
}) {
  const A = CH_AREAS[area];
  const parts = [];
  (A.kinds || []).forEach(k => {
    const p = partByKind(k, eng);
    if (p && parts.indexOf(p) < 0) parts.push(p);
  });
  const guides = guidesFor(eng).filter(g => (A.guides || []).indexOf(g.id) >= 0);
  const causes = (A.causes || []).map(id => CAUSES.find(c => c.id === id)).filter(c => c && okFor(c, eng));
  const cartIds = cart.map(c => c.id);
  function checkCause(c) {
    const top = Object.keys(c.w).sort((a, b) => c.w[b] - c.w[a]).slice(0, 2);
    save("diag-preset", top);
    go("repair", "find");
  }
  return /*#__PURE__*/React.createElement("section", {
    className: "area",
    "aria-live": "polite"
  }, /*#__PURE__*/React.createElement("div", {
    className: "area-head"
  }, /*#__PURE__*/React.createElement("h2", null, A.t), /*#__PURE__*/React.createElement("button", {
    className: "icon-btn",
    "aria-label": "\u0417\u0430\u043A\u0440\u044B\u0442\u044C",
    onClick: onClose
  }, /*#__PURE__*/React.createElement(Icon, {
    n: "close",
    s: 18
  }))), /*#__PURE__*/React.createElement("div", {
    className: "area-grid"
  }, /*#__PURE__*/React.createElement("div", null, A.tips && /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("h3", null, "\u0421\u043E\u0432\u0435\u0442\u044B"), /*#__PURE__*/React.createElement("ul", {
    className: "tips"
  }, A.tips.map((t, i) => /*#__PURE__*/React.createElement("li", {
    key: i
  }, t)))), causes.length > 0 && /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("h3", null, "\u0427\u0430\u0441\u0442\u044B\u0435 \u043D\u0435\u0438\u0441\u043F\u0440\u0430\u0432\u043D\u043E\u0441\u0442\u0438"), /*#__PURE__*/React.createElement("ul", {
    className: "issues compact"
  }, causes.map(c => /*#__PURE__*/React.createElement("li", {
    key: c.id,
    className: c.sev === "high" ? "sev-high" : "sev-med"
  }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("b", null, c.t), /*#__PURE__*/React.createElement("p", null, sub(c.fix || "", eng)), /*#__PURE__*/React.createElement("button", {
    className: "link inline",
    onClick: () => checkCause(c)
  }, "\u041F\u0440\u043E\u0432\u0435\u0440\u0438\u0442\u044C \u043F\u043E \u0441\u0438\u043C\u043F\u0442\u043E\u043C\u0430\u043C \u2192"))))))), /*#__PURE__*/React.createElement("div", null, guides.length > 0 && /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("h3", null, "\u0418\u043D\u0441\u0442\u0440\u0443\u043A\u0446\u0438\u0438"), /*#__PURE__*/React.createElement("div", {
    className: "tags"
  }, guides.map(g => /*#__PURE__*/React.createElement("button", {
    key: g.id,
    className: "chip",
    onClick: () => go("repair", g.id)
  }, /*#__PURE__*/React.createElement(Icon, {
    n: "book",
    s: 15
  }), " ", g.title)))), parts.length > 0 && /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("h3", null, "\u0414\u0435\u0442\u0430\u043B\u0438"), /*#__PURE__*/React.createElement("ul", {
    className: "plist"
  }, parts.slice(0, 8).map(p => /*#__PURE__*/React.createElement("li", {
    key: p.id
  }, /*#__PURE__*/React.createElement("span", null, p.name, p.info && /*#__PURE__*/React.createElement("small", {
    className: "pinfo"
  }, p.info), /*#__PURE__*/React.createElement(BuyLinks, {
      q: buyQuery(p, eng)
    })), /*#__PURE__*/React.createElement("span", {
    className: "pl-r"
  }, /*#__PURE__*/React.createElement("span", {
    className: "price"
  }, rub(p.price)), /*#__PURE__*/React.createElement("button", {
    className: "mini" + (cartIds.indexOf(p.id) >= 0 ? " in" : ""),
    "aria-label": "\u0412 \u043A\u043E\u0440\u0437\u0438\u043D\u0443",
    onClick: () => {
      addToCart(p);
      flash && flash("В корзине: " + p.name);
    }
  }, cartIds.indexOf(p.id) >= 0 ? /*#__PURE__*/React.createElement(Icon, {
    n: "check",
    s: 14
  }) : /*#__PURE__*/React.createElement(Icon, {
    n: "plus",
    s: 14
  }))))))), ai.state === "ready" && /*#__PURE__*/React.createElement("button", {
    className: "btn ai-btn",
    onClick: () => askAi("Расскажи про узел «" + A.t + "» на моём мотоцикле: что проверять, типовые поломки и как их предупредить.", true)
  }, /*#__PURE__*/React.createElement(Icon, {
    n: "ai",
    s: 18
  }), "\u0421\u043F\u0440\u043E\u0441\u0438\u0442\u044C \u0418\u0418-\u043C\u0435\u0445\u0430\u043D\u0438\u043A\u0430 \u043F\u0440\u043E \u044D\u0442\u043E\u0442 \u0443\u0437\u0435\u043B"))));
}

/* --- сравнение двух мотоциклов --- */
function toCost(e) {
  /* литры — первое число с единицей «л» («около 1.2 л… (руководство Kayo 2022)» → 1.2, а не 2022) */
  const m = /(\d+(?:[.,]\d+)?)\s*(?:[–-]\s*\d+(?:[.,]\d+)?\s*)?л(?![а-яё])/i.exec(String(e.oilVol || "")),
    liters = Math.max(1, Math.ceil(m ? parseFloat(m[1].replace(",", ".")) : 1));
  let s = 0;
  [["oil", liters], ["oilfilter", 1], ["spark", 1], ["airfilter", 1]].forEach(x => {
    const p = partByKind(x[0], e);
    if (p) s += p.price * x[1];
  });
  return s;
}
function CompareView({
  eng,
  bike,
  cu,
  other,
  onClose,
  onChange
}) {
  const b2 = other.b,
    v2 = b2.versions[other.vi] || b2.versions[0];
  const e2 = buildSpec(b2, v2, {});
  const kp = (k, e) => {
    const p = k.split(" ").map(x => partByKind(x, e)).find(Boolean);
    return p ? p.price : "—";
  };
  const rows = [["Мощность", eng.hp, e2.hp, "л.с.", 1], ["Макс. скорость", speedFor(eng, bike, cu || {}, TUNING.filter(t => (eng.installed || []).indexOf(t.id) >= 0)).v, speedFor(e2, b2, {}, []).v, "км/ч", 1], ["Объём", eng.cc, e2.cc, "см³", 1], ["Момент", eng.torque, e2.torque], ["Схема", eng.cam, e2.cam], ["Охлаждение", eng.cooling, e2.cooling], ["Питание", eng.groups.indexOf("efi") >= 0 ? "инжектор" : eng.carb, e2.groups.indexOf("efi") >= 0 ? "инжектор" : e2.carb], ["Топливо", eng.fuel, e2.fuel], ["Замена масла", eng.hours ? "по моточасам" : eng.oilInt, e2.hours ? "по моточасам" : e2.oilInt, "км", 1], ["Регулировка клапанов", eng.stroke === "2T" ? "—" : eng.valveInt, e2.stroke === "2T" ? "—" : e2.valveInt, "км", 1], ["Расходники на ТО", toCost(eng), toCost(e2), "₽", -1], ["Слабые места (серьёзные)", eng.issues.length + " (" + eng.issues.filter(i => i.sev === "high").length + ")", e2.issues.length + " (" + e2.issues.filter(i => i.sev === "high").length + ")"], ["Поршень", kp("piston", eng), kp("piston", e2), "₽", -1], ["Комплект сцепления", kp("clutchdiscs", eng), kp("clutchdiscs", e2), "₽", -1], ["Свеча", kp("spark spark2", eng), kp("spark spark2", e2), "₽", -1], ["Запчастей в базе", PARTS.filter(p => fits(p, eng)).length, PARTS.filter(p => fits(p, e2)).length, "", 1], ["Доработок доступно", TUNING.filter(t => tuningFor(t, eng, bike).ok).length, TUNING.filter(t => tuningFor(t, e2, b2).ok).length, "", 1]];
  const fmtv = (v, u, e, b) => v === 0 && (u === "км/ч" || u === "см³") ? "—" : typeof v === "number" ? u === "₽" ? rub(v) : u === "км" ? kmHours(v, e, b) : u === "л.с." ? String(Math.round(v * 10) / 10) + " " + u : num(v) + (u ? " " + u : "") : v;
  return /*#__PURE__*/React.createElement("section", {
    className: "panel compare"
  }, /*#__PURE__*/React.createElement("div", {
    className: "panel-head"
  }, /*#__PURE__*/React.createElement("h2", null, "\u0421\u0440\u0430\u0432\u043D\u0435\u043D\u0438\u0435"), /*#__PURE__*/React.createElement("div", {
    className: "row-gap",
    style: {
      margin: 0
    }
  }, /*#__PURE__*/React.createElement("button", {
    className: "btn sm",
    onClick: onChange
  }, "\u0414\u0440\u0443\u0433\u043E\u0439"), /*#__PURE__*/React.createElement("button", {
    className: "icon-btn",
    "aria-label": "\u0417\u0430\u043A\u0440\u044B\u0442\u044C \u0441\u0440\u0430\u0432\u043D\u0435\u043D\u0438\u0435",
    onClick: onClose
  }, /*#__PURE__*/React.createElement(Icon, {
    n: "close",
    s: 18
  })))), /*#__PURE__*/React.createElement("div", {
    className: "table-wrap"
  }, /*#__PURE__*/React.createElement("table", {
    className: "cmp"
  }, /*#__PURE__*/React.createElement("thead", null, /*#__PURE__*/React.createElement("tr", null, /*#__PURE__*/React.createElement("th", null), /*#__PURE__*/React.createElement("th", null, /*#__PURE__*/React.createElement("b", null, bike.brand, " ", bike.name), /*#__PURE__*/React.createElement("small", null, eng.code)), /*#__PURE__*/React.createElement("th", null, /*#__PURE__*/React.createElement("b", null, b2.brand, " ", b2.name), /*#__PURE__*/React.createElement("small", null, e2.code)))), /*#__PURE__*/React.createElement("tbody", null, rows.map(r => {
    const n1 = typeof r[1] === "number",
      n2 = typeof r[2] === "number",
      dir = r[4];
    const w1 = n1 && n2 && dir ? dir > 0 ? r[1] > r[2] : r[1] < r[2] : false,
      w2 = n1 && n2 && dir ? dir > 0 ? r[2] > r[1] : r[2] < r[1] : false;
    const mx = n1 && n2 ? Math.max(r[1], r[2]) || 1 : 0;
    return /*#__PURE__*/React.createElement("tr", {
      key: r[0]
    }, /*#__PURE__*/React.createElement("th", null, r[0]), /*#__PURE__*/React.createElement("td", {
      className: w1 ? "win" : ""
    }, fmtv(r[1], r[3], eng, bike), n1 && n2 && /*#__PURE__*/React.createElement("span", {
      className: "cbar"
    }, /*#__PURE__*/React.createElement("span", {
      style: {
        width: r[1] / mx * 100 + "%"
      }
    }))), /*#__PURE__*/React.createElement("td", {
      className: w2 ? "win" : ""
    }, fmtv(r[2], r[3], e2, b2), n1 && n2 && /*#__PURE__*/React.createElement("span", {
      className: "cbar"
    }, /*#__PURE__*/React.createElement("span", {
      style: {
        width: r[2] / mx * 100 + "%"
      }
    }))));
  })))), null);
}
/* ===== Навигация v4: 5 понятных разделов ===== */
ICONS.ai = "M12 3l1.8 4.6L18 9l-4.2 1.4L12 15l-1.8-4.6L6 9l4.2-1.4zM18.5 14l.9 2.1 2.1.9-2.1.9-.9 2.1-.9-2.1-2.1-.9 2.1-.9zM5.5 15l.7 1.6 1.6.7-1.6.7-.7 1.6-.7-1.6L3.2 17.3l1.6-.7z";
ICONS.wrench = "M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.5 2.5-2.4-.6-.6-2.4z";
ICONS.send = "M4 12l16-8-6 16-2.5-6.5z";
ICONS.stop = "M7 7h10v10H7z";
ICONS.down = "M6 9l6 6 6-6";
ICONS.photo = "M4 7h3l2-2h6l2 2h3v12H4zM12 17a4 4 0 1 0 0-8 4 4 0 0 0 0 8z";
ICONS.plus = "M12 5v14M5 12h14";
ICONS.book = "M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2zM4 19V5M8 7h7";
ICONS.play = "M7 5l12 7-12 7z";
ICONS.bolt = "M13 2L4 14h7l-1 8 9-12h-7z";
ICONS.tire = "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 3v5M12 16v5M3 12h5M16 12h5";
ICONS.eye = "M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z";
ICONS.sound = "M4 9h4l5-4v14l-5-4H4zM16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11";
ICONS.mute = "M4 9h4l5-4v14l-5-4H4zM17 9l5 6M22 9l-5 6";
ICONS.list = "M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01";
ICONS.bike = "M5.5 17.5a3.5 3.5 0 1 0 0-.01M18.5 17.5a3.5 3.5 0 1 0 0-.01M5.5 17.5L9 10h6l3.5 7.5M9 10L7.5 6H5M15 10l1-3h3";
ICONS.theme = "M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18zM12 3v18a9 9 0 0 0 0-18z";
ICONS.user = "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 20c1.5-4 4.5-6 8-6s6.5 2 8 6";
ICONS.help = "M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM9.1 9a3 3 0 0 1 5.8 1c0 2-3 2.5-3 4.5M12 17.5h.01";
ICONS.back = "M15 5l-7 7 7 7";
ICONS.next = "M9 5l7 7-7 7";
ICONS.cart = "M3 4h2l2.4 11.2a2 2 0 0 0 2 1.6h7.7a2 2 0 0 0 2-1.5L21 8H6M10 21h.01M17 21h.01";
const NAV = [{
  id: "home",
  icon: "home",
  label: "Главная",
  short: "Главная"
}, {
  id: "repair",
  icon: "wrench",
  label: "Ремонт и ТО",
  short: "Ремонт"
}, {
  id: "ai",
  icon: "ai",
  label: "ИИ-механик",
  short: "ИИ-механик"
}, {
  id: "parts",
  icon: "cart",
  label: "Запчасти",
  short: "Запчасти"
}, {
  id: "bike",
  icon: "bike",
  label: "Мой мотоцикл",
  short: "Мотоцикл"
}];
const BIKE_TABS = [["overview", "Обзор", "Обзор"], ["edit", "Настроить", "Настроить"], ["tuning", "Тюнинг", "Тюнинг"]];
/* Ремонт — всё про починку в одном разделе. Экраны: hub — начало раздела, find — поломка по симптомам, to — ТО по пробегу,
   units — узлы, guides — инструкции, ref — справочник; unit:<id>, guide:<id>, tree:<id> — узел, инструкция, проверка по шагам */
const RV_TITLE = {
  find: "Что сломалось?",
  to: "ТО по пробегу",
  units: "Узлы мотоцикла",
  guides: "Все инструкции",
  ref: "Неисправности и коды",
  wiring: "Схема электрики",
  specs: "Моменты затяжки и шины",
  buy: "Проверка б/у перед покупкой",
  season: "Зима и весна"
};
/* id инструкции из ссылки или кнопки. Пока база знаний (js/kb.js) не пришла, сверить не с чем —
   инструкцией считаем всё, что не раздел «Ремонта»; неизвестный id потом откроет начало раздела */
function guideArg(arg) {
  const id = GUIDE_ALIAS[arg] || arg;
  if (GUIDES.find(g => g.id === id)) return id;
  if (window.MH_KB || typeof arg !== "string" || !arg || arg.indexOf(":") >= 0 || RV_TITLE[arg] || ["hub", "faults", "codes"].indexOf(arg) >= 0) return null;
  return id;
}
/* база знаний: инструкции, диагностика, справочник — отдельный файл, приходит сразу после первого экрана */
function useKb() {
  const [st, setSt] = useState(() => window.MH_KB ? "ok" : "wait");
  const [n, setN] = useState(0);
  useEffect(() => {
    if (window.MH_KB) {
      setSt("ok");
      return;
    }
    let live = true;
    const on = () => live && setSt("ok");
    window.addEventListener("mh-kb", on);
    if (window.mhLoadKb) window.mhLoadKb().then(on, () => live && !window.MH_KB && setSt("err"));
    return () => {
      live = false;
      window.removeEventListener("mh-kb", on);
    };
  }, [n]);
  return [st, () => {
    setSt("wait");
    setN(n + 1);
  }];
}
function KbWait({
  st,
  retry
}) {
  return /*#__PURE__*/React.createElement("section", {
    className: "page kb-wait"
  }, st === "err" ? /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("p", null, "Не загрузились инструкции и диагностика. Проверь интернет."), /*#__PURE__*/React.createElement("button", {
    className: "btn primary",
    onClick: retry
  }, "Попробовать ещё раз")) : /*#__PURE__*/React.createElement("p", null, "Загрузка инструкций…"));
}
function diagFor(eng) {
  return DIAG.filter(d => kbOk(d, eng));
}
function guidesFor(eng) {
  return GUIDES.filter(g => (!g.only || g.only.some(x => x === eng.id || eng.groups.indexOf(x) >= 0)) && !(eng.cvt && NO_CVT_GUIDES.indexOf(g.id) >= 0) && (typeof guideOk !== "function" || guideOk(g, eng)));
}
function okFor(item, eng) {
  if (item.only && !item.only.some(x => x === eng.id || eng.groups.indexOf(x) >= 0)) return false;
  if (item.skip && item.skip.some(x => x === eng.id || eng.groups.indexOf(x) >= 0)) return false;
  return true;
}

/* ===== Приложение ===== */
function App() {
  const firstVisit = useRef(!localStorage.getItem("mh2-sel"));
  if (!firstVisit.current && !load("picked", false)) {
    try {
      localStorage.setItem("mh2-picked", "true");
    } catch (e) {}
  }
  /* пришёл по прямой ссылке (со страниц поиска: инструкция, проверка, модель) — сразу к делу, без приветствия */
  const [onb, setOnb] = useState(() => firstVisit.current && !load("onboarded", false) && !/(^|[#&])(g|d|bike|ai)=/.test(location.hash || "") ? 0 : null);
  useEffect(() => {
    const h = e => {
      const b = e.target.closest && e.target.closest(".tabs button, .view-toggle button, .seg button, .tags .chip");
      /* прокручиваем только саму полосу с кнопками, а не страницу и не шапку вокруг неё */
      if (b) setTimeout(() => {
        let sc = b.parentElement;
        while (sc && !(/(auto|scroll)/.test(getComputedStyle(sc).overflowX) && sc.scrollWidth > sc.clientWidth)) sc = sc.parentElement;
        if (!sc || sc === document.body || sc === document.documentElement) return;
        const br = b.getBoundingClientRect(),
          sr = sc.getBoundingClientRect();
        sc.scrollTo({
          left: sc.scrollLeft + br.left - sr.left - (sc.clientWidth - br.width) / 2,
          behavior: "smooth"
        });
      }, 30);
    };
    document.addEventListener("click", h);
    return () => document.removeEventListener("click", h);
  }, []);
  const [intro, setIntro] = useState(() => {
    try {
      /* первый заход — сразу выбор мотоцикла, без заставки (иначе он появлялся через 3–5 с поверх чужой модели) */
      if (onb !== null) return false;
      return !sessionStorage.getItem("mh-intro") && !(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    } catch (e) {
      return false;
    }
  });
  const [page, setPage] = useState(() => guideFromHash() || diagFromHash() || rvFromHash() && rvFromHash() !== "tune" ? "repair" : rvFromHash() === "tune" ? "bike" : aiFromHash() ? "ai" : "home");
  const [kb, kbRetry] = useKb();
  const [bikeTab, setBikeTab] = useState(() => rvFromHash() === "tune" ? "tuning" : "overview");
  const [rv, setRv] = useState(() => guideFromHash() ? "guide:" + guideFromHash() : diagFromHash() ? "tree:" + diagFromHash() : rvFromHash() && rvFromHash() !== "tune" ? rvFromHash() : "hub");
  const [partsQ, setPartsQ] = useState(null);
  /* направление выезда раздела: перешёл вправо по меню — выезжает справа, влево — слева */
  const pageDir = useRef({
    page: "home",
    dir: "r"
  });
  if (pageDir.current.page !== page) {
    const ids = NAV.map(n => n.id),
      from = ids.indexOf(pageDir.current.page),
      to = ids.indexOf(page);
    pageDir.current = {
      page: page,
      dir: to < from ? "l" : "r"
    };
  }
  const [sel, setSel] = useState(() => bikeFromHash() || load("sel", {
    key: "Motoland TT250",
    vi: 0
  }));
  useEffect(() => {
    const h = () => {
      const s = bikeFromHash();
      if (s) setSel(s);
      const g = guideFromHash(),
        d = diagFromHash(),
        r = rvFromHash();
      if (g) navTo({
        page: "repair",
        rv: "guide:" + g
      });else if (d) navTo({
        page: "repair",
        rv: "tree:" + d
      });else if (r) navTo(r === "tune" ? {
        page: "bike",
        tab: "tuning"
      } : {
        page: "repair",
        rv: r
      });else if (aiFromHash()) navTo({
        page: "ai"
      });
    };
    window.addEventListener("hashchange", h);
    return () => window.removeEventListener("hashchange", h);
  }, []);
  const [picker, setPickerRaw] = useState(false);
  const [search, setSearch] = useState(false);
  /* открыть выбор мотоцикла откуда угодно: window.dispatchEvent(new CustomEvent("mh-open-picker", { detail: { engine: "NB300" } })) */
  useEffect(() => {
    const h = e => setPicker(e.detail && typeof e.detail === "object" ? e.detail : true);
    window.addEventListener("mh-open-picker", h);
    return () => window.removeEventListener("mh-open-picker", h);
  }, []);
  /* Переходы по сайту попадают в историю браузера: «Назад» на телефоне возвращает на прошлый экран (туда же, где был),
     а окна поверх страницы — выбор мотоцикла, меню гаража, поиск — просто закрывает */
  const navCur = useRef(null);
  navCur.current = {
    page: page,
    tab: bikeTab,
    rv: rv
  };
  const ovOpen = useRef(null);
  function applyNav(n, y) {
    /* новая страница рисуется «в фоне»: интерфейс не замирает, пока она строится */
    const upd = () => {
      setPage(n.page || "home");
      setBikeTab(n.tab || "overview");
      setRv(n.rv || "hub");
    };
    if (React.startTransition) React.startTransition(upd);else upd();
    window.scrollTo({
      top: 0
    });
    if (y) requestAnimationFrame(() => requestAnimationFrame(() => window.scrollTo({
      top: y
    })));
  }
  function remember() {
    try {
      history.replaceState({
        mh: Object.assign({}, navCur.current, {
          y: window.scrollY
        })
      }, "");
    } catch (e) {}
  }
  function hideOv() {
    setPickerRaw(false);
    setBmenuRaw(false);
    setSearch(false);
  }
  function openOv(kind) {
    if (!ovOpen.current) {
      remember();
      try {
        history.pushState({
          mh: Object.assign({}, navCur.current, {
            ov: kind
          })
        }, "");
      } catch (e) {}
    }
    ovOpen.current = kind;
  }
  function closeOv() {
    hideOv();
    if (ovOpen.current) {
      ovOpen.current = null;
      try {
        history.back();
      } catch (e) {}
    }
  }
  function navTo(n) {
    const cur = navCur.current,
      next = Object.assign({}, cur, n);
    const same = next.page === cur.page && next.tab === cur.tab && next.rv === cur.rv;
    try {
      if (ovOpen.current) history.replaceState({
        mh: next
      }, "");else if (!same) {
        remember();
        history.pushState({
          mh: next
        }, "");
      }
    } catch (e) {}
    ovOpen.current = null;
    hideOv();
    applyNav(next);
  }
  useEffect(() => {
    try {
      if ("scrollRestoration" in history) history.scrollRestoration = "manual";
      history.replaceState({
        mh: navCur.current
      }, "");
    } catch (e) {}
    const h = e => {
      const st = e.state && e.state.mh;
      ovOpen.current = null;
      hideOv();
      if (!st) return;
      if (st.ov) try {
        history.replaceState({
          mh: Object.assign({}, st, {
            ov: null
          })
        }, "");
      } catch (x) {}
      applyNav(st, st.y);
    };
    window.addEventListener("popstate", h);
    return () => window.removeEventListener("popstate", h);
  }, []);
  function setPicker(v) {
    if (v) {
      openOv("picker");
      setBmenuRaw(false);
      setSearch(false);
      setPickerRaw(v);
    } else closeOv();
  }
  function openSearch() {
    openOv("search");
    setPickerRaw(false);
    setBmenuRaw(false);
    setSearch(true);
  }
  /* «/» или Ctrl+K — поиск по сайту с клавиатуры */
  useEffect(() => {
    const h = e => {
      const t = e.target,
        typing = t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable);
      if (!typing && (e.key === "/" || (e.ctrlKey || e.metaKey) && String(e.key).toLowerCase() === "k")) {
        e.preventDefault();
        openSearch();
      }
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, []);
  const theme = "dark";
  const [toast, setToast] = useState("");
  const [cart, setCart] = useState(() => load("cart", []));
  const [projects, setProjects] = useState(() => load("projects", {}));
  const [custom, setCustom] = useState(() => load("custom", {}));
  const [maint, setMaint] = useState(() => load("maint", {}));
  const [chats, setChats] = useState(() => load("chats", {}));
  const [aiDraft, setAiDraft] = useState(null);
  const [garage, setGarage] = useState(() => load("garage", []));
  useEffect(() => save("garage", garage), [garage]);
  const [ai, setAi] = useState({
    state: "checking",
    fn: null,
    images: false
  });
  const timer = useRef(null);
  useEffect(() => save("sel", sel), [sel]);
  useEffect(() => save("cart", cart), [cart]);
  useEffect(() => save("projects", projects), [projects]);
  useEffect(() => save("custom", custom), [custom]);
  useEffect(() => save("maint", maint), [maint]);
  useEffect(() => save("chats", chats), [chats]);
  useEffect(() => {
    save("theme", theme);
    document.documentElement.setAttribute("data-theme", "dark");
  }, [theme]);
  /* режим «Гараж» — единственный: ярче текст, контрастнее рамки, крупнее цифры и кнопки — для экрана на солнце,
     под переноской и в перчатках. Отдельного «обычного» режима больше нет (атрибут ставит и index.html до загрузки) */
  useEffect(() => {
    document.documentElement.setAttribute("data-bright", "1");
    try {
      localStorage.removeItem("mh2-bright");
    } catch (e) {}
  }, []);
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const fn = window.claude && window.claude.use ? await window.claude.use("sample") : null;
        if (!alive) return;
        if (!fn) {
          const ep = await findAiEndpoint();
          if (!alive) return;
          if (ep) {
            setAi({
              state: "ready",
              fn: makeWorkerAI(ep),
              images: false,
              provider: "worker",
              endpoint: ep
            });
            probeWorker(ep).then(c => alive && c.images && setAi(a => a.endpoint === ep ? Object.assign({}, a, {
              images: true,
              imageTypes: ["image/jpeg"]
            }) : a));
          } else setAi({
            state: "off",
            fn: null,
            images: false
          });
          return;
        }
        let lim = null;
        try {
          lim = await fn.limits();
        } catch (e) {}
        if (alive) setAi({
          state: "ready",
          fn: fn,
          images: !!(lim && lim.images),
          imageTypes: lim && lim.images ? lim.images.mediaTypes : [],
          provider: "claude"
        });
      } catch (e) {
        if (alive) setAi({
          state: "off",
          fn: null,
          images: false
        });
      }
    })();
    return () => {
      alive = false;
    };
  }, []);
  const bike = BIKES.find(b => bikeKey(b) === sel.key) || BIKES[0];
  const ver = bike.versions[sel.vi] || bike.versions[0];
  const vkey = bikeKey(bike) + "|" + sel.vi;
  const cu = custom[vkey] || {};
  const eng = buildSpec(bike, ver, cu);
  const projKey = bikeKey(bike) + "|" + eng.id;
  const project = (projects[projKey] || []).filter(id => eng.installed.indexOf(id) < 0);
  const mt = maint[vkey] || {
    odo: 0,
    last: {}
  };
  const chat = chats[vkey] || [];
  function flash(m) {
    setToast(m);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setToast(""), 2000);
  }
  function go(t, arg) {
    const cur = navCur.current;
    if (t === "home" || t === "ai") navTo({
      page: t
    });else if (t === "bike" || t === "garage") {
      if (arg === "to" || arg === "service") navTo({
        page: "repair",
        rv: "to"
      });else navTo({
        page: "bike",
        tab: !arg ? cur.tab : arg === "issues" ? "overview" : arg
      });
    } else if (t === "tuning") navTo({
      page: "bike",
      tab: "tuning"
    });else if (t === "diag") navTo({
      page: "repair",
      rv: arg ? "tree:" + arg : "find"
    });else if (t === "repair") navTo({
      page: "repair",
      rv: !arg ? "hub" : guideArg(arg) ? "guide:" + guideArg(arg) : arg === "faults" || arg === "codes" ? "ref" : arg
    });else if (t === "parts" || t === "estimate") {
      setPartsQ(arg && arg.q ? {
        q: arg.q,
        n: Date.now()
      } : null);
      navTo({
        page: "parts"
      });
    }
  }
  function setCu(patch) {
    const next = Object.assign({}, cu, patch);
    Object.keys(next).forEach(k => {
      if (next[k] === "" || next[k] == null || Array.isArray(next[k]) && !next[k].length) delete next[k];
    });
    setCustom(Object.assign({}, custom, {
      [vkey]: next
    }));
  }
  function resetCu() {
    const c = Object.assign({}, custom);
    const keep = {};
    ["nick", "notes"].forEach(k => {
      if (cu[k]) keep[k] = cu[k];
    });
    c[vkey] = keep;
    setCustom(c);
    flash("Характеристики сброшены к заводским");
  }
  function setMt(patch) {
    setMaint(Object.assign({}, maint, {
      [vkey]: Object.assign({}, mt, patch)
    }));
  }
  function setChat(fnOrVal) {
    setChats(prev => {
      const cur = prev[vkey] || [];
      const next = typeof fnOrVal === "function" ? fnOrVal(cur) : fnOrVal;
      return Object.assign({}, prev, {
        [vkey]: next.slice(-40)
      });
    });
  }
  function toggleInstalled(id) {
    const cur = cu.installed || [],
      has = cur.indexOf(id) >= 0;
    setCu({
      installed: has ? cur.filter(x => x !== id) : cur.concat([id])
    });
    flash(has ? "Убрано из установленного" : "Отмечено как установленное");
  }
  function addToCart(p) {
    setCart(prev => prev.find(x => x.id === p.id) ? prev : prev.concat([{
      id: p.id,
      name: p.name,
      price: p.price
    }]));
  }
  function toggleCart(p) {
    if (cart.find(x => x.id === p.id)) {
      setCart(cart.filter(x => x.id !== p.id));
      flash("Убрано из корзины");
    } else {
      addToCart(p);
      flash("В корзине: " + p.name);
    }
  }
  function setProject(list) {
    setProjects(Object.assign({}, projects, {
      [projKey]: list
    }));
  }
  function toggleProject(t) {
    const cur = projects[projKey] || [],
      has = cur.indexOf(t.id) >= 0;
    /* взаимоисключающие (два карбюратора, две звезды, слипон и полный выпуск): новое заменяет старое */
    const ex = has ? [] : tuneExcl(t.id);
    setProject(has ? cur.filter(x => x !== t.id) : cur.filter(x => ex.indexOf(x) < 0).concat([t.id]));
    if (!has) bumpStat("tune");
    flash(has ? "Убрано из проекта" : "Добавлено в проект");
  }
  function connectAi(url) {
    const u = String(url || "").trim();
    try {
      if (u) localStorage.setItem("mh2-aiEndpoint", JSON.stringify(u));else localStorage.removeItem("mh2-aiEndpoint");
    } catch (e) {}
    if (u) {
      setAi({
        state: "ready",
        fn: makeWorkerAI(u),
        images: false,
        provider: "worker",
        endpoint: u
      });
      probeWorker(u).then(c => c.images && setAi(a => a.endpoint === u ? Object.assign({}, a, {
        images: true,
        imageTypes: ["image/jpeg"]
      }) : a));
      flash("ИИ-сервер подключён");
    } else setAi({
      state: "off",
      fn: null,
      images: false
    });
  }
  function askAi(text, autoSend) {
    setAiDraft({
      text: text,
      auto: !!autoSend,
      n: Date.now()
    });
    go("ai");
  }
  const inGarage = garage.some(g => g.key === sel.key && g.vi === sel.vi);
  function toggleGarage() {
    if (inGarage) {
      setGarage(garage.filter(g => !(g.key === sel.key && g.vi === sel.vi)));
      flash("Убрано из гаража");
    } else {
      setGarage(garage.concat([{
        key: sel.key,
        vi: sel.vi
      }]).slice(-12));
      flash("Добавлено в гараж");
    }
  }
  /* «…/#bike=…&add=1» — кнопка «Сохранить в гараж» со страниц каталога: модель сразу в гараже, «add=1» из адреса убираем */
  useEffect(() => {
    const h = () => {
      if (!/(^|[#&])add=1(&|$)/.test(String(location.hash || ""))) return;
      const s = bikeFromHash();
      if (!s) return;
      setGarage(gs => gs.some(g => g.key === s.key && g.vi === s.vi) ? gs : gs.concat([{
        key: s.key,
        vi: s.vi
      }]).slice(-12));
      flash("Добавлено в гараж — журнал ТО и напоминания теперь здесь");
      try {
        history.replaceState(null, "", location.href.replace(/&add=1(?=&|$)|([#])add=1&?/, "$1"));
      } catch (e) {}
    };
    h();
    window.addEventListener("hashchange", h);
    return () => window.removeEventListener("hashchange", h);
  }, []);
  /* вход по ссылке «#bike=…&g=…»: после смены модели или версии адрес обновляем, а разовые g/d/r/ai убираем —
     иначе при перезагрузке вкладки (телефон делает это сам) вернулась бы старая модель и затёрла сохранённый выбор */
  useEffect(() => {
    try {
      const raw = String(location.hash || "").replace(/^#/, "");
      if (!raw) return;
      const h = new URLSearchParams(raw);
      if (!h.get("bike") && !["g", "d", "r", "ai"].some(k => h.has(k))) return;
      const q = new URLSearchParams();
      q.set("bike", sel.key);
      if (sel.vi) q.set("v", String(sel.vi));
      if (q.toString() !== raw) history.replaceState(history.state, "", location.pathname + location.search + "#" + q.toString());
    } catch (e) {}
  }, [sel.key, sel.vi]);
  const [bmenu, setBmenuRaw] = useState(false);
  function setBmenu(v) {
    if (v) {
      openOv("bmenu");
      setBmenuRaw(true);
    } else closeOv();
  }
  function openBikeMenu() {
    if (!garage.length && !bfRecent().length) setPicker(true);else setBmenu(!bmenu);
  }
  function switchBike(g) {
    setSel({
      key: g.key,
      vi: g.vi
    });
  }
  /* текущий мотоцикл — для точных запросов в магазины и видео */
  window.mhBike = bike;
  const ctx = {
    eng,
    bike,
    ver,
    vkey,
    cu,
    setCu,
    resetCu,
    go,
    flash,
    setPicker,
    toggleInstalled,
    ai,
    askAi,
    addToCart,
    cart,
    toggleCart,
    mt,
    setMt,
    garage,
    inGarage,
    toggleGarage,
    switchBike,
    sel,
    custom,
    openSearch
  };
  /* доноры: тот же мотор, его инжекторная/карбюраторная версия (SHARE) или мотор с тем же кодом */
  const base = c => String(c || "").split(" ")[0];
  const kin = id => id === eng.id || SHARE[id] === eng.id || SHARE[eng.id] === id || ENGINES[id] && base(ENGINES[id].code) === base(eng.code) && ENGINES[id].cc === eng.cc;
  const sameEngineBikes = BIKES.filter(b => b !== bike && b.brand !== "Любая модель" && b.versions.some(v => kin(v.engine))).sort((a, b) => (b.versions.some(v => v.engine === eng.id) ? 1 : 0) - (a.versions.some(v => v.engine === eng.id) ? 1 : 0));
  const themeLabel = theme === "dark" ? "тёмная" : theme === "light" ? "светлая" : "как в системе";
  return /*#__PURE__*/React.createElement("div", {
    className: "shell"
  }, /*#__PURE__*/React.createElement("aside", {
    className: "rail"
  }, /*#__PURE__*/React.createElement("a", {
    className: "brand",
    href: "#",
    onClick: e => {
      e.preventDefault();
      go("home");
    }
  }, /*#__PURE__*/React.createElement("span", {
    className: "brand-mark"
  }, "MH"), /*#__PURE__*/React.createElement("span", null, "MotoHelper")), /*#__PURE__*/React.createElement("nav", {
    className: "rail-nav"
  }, /*#__PURE__*/React.createElement("button", {
    className: "rail-item rail-search",
    onClick: openSearch
  }, /*#__PURE__*/React.createElement(Icon, {
    n: "search"
  }), "Поиск"), NAV.map(n => /*#__PURE__*/React.createElement("button", {
    key: n.id,
    className: "rail-item" + (page === n.id ? " on" : "") + (n.id === "ai" ? " ai" : ""),
    onClick: () => go(n.id)
  }, /*#__PURE__*/React.createElement(Icon, {
    n: n.icon
  }), n.label, n.id === "ai" && ai.state === "ready" && /*#__PURE__*/React.createElement("span", {
    className: "live",
    "aria-hidden": "true"
  }), n.id === "parts" && cart.length > 0 && /*#__PURE__*/React.createElement("span", {
    className: "badge"
  }, cart.length)))), /*#__PURE__*/React.createElement("button", {
    className: "rail-bike",
    onClick: () => go("bike", "overview")
  }, /*#__PURE__*/React.createElement("span", {
    className: "rb-code"
  }, eng.code), /*#__PURE__*/React.createElement("span", {
    className: "rb-name"
  }, cu.nick || bike.brand + " " + bike.name), eng.mods > 0 && /*#__PURE__*/React.createElement("span", {
    className: "rb-mod"
  }, eng.swapped ? "другой мотор" : eng.mods + " " + plural(eng.mods, "изменение", "изменения", "изменений"))), /*#__PURE__*/React.createElement("div", {
    className: "rail-links"
  }, /*#__PURE__*/React.createElement("button", {
    className: "link",
    onClick: () => setOnb("help")
  }, "\u041A\u0430\u043A \u043F\u043E\u043B\u044C\u0437\u043E\u0432\u0430\u0442\u044C\u0441\u044F \u0441\u0430\u0439\u0442\u043E\u043C"), /*#__PURE__*/React.createElement("button", {
    className: "link",
    onClick: () => setPicker(true)
  }, "\u0412\u044B\u0431\u0440\u0430\u0442\u044C \u0434\u0440\u0443\u0433\u043E\u0439 \u043C\u043E\u0442\u043E\u0446\u0438\u043A\u043B"), /*#__PURE__*/React.createElement("a", {
    className: "link rail-tg",
    href: TG_CHANNEL,
    target: "_blank",
    rel: "noopener"
  }, /*#__PURE__*/React.createElement(TgIcon, {
    s: 14
  }), " Канал в Telegram"), /*#__PURE__*/React.createElement("a", {
    className: "link rail-tg",
    href: VK_GROUP,
    target: "_blank",
    rel: "noopener"
  }, "Группа ВКонтакте"))), /*#__PURE__*/React.createElement("header", {
    className: "topbar"
  }, /*#__PURE__*/React.createElement("a", {
    className: "brand",
    href: "#",
    onClick: e => {
      e.preventDefault();
      go("home");
    }
  }, /*#__PURE__*/React.createElement("span", {
    className: "brand-mark"
  }, "MH"), /*#__PURE__*/React.createElement("span", null, "MotoHelper")), /*#__PURE__*/React.createElement("div", {
    className: "top-actions"
  }, /*#__PURE__*/React.createElement("button", {
    className: "chip bike-chip",
    "aria-haspopup": "menu",
    "aria-expanded": bmenu,
    onClick: openBikeMenu
  }, /*#__PURE__*/React.createElement("span", {
    className: "bc-name"
  }, cu.nick || bike.name), /*#__PURE__*/React.createElement("span", {
    className: "bc-code"
  }, eng.code), /*#__PURE__*/React.createElement("span", {
    className: "bc-caret",
    "aria-hidden": "true"
  }, "▾")), /*#__PURE__*/React.createElement("button", {
    className: "icon-btn dark",
    "aria-label": "Поиск по сайту",
    onClick: openSearch
  }, /*#__PURE__*/React.createElement(Icon, {
    n: "search",
    s: 18
  })), /*#__PURE__*/React.createElement("button", {
    className: "icon-btn dark",
    "aria-label": "\u041A\u0430\u043A \u043F\u043E\u043B\u044C\u0437\u043E\u0432\u0430\u0442\u044C\u0441\u044F",
    onClick: () => setOnb("help")
  }, /*#__PURE__*/React.createElement(Icon, {
    n: "help",
    s: 18
  })))), bmenu && /*#__PURE__*/React.createElement(BikeMenu, {
    garage: garage,
    sel: sel,
    custom: custom,
    inGarage: inGarage,
    toggleGarage: toggleGarage,
    onSwitch: it => {
      setSel({
        key: it.g.key,
        vi: it.g.vi
      });
      setBmenu(false);
      flash("Выбран " + (it.c.nick || it.b.name));
    },
    onOther: () => {
      setBmenu(false);
      setPicker(true);
    },
    onClose: () => setBmenu(false)
  }), /*#__PURE__*/React.createElement("main", {
    className: "main"
  }, !intro && /*#__PURE__*/React.createElement("div", {
    key: page,
    className: "page-anim pa-" + pageDir.current.dir
  }, page === "home" && /*#__PURE__*/React.createElement(Home, _extends({}, ctx, {
    project: project
  })), page === "bike" && /*#__PURE__*/React.createElement(BikePage, _extends({}, ctx, {
    tab: bikeTab,
    setTab: t => navTo({
      page: "bike",
      tab: t
    }),
    sel: sel,
    setSel: setSel,
    sameEngineBikes: sameEngineBikes,
    onPickBike: b => {
      setSel({
        key: bikeKey(b),
        vi: 0
      });
      flash("Выбран " + b.name);
    },
    project: project,
    setProject: setProject,
    toggleProject: toggleProject
  })), page === "ai" && /*#__PURE__*/React.createElement(AiChat, _extends({}, ctx, {
    connectAi: connectAi,
    chat: chat,
    setChat: setChat,
    draft: aiDraft,
    clearDraft: () => setAiDraft(null)
  })), page === "repair" && kb !== "ok" && /*#__PURE__*/React.createElement(KbWait, {
    st: kb,
    retry: kbRetry
  }), page === "repair" && kb === "ok" && /*#__PURE__*/React.createElement(RepairPage, _extends({}, ctx, {
    rv: rv,
    setRv: v => navTo({
      page: "repair",
      rv: v
    })
  })), page === "parts" && /*#__PURE__*/React.createElement(PartsPage, _extends({}, ctx, {
    setCart: setCart,
    q0: partsQ
  })), page === "home" && /*#__PURE__*/React.createElement("footer", {
    className: "foot"
  }, /*#__PURE__*/React.createElement(TgCard, null), /*#__PURE__*/React.createElement(BackupBar, {
    flash: flash
  })))), /*#__PURE__*/React.createElement("nav", {
    className: "tabbar"
  }, NAV.map(n => /*#__PURE__*/React.createElement("button", {
    key: n.id,
    className: "tab" + (page === n.id ? " on" : "") + (n.id === "ai" ? " tab-ai" : ""),
    onPointerDown: e => e.currentTarget.classList.add("tap"),
    onClick: () => go(n.id)
  }, /*#__PURE__*/React.createElement("span", {
    className: "tab-ico"
  }, /*#__PURE__*/React.createElement(Icon, {
    n: n.icon,
    s: n.id === "ai" ? 24 : 22
  }), n.id === "parts" && cart.length > 0 && /*#__PURE__*/React.createElement("span", {
    className: "badge"
  }, cart.length)), /*#__PURE__*/React.createElement("span", null, n.short)))), toast && /*#__PURE__*/React.createElement("div", {
    className: "toast",
    role: "status"
  }, toast), picker && /*#__PURE__*/React.createElement(Picker, {
    sel: sel,
    custom: custom,
    start: typeof picker === "object" ? picker : null,
    onClose: () => setPicker(false),
    onPick: (b, vi) => {
      setSel({
        key: bikeKey(b),
        vi: vi
      });
      setPicker(false);
      save("picked", true);
      flash("Выбран " + b.brand + " " + b.name);
    }
  }), search && /*#__PURE__*/React.createElement(SearchSheet, {
    ctx: ctx,
    onClose: closeOv
  }), /*#__PURE__*/React.createElement("div", {
    className: "space-bg",
    "aria-hidden": "true"
  }, /*#__PURE__*/React.createElement("div", {
    className: "fx-orb o1"
  }), /*#__PURE__*/React.createElement("div", {
    className: "fx-horizon"
  }), /*#__PURE__*/React.createElement("svg", {
    className: "floor-svg",
    viewBox: "0 0 100 100",
    preserveAspectRatio: "none"
  }, /*#__PURE__*/React.createElement("line", {
    x1: "0",
    y1: "58.28",
    x2: "100",
    y2: "58.28"
  }), /*#__PURE__*/React.createElement("line", {
    x1: "0",
    y1: "59.04",
    x2: "100",
    y2: "59.04"
  }), /*#__PURE__*/React.createElement("line", {
    x1: "0",
    y1: "60.25",
    x2: "100",
    y2: "60.25"
  }), /*#__PURE__*/React.createElement("line", {
    x1: "0",
    y1: "61.89",
    x2: "100",
    y2: "61.89"
  }), /*#__PURE__*/React.createElement("line", {
    x1: "0",
    y1: "63.94",
    x2: "100",
    y2: "63.94"
  }), /*#__PURE__*/React.createElement("line", {
    x1: "0",
    y1: "66.40",
    x2: "100",
    y2: "66.40"
  }), /*#__PURE__*/React.createElement("line", {
    x1: "0",
    y1: "69.25",
    x2: "100",
    y2: "69.25"
  }), /*#__PURE__*/React.createElement("line", {
    x1: "0",
    y1: "72.50",
    x2: "100",
    y2: "72.50"
  }), /*#__PURE__*/React.createElement("line", {
    x1: "0",
    y1: "76.14",
    x2: "100",
    y2: "76.14"
  }), /*#__PURE__*/React.createElement("line", {
    x1: "0",
    y1: "80.16",
    x2: "100",
    y2: "80.16"
  }), /*#__PURE__*/React.createElement("line", {
    x1: "0",
    y1: "84.56",
    x2: "100",
    y2: "84.56"
  }), /*#__PURE__*/React.createElement("line", {
    x1: "0",
    y1: "89.34",
    x2: "100",
    y2: "89.34"
  }), /*#__PURE__*/React.createElement("line", {
    x1: "0",
    y1: "94.48",
    x2: "100",
    y2: "94.48"
  }), /*#__PURE__*/React.createElement("line", {
    x1: "0",
    y1: "100.00",
    x2: "100",
    y2: "100.00"
  }), /*#__PURE__*/React.createElement("line", {
    x1: "50",
    y1: "58",
    x2: "-118.0",
    y2: "100"
  }), /*#__PURE__*/React.createElement("line", {
    x1: "50",
    y1: "58",
    x2: "-104.0",
    y2: "100"
  }), /*#__PURE__*/React.createElement("line", {
    x1: "50",
    y1: "58",
    x2: "-90.0",
    y2: "100"
  }), /*#__PURE__*/React.createElement("line", {
    x1: "50",
    y1: "58",
    x2: "-76.0",
    y2: "100"
  }), /*#__PURE__*/React.createElement("line", {
    x1: "50",
    y1: "58",
    x2: "-62.0",
    y2: "100"
  }), /*#__PURE__*/React.createElement("line", {
    x1: "50",
    y1: "58",
    x2: "-48.0",
    y2: "100"
  }), /*#__PURE__*/React.createElement("line", {
    x1: "50",
    y1: "58",
    x2: "-34.0",
    y2: "100"
  }), /*#__PURE__*/React.createElement("line", {
    x1: "50",
    y1: "58",
    x2: "-20.0",
    y2: "100"
  }), /*#__PURE__*/React.createElement("line", {
    x1: "50",
    y1: "58",
    x2: "-6.0",
    y2: "100"
  }), /*#__PURE__*/React.createElement("line", {
    x1: "50",
    y1: "58",
    x2: "8.0",
    y2: "100"
  }), /*#__PURE__*/React.createElement("line", {
    x1: "50",
    y1: "58",
    x2: "22.0",
    y2: "100"
  }), /*#__PURE__*/React.createElement("line", {
    x1: "50",
    y1: "58",
    x2: "36.0",
    y2: "100"
  }), /*#__PURE__*/React.createElement("line", {
    x1: "50",
    y1: "58",
    x2: "50.0",
    y2: "100"
  }), /*#__PURE__*/React.createElement("line", {
    x1: "50",
    y1: "58",
    x2: "64.0",
    y2: "100"
  }), /*#__PURE__*/React.createElement("line", {
    x1: "50",
    y1: "58",
    x2: "78.0",
    y2: "100"
  }), /*#__PURE__*/React.createElement("line", {
    x1: "50",
    y1: "58",
    x2: "92.0",
    y2: "100"
  }), /*#__PURE__*/React.createElement("line", {
    x1: "50",
    y1: "58",
    x2: "106.0",
    y2: "100"
  }), /*#__PURE__*/React.createElement("line", {
    x1: "50",
    y1: "58",
    x2: "120.0",
    y2: "100"
  }), /*#__PURE__*/React.createElement("line", {
    x1: "50",
    y1: "58",
    x2: "134.0",
    y2: "100"
  }), /*#__PURE__*/React.createElement("line", {
    x1: "50",
    y1: "58",
    x2: "148.0",
    y2: "100"
  }), /*#__PURE__*/React.createElement("line", {
    x1: "50",
    y1: "58",
    x2: "162.0",
    y2: "100"
  }), /*#__PURE__*/React.createElement("line", {
    x1: "50",
    y1: "58",
    x2: "176.0",
    y2: "100"
  }), /*#__PURE__*/React.createElement("line", {
    x1: "50",
    y1: "58",
    x2: "190.0",
    y2: "100"
  }), /*#__PURE__*/React.createElement("line", {
    x1: "50",
    y1: "58",
    x2: "204.0",
    y2: "100"
  }), /*#__PURE__*/React.createElement("line", {
    x1: "50",
    y1: "58",
    x2: "218.0",
    y2: "100"
  })), /*#__PURE__*/React.createElement("svg", {
    className: "holo-bigfoot",
    viewBox: "0 0 64 120"
  }, /*#__PURE__*/React.createElement("path", {
    d: "M32,6 C40,6 44,12 44,20 C50,24 54,34 55,48 C57,62 55,74 52,80 L50,96 L52,116 L42,116 L40,98 L36,84 L32,82 L28,84 L24,98 L22,116 L12,116 L14,96 L12,80 C9,74 7,62 9,48 C10,34 14,24 20,20 C20,12 24,6 32,6 Z M55,48 L62,26 L58,24 L52,42 Z"
  }), /*#__PURE__*/React.createElement("circle", {
    cx: "28",
    cy: "18",
    r: "1.3"
  }), /*#__PURE__*/React.createElement("circle", {
    cx: "36",
    cy: "18",
    r: "1.3"
  }))), intro && /*#__PURE__*/React.createElement(Intro, {
    onDone: () => {
      try {
        sessionStorage.setItem("mh-intro", "1");
      } catch (e) {}
      setIntro(false);
    }
  }), onb !== null && !picker && !intro && /*#__PURE__*/React.createElement(Onboarding, {
    step0: onb,
    sel: sel,
    custom: custom,
    onPickBike: (b, vi) => {
      setSel({
        key: bikeKey(b),
        vi: vi
      });
      save("picked", true);
      flash("Выбран " + b.brand + " " + b.name);
    },
    onDone: () => {
      save("onboarded", true);
      setOnb(null);
    }
  }));
}

/* Ручка газа: держи — газ, веди вправо — больше (слева ¼, справа полностью). Шкала открытия, обороты и
   шифт-лампы обновляются напрямую из цикла оборотов (meter), без перерисовки React. Пробел/Enter — тоже газ.
   Удержание пальцем не выделяет и не копирует текст: selectstart, contextmenu и touchstart гасим. */
const THR_LEDS = 10;
function Throttle({
  meter,
  red,
  onDown,
  onAmt,
  onUp
}) {
  const ref = useRef(null);
  const held = useRef(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const no = e => e.preventDefault();
    el.addEventListener("selectstart", no);
    el.addEventListener("contextmenu", no);
    el.addEventListener("touchstart", no, {
      passive: false
    });
    const leds = el.querySelectorAll(".thr-led"),
      num = el.querySelector(".thr-rpm b"),
      fill = el.querySelector(".thr-fill"),
      pct = el.querySelector(".thr-pct");
    meter.current = (r, amt, lim) => {
      const f = Math.max(0, Math.min(1, r / red));
      const n = Math.round(f * THR_LEDS);
      for (let i = 0; i < leds.length; i++) leds[i].classList.toggle("on", i < n);
      if (num) num.textContent = String(Math.round(r / 100) * 100);
      if (fill) fill.style.transform = "scaleX(" + amt.toFixed(3) + ")";
      if (pct) pct.textContent = Math.round(amt * 100) + "%";
      el.classList.toggle("lim", !!lim);
    };
    meter.current(0, 0, false);
    return () => {
      el.removeEventListener("selectstart", no);
      el.removeEventListener("contextmenu", no);
      el.removeEventListener("touchstart", no);
      meter.current = null;
      if (held.current) onUp();
    };
  }, [red]);
  const amtAt = e => {
    const b = ref.current.querySelector(".thr-grip").getBoundingClientRect();
    return Math.max(0.25, Math.min(1, (e.clientX - b.left) / Math.max(1, b.width) * 1.15));
  };
  const down = e => {
    if (e.button > 0) return;
    e.preventDefault();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch (x) {}
    held.current = true;
    ref.current.classList.add("held");
    onDown(amtAt(e));
  };
  const move = e => {
    if (held.current) onAmt(amtAt(e));
  };
  const up = () => {
    if (!held.current) return;
    held.current = false;
    ref.current && ref.current.classList.remove("held");
    onUp();
  };
  const key = (e, on) => {
    if (e.key !== " " && e.key !== "Enter") return;
    e.preventDefault();
    if (on && !held.current) {
      held.current = true;
      ref.current.classList.add("held");
      onDown(1);
    } else if (!on) up();
  };
  return /*#__PURE__*/React.createElement("div", {
    ref: ref,
    className: "thr",
    "aria-hidden": "false"
  }, /*#__PURE__*/React.createElement("div", {
    className: "thr-top",
    "aria-hidden": "true"
  }, /*#__PURE__*/React.createElement("span", {
    className: "thr-leds"
  }, Array.from({
    length: THR_LEDS
  }, (_, i) => /*#__PURE__*/React.createElement("i", {
    key: i,
    className: "thr-led " + (i < 6 ? "g" : i < 8 ? "y" : "r")
  }))), /*#__PURE__*/React.createElement("span", {
    className: "thr-rpm"
  }, /*#__PURE__*/React.createElement("b", null, "0"), " об/мин"), /*#__PURE__*/React.createElement("span", {
    className: "thr-lim"
  }, "Отсечка")), /*#__PURE__*/React.createElement("button", {
    type: "button",
    className: "thr-grip",
    "aria-label": "Газ: нажми и держи",
    onPointerDown: down,
    onPointerMove: move,
    onPointerUp: up,
    onPointerCancel: up,
    onLostPointerCapture: up,
    onKeyDown: e => key(e, true),
    onKeyUp: e => key(e, false),
    onBlur: up
  }, /*#__PURE__*/React.createElement("span", {
    className: "thr-fill",
    "aria-hidden": "true"
  }), /*#__PURE__*/React.createElement("span", {
    className: "thr-ribs",
    "aria-hidden": "true"
  }), /*#__PURE__*/React.createElement("span", {
    className: "thr-t",
    "aria-hidden": "true"
  }, /*#__PURE__*/React.createElement("b", null, "Газ"), /*#__PURE__*/React.createElement("small", null, "держи · веди вправо — больше"), /*#__PURE__*/React.createElement("small", {
    className: "thr-pct"
  }, "0%"))));
}
/* ===== Сцена с двигателем ===== */
function EngineExplorer({
  eng,
  bike,
  ver,
  cu,
  go,
  ai,
  askAi,
  addToCart,
  cart,
  compact,
  flash,
  setCu
}) {
  const vkey = bikeKey(bike) + "|" + Math.max(0, bike.versions.indexOf(ver));
  const [view, setView] = useState(() => {
    /* 2D-схемы мотора больше нет; по умолчанию — рисунок мотоцикла, 3D — по кнопке или с главной */
    const v = load("view4", "bike");
    return v === "engine" ? "bike" : v;
  });
  const [gearN, setGearN] = useState(2);
  const [det, setDet] = useState(null);
  const [no3d, setNo3d] = useState(false);
  const [sel, setSel] = useState(null);
  const [running, setRunning] = useState(false);
  const [stopping, setStopping] = useState(false);
  const [rpm, setRpm] = useState(1600);
  const [xray, setXray] = useState(false);
  const [sound, setSound] = useState(false);
  const [exPrev, setExPrev] = useState("mine");
  const [exLabel, setExLabel] = useState("");
  const gas = useRef({
    held: false,
    base: 1600,
    r: 1600,
    raf: 0,
    last: 0,
    shown: 0,
    phase: "off",
    flare: 0
  });
  const snd = useRef(null);
  gas.current.level = () => snd.current && snd.current.level ? snd.current.level() : -1;
  gas.current.pops = () => snd.current && snd.current.pops ? snd.current.pops() : -1;
  /* газ: живые обороты в gas.current.r; React перерисовывает схему и 3D только при смене диапазона оборотов */
  const tacho = useRef(null);
  const meter = useRef(null);
  const [viz, setViz] = useState(null);
  const vrpm = viz != null ? viz : rpm;
  const pins = view === "photo" ? [] : view === "3d" ? enginePins(eng).map(p => ({
    id: p.id,
    t: AREAS[p.id].t
  })) : view === "bike" ? bikePins(bike, eng, cu).map(p => ({
    id: p.id,
    t: CH_AREAS[p.id].t
  })) : enginePins(eng).map(p => ({
    id: p.id,
    t: AREAS[p.id].t
  }));
  const pk = enginePeak(eng);
  useEffect(() => {
    const h = () => setView("3d");
    window.addEventListener("mh-view3d", h);
    return () => window.removeEventListener("mh-view3d", h);
  }, []);
  function switchView(v) {
    setView(v);
    save("view4", v);
    setSel(null);
    setDet(null);
    if (v !== "engine" && v !== "3d") setXray(false);
  }
  function pick(id) {
    if (running) return;
    /* скутер: сцепление и коробка на схеме — это вариатор и редуктор; цепи у скутера, кардана и ремня нет */
    if ((id === "clutch" || id === "gearbox") && eng.groups.indexOf("cvt") >= 0) id = "cvt";
    if (id === "chain" && !hasChain(eng)) return;
    if (view === "bike" && id === "engine") {
      switchView("engine");
      return;
    }
    setSel(id);
  }
  const RPMS = [["Холостые", 1600], ["Средние", Math.round(pk.peak * 0.55 / 100) * 100], ["Высокие", Math.round(pk.peak * 0.95 / 100) * 100]];
  function haltEngine() {
    const G = gas.current;
    if (G.raf) cancelAnimationFrame(G.raf);
    G.raf = 0;
    G.last = 0;
    G.held = false;
    G.phase = "off";
    G.flare = 0;
    G.viz = 0;
  }
  useEffect(() => {
    setSel(null);
    setDet(null);
    stopSound();
    haltEngine();
    setRunning(false);
    setStopping(false);
    setViz(null);
    setXray(false);
  }, [eng.id, bike.name]);
  useEffect(() => () => {
    stopSound();
    haltEngine();
  }, []);
  function kick() {
    const G = gas.current;
    if (!G.raf) G.raf = requestAnimationFrame(gasLoop);
  }
  /* одни «живые» обороты на всё: стрелка тахометра, звук и 3D-мотор берут их отсюда */
  function gasLoop(t) {
    const G = gas.current,
      dt = Math.min(0.05, (t - (G.last || t)) / 1000);
    G.last = t;
    const vc = eng.cc / ((eng.layout || "single") === "single" ? 1 : 2);
    const up = (eng.stroke === "2T" ? 9500 : 6500) * Math.pow(250 / vc, 0.3),
      down = (eng.stroke === "2T" ? 6000 : 4200) * Math.pow(250 / vc, 0.2);
    const top = pk.red * 0.97;
    if (G.phase === "crank") {
      /* стартер крутит, мотор ещё не схватил */
      G.r = Math.min(G.crankR, G.r + 1400 * dt);
      if (t - G.t0 > G.crankMs) {
        G.phase = "run";
        G.flare = 1;
        G.r = Math.max(G.r, G.base * 0.75);
        buzz([40, 30, 25]);
        if (snd.current) {
          snd.current.setStarter(false);
          snd.current.setIgnition(true);
        }
      }
    } else if (G.phase === "stop") {
      /* зажигание выключено — мотор останавливается сам */
      G.r = Math.max(0, G.r - (G.r > 900 ? down * 0.55 : 900) * dt);
      if (G.r <= 0) {
        finishStop();
        return;
      }
    } else if (G.held) {
      /* ручка газа: amt — насколько открыта (0.15…1), обороты тянутся к своей цели */
      const tgt = G.base + (top - G.base) * (G.amt == null ? 1 : G.amt);
      G.r = G.r < tgt ? Math.min(tgt, G.r + up * dt * (1 - 0.45 * G.r / top)) : Math.max(tgt, G.r - down * dt);
      if (G.r >= top - 30) {
        G.r = top - Math.random() * 260;
        if (t - (G.buzzT || 0) > 160) {
          G.buzzT = t;
          buzz(12);
        }
      }
    } else {
      /* после запуска обороты подскакивают и оседают к холостым; смена режима — плавно */
      const tgt = G.base * (1 + 0.45 * G.flare);
      G.flare = Math.max(0, G.flare - dt * 1.4);
      G.r = G.r > tgt ? Math.max(tgt, G.r - down * dt) : Math.min(tgt, G.r + up * 0.7 * dt);
    }
    if (tacho.current) tacho.current(G.r);
    if (meter.current) meter.current(G.r, G.held ? G.amt == null ? 1 : G.amt : 0, G.r >= top - 300 && G.held);
    if (snd.current) snd.current.setRpm(G.r);
    const band = G.r < 2500 ? 1600 : G.r < 5500 ? 4000 : 7000;
    if (band !== G.viz) {
      G.viz = band;
      setViz(band);
    }
    const settled = G.phase === "run" && !G.held && G.flare <= 0 && Math.abs(G.r - G.base) < 1;
    if (!settled) G.raf = requestAnimationFrame(gasLoop);else {
      G.r = G.base;
      G.raf = 0;
      G.last = 0;
      G.viz = 0;
      setViz(null);
      if (tacho.current) tacho.current(G.base);
      if (meter.current) meter.current(G.base, 0, false);
      if (snd.current) snd.current.setRpm(G.base);
    }
  }
  function finishStop() {
    haltEngine();
    gas.current.r = 1600;
    stopSound();
    setRunning(false);
    setStopping(false);
    setViz(null);
    setRpm(1600);
  }
  function setPreset(v) {
    const G = gas.current;
    setRpm(v);
    G.base = v;
    if (G.phase === "run") kick();
  }
  function gasDown(amt) {
    const G = gas.current;
    if (G.phase !== "run") return;
    G.amt = amt == null ? 1 : amt;
    G.held = true;
    if (snd.current) snd.current.setThrottle(true);
    if (!G.raf) G.raf = requestAnimationFrame(gasLoop);
  }
  function gasUp() {
    const G = gas.current;
    /* сброс газа с высоких оборотов — хлопок из глушителя (звук делает worklet, здесь — вспышка) */
    if (G.held && G.r > pk.red * 0.6) document.querySelectorAll(".smoke-ov").forEach(el => {
      el.classList.remove("fire");
      void el.offsetWidth;
      el.classList.add("fire");
    });
    G.held = false;
    if (snd.current) snd.current.setThrottle(false);
    if (G.phase === "run") kick();
  }
  function gasAmt(amt) {
    const G = gas.current;
    if (!G.held) return;
    G.amt = amt;
    kick();
  }
  function stopSound() {
    if (snd.current) {
      snd.current.stop();
      snd.current = null;
    }
    setSound(false);
  }
  function toggleRun() {
    const G = gas.current;
    if (running) {
      if (stopping) return;
      G.held = false;
      if (snd.current) {
        snd.current.setThrottle(false);
        snd.current.setIgnition(false);
      }
      G.phase = "stop";
      setStopping(true);
      kick();
    } else {
      setRunning(true);
      setSel(null);
      setRpm(RPMS[0][1]);
      bumpStat("start");
      G.base = RPMS[0][1];
      G.held = false;
      G.flare = 0;
      {
        G.phase = "crank";
        G.r = 0;
        G.t0 = performance.now();
        G.crankMs = 550 + Math.random() * 500;
        G.crankR = eng.cc > 450 ? 230 : 290;
      }
      if (load("engSound", false)) startSound(G.phase === "crank");
      kick();
    }
  }
  function startSound(crank) {
    const s = engineSound(eng);
    if (s.start(gas.current.r || rpm, exPrev, {
      crank: crank
    })) {
      snd.current = s;
      setSound(true);
      setExLabel(s.label());
      return true;
    }
    return false;
  }
  function toggleSound() {
    if (sound) {
      stopSound();
      save("engSound", false);
      return;
    }
    if (startSound(false)) save("engSound", true);
  }
  const efi = eng.groups.indexOf("efi") >= 0;
  return /*#__PURE__*/React.createElement("div", {
    className: "explorer" + (compact ? " compact" : "")
  }, /*#__PURE__*/React.createElement("div", {
    className: "stage" + (running ? " is-running" : "") + (view === "photo" ? " photo-mode" : "")
  }, /*#__PURE__*/React.createElement("div", {
    className: "stage-top"
  }, /*#__PURE__*/React.createElement("div", {
    className: "stage-id"
  }, /*#__PURE__*/React.createElement("div", {
    className: "stage-code"
  }, eng.code), /*#__PURE__*/React.createElement("div", {
    className: "stage-bike"
  }, cu.nick ? cu.nick + " · " : "", bike.brand, " ", bike.name), /*#__PURE__*/React.createElement("div", {
    className: "stage-chipsline"
  }, /*#__PURE__*/React.createElement("span", null, eng.hp, " \u043B.\u0441."), /*#__PURE__*/React.createElement("span", null, eng.cc, " \u0441\u043C\xB3"), /*#__PURE__*/React.createElement("span", null, eng.stroke, ", ", eng.cam.split(",")[0]), /*#__PURE__*/React.createElement("span", null, efi ? "инжектор" : eng.carb))), /*#__PURE__*/React.createElement(Tacho, {
    eng: eng,
    rpm: rpm,
    running: running,
    api: tacho
  })), /*#__PURE__*/React.createElement("div", {
    className: "view-toggle",
    role: "group",
    "aria-label": "\u0427\u0442\u043E \u043F\u043E\u043A\u0430\u0437\u0430\u0442\u044C"
  }, /*#__PURE__*/React.createElement("button", {
    className: view === "bike" ? "on" : "",
    onClick: () => switchView("bike")
  }, "\u041C\u043E\u0442\u043E\u0446\u0438\u043A\u043B"), !no3d && /*#__PURE__*/React.createElement("button", {
    className: view === "3d" ? "on" : "",
    onClick: () => switchView("3d")
  }, "Мотор"), /*#__PURE__*/React.createElement("button", {
    className: view === "photo" ? "on" : "",
    onClick: () => switchView("photo")
  }, "Моё фото")), view === "3d" && !no3d ? /*#__PURE__*/React.createElement(Engine3D, {
    eng: eng,
    finish: cu.engFinish,
    running: running,
    rpm: vrpm,
    rpmLive: gas,
    cut: xray,
    gear: gearN,
    sel: sel,
    det: det,
    onPick: (id, d) => {
      if (id) {
        setSel(id);
        setDet(d || null);
      }
    },
    onFail: () => {
      /* нет WebGL — показываем мотоцикл */
      setNo3d(true);
      setView("bike");
    }
  }) : view === "engine" || view === "3d" ? /*#__PURE__*/React.createElement("div", {
    className: "eng-box"
  }, /*#__PURE__*/React.createElement(EngineSVG, {
    eng: eng,
    sel: sel,
    onSel: pick,
    running: running,
    xray: xray,
    rpm: vrpm
  }), running && /*#__PURE__*/React.createElement(Smoke, {
    two: eng.stroke === "2T",
    rpm: vrpm
  })) : view === "bike" ? /*#__PURE__*/React.createElement(BikeView, {
    eng: eng,
    bike: bike,
    ver: ver,
    cu: cu,
    setCu: setCu,
    sel: sel,
    onSel: pick,
    running: running
  }) : /*#__PURE__*/React.createElement(PhotoStage, {
    vkey: vkey,
    running: running,
    flash: flash,
    eng: eng,
    bike: bike,
    cu: cu
  }), /*#__PURE__*/React.createElement("div", {
    className: "stage-ctrl"
  }, /*#__PURE__*/React.createElement("button", {
    className: "start-btn" + (running ? " on" : "") + (stopping ? " stopping" : ""),
    disabled: stopping,
    onClick: toggleRun
  }, /*#__PURE__*/React.createElement("span", {
    className: "sb-ring"
  }, /*#__PURE__*/React.createElement(Icon, {
    n: running ? "stop" : "play",
    s: 18
  })), stopping ? "Глохнет…" : running ? "Заглушить" : "Завести"), running && /*#__PURE__*/React.createElement("div", {
    className: "seg dark",
    role: "group",
    "aria-label": "\u041E\u0431\u043E\u0440\u043E\u0442\u044B"
  }, RPMS.map(r => /*#__PURE__*/React.createElement("button", {
    key: r[0],
    className: rpm === r[1] ? "on" : "",
    onClick: () => setPreset(r[1])
  }, r[0]))), (view === "engine" || view === "3d") && /*#__PURE__*/React.createElement("button", {
    className: "ctl" + (xray ? " on" : ""),
    "aria-pressed": xray,
    onClick: () => {
      if (!xray) bumpStat("xray");
      setXray(!xray);
      setSel(null);
      setDet(null);
    }
  }, /*#__PURE__*/React.createElement(Icon, {
    n: "eye",
    s: 18
  }), view === "3d" ? xray ? "Собрать" : "Разрез" : xray ? "Скрыть внутренности" : "Как работает внутри"), view === "3d" && (xray || running) && /*#__PURE__*/React.createElement("div", {
    className: "seg dark gears",
    role: "group",
    "aria-label": "\u041F\u0435\u0440\u0435\u0434\u0430\u0447\u0430"
  }, ["N"].concat(Array.from({
    length: /6 ст/.test(eng.gearbox) ? 6 : /4 ст/.test(eng.gearbox) ? 4 : /3 ст/.test(eng.gearbox) ? 3 : 5
  }, (_, i) => i + 1)).map((g, i) => /*#__PURE__*/React.createElement("button", {
    key: g,
    className: gearN === i ? "on" : "",
    onClick: () => setGearN(i)
  }, g))), running && /*#__PURE__*/React.createElement("button", {
    className: "ctl" + (sound ? " on" : ""),
    "aria-pressed": sound,
    onClick: toggleSound
  }, /*#__PURE__*/React.createElement(Icon, {
    n: sound ? "sound" : "mute",
    s: 18
  }), sound ? "Звук вкл." : "Звук"), running && /*#__PURE__*/React.createElement(Throttle, {
    meter: meter,
    red: pk.red,
    onDown: gasDown,
    onAmt: gasAmt,
    onUp: gasUp
  })), (view === "bike" || view === "photo") && !running && /*#__PURE__*/React.createElement("div", {
    className: "real-look"
  }, /*#__PURE__*/React.createElement("a", {
    className: "ctl",
    href: "https://yandex.ru/images/search?text=" + encodeURIComponent(bike.brand + " " + bike.name + " мотоцикл"),
    target: "_blank",
    rel: "noopener noreferrer"
  }, /*#__PURE__*/React.createElement(Icon, {
    n: "photo",
    s: 16
  }), "\u041A\u0430\u043A \u0432\u044B\u0433\u043B\u044F\u0434\u0438\u0442 ", bike.brand, " ", bike.name)), running && sound && /*#__PURE__*/React.createElement("div", {
    className: "ex-pick"
  }, /*#__PURE__*/React.createElement("span", null, "\u0412\u044B\u0445\u043B\u043E\u043F \u043D\u0430 \u0441\u043B\u0443\u0445:"), /*#__PURE__*/React.createElement("div", {
    className: "seg dark sm",
    role: "group",
    "aria-label": "\u0412\u044B\u0445\u043B\u043E\u043F"
  }, (eng.stroke === "2T" ? [["mine", "Мой"], ["stock", "Заводской"], ["pipe", "Труба"], ["slip", "Прямоток"]] : [["mine", "Мой"], ["stock", "Заводской"], ["slip", "Прямоток"], ["full", "Полная"]]).map(x => /*#__PURE__*/React.createElement("button", {
    key: x[0],
    className: exPrev === x[0] ? "on" : "",
    onClick: () => {
      setExPrev(x[0]);
      if (snd.current) {
        snd.current.setExhaust(x[0]);
        setExLabel(snd.current.label());
      }
    }
  }, x[1]))), /*#__PURE__*/React.createElement("small", null, "\u0421\u0435\u0439\u0447\u0430\u0441 \u0437\u0432\u0443\u0447\u0438\u0442: ", exLabel, ". ", exPrev === "mine" ? "Берётся из установленных доработок." : "Это только пример звука — на твой мотоцикл ничего не ставится.")), view === "3d" && !xray && /*#__PURE__*/React.createElement("p", {
    className: "stage-note"
  }, "\u041A\u0440\u0443\u0442\u0438 \u043C\u043E\u0442\u043E\u0440 \u043F\u0430\u043B\u044C\u0446\u0435\u043C, \u0449\u0438\u043F\u043E\u043A \u2014 \u043F\u0440\u0438\u0431\u043B\u0438\u0436\u0435\u043D\u0438\u0435, \u043A\u0430\u0441\u0430\u043D\u0438\u0435 \u0434\u0435\u0442\u0430\u043B\u0438 \u2014 \u0447\u0442\u043E \u044D\u0442\u043E \u0438 \u0441\u043A\u043E\u043B\u044C\u043A\u043E \u0441\u0442\u043E\u0438\u0442. \xAB\u0420\u0430\u0437\u0440\u0435\u0437\xBB \u043F\u043E\u043A\u0430\u0436\u0435\u0442 \u043A\u043E\u043B\u0435\u043D\u0432\u0430\u043B, \u043F\u043E\u0440\u0448\u0435\u043D\u044C, \u043A\u043B\u0430\u043F\u0430\u043D\u044B, \u0441\u0446\u0435\u043F\u043B\u0435\u043D\u0438\u0435 \u0438 \u0448\u0435\u0441\u0442\u0435\u0440\u043D\u0438 \u041A\u041F\u041F \u0432 \u0440\u0430\u0431\u043E\u0442\u0435."), view === "3d" && xray && /*#__PURE__*/React.createElement("p", {
    className: "stage-note"
  }, "Нажми на деталь — покажу, что это и где купить. Жёлтым — включённая передача."), xray && view === "engine" && /*#__PURE__*/React.createElement("p", {
    className: "stage-note"
  }, eng.stroke === "2T" ? "Двухтактный цикл: каждый оборот коленвала — рабочий ход. Анимация замедлена." : "Четыре такта: впуск, сжатие, рабочий ход, выпуск — за два оборота коленвала. Анимация замедлена."), !running && (view === "3d" || !xray) && /*#__PURE__*/React.createElement("div", {
    className: "stage-chips",
    role: "group",
    "aria-label": "\u0423\u0437\u043B\u044B \u0434\u0432\u0438\u0433\u0430\u0442\u0435\u043B\u044F"
  }, pins.map(p => /*#__PURE__*/React.createElement("button", {
    key: p.id,
    className: "schip" + (sel === p.id ? " on" : ""),
    onClick: () => {
      setDet(null);
      sel === p.id ? setSel(null) : pick(p.id);
    }
  }, p.t)))), det && view === "3d" && DETAILS[det] && /*#__PURE__*/React.createElement(DetailPanel, {
    det: det,
    eng: eng,
    go: go,
    ai: ai,
    askAi: askAi,
    addToCart: addToCart,
    cart: cart,
    flash: flash,
    onClose: () => {
      setDet(null);
      setSel(null);
    },
    onArea: () => setDet(null)
  }), sel && !(det && view === "3d") && (view === "engine" || view === "3d") && AREAS[sel] && /*#__PURE__*/React.createElement(AreaPanel, {
    area: sel,
    eng: eng,
    go: go,
    ai: ai,
    askAi: askAi,
    addToCart: addToCart,
    cart: cart,
    onClose: () => setSel(null)
  }), sel && view === "bike" && CH_AREAS[sel] && /*#__PURE__*/React.createElement(ChassisPanel, {
    area: sel,
    eng: eng,
    go: go,
    ai: ai,
    askAi: askAi,
    addToCart: addToCart,
    cart: cart,
    flash: flash,
    onClose: () => setSel(null)
  }), null);
}
function DetailPanel({
  det,
  eng,
  go,
  ai,
  askAi,
  addToCart,
  cart,
  flash,
  onClose,
  onArea
}) {
  const D = DETAILS[det];
  const parts = [];
  (D.kinds || []).forEach(k => {
    const p = partByKind(k, eng);
    if (p && parts.indexOf(p) < 0) parts.push(p);
  });
  const guide = D.guide && guidesFor(eng).find(g => g.id === D.guide);
  const cartIds = cart.map(c => c.id);
  const dcl = D.diff === "очень сложно" ? "сложно" : D.diff;
  return /*#__PURE__*/React.createElement("section", {
    className: "area detail",
    "aria-live": "polite"
  }, /*#__PURE__*/React.createElement("div", {
    className: "area-head"
  }, /*#__PURE__*/React.createElement("h2", null, D.t), /*#__PURE__*/React.createElement("button", {
    className: "icon-btn",
    "aria-label": "\u0417\u0430\u043A\u0440\u044B\u0442\u044C",
    onClick: onClose
  }, /*#__PURE__*/React.createElement(Icon, {
    n: "close",
    s: 18
  }))), /*#__PURE__*/React.createElement("div", {
    className: "det-grid"
  }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("p", null, D.d), /*#__PURE__*/React.createElement("p", {
    className: "why"
  }, /*#__PURE__*/React.createElement("b", null, "\u041F\u0440\u0438\u0437\u043D\u0430\u043A\u0438 \u0438\u0437\u043D\u043E\u0441\u0430:"), " ", D.wear), /*#__PURE__*/React.createElement("div", {
    className: "det-meta"
  }, /*#__PURE__*/React.createElement("span", {
    className: "diff d-" + dcl
  }, "\u0417\u0430\u043C\u0435\u043D\u0430: ", D.diff), /*#__PURE__*/React.createElement("span", null, D.time)), /*#__PURE__*/React.createElement("div", {
    className: "row-gap"
  }, guide && /*#__PURE__*/React.createElement("button", {
    className: "btn sm primary",
    onClick: () => go("repair", guide.id)
  }, /*#__PURE__*/React.createElement(Icon, {
    n: "book",
    s: 15
  }), "\u0418\u043D\u0441\u0442\u0440\u0443\u043A\u0446\u0438\u044F"), AREAS[D.area] && /*#__PURE__*/React.createElement("button", {
    className: "btn sm",
    onClick: onArea
  }, "\u0412\u0435\u0441\u044C \u0443\u0437\u0435\u043B: ", AREAS[D.area].t), ai.state === "ready" && /*#__PURE__*/React.createElement("button", {
    className: "btn sm ai-btn",
    onClick: () => askAi("Расскажи про деталь «" + D.t + "» на моём моторе: как понять, что пора менять, и как заменить.", true)
  }, /*#__PURE__*/React.createElement(Icon, {
    n: "ai",
    s: 15
  }), "\u0421\u043F\u0440\u043E\u0441\u0438\u0442\u044C \u0418\u0418"))), /*#__PURE__*/React.createElement("div", null, parts.length > 0 ? /*#__PURE__*/React.createElement("ul", {
    className: "plist"
  }, parts.map(p => {
    const ii = installInfo(p.kind);
    return /*#__PURE__*/React.createElement("li", {
      key: p.id
    }, /*#__PURE__*/React.createElement("span", null, p.name, ii && /*#__PURE__*/React.createElement("small", {
      className: "pinfo"
    }, "\u0443\u0441\u0442\u0430\u043D\u043E\u0432\u043A\u0430: ", ii.diff, ", ", ii.time), /*#__PURE__*/React.createElement(BuyLinks, {
      q: buyQuery(p, eng)
    })), /*#__PURE__*/React.createElement("span", {
      className: "pl-r"
    }, /*#__PURE__*/React.createElement("span", {
      className: "price"
    }, rub(p.price)), /*#__PURE__*/React.createElement("button", {
      className: "mini" + (cartIds.indexOf(p.id) >= 0 ? " in" : ""),
      "aria-label": "\u0412 \u043A\u043E\u0440\u0437\u0438\u043D\u0443",
      onClick: () => {
        addToCart(p);
        flash && flash("В корзине: " + p.name);
      }
    }, cartIds.indexOf(p.id) >= 0 ? /*#__PURE__*/React.createElement(Icon, {
      n: "check",
      s: 14
    }) : /*#__PURE__*/React.createElement(Icon, {
      n: "plus",
      s: 14
    }))));
  })) : /*#__PURE__*/React.createElement("p", {
    className: "muted"
  }, "\u041E\u0442\u0434\u0435\u043B\u044C\u043D\u044B\u0445 \u0437\u0430\u043F\u0447\u0430\u0441\u0442\u0435\u0439 \u0432 \u0431\u0430\u0437\u0435 \u043D\u0435\u0442 \u2014 \u0434\u0435\u0442\u0430\u043B\u044C \u043C\u0435\u043D\u044F\u0435\u0442\u0441\u044F \u0432 \u0441\u0431\u043E\u0440\u0435."))));
}
/* Быстрое переключение: гараж + недавние, по нажатию на мотоцикл в шапке */
function BikeMenu({
  garage,
  sel,
  custom,
  inGarage,
  toggleGarage,
  onSwitch,
  onOther,
  onClose
}) {
  const seen = {};
  /* гараж — сверху и со звёздочкой; ниже «Недавние» (просмотренные), с той версией, что открывали */
  let rvi = {};
  try {
    rvi = JSON.parse(localStorage.getItem("mh2-recent-vi") || "{}");
  } catch (e) {}
  const list = garage.concat(bfRecent().map(k => ({
    key: k,
    vi: rvi[k] || 0
  }))).filter(g => {
    if (seen[g.key]) return false;
    seen[g.key] = 1;
    return true;
  }).map(g => {
    const b = BIKES.find(x => bikeKey(x) === g.key);
    if (!b) return null;
    const v = b.versions[g.vi] || b.versions[0],
      c = (custom || {})[g.key + "|" + g.vi] || {},
      e = ENGINES[c.engine || v.engine] || {};
    return {
      g: g,
      b: b,
      c: c,
      e: e,
      star: garage.some(x => x.key === g.key && x.vi === g.vi)
    };
  }).filter(Boolean).slice(0, 8);
  useEffect(() => {
    const h = e => e.key === "Escape" && onClose();
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, []);
  return /*#__PURE__*/React.createElement("div", {
    className: "bmenu-ov",
    onClick: onClose
  }, /*#__PURE__*/React.createElement("div", {
    className: "bmenu",
    role: "menu",
    onClick: e => e.stopPropagation()
  }, /*#__PURE__*/React.createElement("h4", null, list.some(it => it.star) ? "Мой гараж" : "Недавние"), list.map((it, idx) => {
    const on = it.g.key === sel.key && it.g.vi === sel.vi;
    /* после гаража — подзаголовок «Недавние» */
    const head = !it.star && idx > 0 && list[idx - 1].star ? /*#__PURE__*/React.createElement("h4", {
      key: "h-recent"
    }, "Недавние") : null;
    return [head, /*#__PURE__*/React.createElement("button", {
      key: it.g.key + "|" + it.g.vi,
      role: "menuitem",
      className: "bm-item" + (on ? " on" : ""),
      onClick: () => onSwitch(it)
    }, /*#__PURE__*/React.createElement("span", null, /*#__PURE__*/React.createElement("b", null, it.c.nick || it.b.name), /*#__PURE__*/React.createElement("small", null, it.b.brand, " \xB7 ", it.e.code || "")), /*#__PURE__*/React.createElement("i", null, on ? "сейчас" : it.star ? "★" : ""))];
  }), /*#__PURE__*/React.createElement("div", {
    className: "bm-foot"
  }, /*#__PURE__*/React.createElement("button", {
    className: "btn",
    onClick: toggleGarage
  }, inGarage ? "★ В гараже" : "☆ В гараж"), /*#__PURE__*/React.createElement("button", {
    className: "btn primary",
    onClick: onOther
  }, "+ \u0414\u0440\u0443\u0433\u043E\u0439"))));
}
function GarageBar({
  garage,
  sel,
  switchBike,
  custom,
  inGarage,
  toggleGarage,
  compact
}) {
  const items = garage.map(g => {
    const b = BIKES.find(x => bikeKey(x) === g.key);
    if (!b) return null;
    const v = b.versions[g.vi] || b.versions[0];
    const c = (custom || {})[g.key + "|" + g.vi] || {};
    const e = ENGINES[c.engine || v.engine];
    return {
      g: g,
      b: b,
      c: c,
      e: e
    };
  }).filter(Boolean);
  if (!items.length && compact) return null;
  return /*#__PURE__*/React.createElement("div", {
    className: "garage-bar"
  }, /*#__PURE__*/React.createElement("span", {
    className: "gb-title"
  }, /*#__PURE__*/React.createElement(Icon, {
    n: "bike",
    s: 16
  }), "\u041C\u043E\u0439 \u0433\u0430\u0440\u0430\u0436"), items.map(it => {
    const on = it.g.key === sel.key && it.g.vi === sel.vi;
    return /*#__PURE__*/React.createElement("button", {
      key: it.g.key + it.g.vi,
      className: "gb-item" + (on ? " on" : ""),
      onClick: () => switchBike(it.g)
    }, /*#__PURE__*/React.createElement("b", null, it.c.nick || it.b.name), /*#__PURE__*/React.createElement("small", null, it.b.brand, " \xB7 ", it.e ? it.e.code : ""));
  }), /*#__PURE__*/React.createElement("button", {
    className: "gb-add" + (inGarage ? " in" : ""),
    onClick: toggleGarage
  }, inGarage ? "★ В гараже" : "☆ Добавить текущий"));
}
const SPACE_DOTS = Array.from({
  length: 34
}, (_, i) => [i * 37.7 % 100, (i * 61.3 + 7) % 100, 1 + i % 3]);
function Counter({
  to,
  label
}) {
  const ref = useRef(null);
  const [v, setV] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setV(to);
      return;
    }
    let raf = 0;
    const io = new IntersectionObserver(es => {
      if (es[0].isIntersecting) {
        io.disconnect();
        const t0 = performance.now();
        const step = t => {
          const k = Math.min(1, (t - t0) / 1400);
          setV(Math.round(to * (1 - Math.pow(1 - k, 3))));
          if (k < 1) raf = requestAnimationFrame(step);
        };
        raf = requestAnimationFrame(step);
      }
    });
    io.observe(el);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [to]);
  return /*#__PURE__*/React.createElement("div", {
    className: "hs",
    ref: ref
  }, /*#__PURE__*/React.createElement("b", null, v.toLocaleString("ru-RU")), /*#__PURE__*/React.createElement("span", null, label));
}
function Intro({
  onDone
}) {
  useEffect(() => {
    const t = setTimeout(onDone, 2300);
    return () => clearTimeout(t);
  }, []);
  return /*#__PURE__*/React.createElement("div", {
    className: "intro",
    onClick: onDone,
    role: "presentation"
  }, /*#__PURE__*/React.createElement("div", {
    className: "intro-lines",
    "aria-hidden": "true"
  }, [0, 1, 2, 3, 4, 5, 6, 7].map(i => /*#__PURE__*/React.createElement("span", {
    key: i,
    style: {
      top: 12 + i * 11 + "%",
      animationDelay: i * 0.09 + "s"
    }
  }))), /*#__PURE__*/React.createElement("svg", {
    className: "intro-tacho",
    viewBox: "0 0 220 220",
    "aria-hidden": "true"
  }, /*#__PURE__*/React.createElement("path", {
    d: "M40,160 A85,85 0 1,1 180,160",
    fill: "none",
    stroke: "rgba(255,255,255,.12)",
    strokeWidth: "6",
    strokeLinecap: "round"
  }), /*#__PURE__*/React.createElement("path", {
    className: "intro-arc",
    d: "M40,160 A85,85 0 1,1 180,160",
    fill: "none",
    stroke: "url(#introG)",
    strokeWidth: "6",
    strokeLinecap: "round"
  }), /*#__PURE__*/React.createElement("defs", null, /*#__PURE__*/React.createElement("linearGradient", {
    id: "introG",
    x1: "0",
    x2: "1"
  }, /*#__PURE__*/React.createElement("stop", {
    offset: "0",
    stopColor: "#E5E7EB"
  }), /*#__PURE__*/React.createElement("stop", {
    offset: ".75",
    stopColor: "#93C5FD"
  }), /*#__PURE__*/React.createElement("stop", {
    offset: "1",
    stopColor: "#E5533D"
  }))), /*#__PURE__*/React.createElement("g", {
    className: "intro-needle"
  }, /*#__PURE__*/React.createElement("line", {
    x1: "110",
    y1: "110",
    x2: "110",
    y2: "40",
    stroke: "#E5533D",
    strokeWidth: "3.5",
    strokeLinecap: "round"
  }), /*#__PURE__*/React.createElement("circle", {
    cx: "110",
    cy: "110",
    r: "6",
    fill: "#E5533D"
  }))), /*#__PURE__*/React.createElement("div", {
    className: "intro-flash",
    "aria-hidden": "true"
  }), /*#__PURE__*/React.createElement("svg", {
    className: "intro-gear",
    viewBox: "0 0 120 120",
    "aria-hidden": "true"
  }, /*#__PURE__*/React.createElement("path", {
    d: sprocketPath(60, 60, 46, 18),
    fill: "none",
    stroke: "#E5E7EB",
    strokeWidth: "2.5"
  }), /*#__PURE__*/React.createElement("circle", {
    cx: "60",
    cy: "60",
    r: "20",
    fill: "none",
    stroke: "#E5E7EB",
    strokeWidth: "2.5"
  }), /*#__PURE__*/React.createElement("circle", {
    cx: "60",
    cy: "60",
    r: "6",
    fill: "#E5E7EB"
  })), /*#__PURE__*/React.createElement("div", {
    className: "intro-logo"
  }, /*#__PURE__*/React.createElement("span", {
    className: "brand-mark"
  }, "MH"), /*#__PURE__*/React.createElement("b", null, "MotoHelper")), /*#__PURE__*/React.createElement("div", {
    className: "intro-bar"
  }, /*#__PURE__*/React.createElement("span", null)), /*#__PURE__*/React.createElement("p", {
    className: "intro-tag"
  }, "\u0433\u0430\u0440\u0430\u0436 \u0432 \u043A\u0430\u0440\u043C\u0430\u043D\u0435"));
}
function PageHero({
  icon,
  kicker,
  title,
  sub,
  stats,
  children
}) {
  return /*#__PURE__*/React.createElement("div", {
    className: "phero"
  }, /*#__PURE__*/React.createElement("div", {
    className: "hero-glow",
    "aria-hidden": "true"
  }), /*#__PURE__*/React.createElement("span", {
    className: "phero-ico",
    "aria-hidden": "true"
  }, /*#__PURE__*/React.createElement(Icon, {
    n: icon,
    s: 150
  })), kicker && /*#__PURE__*/React.createElement("span", {
    className: "hero-k"
  }, /*#__PURE__*/React.createElement("span", {
    className: "hero-dot"
  }), kicker), /*#__PURE__*/React.createElement("h1", null, title), sub && /*#__PURE__*/React.createElement("p", {
    className: "hero-sub"
  }, sub), stats && /*#__PURE__*/React.createElement("div", {
    className: "phero-stats"
  }, stats.map(s => /*#__PURE__*/React.createElement("div", {
    key: s[1],
    className: "hs"
  }, /*#__PURE__*/React.createElement("b", null, s[0]), /*#__PURE__*/React.createElement("span", null, s[1])))), children && /*#__PURE__*/React.createElement("div", {
    className: "phero-act"
  }, children));
}
function cartTotal(cart) {
  return (cart || []).reduce((s, c) => {
    const p = PARTS.find(x => x.id === (c.id || c)) || c;
    return s + (p.price || c.price || 0) * (c.qty || 1);
  }, 0);
}

/* ===== Главная ===== */
/* открыть «Мотоцикл → Обзор» и докрутить до мотора */
function goStage(go) {
  /* «Мотор»: открыть «Мотоцикл» сразу на моторе (по умолчанию там рисунок мотоцикла) */
  save("view4", "3d");
  window.dispatchEvent(new Event("mh-view3d"));
  go("bike", "overview");
  let n = 0;
  const t = setInterval(() => {
    const st = document.querySelector(".stage");
    if (st || ++n > 20) clearInterval(t);
    if (st) window.scrollTo({
      top: st.getBoundingClientRect().top + window.scrollY - 70,
      behavior: "smooth"
    });
  }, 100);
}
/* рисунок своего мотоцикла в шапке главной — в цветах марки; нажал — открылся «Мотоцикл» */
/* «Поддержать проект»: ссылка на страницу доната — поле "support" в ai-config.json. Нет ссылки — кнопки нет */
let supportCache = null;
function useSupportUrl() {
  const [url, setUrl] = useState(supportCache || "");
  useEffect(() => {
    if (supportCache !== null) return;
    supportCache = "";
    fetch("ai-config.json", {
      cache: "no-cache"
    }).then(r => r.ok ? r.json() : {}).then(j => {
      const u = j && typeof j.support === "string" && /^https:\/\//.test(j.support) ? j.support : "";
      supportCache = u;
      setUrl(u);
    }).catch(() => {});
  }, []);
  return url;
}
function SupportCard({
  compact
}) {
  const url = useSupportUrl();
  if (!url) return null;
  return /*#__PURE__*/React.createElement("div", {
    className: "panel support-card" + (compact ? " compact" : "")
  }, /*#__PURE__*/React.createElement("span", {
    className: "sc-ico",
    "aria-hidden": "true"
  }, "♥"), /*#__PURE__*/React.createElement("div", {
    className: "sc-txt"
  }, /*#__PURE__*/React.createElement("b", null, "Поддержать MotoHelper"), /*#__PURE__*/React.createElement("p", null, "Сайт бесплатный и без рекламы. Если помог починить мотоцикл — можно отблагодарить рублём: это пойдёт на новые инструкции и базу.")), /*#__PURE__*/React.createElement("a", {
    className: "btn primary sc-btn",
    href: url,
    target: "_blank",
    rel: "noopener"
  }, "Поддержать"));
}
/* «Установить на телефон»: иконка на экране, работает без интернета. Android/Chrome — кнопкой, iPhone — подсказкой */
function InstallCard() {
  const standalone = typeof matchMedia === "function" && matchMedia("(display-mode: standalone)").matches || navigator.standalone;
  const [ev, setEv] = useState(() => window.mhInstall || null);
  const [hide, setHide] = useState(() => load("installHide", false));
  const [how, setHow] = useState(false);
  useEffect(() => {
    const h = () => setEv(window.mhInstall || null);
    window.addEventListener("mh-install", h);
    return () => window.removeEventListener("mh-install", h);
  }, []);
  if (standalone || hide) return null;
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
  const install = () => {
    if (ev) {
      ev.prompt();
      ev.userChoice && ev.userChoice.then(r => {
        if (r && r.outcome === "accepted") setHide(true);
      }).catch(() => {});
      window.mhInstall = null;
      setEv(null);
    } else setHow(!how);
  };
  const li = (t, i) => /*#__PURE__*/React.createElement("li", {
    key: i
  }, t);
  return /*#__PURE__*/React.createElement("div", {
    className: "panel install-card"
  }, /*#__PURE__*/React.createElement("button", {
    type: "button",
    className: "ic-close",
    "aria-label": "Скрыть",
    onClick: () => {
      setHide(true);
      save("installHide", true);
    }
  }, /*#__PURE__*/React.createElement(Icon, {
    n: "close",
    s: 16
  })), /*#__PURE__*/React.createElement("div", {
    className: "ic-row"
  }, /*#__PURE__*/React.createElement("span", {
    className: "ic-ico",
    "aria-hidden": "true"
  }, "МН"), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("b", null, "Установи MotoHelper на телефон"), /*#__PURE__*/React.createElement("p", null, "Иконка на главном экране, открывается как приложение и работает без интернета — в гараже и в лесу."))), /*#__PURE__*/React.createElement("button", {
    type: "button",
    className: "btn primary ic-btn",
    onClick: install
  }, ev ? "Установить" : "Как установить"), how && /*#__PURE__*/React.createElement("ol", {
    className: "ic-how"
  }, (ios ? ["Открой сайт в Safari.", "Нажми «Поделиться» — квадрат со стрелкой вверх.", "Выбери «На экран «Домой»» → «Добавить»."] : ["Открой меню браузера — три точки ⋮ или ≡.", "Выбери «Установить приложение» или «Добавить на главный экран».", "Подтверди — иконка MotoHelper появится рядом с другими приложениями."]).map(li)));
}
/* карточка сезона на главной: октябрь–февраль — консервация, март–май — подготовка */
function SeasonCard({
  eng,
  go
}) {
  const w = seasonNow();
  if (!w) return null;
  const items = seasonItems(eng, w);
  const d = load(seasonStoreKey(w), {});
  const n = items.filter(i => d[i[0]]).length;
  if (n === items.length) return null;
  return /*#__PURE__*/React.createElement("button", {
    className: "season-home " + w,
    onClick: () => go("repair", "season:" + w)
  }, /*#__PURE__*/React.createElement("span", {
    className: "sh-ico",
    "aria-hidden": "true"
  }, w === "winter" ? "❄" : "☀"), /*#__PURE__*/React.createElement("span", {
    className: "sh-txt"
  }, /*#__PURE__*/React.createElement("b", null, w === "winter" ? "Пора готовить мотоцикл к зиме" : "Пора готовить мотоцикл к сезону"), /*#__PURE__*/React.createElement("span", null, n ? "Сделано " + n + " из " + items.length : "Чек-лист: " + items.length + " пунктов под твой мотор")), /*#__PURE__*/React.createElement(Icon, {
    n: "next",
    s: 20
  }));
}
function Home(props) {
  const {
    eng,
    bike,
    cu,
    go,
    mt,
    project,
    cart,
    toggleCart,
    ai,
    askAi
  } = props;
  return /*#__PURE__*/React.createElement("section", {
    className: "page"
  }, /*#__PURE__*/React.createElement("div", {
    className: "home-top hero"
  }, /*#__PURE__*/React.createElement("div", {
    className: "hero-glow",
    "aria-hidden": "true"
  }), /*#__PURE__*/React.createElement("span", {
    className: "hero-k"
  }, /*#__PURE__*/React.createElement("span", {
    className: "hero-dot"
  }), isEV(eng) ? "Электро · " + evShort(eng.power || eng.hp + " л.с.") : eng.code + " · " + eng.hp + " л.с. · " + eng.cc + " см³"), /*#__PURE__*/React.createElement("h1", {
    className: "home-title"
  }, "\u0427\u0442\u043E \u0441\u0434\u0435\u043B\u0430\u0435\u043C \u0441 ", /*#__PURE__*/React.createElement("span", {
    className: "grad"
  }, cu.nick ? "«" + cu.nick + "»" : bike.name), "?"), /*#__PURE__*/React.createElement("p", {
    className: "hero-sub"
  }, "Поломки, ТО, запчасти и инструкции — всё под мотор ", eng.code, "."), /*#__PURE__*/React.createElement("div", {
    className: "hero-cta"
  }, /*#__PURE__*/React.createElement("button", {
    className: "btn primary shine",
    onClick: () => go("repair", "find")
  }, /*#__PURE__*/React.createElement(Icon, {
    n: "diag",
    s: 18
  }), "\u0427\u0442\u043E \u0441\u043B\u043E\u043C\u0430\u043B\u043E\u0441\u044C?"), /*#__PURE__*/React.createElement("button", {
    className: "btn ghost",
    onClick: () => go("ai")
  }, /*#__PURE__*/React.createElement(Icon, {
    n: "ai",
    s: 18
  }), "Спросить ИИ")), /*#__PURE__*/React.createElement(SiteSearchInline, {
    ctx: props,
    placeholder: "Поломка, деталь или инструкция"
  })), /*#__PURE__*/React.createElement(GarageBar, _extends({}, props, {
    compact: true
  })), /*#__PURE__*/React.createElement(Passport, {
    eng: eng,
    bike: bike,
    vkey: props.vkey,
    go: go
  }), /*#__PURE__*/React.createElement("a", {
    className: "zbar",
    href: "/m/zayavka/"
  }, /*#__PURE__*/React.createElement("span", {
    className: "zb-t"
  }, /*#__PURE__*/React.createElement("b", null, "Нет твоей модели?"), " Не согласен с мануалом?"), /*#__PURE__*/React.createElement("span", {
    className: "zb-go"
  }, "Напиши нам →")), /*#__PURE__*/React.createElement("a", {
    className: "zbar zpart",
    href: "/m/reklama/"
  }, /*#__PURE__*/React.createElement("span", {
    className: "zb-t"
  }, /*#__PURE__*/React.createElement("b", null, "Ищем партнёра — магазин мотозапчастей."), " Каждый день здесь подбирают масло, свечи и запчасти — ваш магазин будет на виду"), /*#__PURE__*/React.createElement("span", {
    className: "zb-go"
  }, "Стать партнёром →")), /*#__PURE__*/React.createElement("div", {
    className: "actions4 home-acts"
  }, [["list", isEV(eng) ? "ТО" : "ТО и масло", () => go("repair", "to"), "", "Что и когда менять"], ["book", "Инструкции", () => go("repair", "guides"), "", "Пошагово, со схемами"], ["cart", "Запчасти", () => go("parts"), "", "Только под твой мотор"], ["tune", "Тюнинг", () => go("tuning"), "", project.length > 0 ? "В проекте " + project.length : "Что даст прибавку"], ["engine", "Мотор", () => goStage(go), "", "Заведи, дай газу, загляни внутрь"], ["check", "Проверка б/у", () => go("repair", "buy"), "", "Перед покупкой"]].filter(a => !isEV(eng) || a[0] !== "tune" && a[0] !== "engine").filter(a => !bike || bike.type !== "Квадроцикл" || a[0] !== "tune").map(a => /*#__PURE__*/React.createElement("button", {
    key: a[1],
    className: "act" + a[3],
    onClick: a[2]
  }, /*#__PURE__*/React.createElement(Icon, {
    n: a[0],
    s: 26
  }), /*#__PURE__*/React.createElement("b", null, a[1]), a[4] && /*#__PURE__*/React.createElement("span", null, a[4])))),  /*#__PURE__*/React.createElement(PreRide, {
    eng: eng
  }), /*#__PURE__*/React.createElement(SeasonCard, {
    eng: eng,
    go: go
  }), /*#__PURE__*/React.createElement(CatalogCard, null), /*#__PURE__*/React.createElement(AdSlot, {
    place: "home"
  }), /*#__PURE__*/React.createElement(SupportCard, null), /*#__PURE__*/React.createElement(InstallCard, null));
}
/* Паспорт мотора на главной: то, за чем чаще всего заходят, — масло, свеча, клапаны, топливо */
function Passport({
  eng,
  bike,
  vkey,
  go
}) {
  /* своё фото владельца (вкладка «Моё фото») — главнее фото модели */
  const mine = vkey ? load("photo|" + vkey, null) : null;
  const ok = v => v && v !== "—" && !/по мануалу/i.test(v);
  /* фото модели: своё (без фона) — на «подиуме» с подсветкой и отражением; иначе — первое из поиска картинок */
  const own = mine ? "" : bike ? ownPhoto(bike) : "";
  const found = useModelPhotos(bike, null),
    loaded = usePageLoaded();
  const [bad, setBad] = useState({});
  useEffect(() => setBad({}), [bikeKey(bike)]);
  const web = own || mine ? null : found.wait || !loaded ? null : found.list.find(p => !bad[p.u]) || null;
  const ph = mine || own || (web ? web.u : "");
  /* состояние — по адресу снимка: своё фото из памяти браузера грузится мгновенно, раньше эффектов */
  const [st, setSt] = useState({});
  const phOk = st[ph] || 0,
    setPhOk = v => setSt(o => Object.assign({}, o, {
      [ph]: v
    }));
  /* четвёртый элемент — откуда цифра: true — сверено с мануалом (✓), false — типовое значение (пометка «типовое»), null — без пометки */
  const src = (...k) => k.every(x => isEx(eng, x)) ? true : false;
  /* в паспорте — коротко: пояснения в скобках (откуда цифра) заменяет пометка ✓ / «типовое», полностью — во «Всех характеристиках» */
  /* коротко для плитки: без источника в скобках и без пояснения после « — » («A7TC — руководство Thumpstar» → «A7TC») */
  const sh = x => String(x == null ? "" : x).replace(/\s*\([^)]*\)/g, "").replace(/\s+—\s+(руководство|по руководству|по мануалу|по каталогу|у части|так же).*$/i, "").trim();
  const rng = x => (String(x || "").match(/\d+(?:[.,]\d+)?(?:\s*[–-]\s*\d+(?:[.,]\d+)?)?/) || [""])[0].replace(/\s+/g, "");
  const vNum = ok(eng.valveIn) && rng(eng.valveIn) && rng(eng.valveEx);
  const rows = isEV(eng) ? [["Мощность", evShort(eng.power || eng.hp + " л.с."), "≈ " + eng.hp + " л.с.", null], ["Батарея", evShort(eng.battery), "", null], eng.range ? ["Запас хода", evShort(eng.range), "", null] : ["Момент", evShort(eng.torque), "", null], ["Вес", evShort(eng.weight), eng.vmax ? "до ≈ " + eng.vmax + " км/ч" : "", null]] : [["Масло", sh(eng.oil), ok(eng.oilVol) ? sh(eng.oilVol) : "", ok(eng.oilVol) ? eng.dis && eng.dis.oilVol ? "dis" : src("oilVol") : null], ["Свеча", sh(eng.spark), ok(eng.gap) ? "зазор " + sh(eng.gap) : "", ok(eng.spark) ? eng.dis && eng.dis.spark ? "dis" : src("spark") : null], eng.stroke === "2T" ? ["Смесь", eng.mix || (isPremix(eng) ? "бензин + масло 2T" : "не нужна — масло 2T в бачок"), isPremix(eng) ? "" : "масло подаёт насос", null] : ["Клапаны", vNum ? rng(eng.valveIn) + " / " + rng(eng.valveEx) : ok(eng.valveIn) ? eng.valveIn + " / " + eng.valveEx : "по мануалу", vNum ? eng.dis && eng.dis.note ? eng.dis.note + " — мм, на холодном" : "впуск / выпуск, мм, на холодном" : "впуск / выпуск, мм", vNum ? eng.dis && (eng.dis.valveIn || eng.dis.valveEx) ? "dis" : src("valveIn", "valveEx") : null], ["Топливо", eng.fuel, eng.oilInt ? "масло каждые " + eng.oilInt + (eng.hours ? " моточ." : " км") : "", null]];
  return /*#__PURE__*/React.createElement("div", {
    className: "panel passport" + (ph && phOk >= 0 ? " has-ph" : ""),
    "aria-label": "Паспорт мотора"
  }, ph && phOk >= 0 && /*#__PURE__*/React.createElement("button", {
    type: "button",
    className: "pp-photo" + (phOk > 0 ? " on" : "") + (own ? "" : " web"),
    "aria-label": "Открыть " + bike.brand + " " + bike.name,
    onClick: () => {
      if (mine) save("view4", "photo");
      go("bike", "overview");
    }
  }, /*#__PURE__*/React.createElement("span", {
    className: "pp-spot",
    "aria-hidden": "true"
  }), /*#__PURE__*/React.createElement("img", {
    key: ph,
    className: "pp-img",
    src: ph,
    alt: bike.brand + " " + bike.name,
    width: 800,
    height: 560,
    decoding: "async",
    referrerPolicy: "no-referrer",
    onLoad: e => {
      if (!own && (e.currentTarget.naturalWidth < 120 || e.currentTarget.naturalHeight < 80)) return setBad(b => Object.assign({}, b, {
        [ph]: 1
      }));
      setPhOk(1);
    },
    onError: () => own ? setPhOk(-1) : setBad(b => Object.assign({}, b, {
      [ph]: 1
    }))
  }), own && /*#__PURE__*/React.createElement("img", {
    className: "pp-refl",
    src: ph,
    alt: "",
    "aria-hidden": "true",
    width: 800,
    height: 560,
    decoding: "async"
  }), /*#__PURE__*/React.createElement("span", {
    className: "pp-name"
  }, /*#__PURE__*/React.createElement("small", null, bike.brand), /*#__PURE__*/React.createElement("b", null, bike.name))), rows.map(r => /*#__PURE__*/React.createElement("div", {
    key: r[0]
  }, /*#__PURE__*/React.createElement("span", null, r[0]), /*#__PURE__*/React.createElement("b", null, nbv(r[1]) || "—"), r[2] && /*#__PURE__*/React.createElement("small", null, nbv(r[2])), r[3] === true ? /*#__PURE__*/React.createElement("em", {
    className: "pp-src ok",
    title: "Сверено с руководством"
  }, "\u2713 по мануалу") : r[3] === "dis" ? /*#__PURE__*/React.createElement("em", {
    className: "pp-src",
    title: "Руководства дают разные значения — открой «Все характеристики»"
  }, "мануалы расходятся") : r[3] === false ? /*#__PURE__*/React.createElement("em", {
    className: "pp-src",
    title: "Типовое значение для мотора такого класса — сверь с мануалом"
  }, "типовое — сверь") : null)), /*#__PURE__*/React.createElement("button", {
    type: "button",
    className: "link pp-more",
    onClick: () => go("bike", "overview")
  }, "Все характеристики →"), /*#__PURE__*/React.createElement("button", {
    type: "button",
    className: "link pp-more pp-check",
    onClick: () => {
      try {
        sessionStorage.setItem("mh-fb-open", "1");
      } catch (e) {}
      go("bike", "overview");
    }
  }, "Сверить с мануалом: всё совпадает?"));
}
/* Каталог моделей (страницы /m/ для поисковиков) — с главной, с популярными марками */
const CAT_TR = {
  а: "a", б: "b", в: "v", г: "g", д: "d", е: "e", ё: "e", ж: "zh", з: "z", и: "i", й: "y", к: "k", л: "l", м: "m", н: "n", о: "o", п: "p", р: "r", с: "s", т: "t", у: "u", ф: "f", х: "h", ц: "c", ч: "ch", ш: "sh", щ: "sch", ъ: "", ы: "y", ь: "", э: "e", ю: "yu", я: "ya"
};
/* тот же адрес, что делает scripts/build-pages.js */
function catSlug(s) {
  return String(s).toLowerCase().split("").map(c => c in CAT_TR ? CAT_TR[c] : c).join("").replace(/\+/g, "-plus").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}
function CatalogCard() {
  const n = useMemo(() => BIKES.filter(b => b.brand !== "Любая модель").length, []);
  /* несколько моделей с фото — каждый раз разные */
  const pics = useMemo(() => {
    const l = BIKES.filter(b => OWN_PHOTO.has(bikeKey(b)));
    for (let i = l.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [l[i], l[j]] = [l[j], l[i]];
    }
    /* по одной модели от марки — разнообразнее */
    const seen = {};
    return l.filter(b => !seen[b.brand] && (seen[b.brand] = 1)).slice(0, 6);
  }, []);
  return /*#__PURE__*/React.createElement("section", {
    className: "panel catalog-card"
  }, /*#__PURE__*/React.createElement("a", {
    className: "cc-main",
    href: "/m/"
  }, /*#__PURE__*/React.createElement("span", {
    className: "cc-ico"
  }, /*#__PURE__*/React.createElement(Icon, {
    n: "book",
    s: 24
  })), /*#__PURE__*/React.createElement("span", {
    className: "cc-t"
  }, /*#__PURE__*/React.createElement("b", null, "Каталог моделей"), /*#__PURE__*/React.createElement("small", null, n, " моделей: масло, свечи, зазоры клапанов, слабые места")), /*#__PURE__*/React.createElement("span", {
    className: "cc-go",
    "aria-hidden": "true"
  }, "→")), pics.length > 0 && /*#__PURE__*/React.createElement("div", {
    className: "cc-pics"
  }, pics.map(b => /*#__PURE__*/React.createElement("a", {
    key: bikeKey(b),
    href: "/m/" + catSlug(b.brand + " " + b.name) + "/",
    title: b.brand + " " + b.name
  }, /*#__PURE__*/React.createElement("img", {
    src: ownPhoto(b, true),
    alt: b.brand + " " + b.name,
    loading: "lazy",
    width: 240,
    height: 150
  }), /*#__PURE__*/React.createElement("span", null, b.name)))));
}
function PreRide({
  eng
}) {
  const today = ruDate(new Date());
  const [st, setSt] = useState(() => {
    const s = load("preride", null);
    return s && s.d === today ? s : {
      d: today,
      done: {}
    };
  });
  const items = PRERIDE.filter(p => symOk(p, eng) && !(p[0] === "spokes" && /^(sport|naked|cruiser|tour|moped)$/.test(eng.cls || ""))).map(p => p[0] === "fuel" ? [p[0], eng.stroke === "2T" ? eng.groups.indexOf("efi") >= 0 || eng.cvt ? "Бензин и масло 2T в бачке" : "Бензин (смесь с маслом 2T!)" : "Бензин"].concat(p.slice(2)) : eng.cvt && p[0] === "chain" ? null : p).filter(Boolean);
  const n = items.filter(i => st.done[i[0]]).length;
  const pct = n / items.length;
  const [open, setOpen] = useState(() => load("prerideOpen", false));
  function toggleOpen() {
    setOpen(!open);
    save("prerideOpen", !open);
  }
  function tog(id) {
    const next = {
      d: today,
      done: Object.assign({}, st.done, {
        [id]: !st.done[id]
      }),
      counted: st.counted
    };
    const all = items.every(i => next.done[i[0]]);
    if (all && !st.counted) {
      next.counted = true;
      bumpStat("preride");
    }
    setSt(next);
    save("preride", next);
  }
  const all = n === items.length;
  return /*#__PURE__*/React.createElement("div", {
    className: "panel preride" + (open ? " open" : "") + (all ? " all" : "")
  }, /*#__PURE__*/React.createElement("button", {
    type: "button",
    className: "panel-head pr-toggle",
    "aria-expanded": open,
    onClick: toggleOpen
  }, /*#__PURE__*/React.createElement("span", {
    className: "pr-title"
  }, /*#__PURE__*/React.createElement("h2", null, "\u041F\u0440\u043E\u0432\u0435\u0440\u043A\u0430 \u043F\u0435\u0440\u0435\u0434 \u0432\u044B\u0435\u0437\u0434\u043E\u043C"), /*#__PURE__*/React.createElement("small", null, all ? "Всё проверено — хорошей поездки!" : open ? "Отмечай по ходу осмотра" : n ? "Проверено " + n + " из " + items.length + " — продолжить" : items.length + " пунктов · нажми, чтобы начать")), /*#__PURE__*/React.createElement("svg", {
    className: "ring",
    viewBox: "0 0 36 36",
    "aria-label": n + " из " + items.length
  }, /*#__PURE__*/React.createElement("circle", {
    cx: "18",
    cy: "18",
    r: "15",
    className: "ring-bg"
  }), /*#__PURE__*/React.createElement("circle", {
    cx: "18",
    cy: "18",
    r: "15",
    className: "ring-fg",
    style: {
      strokeDasharray: (pct * 94.2).toFixed(1) + " 94.2"
    }
  }), /*#__PURE__*/React.createElement("text", {
    x: "18",
    y: "22",
    textAnchor: "middle"
  }, n, "/", items.length)), /*#__PURE__*/React.createElement("span", {
    className: "pr-chev",
    "aria-hidden": "true"
  }, /*#__PURE__*/React.createElement(Icon, {
    n: "down",
    s: 18
  }))), /*#__PURE__*/React.createElement("div", {
    className: "pr-body",
    "aria-hidden": !open,
    inert: open ? undefined : ""
  }, /*#__PURE__*/React.createElement("div", {
    className: "pr-inner"
  }, /*#__PURE__*/React.createElement("ul", {
    className: "checklist"
  }, items.map(i => /*#__PURE__*/React.createElement("li", {
    key: i[0],
    className: "tick-li" + (st.done[i[0]] ? " on" : "")
  }, /*#__PURE__*/React.createElement("span", {
    className: "tick-t"
  }, i[1]), /*#__PURE__*/React.createElement(TickBtn, {
    on: !!st.done[i[0]],
    label: i[1],
    onClick: () => tog(i[0])
  })))), n === items.length && /*#__PURE__*/React.createElement("p", {
    className: "ok-msg"
  }, "\u0412\u0441\u0451 \u043F\u0440\u043E\u0432\u0435\u0440\u0435\u043D\u043E \u2014 \u0445\u043E\u0440\u043E\u0448\u0435\u0439 \u043F\u043E\u0435\u0437\u0434\u043A\u0438!"))));
}

/* ===== Мой мотоцикл ===== */
function BikePage(props) {
  const {
    eng,
    bike,
    cu,
    tab,
    setTab,
    sel,
    setSel,
    setPicker
  } = props;
  const [cmp, setCmp] = useState(null);
  const [cmpPick, setCmpPick] = useState(false);
  /* сменили модель или версию — прежнее сравнение уже не про неё (иначе PCX сравнивается сам с собой) */
  useEffect(() => {
    setCmp(null);
    setCmpPick(false);
  }, [sel.key, sel.vi]);
  return /*#__PURE__*/React.createElement("section", {
    className: "page"
  }, /*#__PURE__*/React.createElement(PageHero, {
    icon: "bike",
    kicker: bike.brand + " · " + bike.type,
    title: /*#__PURE__*/React.createElement(React.Fragment, null, "\u041C\u043E\u0439 ", /*#__PURE__*/React.createElement("span", {
      className: "grad"
    }, cu.nick || bike.name)),
    sub: "Характеристики, настройка, тюнинг и сравнение — всё про твой мотоцикл.",
    /* на подвкладках «Настроить» и «Тюнинг» телефону — без плиток цифр: иначе содержимое начинается ниже первого экрана */
    stats: tab !== "overview" && window.innerWidth < 700 ? null : isEV(eng) ? [[evShort(eng.power || eng.hp + " л.с."), "мощность"], [evShort(eng.battery), "батарея"], eng.vmax ? ["≈ " + eng.vmax + " км/ч", "макс. скорость"] : [evShort(eng.torque), "момент"], [evShort(eng.weight), "вес"]] : [[eng.hp + " л.с.", "мощность"], [eng.cc + " см³", "объём"], ["≈ " + speedFor(eng, bike, cu, TUNING.filter(t => eng.installed.indexOf(t.id) >= 0)).v + " км/ч", "макс. скорость"], [eng.code, "двигатель"]]
  }, /*#__PURE__*/React.createElement("button", {
    className: "btn ghost",
    onClick: () => setPicker(true)
  }, /*#__PURE__*/React.createElement(Icon, {
    n: "bike",
    s: 17
  }), "Сменить"), /*#__PURE__*/React.createElement("button", {
    className: "btn ghost",
    onClick: () => setCmpPick(true)
  }, /*#__PURE__*/React.createElement(Icon, {
    n: "list",
    s: 17
  }), "Сравнить"), /*#__PURE__*/React.createElement("button", {
    className: "btn ghost",
    onClick: () => shareBike(bike, sel.vi, props.flash || (() => {}))
  }, /*#__PURE__*/React.createElement(Icon, {
    n: "send",
    s: 17
  }), "Поделиться"), bike.versions.length > 1 && /*#__PURE__*/React.createElement("div", {
    className: "seg dark",
    role: "group",
    "aria-label": "\u0417\u0430\u0432\u043E\u0434\u0441\u043A\u0430\u044F \u0432\u0435\u0440\u0441\u0438\u044F"
  }, bike.versions.map((v, i) => /*#__PURE__*/React.createElement("button", {
    key: i,
    className: sel.vi === i ? "on" : "",
    onClick: () => setSel({
      key: sel.key,
      vi: i
    })
  }, v.label)))), /*#__PURE__*/React.createElement(GarageBar, props), bike.brand !== "Любая модель" && /*#__PURE__*/React.createElement("a", {
    /* страница модели в каталоге: её удобно отправить другу или найти в поиске — масло, свечи, клапаны, поломки */
    className: "site-link",
    href: "/m/" + catSlug(bike.brand + " " + bike.name) + "/"
  }, "Страница ", bike.brand + " " + bike.name, isEV(eng) ? " на сайте: батарея, мощность, обслуживание →" : " на сайте: масло, свечи, клапаны, поломки →"), eng.jp && /*#__PURE__*/React.createElement("div", {
    className: "callout info"
  }, "Цифры — типовые из сервис-мануалов. Для своего года выпуска сверь с мануалом."), cmp && /*#__PURE__*/React.createElement(CompareView, {
    cu: cu,
    eng: eng,
    bike: bike,
    other: cmp,
    onClose: () => setCmp(null),
    onChange: () => setCmpPick(true)
  }), cmpPick && /*#__PURE__*/React.createElement(Picker, {
    sel: sel,
    custom: {},
    onClose: () => setCmpPick(false),
    onPick: (b, vi) => {
      setCmp({
        b: b,
        vi: vi
      });
      setCmpPick(false);
      window.scrollTo({
        top: 0
      });
    }
  }), /*#__PURE__*/React.createElement("div", {
    className: "tabs",
    role: "tablist"
  }, BIKE_TABS.filter(t => !isEV(eng) && bike.type !== "Квадроцикл" || t[0] !== "tuning").map(t => /*#__PURE__*/React.createElement("button", {
    key: t[0],
    role: "tab",
    "aria-label": t[1],
    "aria-selected": tab === t[0],
    className: tab === t[0] ? "on" : "",
    onClick: () => setTab(t[0])
  }, /*#__PURE__*/React.createElement("span", {
    className: "t-full"
  }, t[1]), /*#__PURE__*/React.createElement("span", {
    className: "t-short"
  }, t[2]), t[0] === "edit" && eng.mods > 0 && /*#__PURE__*/React.createElement("span", {
    className: "dot"
  }, eng.mods)))), tab === "overview" && (isEV(eng) ? /*#__PURE__*/React.createElement(EVOverview, props) : /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement(EngineExplorer, _extends({}, props, {
    compact: true
  })), /*#__PURE__*/React.createElement(Overview, props))), tab === "edit" && /*#__PURE__*/React.createElement(EditBike, props), tab === "tuning" && /*#__PURE__*/React.createElement(Tuning, _extends({}, props, {
    onEdit: () => setTab("edit")
  })));
}

/* ===== Поиск по всему сайту: разделы, узлы, инструкции, симптомы, детали, мотоциклы ===== */
/* [коротко, полностью, слова для поиска, раздел, подраздел] */
const SEARCH_SECTIONS = [["Что сломалось?", "Что сломалось? Поиск поломки по симптомам", "поломка неисправность диагностика причина симптом", "repair", "find"], ["ТО по пробегу", "ТО по пробегу: что и когда менять", "то обслуживание регламент замена масла пробег", "repair", "to"], ["Узлы", "Узлы мотоцикла", "узлы двигатель ходовая", "repair", "units"], ["Инструкции", "Все инструкции по ремонту", "инструкции ремонт как сделать своими руками", "repair", "guides"], ["Неисправности и коды", "Неисправности по симптомам и коды ошибок", "неисправности причины коды ошибок ошибка чек check engine справочник", "repair", "ref"], ["Затяжка и шины", "Моменты затяжки, давление в шинах, жидкости", "момент затяжки моменты давление шин шины жидкости тормозная антифриз ньютон нм", "repair", "specs"], ["Схема электрики", "Схема электрики: провода и что куда идёт", "схема электрики проводка провода цвета cdi коммутатор катушка зарядка", "repair", "wiring"], ["Проверка б/у", "Проверка б/у мотоцикла перед покупкой", "проверка покупка б/у бу осмотр перед покупкой", "repair", "buy"], ["Зима: консервация", "Зима: консервация мотоцикла — чек-лист", "зима зимнее хранение консервация хранить гараж холод", "repair", "season:winter"], ["Весна: к сезону", "Весна: подготовка мотоцикла к сезону — чек-лист", "весна сезон расконсервация после зимы первый выезд", "repair", "season:spring"], ["Тюнинг", "Тюнинг и доработки", "тюнинг доработки мощность прирост проект резвее мощнее быстрее бигбор расточка карбюратор выхлоп прямоток вариатор ролики звезда", "tuning"], ["Характеристики", "Характеристики мотоцикла", "характеристики мощность объём скорость максималка регулировки жиклёры зазоры", "bike", "overview"], ["Настроить", "Настроить свой мотоцикл", "настроить изменить свап мотор жиклёры звёзды", "bike", "edit"], ["Запчасти", "Запчасти и корзина", "запчасти корзина купить магазин озон авито", "parts"], ["ИИ-механик", "ИИ-механик", "ии ai механик чат спросить", "ai"]];
/* слова запроса; у каждого — основа без окончания («масло» найдёт «масла»), вариант в другой раскладке и транслитом */
/* служебные слова вопросов — не ищем по ним («как поменять масло» = «поменять масло») */
const SR_STOP = new Set("как какой какая какое какие каким сколько почему зачем что чем где куда когда нужно надо можно ли лить заливать залить ставить стоит мой моя моего моем моём мне у в во на с со и а по для при если делать сделать мотоцикл мотоцикла мотоцикле мото байк это".split(" "));
/* синонимы: начало слова → что ещё искать */
const SR_SYN = [[/^(поменя|помен|меня|менят|замени|сменит|смени)/, ["замен"]], [/^(шум|шурш|гуд|гул)/, ["шум", "шурш", "лязг", "гул"]], [/^(стук|стуч|цока|цок)/, ["стук", "цокан", "звон"]], [/^(бенз|топл)/, ["бенз", "топлив"]], [/^(акб|аккум)/, ["аккум"]], [/^(заво|запус)/, ["завод", "запуск"]], [/^(тек|теч|подтек)/, ["теч", "тек"]], [/^(греет|перегр)/, ["перегр", "греет"]], [/^(плох|тяжел|туго|туж)/, ["тяжел", "плох"]], [/^(зим|мороз|холод)/, ["холод"]], [/^(жар|горяч)/, ["горяч", "жар"]]];
/* общие слова: убираем, только если в запросе есть что-то ещё («стук в моторе» = «стук») */
const SR_SOFT = /^(мотор|двигател)/;
function srTokens(q) {
  let w = String(q || "").toLowerCase().replace(/ё/g, "е").split(/[\s,.;:!?«»"()]+/).filter(t => t && !SR_STOP.has(t));
  if (w.some(t => !SR_SOFT.test(t))) w = w.filter(t => !SR_SOFT.test(t));
  return w.map(t => {
    const alts = bfAlts(t);
    let st = t;
    while (st.length > 3 && /[аеиоуыэюяйь]$/.test(st)) st = st.slice(0, -1);
    /* «кавасаки», «харлей», «ниндзя» → латинское название; и в другом падеже: «альфы» → alpha */
    const al = BF_ALIAS[t] || BF_ALIAS[Object.keys(BF_ALIAS).find(k => k.indexOf(" ") < 0 && t.length >= 4 && k.length > 3 && (t.indexOf(k) === 0 || k.indexOf(t) === 0 || st.length >= 4 && st !== t && k.indexOf(st) === 0))];
    if (al) alts.push(al.replace(/-/g, " ").split(" ")[0]);
    const out = st !== t ? [st].concat(alts) : alts;
    /* основа слова: «заводиться» → «заводит», «холодную» → «холод», «клапанов» → «клапа» */
    if (/^[а-я]{6,}$/.test(t)) out.push(t.slice(0, Math.max(4, t.length - 3)));
    SR_SYN.forEach(x => {
      if (x[0].test(t)) x[1].forEach(w => out.indexOf(w) < 0 && out.push(w));
    });
    return out;
  });
}
/* насколько текст подходит под запрос: 0 — не подходит; больше — если слова стоят в начале */
function srMatch(text, toks, typo) {
  const s = String(text || "").toLowerCase().replace(/ё/g, "е");
  let score = 0,
    hit = 0,
    words = null;
  for (let i = 0; i < toks.length; i++) {
    let best = 0;
    for (let j = 0; j < toks[i].length; j++) {
      const w = toks[i][j];
      let at = s.indexOf(w);
      /* короткие слова («не», «gy») — только с начала слова, иначе «не» найдётся в «глохНЕт» */
      while (at > 0 && w.length <= 2 && !/[\s\-(«"\/]/.test(s[at - 1])) at = s.indexOf(w, at + 1);
      if (at >= 0) best = Math.max(best, at === 0 ? 3 : /[\s\-(«"\/]/.test(s[at - 1]) ? 2 : 1);
    }
    /* названия мотоциклов — и с опечаткой («kaio k1» → Kayo K1, «motolend» → Motoland) */
    if (!best && typo) {
      words = words || s.split(/[^a-zа-я0-9]+/).filter(w => w.length >= 3);
      if (toks[i].some(a => words.some(w => bfTypo(a, w)))) best = 1;
    }
    if (best) {
      hit++;
      score += best;
    }
  }
  /* все слова — лучше всего; из 3+ слов можно не совпасть одному (ниже по списку) */
  const need = toks.length <= 2 ? toks.length : Math.max(2, Math.round(toks.length * 0.67));
  if (!hit || hit < need) return 0;
  return score + (hit === toks.length ? 2 : 0);
}
/* слова, по которым ищется тюнинг: узел → как его называют */
const TUNE_SR_KW = {
  fuel: "карбюратор побольше жиклер смесь впрыск прошивка",
  exhaust: "выхлоп глушитель прямоток банка труба выпуск",
  filter: "фильтр нулевик впуск воздух",
  engine: "мотор головка гбц распредвал",
  ign: "зажигание cdi коммутатор свеча катушка искра",
  drive: "звезда звезды цепь передаточное сцепление",
  cvt: "вариатор ролики грузики контрпружина сцепление ремень ограничитель",
  cool: "охлаждение радиатор перегрев вентилятор маслорадиатор",
  susp: "подвеска вилка амортизатор пружина",
  brakes: "тормоза колодки диск шланг",
  wheels: "колеса шины резина мусс",
  guard: "защита картера рук радиатора дуги",
  ctrl: "руль подножки рычаги посадка сиденье",
  elec: "свет фара электрика led зарядка"
};
const TUNE_SR_FAST = /^(sp-sp|cvt-kit|cvt-unlock|cdi|ecu|jp-ecu)$/;
const TUNE_SR_QUICK = /^(carb-|pe30$|pwk|filter$|jets$|sp-tq$|cvt-rollers$|cvt-spring$|airbox$|reed$)/;
function siteSearch(q, ctx, opt) {
  const raw = String(q || "").trim();
  const toks = srTokens(raw).filter(t => t[0].length > 1 || /\d/.test(t[0]));
  if (raw.length < 2 || !toks.length) return [];
  const {
    eng,
    go
  } = ctx;
  const repairOnly = opt && opt.scope === "repair";
  const out = [];
  /* очки: как хорошо совпал заголовок + важность типа; совпадение только по скрытым словам раздела — ниже */
  function add(type, t, act, more, prio, k, extra, typo) {
    /* опечатки — для всего, кроме запчастей (их десятки тысяч): «карбюротор» найдёт чистку карбюратора */
    if (typo == null) typo = type !== "Запчасть";
    let s = srMatch(t, toks, typo);
    if (!s && more) s = srMatch(t + " " + more, toks, typo) - 2;
    if (s > 0) out.push({
      k: k,
      type: type,
      t: t,
      act: act,
      s: s + prio,
      extra: extra
    });
  }
  /* вопрос про свой мотоцикл («какое масло», «зазор свечи») — сразу ответ из паспорта мотора */
  const ql = raw.toLowerCase().replace(/ё/g, "е"),
    okv = v => v && v !== "—";
  [[/масл/.test(ql) && !/вилк|фильтр|сальник|кардан|редукт|коробк|кпп/.test(ql) && okv(eng.oil), "Масло: " + eng.oil + (okv(eng.oilVol) ? ", " + eng.oilVol : "") + (eng.oilInt ? " · менять каждые " + eng.oilInt + (eng.hours ? " моточ." : " км") : "")], [/свеч/.test(ql) && okv(eng.spark), "Свеча: " + eng.spark + (okv(eng.gap) ? ", зазор " + eng.gap : "")], [/клапан/.test(ql) && eng.stroke === "4T" && okv(eng.valveIn), "Зазоры клапанов на холодную: впуск " + eng.valveIn + ", выпуск " + eng.valveEx], [/бенз|топлив/.test(ql) && okv(eng.fuel), "Топливо: " + eng.fuel], [/жикл/.test(ql) && okv(eng.jetMain), "Жиклёры: главный " + eng.jetMain + (okv(eng.jetPilot) ? ", холостой " + eng.jetPilot : "")], [/антифр|тосол|охлажд/.test(ql) && okv(eng.coolant), "Антифриз: " + eng.coolant], [/холост|оборот/.test(ql) && okv(eng.idle), "Холостой ход: " + eng.idle + " об/мин"]].forEach((a, i) => {
    if (a[0]) out.push({
      k: "a" + i,
      type: "Ответ",
      t: a[1],
      act: () => go("bike", "overview"),
      s: 20
    });
  });
  /* «тюнинг альфы», «nb300 тюнинг» — раздел тюнинга находится и по названию своего мотоцикла и мотора */
  const mb = window.mhBike,
    aka = (eng.code || "") + " " + (typeof ENGINE_AKA === "object" && ENGINE_AKA[eng.id] || "") + (mb ? " " + mb.brand + " " + mb.name + " " + (mb.aka || []).join(" ") : "");
  SEARCH_SECTIONS.forEach((x, i) => {
    if (!repairOnly || x[3] === "repair") add("Раздел", x[1], () => go(x[3], x[4]), x[2] + (x[3] === "tuning" && /тюн|доработ|резв|мощн|бигбор|расточ/.test(ql) ? " " + aka : ""), 3, "x" + i);
  });
  const u = unitsFor(eng);
  u.engine.concat(u.chassis).forEach(x => add("Узел", x.t, () => go("repair", "unit:" + x.id), "", 4, "u" + x.id));
  guidesFor(eng).forEach(g => add("Инструкция", g.title, () => go("repair", g.id), "", 4, "g" + g.id));
  [].concat.apply([], SYMPTOMS.map(c => c.items)).filter(i => symOk(i, eng)).forEach(sy => add("Симптом", sy[1], () => {
    save("diag-preset", [sy[0]]);
    go("repair", "find");
  }, "", 3, "s" + sy[0]));
  diagFor(eng).forEach(d => add("Проверка", d.title, () => go("diag", d.id), "", 3, "d" + d.id));
  CAUSES.filter(c => okFor(c, eng)).forEach(c => add("Причина", c.t, () => {
    save("diag-preset", Object.keys(c.w).sort((a, b) => c.w[b] - c.w[a]).slice(0, 2));
    go("repair", "find");
  }, "", 2, "c" + c.id));
  faultsFor(eng).forEach((f, i) => add("Неисправность", f.s, () => go("repair", "ref"), "", 1, "f" + i));
  if (!repairOnly) {
    /* тюнинг ищется и по словам узла и цели («бигбор», «выхлоп», «резвее»), и по названию мотора («nb300 тюнинг») */
    TUNING.filter(t => tuningFor(t, eng, window.mhBike).ok).forEach(t => add("Тюнинг", t.title, () => go("tuning"), [t.cat, TUNE_SR_KW[tuneNode(t)] || "", t.q || "", t.eff || "", t.power > 0 ? "мощнее мощность резвее" : "", TUNE_SR_FAST.test(t.id) ? "быстрее скорость максималка" : "", TUNE_SR_QUICK.test(t.id) ? "резвее разгон отклик" : "", /^bore/.test(t.id) ? "бигбор расточка цпг поршневая цилиндр объем кубов кубы" : "", /^swap/.test(t.id) ? "свап замена мотора" : "", "тюнинг доработка", aka].join(" "), 1, "t" + t.id));
    /* детали под мотор считаем один раз на мотор, а не на каждую букву */
    if (siteSearch.eng !== eng || siteSearch.bike !== window.mhBike) {
      siteSearch.eng = eng;
      siteSearch.bike = window.mhBike;
      siteSearch.parts = PARTS.filter(p => partFor(p, eng, window.mhBike));
    }
    siteSearch.parts.forEach(p => add("Запчасть", p.name, () => go("parts", {
      q: p.name
    }), "", 1, "p" + p.id, rub(p.price)));
    BIKES.forEach(b => {
      if (b.brand === "Любая модель") return;
      const open = vi => () => {
        ctx.switchBike({
          key: bikeKey(b),
          vi: vi
        });
        window.scrollTo({
          top: 0,
          behavior: "smooth"
        });
      };
      const base = b.brand + " " + b.name,
        aka = (b.aka || []).join(" ");
      /* мопед-«семья» (Motoland Alpha: 50 / 72 / 110 / 125, Alpha Lux, RX 11…): если в запросе есть объём или название
         варианта («альфа рх», «альфа 110», «альфа люкс») — строки именно этих версий, и открывается нужная;
         иначе — одна строка со всеми объёмами */
      if (b.versions.length > 1 && b.aka && b.aka.length) {
        const rows = b.versions.map((v, vi) => ({
          vi: vi,
          t: base + " — " + v.label,
          code: (ENGINES[v.engine] || {}).code || ""
        }));
        const sc = rows.map(r => srMatch(r.t, toks)),
          best = Math.max.apply(null, sc);
        if (best > srMatch(base, toks)) rows.forEach((r, i) => sc[i] === best && add("Мотоцикл", r.t, open(r.vi), r.code, 0, "b" + bikeKey(b) + "|" + r.vi, r.code, true));else add("Мотоцикл", base + " — " + b.versions.map(v => v.label.split(" · ")[0]).join(" / "), open(0), aka, 0, "b" + bikeKey(b), "", true);
        return;
      }
      const code = (ENGINES[b.versions[0].engine] || {}).code || "";
      add("Мотоцикл", base, open(0), code + (aka ? " " + aka : ""), 0, "b" + bikeKey(b), code, true);
    });
  }
  out.sort((a, b) => b.s - a.s);
  const CAP = {
      "Запчасть": 4,
      "Мотоцикл": 4,
      "Причина": 3,
      "Проверка": 3,
      "Тюнинг": 3,
      "Неисправность": 2
    },
    n = {};
  return out.filter(r => (n[r.type] = (n[r.type] || 0) + 1) <= (CAP[r.type] || 6)).slice(0, opt && opt.max || 10);
}
function SearchResults({
  res,
  onPick
}) {
  return /*#__PURE__*/React.createElement("ul", {
    className: "qresults"
  }, res.map(r => /*#__PURE__*/React.createElement("li", {
    key: r.k
  }, /*#__PURE__*/React.createElement("button", {
    onClick: () => onPick(r)
  }, /*#__PURE__*/React.createElement("span", {
    className: "qr-type"
  }, r.type), /*#__PURE__*/React.createElement("span", {
    className: "qr-t"
  }, r.t), r.extra && /*#__PURE__*/React.createElement("span", {
    className: "price"
  }, r.extra)))));
}
/* строка поиска на странице (на главной — по всему сайту, в «Ремонте» — по ремонту) */
function SiteSearchInline({
  ctx,
  scope,
  placeholder
}) {
  const [q, setQ] = useState("");
  /* поиск по всему сайту тяжёлый: при быстром наборе считаем по «отложенной» строке — ввод не подтормаживает */
  const dq = React.useDeferredValue ? React.useDeferredValue(q) : q;
  const res = useMemo(() => siteSearch(dq, ctx, {
    scope: scope,
    max: 8
  }), [dq, ctx, scope]);
  return /*#__PURE__*/React.createElement("div", {
    className: "site-search"
  }, /*#__PURE__*/React.createElement("div", {
    className: "qsearch"
  }, /*#__PURE__*/React.createElement(Icon, {
    n: "search"
  }), /*#__PURE__*/React.createElement("input", {
    type: "search",
    value: q,
    onChange: e => setQ(e.target.value),
    placeholder: placeholder,
    "aria-label": scope === "repair" ? "Поиск по ремонту" : "Поиск по сайту"
  })), res.length > 0 && /*#__PURE__*/React.createElement(SearchResults, {
    res: res,
    onPick: r => {
      setQ("");
      r.act();
    }
  }), q.trim().length >= 2 && res.length === 0 && /*#__PURE__*/React.createElement("div", {
    className: "qempty"
  }, /*#__PURE__*/React.createElement("span", {
    className: "muted"
  }, "В базе ничего не нашлось."), ctx.ai.state === "ready" && /*#__PURE__*/React.createElement("button", {
    className: "btn ai-btn sm",
    onClick: () => ctx.askAi(q, true)
  }, /*#__PURE__*/React.createElement(Icon, {
    n: "ai",
    s: 16
  }), "Спросить ИИ-механика")));
}
/* окно поиска из шапки: открывается с любой страницы, закрывается «Назад» */
function SearchSheet({
  ctx,
  onClose
}) {
  const [q, setQ] = useState("");
  const inp = useRef(null);
  useEffect(() => {
    const t = setTimeout(() => inp.current && inp.current.focus(), 40);
    const h = e => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", h);
    return () => {
      clearTimeout(t);
      window.removeEventListener("keydown", h);
    };
  }, []);
  const dq = React.useDeferredValue ? React.useDeferredValue(q) : q;
  const res = useMemo(() => siteSearch(dq, ctx, {
    max: 24
  }), [dq, ctx]);
  function pick(act) {
    act();
    onClose();
  }
  return /*#__PURE__*/React.createElement("div", {
    className: "overlay search-ov",
    onClick: e => e.target === e.currentTarget && onClose()
  }, /*#__PURE__*/React.createElement("div", {
    className: "sheet search-sheet",
    role: "dialog",
    "aria-modal": "true",
    "aria-label": "Поиск по сайту"
  }, /*#__PURE__*/React.createElement("div", {
    className: "ss-top"
  }, /*#__PURE__*/React.createElement("div", {
    className: "qsearch"
  }, /*#__PURE__*/React.createElement(Icon, {
    n: "search"
  }), /*#__PURE__*/React.createElement("input", {
    ref: inp,
    type: "search",
    value: q,
    onChange: e => setQ(e.target.value),
    placeholder: "Поломка, деталь, инструкция, мотоцикл…",
    "aria-label": "Поиск по сайту"
  })), /*#__PURE__*/React.createElement("button", {
    className: "icon-btn",
    "aria-label": "Закрыть",
    onClick: onClose
  }, /*#__PURE__*/React.createElement(Icon, {
    n: "close",
    s: 18
  }))), /*#__PURE__*/React.createElement("div", {
    className: "sheet-body"
  }, q.trim().length < 2 ? /*#__PURE__*/React.createElement("div", {
    className: "ss-quick"
  }, SEARCH_SECTIONS.map(x => /*#__PURE__*/React.createElement("button", {
    key: x[0],
    className: "chip",
    onClick: () => pick(() => ctx.go(x[3], x[4]))
  }, x[0]))) : res.length > 0 ? /*#__PURE__*/React.createElement(SearchResults, {
    res: res,
    onPick: r => pick(r.act)
  }) : /*#__PURE__*/React.createElement("div", {
    className: "qempty"
  }, /*#__PURE__*/React.createElement("span", {
    className: "muted"
  }, "В базе ничего не нашлось."), ctx.ai.state === "ready" && /*#__PURE__*/React.createElement("button", {
    className: "btn ai-btn sm",
    onClick: () => pick(() => ctx.askAi(q, true))
  }, /*#__PURE__*/React.createElement(Icon, {
    n: "ai",
    s: 16
  }), "Спросить ИИ-механика")))));
}

/* ===== Ремонт и ТО: всё про починку в одном разделе ===== */
/* пункт ТО → инструкция, как его сделать (первая, что подходит мотору) */
const TO_GUIDE = {
  cvtbelt: ["cvt"],
  rollers: ["cvt"],
  gearoil: ["cvt"],
  oil: ["oil", "oil2t-mix"],
  air: ["airfilter"],
  chain: ["chain"],
  valves: ["valves", "valves-dohc", "jp-valves-shim", "i4-valves"],
  spark: ["spark"],
  fork: ["fork-oil"],
  camchain: ["camchain"],
  coolant: ["coolant"],
  reed: ["reed"],
  pv: ["pv-clean"],
  piston: ["piston2t"]
};
function toGuide(id, eng) {
  const list = guidesFor(eng);
  return (TO_GUIDE[id] || []).map(g => list.find(x => x.id === g)).filter(Boolean)[0] || null;
}
/* проверки по шагам для узлов ходовой (у узлов мотора они записаны в AREAS) */
const CH_DIAG = {
  fork: ["suspension"],
  shock: ["suspension"],
  brakes: ["brakes"],
  wheels: ["vibration"],
  chain: ["chain"],
  electric: ["electric", "starter"],
  frame: ["vibration"]
};
function unitsFor(eng) {
  return {
    engine: enginePins(eng).map(p => p.id).filter(id => AREAS[id]).map(id => ({
      id: id,
      t: AREAS[id].t
    })),
    chassis: Object.keys(CH_AREAS).filter(id => CH_AREAS[id].kinds && (id !== "chain" || hasChain(eng))).map(id => ({
      id: id,
      t: CH_AREAS[id].t
    }))
  };
}
function SubHead({
  back,
  onBack,
  title
}) {
  return /*#__PURE__*/React.createElement("div", {
    className: "sub-head"
  }, /*#__PURE__*/React.createElement("button", {
    className: "back-btn",
    onClick: onBack
  }, /*#__PURE__*/React.createElement(Icon, {
    n: "back",
    s: 18
  }), back), title && /*#__PURE__*/React.createElement("h1", null, title));
}
/* детали: название, ссылки на магазины, цена, в корзину */
function PartRows({
  parts,
  eng,
  cart,
  addToCart,
  flash
}) {
  const ids = cart.map(c => c.id);
  return /*#__PURE__*/React.createElement("ul", {
    className: "plist"
  }, parts.map(p => /*#__PURE__*/React.createElement("li", {
    key: p.id
  }, /*#__PURE__*/React.createElement("span", null, p.name, /*#__PURE__*/React.createElement(BuyLinks, {
    q: buyQuery(p, eng)
  })), /*#__PURE__*/React.createElement("span", {
    className: "pl-r"
  }, /*#__PURE__*/React.createElement("span", {
    className: "price"
  }, rub(p.price)), /*#__PURE__*/React.createElement("button", {
    className: "mini" + (ids.indexOf(p.id) >= 0 ? " in" : ""),
    "aria-label": "В корзину",
    onClick: () => {
      addToCart(p);
      flash && flash("В корзине: " + p.name);
    }
  }, /*#__PURE__*/React.createElement(Icon, {
    n: ids.indexOf(p.id) >= 0 ? "check" : "plus",
    s: 14
  }))))));
}
function RepairPage(props) {
  const {
    rv,
    setRv
  } = props;
  const i = rv.indexOf(":"),
    kind = i > 0 ? rv.slice(0, i) : rv,
    id = i > 0 ? rv.slice(i + 1) : null;
  if (kind === "guide" && GUIDES.find(g => g.id === (GUIDE_ALIAS[id] || id))) return /*#__PURE__*/React.createElement(GuideView, _extends({}, props, {
    key: id,
    id: id,
    onBack: () => setRv("guides")
  }));
  if (kind === "unit" && (AREAS[id] || CH_AREAS[id] && CH_AREAS[id].kinds)) return /*#__PURE__*/React.createElement(UnitView, _extends({}, props, {
    key: id,
    unit: id
  }));
  if (kind === "tree" && DIAG.find(d => d.id === id)) return /*#__PURE__*/React.createElement("section", {
    className: "page"
  }, /*#__PURE__*/React.createElement(SubHead, {
    back: "Что сломалось?",
    onBack: () => setRv("find")
  }), /*#__PURE__*/React.createElement(TreeRunner, _extends({}, props, {
    key: id,
    treeId: id,
    onClose: () => setRv("find")
  })));
  if (!RV_TITLE[kind]) return /*#__PURE__*/React.createElement(RepairHub, props);
  return /*#__PURE__*/React.createElement("section", {
    className: "page"
  }, /*#__PURE__*/React.createElement(SubHead, {
    back: "Ремонт",
    onBack: () => setRv("hub"),
    title: RV_TITLE[kind]
  }), kind === "find" && /*#__PURE__*/React.createElement(SmartDiag, props), kind === "to" && /*#__PURE__*/React.createElement(Maint, props), kind === "units" && /*#__PURE__*/React.createElement(UnitsGrid, props), kind === "guides" && /*#__PURE__*/React.createElement(GuidesList, _extends({}, props, {
    setGuideOpen: g => setRv("guide:" + g)
  })), kind === "ref" && /*#__PURE__*/React.createElement(RefView, props), kind === "wiring" && /*#__PURE__*/React.createElement(WiringView, props), kind === "specs" && /*#__PURE__*/React.createElement(SpecsView, props), kind === "buy" && /*#__PURE__*/React.createElement(BuyCheckView, props), kind === "season" && /*#__PURE__*/React.createElement(SeasonView, _extends({}, props, {
    which: id
  })));
}
/* начало раздела: поиск по ремонту и четыре входа */
function RepairHub(props) {
  const {
    eng,
    setRv
  } = props;
  const popular = guidesFor(eng).filter(g => ["oil", "valves", "valves-dohc", "carb-tune", "chain", "spark", "piston2t", "efi-clean", "airfilter", "pads", "coolant", "sag"].indexOf(g.id) >= 0).slice(0, 6);
  return /*#__PURE__*/React.createElement("section", {
    className: "page"
  }, /*#__PURE__*/React.createElement(PageHero, {
    icon: "wrench",
    kicker: eng.code,
    title: /*#__PURE__*/React.createElement(React.Fragment, null, "Ремонт ", /*#__PURE__*/React.createElement("span", {
      className: "grad"
    }, "и ТО")),
    sub: "Всё про починку в одном месте: причина поломки, инструкции со схемами, ТО по пробегу и детали под твой мотор."
  }), /*#__PURE__*/React.createElement(SiteSearchInline, {
    ctx: props,
    scope: "repair",
    placeholder: "Что случилось или что нужно сделать?"
  }), RHUB_GROUPS(eng).map(gr => /*#__PURE__*/React.createElement("div", {
    key: gr[0],
    className: "rhub-group"
  }, /*#__PURE__*/React.createElement("h2", {
    className: "rhub-h"
  }, gr[0]), /*#__PURE__*/React.createElement("div", {
    className: "actions4 rhub"
  }, gr[1].map(a => /*#__PURE__*/React.createElement("button", {
    key: a[2],
    className: "act" + (a[4] || ""),
    onClick: () => a[2] === "ai" ? props.go("ai") : setRv(a[2])
  }, /*#__PURE__*/React.createElement(Icon, {
    n: a[0],
    s: 26
  }), /*#__PURE__*/React.createElement("b", null, a[1]), /*#__PURE__*/React.createElement("span", null, a[3])))))), popular.length > 0 && /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("h2", null, "Частые работы"), /*#__PURE__*/React.createElement("ul", {
    className: "guide-mini panel"
  }, popular.map(g => /*#__PURE__*/React.createElement("li", {
    key: g.id
  }, /*#__PURE__*/React.createElement("button", {
    onClick: () => setRv("guide:" + g.id)
  }, /*#__PURE__*/React.createElement(Icon, {
    n: "book",
    s: 16
  }), /*#__PURE__*/React.createElement("span", null, g.title), /*#__PURE__*/React.createElement("small", {
    className: "diff d-" + g.diff
  }, g.diff)))))), eng.issues.length > 0 && /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("h2", null, "Слабые места ", eng.code), /*#__PURE__*/React.createElement(Issues, {
    eng: eng
  })));
}
/* плитки раздела «Ремонт» по группам: [заголовок, [[иконка, название, вид, подпись, класс]]] */
function RHUB_GROUPS(eng) {
  const se = seasonNow();
  return [["Что-то не так", [["diag", "Что сломалось?", "find", "Найти причину по симптомам", " act-main"], ["ai", "Спросить ИИ", "ai", "Опиши проблему словами или фото"], ["list", eng && eng.groups.indexOf("efi") >= 0 ? "Неисправности и коды" : "Неисправности", "ref", eng && eng.groups.indexOf("efi") >= 0 ? "Причины по симптомам и коды ЭБУ" : "Причины по симптомам"]]], ["Обслуживание", [["list", "ТО по пробегу", "to", "Что и когда менять"], ["theme", se === "spring" ? "Весна: к сезону" : "Зима: консервация", "season", se === "spring" ? "Чек-лист после зимы" : "Чек-лист перед хранением"]]], ["Как сделать", [["book", "Все инструкции", "guides", (n => n + " " + plural(n, "инструкция", "инструкции", "инструкций") + " со схемами")(guidesFor(eng).length)], ["engine", "Узлы мотоцикла", "units", "Всё по узлу на одной странице"], ["bolt", "Схема электрики", "wiring", "Провода и что куда идёт"], ["tire", "Затяжка и шины", "specs", eng && isPremix(eng) ? "Моменты, давление, смесь 2T" : "Моменты затяжки, давление"], ["check", "Проверка б/у", "buy", "Перед покупкой"]]]].map(g => isEV(eng) ? [g[0], g[1].filter(t => ["units", "wiring", "buy"].indexOf(t[2]) < 0)] : g);
}
/* какой сезон сейчас: октябрь–февраль — зима, март–май — весна, лето — null */
function seasonNow(d) {
  const m = (d || new Date()).getMonth();
  return m >= 9 || m <= 1 ? "winter" : m <= 4 ? "spring" : null;
}
function seasonItems(eng, which) {
  return SEASON[which].items.filter(it => {
    const c = it[2];
    /* цепь — только у цепного привода (не ремень, не кардан, не вариатор) */
    if (it[0] === "chain") return hasChain(eng);
    if (isEV(eng) && EV_SKIP.indexOf(it[0]) >= 0) return false;
    if (!c) return true;
    if (c[0] === "!") return eng.groups.indexOf(c.slice(1)) < 0 && !(c === "!cvt" && eng.cvt);
    if (c === "cvt") return !!eng.cvt || eng.groups.indexOf("cvt") >= 0;
    if (c === "2t") return eng.stroke === "2T" && !eng.cvt;
    if (c === "4t") return eng.stroke !== "2T" && !isEV(eng);
    return eng.groups.indexOf(c) >= 0;
  });
}
function seasonStoreKey(which) {
  const d = new Date();
  const y = which === "winter" && d.getMonth() <= 5 ? d.getFullYear() - 1 : d.getFullYear();
  return "season-" + which + "-" + y;
}
function SeasonView(props) {
  const {
    eng,
    bike,
    setRv,
    which
  } = props;
  const w = which === "spring" || which === "winter" ? which : seasonNow() || "spring";
  const S = SEASON[w];
  const items = seasonItems(eng, w);
  const key = seasonStoreKey(w);
  const [done, setDone] = useState(() => load(key, {}));
  useEffect(() => setDone(load(key, {})), [key]);
  const n = items.filter(i => done[i[0]]).length;
  const gids = guidesFor(eng).map(g => g.id);
  const mainGuide = eng.cvt && w === "winter" && gids.indexOf("scooter-winter") >= 0 ? "scooter-winter" : S.guide;
  function tog(id) {
    const nd = Object.assign({}, done, {
      [id]: !done[id]
    });
    setDone(nd);
    save(key, nd);
  }
  return /*#__PURE__*/React.createElement("div", {
    className: "season"
  }, /*#__PURE__*/React.createElement("div", {
    className: "seg season-seg",
    role: "group",
    "aria-label": "Сезон"
  }, [["winter", "Зима: консервация"], ["spring", "Весна: к сезону"]].map(x => /*#__PURE__*/React.createElement("button", {
    key: x[0],
    className: w === x[0] ? "on" : "",
    onClick: () => setRv("season:" + x[0])
  }, x[1]))), /*#__PURE__*/React.createElement("div", {
    className: "panel season-card"
  }, /*#__PURE__*/React.createElement("div", {
    className: "panel-head"
  }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("h2", null, S.t), /*#__PURE__*/React.createElement("p", {
    className: "muted"
  }, S.sub, " Под ", bike.brand === "Любая модель" ? eng.code : bike.brand + " " + bike.name, ".")), /*#__PURE__*/React.createElement("span", {
    className: "season-n"
  }, n, "/", items.length)), /*#__PURE__*/React.createElement("div", {
    className: "g-progress"
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      width: n / items.length * 100 + "%"
    }
  })), /*#__PURE__*/React.createElement("ul", {
    className: "checklist season-list"
  }, items.map(it => /*#__PURE__*/React.createElement("li", {
    key: it[0],
    className: "tick-li" + (done[it[0]] ? " on" : "")
  }, /*#__PURE__*/React.createElement("span", {
    className: "tick-t"
  }, it[1]), it[3] && gids.indexOf(it[3]) >= 0 && /*#__PURE__*/React.createElement("button", {
    className: "season-how",
    onClick: () => setRv("guide:" + it[3])
  }, "Как", /*#__PURE__*/React.createElement(Icon, {
    n: "next",
    s: 14
  })), /*#__PURE__*/React.createElement(TickBtn, {
    on: !!done[it[0]],
    label: it[1],
    onClick: () => tog(it[0])
  })))), n === items.length && /*#__PURE__*/React.createElement("p", {
    className: "ok-msg"
  }, w === "winter" ? "Мотоцикл готов к зиме. Раз в месяц подзаряжай аккумулятор." : "Готов к сезону — хорошей езды!")), gids.indexOf(mainGuide) >= 0 && /*#__PURE__*/React.createElement("button", {
    className: "btn season-guide",
    onClick: () => setRv("guide:" + mainGuide)
  }, /*#__PURE__*/React.createElement(Icon, {
    n: "book",
    s: 18
  }), "Подробная инструкция со всеми шагами"));
}
function UnitsGrid({
  eng,
  setRv
}) {
  const u = unitsFor(eng);
  const grid = list => /*#__PURE__*/React.createElement("div", {
    className: "units"
  }, list.map(x => /*#__PURE__*/React.createElement("button", {
    key: x.id,
    className: "unit-tile",
    onClick: () => setRv("unit:" + x.id)
  }, /*#__PURE__*/React.createElement("b", null, x.t), /*#__PURE__*/React.createElement(Icon, {
    n: "next",
    s: 18
  }))));
  return /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("h2", null, "Двигатель ", eng.code), grid(u.engine), /*#__PURE__*/React.createElement("h2", null, "Ходовая и электрика"), grid(u.chassis));
}
/* узел целиком: что ломается, как проверить, инструкции, детали и советы — на одной странице */
function UnitView(props) {
  const {
    eng,
    unit,
    setRv,
    ai,
    askAi,
    addToCart,
    cart,
    flash
  } = props;
  const A = AREAS[unit],
    C = CH_AREAS[unit],
    U = A || C;
  const causes = CAUSES.filter(c => okFor(c, eng) && (c.area === unit || C && (C.causes || []).indexOf(c.id) >= 0));
  const issues = A ? eng.issues.filter(x => A.re.test(x.t + " " + x.fix)) : [];
  const diags = diagFor(eng).filter(d => (A ? A.diag : CH_DIAG[unit] || []).indexOf(d.id) >= 0);
  const guides = guidesFor(eng).filter(g => (U.guides || []).indexOf(g.id) >= 0 || g.area === unit);
  const parts = [];
  (U.kinds || []).forEach(k => {
    const p = partByKind(k, eng);
    if (p && parts.indexOf(p) < 0) parts.push(p);
  });
  const specs = A ? A.spec.map(s => [s[0], eng[s[1]]]).filter(s => s[1] != null && s[1] !== "—" && s[1] !== "") : [];
  function checkCause(c) {
    save("diag-preset", Object.keys(c.w).sort((a, b) => c.w[b] - c.w[a]).slice(0, 2));
    setRv("find");
  }
  return /*#__PURE__*/React.createElement("section", {
    className: "page unit-view"
  }, /*#__PURE__*/React.createElement(SubHead, {
    back: "Узлы",
    onBack: () => setRv("units"),
    title: U.t
  }), specs.length > 0 && /*#__PURE__*/React.createElement("table", {
    className: "kv unit-specs"
  }, /*#__PURE__*/React.createElement("tbody", null, specs.map((s, i) => /*#__PURE__*/React.createElement("tr", {
    key: i
  }, /*#__PURE__*/React.createElement("th", null, s[0]), /*#__PURE__*/React.createElement("td", null, s[1]))))), causes.length > 0 && /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("h2", null, "Частые поломки"), /*#__PURE__*/React.createElement("ul", {
    className: "issues"
  }, causes.map(c => /*#__PURE__*/React.createElement("li", {
    key: c.id,
    className: c.sev === "high" ? "sev-high" : "sev-med"
  }, /*#__PURE__*/React.createElement("span", {
    className: "sev"
  }, SEV[c.sev === "high" ? "high" : "med"]), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("b", null, c.t), c.fix && /*#__PURE__*/React.createElement("p", null, sub(c.fix, eng)), /*#__PURE__*/React.createElement("div", {
    className: "row-gap"
  }, /*#__PURE__*/React.createElement("button", {
    className: "btn sm",
    onClick: () => checkCause(c)
  }, "Проверить по симптомам"), c.guide && guidesFor(eng).find(g => g.id === c.guide) && /*#__PURE__*/React.createElement("button", {
    className: "btn sm",
    onClick: () => setRv("guide:" + c.guide)
  }, /*#__PURE__*/React.createElement(Icon, {
    n: "book",
    s: 15
  }), "Инструкция"))))))), issues.length > 0 && /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("h2", null, "Слабые места ", eng.code), /*#__PURE__*/React.createElement("ul", {
    className: "issues"
  }, issues.map((x, i) => /*#__PURE__*/React.createElement("li", {
    key: i,
    className: "sev-" + x.sev
  }, /*#__PURE__*/React.createElement("span", {
    className: "sev"
  }, SEV[x.sev]), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("b", null, x.t), /*#__PURE__*/React.createElement("p", null, x.fix)))))), diags.length > 0 && /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("h2", null, "Проверить по шагам"), /*#__PURE__*/React.createElement("div", {
    className: "symptoms"
  }, diags.map(d => /*#__PURE__*/React.createElement("button", {
    key: d.id,
    className: "symptom",
    onClick: () => setRv("tree:" + d.id)
  }, /*#__PURE__*/React.createElement("span", {
    className: "sy-i",
    "aria-hidden": "true"
  }, d.icon), /*#__PURE__*/React.createElement("span", null, d.title))))), guides.length > 0 && /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("h2", null, "Инструкции"), /*#__PURE__*/React.createElement("div", {
    className: "guides"
  }, guides.map(g => /*#__PURE__*/React.createElement("button", {
    key: g.id,
    className: "guide",
    onClick: () => setRv("guide:" + g.id)
  }, /*#__PURE__*/React.createElement("b", null, g.title), /*#__PURE__*/React.createElement("span", {
    className: "g-meta"
  }, /*#__PURE__*/React.createElement("span", {
    className: "diff d-" + g.diff
  }, g.diff), /*#__PURE__*/React.createElement("span", null, g.time)))))), parts.length > 0 && /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("h2", null, "Детали для ", eng.code), /*#__PURE__*/React.createElement(PartRows, {
    parts: parts,
    eng: eng,
    cart: cart,
    addToCart: addToCart,
    flash: flash
  })), C && C.tips && /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("h2", null, "Советы"), /*#__PURE__*/React.createElement("ul", {
    className: "tips"
  }, C.tips.map((t, i) => /*#__PURE__*/React.createElement("li", {
    key: i
  }, t)))), ai.state === "ready" && /*#__PURE__*/React.createElement("button", {
    className: "btn ai-btn",
    onClick: () => askAi("Расскажи про узел «" + U.t + "» на моём мотоцикле: что проверять, типовые поломки и как их предупредить.", true)
  }, /*#__PURE__*/React.createElement(Icon, {
    n: "ai",
    s: 18
  }), "Спросить ИИ-механика про этот узел"));
}

/* --- умная диагностика --- */
function scoreCauses(eng, mt, symSel, condSel) {
  const st = maintStatus(eng, mt);
  const due = id => {
    const x = st.find(s => s.id === id);
    return x && (x.state === "due" || x.state === "soon");
  };
  const inst = eng.installed || [];
  const flowMods = ["filter", "slip", "full", "cam", "pipe", "bore300", "bore-yx", "bore-cg", "swap-z190", "swap-pr300"].filter(id => inst.indexOf(id) >= 0);
  const out = [];
  CAUSES.forEach(c => {
    if (!okFor(c, eng)) return;
    let s = 0;
    const why = [];
    symSel.forEach(id => {
      if (c.w[id]) {
        s += c.w[id];
        const it = [].concat.apply([], SYMPTOMS.map(x => x.items)).find(i => i[0] === id);
        why.push(it[1]);
      }
    });
    if (s === 0) return;
    if (c.cond) condSel.forEach(id => {
      if (c.cond[id]) {
        s += c.cond[id];
        why.push((CONDITIONS.find(x => x[0] === id) || [0, ""])[1].toLowerCase());
      }
    });
    if (c.k && eng.issues.some(i => c.k.test(i.t))) {
      s += 1.5;
      why.push("известное слабое место " + eng.code);
    }
    if (c.id === "valvetight" && due("valves")) {
      s += 3;
      why.push("по пробегу пора регулировать клапаны");
    }
    if (c.id === "lowoil" && due("oil")) {
      s += 3;
      why.push("по пробегу пора менять масло");
    }
    if (c.id === "camchain" && due("camchain")) {
      s += 2;
      why.push("по пробегу пора осмотреть цепь привода клапанов (ГРМ)");
    }
    if (c.id === "airfilter" && due("air")) {
      s += 2;
      why.push("фильтр давно не обслуживали");
    }
    if (c.id === "piston2t" && due("piston")) {
      s += 3;
      why.push("по моточасам пора менять поршень");
    }
    if (c.id === "plug" && due("spark")) {
      s += 2;
      why.push("свеча старая по пробегу");
    }
    if (c.id === "lean" && flowMods.length && inst.indexOf("jets") < 0) {
      s += 3;
      why.push("стоит " + TUNING.find(t => t.id === flowMods[0]).title.toLowerCase() + " без перенастройки смеси");
    }
    if ((c.id === "lean" || c.id === "rich") && eng.jetsFromPreset) {
      s += 1;
      why.push("карбюратор меняли, жиклёры не уточнены");
    }
    if (c.id === "needcool" && flowMods.length && inst.indexOf("oilcool") < 0) {
      s += 2;
      why.push("мотор доработан, а маслорадиатора нет");
    }
    if (c.id === "advance" && (inst.indexOf("cdi") >= 0 || inst.indexOf("cdi-prog") >= 0)) {
      s += 2;
      why.push("стоит спортивный CDI");
    }
    out.push({
      c: c,
      s: s,
      why: why
    });
  });
  out.sort((a, b) => b.s - a.s);
  const top = out.slice(0, 6),
    sum = top.reduce((a, x) => a + x.s, 0);
  top.forEach(x => {
    x.pct = Math.max(4, Math.round(x.s / sum * 100));
  });
  return top;
}
function SmartDiag({
  eng,
  bike,
  cu,
  mt,
  go,
  ai,
  askAi,
  addToCart,
  cart,
  flash
}) {
  const [symSel, setSymSel] = useState(() => {
    const p = load("diag-preset", null);
    if (p) save("diag-preset", null);
    return p || [];
  });
  const [condSel, setCondSel] = useState([]);
  const [open, setOpen] = useState(0);
  const tog = (arr, set, id) => set(arr.indexOf(id) >= 0 ? arr.filter(x => x !== id) : arr.concat([id]));
  const res = symSel.length ? scoreCauses(eng, mt, symSel, condSel) : [];
  const symName = id => ([].concat.apply([], SYMPTOMS.map(x => x.items)).find(i => i[0] === id) || [0, id])[1];
  const cartIds = cart.map(c => c.id);
  return /*#__PURE__*/React.createElement("div", {
    className: "smart"
  }, /*#__PURE__*/React.createElement("p", {
    className: "muted"
  }, "\u041E\u0442\u043C\u0435\u0442\u044C \u0432\u0441\u0451, \u0447\u0442\u043E \u0437\u0430\u043C\u0435\u0447\u0430\u0435\u0448\u044C. \u0427\u0435\u043C \u0431\u043E\u043B\u044C\u0448\u0435 \u0441\u0438\u043C\u043F\u0442\u043E\u043C\u043E\u0432, \u0442\u0435\u043C \u0442\u043E\u0447\u043D\u0435\u0435. \u0423\u0447\u0438\u0442\u044B\u0432\u0430\u044E \u0442\u0432\u043E\u0439 ", eng.code, ", ", isEV(eng) ? "электро" : eng.groups.indexOf("efi") >= 0 ? "инжектор" : eng.carb, ", \u0434\u043E\u0440\u0430\u0431\u043E\u0442\u043A\u0438 \u0438 \u043F\u0440\u043E\u0431\u0435\u0433."), /*#__PURE__*/React.createElement("div", {
    className: "sym-groups"
  }, SYMPTOMS.map(g => {
    const items = g.items.filter(i => symOk(i, eng));
    if (!items.length) return null;
    return /*#__PURE__*/React.createElement("div", {
      key: g.cat,
      className: "sym-group"
    }, /*#__PURE__*/React.createElement("h3", null, g.cat), /*#__PURE__*/React.createElement("div", {
      className: "tags"
    }, items.map(i => /*#__PURE__*/React.createElement("button", {
      key: i[0],
      className: "symchip" + (symSel.indexOf(i[0]) >= 0 ? " on" : ""),
      "aria-pressed": symSel.indexOf(i[0]) >= 0,
      onClick: () => {
        tog(symSel, setSymSel, i[0]);
        setOpen(0);
      }
    }, symSel.indexOf(i[0]) >= 0 && /*#__PURE__*/React.createElement(Icon, {
      n: "check",
      s: 14
    }), i[1]))));
  })), symSel.length > 0 && /*#__PURE__*/React.createElement("div", {
    className: "cond-box"
  }, /*#__PURE__*/React.createElement("h3", null, "\u041A\u043E\u0433\u0434\u0430 \u044D\u0442\u043E \u043F\u0440\u043E\u0438\u0441\u0445\u043E\u0434\u0438\u0442?"), /*#__PURE__*/React.createElement("div", {
    className: "tags"
  }, CONDITIONS.map(c => /*#__PURE__*/React.createElement("button", {
    key: c[0],
    className: "chip" + (condSel.indexOf(c[0]) >= 0 ? " on" : ""),
    onClick: () => tog(condSel, setCondSel, c[0])
  }, c[1])))), symSel.length > 0 && /*#__PURE__*/React.createElement("div", {
    className: "results"
  }, /*#__PURE__*/React.createElement("div", {
    className: "results-head"
  }, /*#__PURE__*/React.createElement("h2", null, "\u0412\u0435\u0440\u043E\u044F\u0442\u043D\u044B\u0435 \u043F\u0440\u0438\u0447\u0438\u043D\u044B"), /*#__PURE__*/React.createElement("button", {
    className: "link",
    onClick: () => {
      setSymSel([]);
      setCondSel([]);
    }
  }, "\u0421\u0431\u0440\u043E\u0441\u0438\u0442\u044C")), res.length === 0 && /*#__PURE__*/React.createElement("p", {
    className: "muted"
  }, "Совпадений нет. Спроси ИИ-механика или пройди проверку по шагам ниже."), res.map((r, i) => {
    const c = r.c,
      isOpen = open === i;
    const parts = [];
    (c.parts || []).forEach(k => {
      const p = partByKind(k, eng);
      if (p && parts.indexOf(p) < 0) parts.push(p);
    });
    const work = c.work ? WORKS.find(w => w.name === c.work) : null;
    const cost = parts.reduce((a, p) => a + p.price, 0) + (work ? work.price : 0);
    return /*#__PURE__*/React.createElement("article", {
      key: c.id,
      className: "cause" + (isOpen ? " open" : "")
    }, /*#__PURE__*/React.createElement("button", {
      className: "cause-head",
      onClick: () => {
        if (!isOpen) bumpStat("diag");
        setOpen(isOpen ? -1 : i);
      },
      "aria-expanded": isOpen
    }, /*#__PURE__*/React.createElement("span", {
      className: "cause-rank"
    }, i + 1), /*#__PURE__*/React.createElement("span", {
      className: "cause-title"
    }, /*#__PURE__*/React.createElement("b", null, c.t), c.sev === "high" && /*#__PURE__*/React.createElement("span", {
      className: "sev-tag"
    }, "\u043D\u0435 \u043E\u0442\u043A\u043B\u0430\u0434\u044B\u0432\u0430\u0439")), /*#__PURE__*/React.createElement("span", {
      className: "cause-pct"
    }, /*#__PURE__*/React.createElement("span", {
      className: "pbar"
    }, /*#__PURE__*/React.createElement("span", {
      style: {
        width: r.pct + "%"
      }
    })), r.pct, "%")), isOpen && /*#__PURE__*/React.createElement("div", {
      className: "cause-body"
    }, /*#__PURE__*/React.createElement("p", {
      className: "why"
    }, /*#__PURE__*/React.createElement("b", null, "\u041F\u043E\u0447\u0435\u043C\u0443 \u0442\u0430\u043A \u0434\u0443\u043C\u0430\u044E:"), " ", r.why.join(", "), "."), c.check && /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("h4", null, "\u041A\u0430\u043A \u043F\u0440\u043E\u0432\u0435\u0440\u0438\u0442\u044C"), /*#__PURE__*/React.createElement("ol", null, c.check.map((x, j) => /*#__PURE__*/React.createElement("li", {
      key: j
    }, sub(x, eng))))), c.fix && /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("h4", null, "\u0427\u0442\u043E \u0434\u0435\u043B\u0430\u0442\u044C"), /*#__PURE__*/React.createElement("p", null, sub(c.fix, eng))), parts.length > 0 && /*#__PURE__*/React.createElement("ul", {
      className: "plist"
    }, parts.map(p => /*#__PURE__*/React.createElement("li", {
      key: p.id
    }, /*#__PURE__*/React.createElement("span", null, p.name, /*#__PURE__*/React.createElement(BuyLinks, {
      q: buyQuery(p, eng)
    })), /*#__PURE__*/React.createElement("span", {
      className: "pl-r"
    }, /*#__PURE__*/React.createElement("span", {
      className: "price"
    }, rub(p.price)), /*#__PURE__*/React.createElement("button", {
      className: "mini" + (cartIds.indexOf(p.id) >= 0 ? " in" : ""),
      "aria-label": "\u0412 \u043A\u043E\u0440\u0437\u0438\u043D\u0443",
      onClick: () => {
        addToCart(p);
        flash("В корзине: " + p.name);
      }
    }, cartIds.indexOf(p.id) >= 0 ? /*#__PURE__*/React.createElement(Icon, {
      n: "check",
      s: 14
    }) : /*#__PURE__*/React.createElement(Icon, {
      n: "plus",
      s: 14
    })))))), cost > 0 && /*#__PURE__*/React.createElement("p", {
      className: "cost"
    }, "\u041E\u0440\u0438\u0435\u043D\u0442\u0438\u0440 \u043F\u043E \u0434\u0435\u043D\u044C\u0433\u0430\u043C: ", /*#__PURE__*/React.createElement("b", null, rub(cost)), work ? " (детали + работа в сервисе)" : " (детали)"), /*#__PURE__*/React.createElement("div", {
      className: "row-gap"
    }, c.tree && diagFor(eng).find(d => d.id === c.tree) && /*#__PURE__*/React.createElement("button", {
      className: "btn sm primary",
      onClick: () => go("diag", c.tree)
    }, "\u041F\u0440\u043E\u0432\u0435\u0440\u0438\u0442\u044C \u043F\u043E \u0448\u0430\u0433\u0430\u043C"), c.guide && guidesFor(eng).find(g => g.id === c.guide) && /*#__PURE__*/React.createElement("button", {
      className: "btn sm",
      onClick: () => go("repair", c.guide)
    }, /*#__PURE__*/React.createElement(Icon, {
      n: "book",
      s: 15
    }), "\u0418\u043D\u0441\u0442\u0440\u0443\u043A\u0446\u0438\u044F"), ai.state === "ready" && /*#__PURE__*/React.createElement("button", {
      className: "btn sm ai-btn",
      onClick: () => askAi("Симптомы: " + symSel.map(symName).join(", ") + (condSel.length ? ". Условия: " + condSel.map(id => CONDITIONS.find(x => x[0] === id)[1]).join(", ") : "") + ". Приложение считает самой вероятной причиной: «" + c.t + "». Помоги проверить и починить.", true)
    }, /*#__PURE__*/React.createElement(Icon, {
      n: "ai",
      s: 15
    }), "\u041E\u0431\u0441\u0443\u0434\u0438\u0442\u044C \u0441 \u0418\u0418"))));
  }), null), /*#__PURE__*/React.createElement("details", {
    className: "trees"
  }, /*#__PURE__*/React.createElement("summary", null, "\u041F\u043E\u0448\u0430\u0433\u043E\u0432\u044B\u0435 \u043F\u0440\u043E\u0432\u0435\u0440\u043A\u0438 \u043F\u043E \u043E\u0434\u043D\u043E\u043C\u0443 \u0441\u0438\u043C\u043F\u0442\u043E\u043C\u0443 (", diagFor(eng).length, ")"), /*#__PURE__*/React.createElement("div", {
    className: "symptoms"
  }, diagFor(eng).map(d => /*#__PURE__*/React.createElement("button", {
    key: d.id,
    className: "symptom",
    onClick: () => go("diag", d.id)
  }, /*#__PURE__*/React.createElement("span", {
    className: "sy-i",
    "aria-hidden": "true"
  }, d.icon), /*#__PURE__*/React.createElement("span", null, d.title))))));
}

/* --- инструкции и справочник --- */
function GuidesList({
  eng,
  setGuideOpen
}) {
  const [area, setArea] = useState("all");
  const [q, setQ] = useState("");
  const [df, setDf] = useState("all");
  const list = guidesFor(eng);
  const areas = Array.from(new Set(list.map(g => g.area || "chassis")));
  const qq = q.trim().toLowerCase();
  const shown = list.filter(g => (area === "all" || (g.area || "chassis") === area) && (df === "all" || g.diff === df) && (!qq || (g.title + " " + g.steps.join(" ") + " " + g.tools.join(" ")).toLowerCase().indexOf(qq) >= 0)).sort((x, y) => qq ? (y.title.toLowerCase().indexOf(qq) >= 0) - (x.title.toLowerCase().indexOf(qq) >= 0) : 0);
  return /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("p", {
    className: "muted"
  }, "\u041F\u043E\u0434\u0441\u0442\u0440\u043E\u0435\u043D\u044B \u043F\u043E\u0434 ", eng.code, ": \u0437\u0430\u0437\u043E\u0440\u044B, \u0441\u0432\u0435\u0447\u0430 \u0438 \u043E\u0431\u044A\u0451\u043C\u044B \u043C\u0430\u0441\u043B\u0430 \u043F\u043E\u0434\u0441\u0442\u0430\u0432\u043B\u0435\u043D\u044B \u0438\u0437 \xAB\u041C\u043E\u0439 \u043C\u043E\u0442\u043E\u0446\u0438\u043A\u043B\xBB."), /*#__PURE__*/React.createElement("div", {
    className: "qsearch grow"
  }, /*#__PURE__*/React.createElement(Icon, {
    n: "search"
  }), /*#__PURE__*/React.createElement("input", {
    type: "search",
    value: q,
    onChange: e => setQ(e.target.value),
    placeholder: "\u041D\u0430\u0439\u0442\u0438: \u043A\u0430\u0440\u0431\u044E\u0440\u0430\u0442\u043E\u0440, \u043A\u043B\u0430\u043F\u0430\u043D\u044B, \u0437\u0432\u0435\u0437\u0434\u0430, \u0444\u0430\u0440\u0430\u2026",
    "aria-label": "\u041F\u043E\u0438\u0441\u043A \u0438\u043D\u0441\u0442\u0440\u0443\u043A\u0446\u0438\u0439"
  })), /*#__PURE__*/React.createElement("div", {
    className: "seg wrap guide-diff",
    role: "group",
    "aria-label": "\u0421\u043B\u043E\u0436\u043D\u043E\u0441\u0442\u044C"
  }, [["all", "Любая сложность"], ["просто", "Просто"], ["средне", "Средне"], ["сложно", "Сложно"]].map(x => /*#__PURE__*/React.createElement("button", {
    key: x[0],
    className: df === x[0] ? "on" : "",
    onClick: () => setDf(x[0])
  }, x[1]))), /*#__PURE__*/React.createElement("div", {
    className: "tags scroll"
  }, /*#__PURE__*/React.createElement("button", {
    className: "chip" + (area === "all" ? " on" : ""),
    onClick: () => setArea("all")
  }, "\u0412\u0441\u0435 (", list.length, ")"), areas.map(a => /*#__PURE__*/React.createElement("button", {
    key: a,
    className: "chip" + (area === a ? " on" : ""),
    onClick: () => setArea(a)
  }, a === "chassis" ? "Ходовая и прочее" : AREAS[a].t))), shown.length === 0 && /*#__PURE__*/React.createElement("p", {
    className: "muted"
  }, "\u041D\u0438\u0447\u0435\u0433\u043E \u043D\u0435 \u043D\u0430\u0448\u043B\u043E\u0441\u044C. \u041F\u043E\u043F\u0440\u043E\u0431\u0443\u0439 \u0434\u0440\u0443\u0433\u043E\u0435 \u0441\u043B\u043E\u0432\u043E \u0438\u043B\u0438 \u0441\u043F\u0440\u043E\u0441\u0438 \u0418\u0418-\u043C\u0435\u0445\u0430\u043D\u0438\u043A\u0430."), /*#__PURE__*/React.createElement("div", {
    className: "guides"
  }, shown.map(g => /*#__PURE__*/React.createElement("button", {
    key: g.id,
    className: "guide",
    onClick: () => setGuideOpen(g.id)
  }, /*#__PURE__*/React.createElement("span", {
    className: "g-area"
  }, g.area ? AREAS[g.area].t : "Ходовая и прочее"), /*#__PURE__*/React.createElement("b", null, g.title), /*#__PURE__*/React.createElement("span", {
    className: "g-meta"
  }, /*#__PURE__*/React.createElement("span", {
    className: "diff d-" + g.diff
  }, g.diff), /*#__PURE__*/React.createElement("span", null, g.time), /*#__PURE__*/React.createElement("span", null, g.steps.length, " ", plural(g.steps.length, "шаг", "шага", "шагов")), g.fig && /*#__PURE__*/React.createElement("span", {
    className: "g-fig"
  }, "\u0441\u0445\u0435\u043C\u0430"))))));
}
/* отдельная кнопка-галочка справа от пункта: отмечает только она, текст не нажимается */
function TickBtn({
  on,
  label,
  onClick
}) {
  return /*#__PURE__*/React.createElement("button", {
    type: "button",
    className: "tick-btn" + (on ? " on" : ""),
    "aria-pressed": on,
    "aria-label": label,
    title: on ? "Снять отметку" : "Отметить",
    onClick: onClick
  }, /*#__PURE__*/React.createElement(Icon, {
    n: "check",
    s: 20
  }));
}
/* время из текста шага: «подожди 10 минут», «5–10 мин», «30 сек» — для кнопки таймера; секунды или 0 */
function stepTimerSec(t) {
  const m = String(t || "").match(/(\d+(?:[.,]\d+)?)(?:\s*[–-]\s*(\d+(?:[.,]\d+)?))?\s*(секунд[аыу]?|сек|минут[аыу]?|мин|час(?:а|ов)?|ч)(?![а-яё])/i);
  if (!m) return 0;
  const v = parseFloat((m[2] || m[1]).replace(",", ".")),
    u = m[3].toLowerCase();
  const sec = u.indexOf("сек") === 0 ? v : u.indexOf("мин") === 0 ? v * 60 : v * 3600;
  return sec >= 10 && sec <= 3 * 3600 ? Math.round(sec) : 0;
}
const fmtSec = s => (s >= 3600 ? Math.floor(s / 3600) + ":" + String(Math.floor(s % 3600 / 60)).padStart(2, "0") : Math.floor(s / 60)) + ":" + String(s % 60).padStart(2, "0");
/* озвучка шага: русский голос телефона (speechSynthesis), без сети */
function sayRu(text) {
  try {
    const ss = window.speechSynthesis;
    if (!ss) return;
    ss.cancel();
    const u = new SpeechSynthesisUtterance(String(text || "").replace(/[«»"]/g, "").replace(/\s*·\s*/g, ", "));
    u.lang = "ru-RU";
    const v = (ss.getVoices() || []).find(x => /^ru/i.test(x.lang));
    if (v) u.voice = v;
    u.rate = 0.95;
    ss.speak(u);
  } catch (e) {}
}
function beep() {
  try {
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) return;
    const c = new C();
    [0, 0.35, 0.7].forEach(t => {
      const o = c.createOscillator(),
        g = c.createGain();
      o.frequency.value = 880;
      g.gain.setValueAtTime(0.25, c.currentTime + t);
      g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + t + 0.28);
      o.connect(g).connect(c.destination);
      o.start(c.currentTime + t);
      o.stop(c.currentTime + t + 0.3);
    });
    setTimeout(() => c.close(), 1500);
  } catch (e) {}
}
/* пошаговый режим (гараж): один шаг на экран, крупно, экран не гаснет; шаг можно прочитать вслух (руки в масле),
   листать свайпом, а если в шаге есть время («подожди 10 минут») — запустить таймер */
function GarageMode({
  guide,
  eng,
  i,
  setI,
  done,
  mark
}) {
  const n = guide.steps.length;
  const close = () => setI(-1);
  const text = sub(guide.steps[i], eng);
  const canSay = typeof window !== "undefined" && !!window.speechSynthesis;
  const [voice, setVoice] = useState(() => canSay && !!load("gmVoice", false));
  const [tm, setTm] = useState(null); // { end, total, step } — таймер идёт, даже если листаешь шаги
  const [, tick] = useState(0);
  const touch = useRef(null);
  const tSec = stepTimerSec(text);
  useEffect(() => {
    let lock = null,
      alive = true;
    const req = () => {
      if (!alive || document.visibilityState !== "visible" || !navigator.wakeLock) return;
      navigator.wakeLock.request("screen").then(l => {
        if (alive) lock = l;
        else l.release();
      }).catch(() => {});
    };
    req();
    document.addEventListener("visibilitychange", req);
    const key = e => {
      if (e.key === "Escape") close();
      else if (e.key === "ArrowRight") setI(Math.min(n - 1, i + 1));
      else if (e.key === "ArrowLeft") setI(Math.max(0, i - 1));
    };
    window.addEventListener("keydown", key);
    document.body.classList.add("gm-open");
    return () => {
      alive = false;
      document.removeEventListener("visibilitychange", req);
      window.removeEventListener("keydown", key);
      document.body.classList.remove("gm-open");
      if (lock) lock.release().catch(() => {});
    };
  }, [i]);
  /* вслух: каждый новый шаг читается сам, пока включено */
  useEffect(() => {
    if (voice) sayRu("Шаг " + (i + 1) + ". " + text);
  }, [i, voice]);
  useEffect(() => () => {
    try {
      window.speechSynthesis && window.speechSynthesis.cancel();
    } catch (e) {}
  }, []);
  useEffect(() => {
    if (!tm) return;
    const id = setInterval(() => {
      if (Date.now() >= tm.end) {
        clearInterval(id);
        setTm(null);
        beep();
        try {
          navigator.vibrate && navigator.vibrate([400, 200, 400, 200, 400]);
        } catch (e) {}
        sayRu("Время вышло. Шаг " + (tm.step + 1) + ".");
      } else tick(x => x + 1);
    }, 500);
    return () => clearInterval(id);
  }, [tm]);
  const last = i === n - 1;
  const next = () => {
    if (!done[i]) mark(i, true);
    if (last) close();
    else setI(i + 1);
  };
  const toggleVoice = () => {
    const v = !voice;
    setVoice(v);
    save("gmVoice", v);
    if (!v) try {
      window.speechSynthesis.cancel();
    } catch (e) {}
  };
  const left = tm ? Math.max(0, Math.ceil((tm.end - Date.now()) / 1000)) : 0;
  return /*#__PURE__*/React.createElement("div", {
    className: "gmode",
    role: "dialog",
    "aria-modal": "true",
    "aria-label": guide.title
  }, /*#__PURE__*/React.createElement("div", {
    className: "gm-top"
  }, /*#__PURE__*/React.createElement("span", {
    className: "gm-title"
  }, guide.title), canSay && /*#__PURE__*/React.createElement("button", {
    className: "icon-btn gm-voice" + (voice ? " on" : ""),
    "aria-pressed": voice,
    "aria-label": voice ? "Не читать вслух" : "Читать шаги вслух",
    title: voice ? "Не читать вслух" : "Читать шаги вслух",
    onClick: toggleVoice
  }, /*#__PURE__*/React.createElement(Icon, {
    n: voice ? "sound" : "mute",
    s: 22
  })), /*#__PURE__*/React.createElement("button", {
    className: "icon-btn",
    "aria-label": "Закрыть",
    onClick: close
  }, /*#__PURE__*/React.createElement(Icon, {
    n: "close",
    s: 22
  }))), /*#__PURE__*/React.createElement("div", {
    className: "gm-dots"
  }, guide.steps.map((_, j) => /*#__PURE__*/React.createElement("button", {
    key: j,
    className: (j === i ? "cur " : "") + (done[j] ? "ok" : ""),
    "aria-label": "Шаг " + (j + 1),
    onClick: () => setI(j)
  }))), /*#__PURE__*/React.createElement("div", {
    className: "gm-body",
    key: i,
    onTouchStart: e => {
      const t = e.touches[0];
      touch.current = [t.clientX, t.clientY];
    },
    onTouchEnd: e => {
      const s0 = touch.current,
        t = e.changedTouches[0];
      touch.current = null;
      if (!s0) return;
      const dx = t.clientX - s0[0],
        dy = t.clientY - s0[1];
      if (Math.abs(dx) < 70 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
      if (dx < 0) next();else if (i > 0) setI(i - 1);
    }
  }, /*#__PURE__*/React.createElement("span", {
    className: "gm-num"
  }, "Шаг ", i + 1, " из ", n, done[i] && /*#__PURE__*/React.createElement("i", null, " · сделано")), /*#__PURE__*/React.createElement("p", null, text), (tSec > 0 || tm) && /*#__PURE__*/React.createElement("div", {
    className: "gm-timer" + (tm ? " run" : "")
  }, tm ? /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("b", null, fmtSec(left)), /*#__PURE__*/React.createElement("span", null, "таймер шага ", tm.step + 1), /*#__PURE__*/React.createElement("button", {
    type: "button",
    className: "btn sm",
    onClick: () => setTm(null)
  }, "Стоп")) : /*#__PURE__*/React.createElement("button", {
    type: "button",
    className: "btn gm-tbtn",
    onClick: () => setTm({
      end: Date.now() + tSec * 1000,
      total: tSec,
      step: i
    })
  }, "⏱ Таймер ", fmtSec(tSec)))), /*#__PURE__*/React.createElement("div", {
    className: "gm-nav"
  }, /*#__PURE__*/React.createElement("button", {
    className: "btn gm-prev",
    disabled: i === 0,
    onClick: () => setI(i - 1)
  }, /*#__PURE__*/React.createElement(Icon, {
    n: "back",
    s: 20
  }), "Назад"), /*#__PURE__*/React.createElement("button", {
    className: "btn primary gm-next",
    onClick: next
  }, last ? "Готово" : "Сделано, дальше", /*#__PURE__*/React.createElement(Icon, {
    n: last ? "check" : "next",
    s: 20
  }))), /*#__PURE__*/React.createElement("p", {
    className: "gm-hint"
  }, navigator.wakeLock ? "Экран не погаснет. " : "", "Листай шаги свайпом", canSay ? "; 🔊 — читать вслух, если руки в масле." : "."));
}
function GuideView({
  eng,
  bike,
  id,
  onBack,
  ai,
  askAi,
  addToCart,
  cart,
  flash,
  sel
}) {
  const guide = GUIDES.find(g => g.id === (GUIDE_ALIAS[id] || id));
  const [done, setDone] = useState({});
  const [focus, setFocus] = useState(-1);
  const mark = (i, v) => {
    const nd = Object.assign({}, done, {
      [i]: v
    });
    if (guide.steps.every((_, j) => nd[j]) && !guide.steps.every((_, j) => done[j])) bumpStat("guides");
    setDone(nd);
  };
  const cartIds = cart.map(c => c.id);
  const parts = [];
  guide.parts.forEach(k => {
    const p = partByKind(k, eng);
    if (p && parts.indexOf(p) < 0) parts.push(p);
  });
  const doneN = guide.steps.filter((_, i) => done[i]).length;
  return /*#__PURE__*/React.createElement("section", {
    className: "page"
  }, /*#__PURE__*/React.createElement(SubHead, {
    back: "Все инструкции",
    onBack: onBack,
    title: guide.title
  }), /*#__PURE__*/React.createElement("div", {
    className: "g-meta big"
  }, /*#__PURE__*/React.createElement("span", {
    className: "diff d-" + guide.diff
  }, guide.diff), /*#__PURE__*/React.createElement("span", null, guide.time), /*#__PURE__*/React.createElement("span", null, "\u043F\u043E\u0434 ", eng.code), /*#__PURE__*/React.createElement("button", {
    className: "g-share",
    onClick: () => shareGuide(guide, bike, sel ? sel.vi : 0, flash || (() => {}))
  }, /*#__PURE__*/React.createElement(Icon, {
    n: "send",
    s: 14
  }), "Поделиться")), /*#__PURE__*/React.createElement("div", {
    className: "g-progress"
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      width: doneN / guide.steps.length * 100 + "%"
    }
  })), /*#__PURE__*/React.createElement("button", {
    type: "button",
    className: "btn primary g-start",
    onClick: () => {
      const f = guide.steps.findIndex((_, i) => !done[i]);
      setFocus(f < 0 ? 0 : f);
    }
  }, /*#__PURE__*/React.createElement(Icon, {
    n: "play",
    s: 22
  }), /*#__PURE__*/React.createElement("span", null, /*#__PURE__*/React.createElement("b", null, doneN > 0 && doneN < guide.steps.length ? "Продолжить с шага " + (guide.steps.findIndex((_, i) => !done[i]) + 1) : "Начать пошагово"), /*#__PURE__*/React.createElement("small", null, "Крупно, экран не гаснет", guide.steps.some(t => stepTimerSec(sub(t, eng)) > 0) ? ", таймер" : "", typeof window !== "undefined" && window.speechSynthesis ? ", читает вслух" : ""))), guide.fig && /*#__PURE__*/React.createElement(GuideFig, {
    id: guide.fig,
    eng: eng
  }), /*#__PURE__*/React.createElement("div", {
    className: "g-video"
  }, /*#__PURE__*/React.createElement("b", null, "\u0412\u0438\u0434\u0435\u043E \u043F\u043E \u0442\u0435\u043C\u0435"), /*#__PURE__*/React.createElement(VideoLinks, {
    q: videoQuery(guide.title, eng, bike, guide.area)
  })), guide.tools.length > 0 && /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("h2", null, "\u0418\u043D\u0441\u0442\u0440\u0443\u043C\u0435\u043D\u0442"), /*#__PURE__*/React.createElement("div", {
    className: "tags"
  }, guide.tools.map(t => /*#__PURE__*/React.createElement("span", {
    key: t,
    className: "chip static"
  }, t)))), /*#__PURE__*/React.createElement("div", {
    className: "g-steps-head"
  }, /*#__PURE__*/React.createElement("h2", null, "\u0428\u0430\u0433\u0438 ", /*#__PURE__*/React.createElement("small", {
    className: "muted"
  }, doneN, " \u0438\u0437 ", guide.steps.length)), /*#__PURE__*/React.createElement("button", {
    className: "btn g-focus-btn",
    onClick: () => {
      const f = guide.steps.findIndex((_, i) => !done[i]);
      setFocus(f < 0 ? 0 : f);
    }
  }, /*#__PURE__*/React.createElement(Icon, {
    n: "play",
    s: 16
  }), "\u041F\u043E\u0448\u0430\u0433\u043E\u0432\u043E \u043A\u0440\u0443\u043F\u043D\u043E")), focus >= 0 && /*#__PURE__*/React.createElement(GarageMode, {
    guide: guide,
    eng: eng,
    i: focus,
    setI: setFocus,
    done: done,
    mark: mark
  }), /*#__PURE__*/React.createElement("ol", {
    className: "g-steps"
  }, guide.steps.map((st, i) => /*#__PURE__*/React.createElement("li", {
    key: i,
    className: "has-tick" + (done[i] ? " done" : "")
  }, /*#__PURE__*/React.createElement("span", {
    className: "g-check"
  }, i + 1), /*#__PURE__*/React.createElement("p", null, sub(st, eng)), /*#__PURE__*/React.createElement(TickBtn, {
    on: !!done[i],
    label: "Шаг " + (i + 1) + " сделан",
    onClick: () => mark(i, !done[i])
  })))), doneN === guide.steps.length && /*#__PURE__*/React.createElement("p", {
    className: "ok-msg"
  }, "Готово! Все шаги выполнены. Через 20–50 км проверь затяжку и нет ли подтёков."), parts.length > 0 && /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("h2", null, "\u0414\u0435\u0442\u0430\u043B\u0438 \u0438 \u0440\u0430\u0441\u0445\u043E\u0434\u043D\u0438\u043A\u0438"), /*#__PURE__*/React.createElement("ul", {
    className: "plist"
  }, parts.map(p => /*#__PURE__*/React.createElement("li", {
    key: p.id
  }, /*#__PURE__*/React.createElement("span", null, p.name, /*#__PURE__*/React.createElement(BuyLinks, {
      q: buyQuery(p, eng)
    })), /*#__PURE__*/React.createElement("span", {
    className: "pl-r"
  }, /*#__PURE__*/React.createElement("span", {
    className: "price"
  }, rub(p.price)), /*#__PURE__*/React.createElement("button", {
    className: "mini" + (cartIds.indexOf(p.id) >= 0 ? " in" : ""),
    "aria-label": "\u0412 \u043A\u043E\u0440\u0437\u0438\u043D\u0443",
    onClick: () => {
      addToCart(p);
      flash("В корзине: " + p.name);
    }
  }, cartIds.indexOf(p.id) >= 0 ? /*#__PURE__*/React.createElement(Icon, {
    n: "check",
    s: 14
  }) : /*#__PURE__*/React.createElement(Icon, {
    n: "plus",
    s: 14
  }))))))), ai.state === "ready" && /*#__PURE__*/React.createElement("button", {
    className: "btn ai-btn",
    onClick: () => askAi("Я делаю работу «" + guide.title + "» на своём моторе. Подскажи нюансы именно для него и на чём обычно ошибаются.", true)
  }, /*#__PURE__*/React.createElement(Icon, {
    n: "ai",
    s: 18
  }), "\u0421\u043F\u0440\u043E\u0441\u0438\u0442\u044C \u0418\u0418-\u043C\u0435\u0445\u0430\u043D\u0438\u043A\u0430 \u043F\u043E \u044D\u0442\u043E\u0439 \u0440\u0430\u0431\u043E\u0442\u0435"));
}
function RefView({
  eng,
  go,
  ai,
  askAi
}) {
  const [sec, setSec] = useState("faults");
  const [q, setQ] = useState("");
  const qq = q.trim().toLowerCase();
  const faults = faultsFor(eng).filter(f => !qq || (f.s + " " + f.c.join(" ")).toLowerCase().indexOf(qq) >= 0);
  const codes = OBD.filter(c => !qq || c.join(" ").toLowerCase().indexOf(qq) >= 0);
  return /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("div", {
    className: "seg wrap",
    role: "group",
    "aria-label": "\u0420\u0430\u0437\u0434\u0435\u043B \u0441\u043F\u0440\u0430\u0432\u043E\u0447\u043D\u0438\u043A\u0430"
  }, [["faults", "Неисправности"], ["codes", "Коды ошибок"]].map(s => /*#__PURE__*/React.createElement("button", {
    key: s[0],
    className: sec === s[0] ? "on" : "",
    onClick: () => {
      setSec(s[0]);
      setQ("");
    }
  }, s[1]))), sec !== "tables" && /*#__PURE__*/React.createElement("div", {
    className: "qsearch grow"
  }, /*#__PURE__*/React.createElement(Icon, {
    n: "search"
  }), /*#__PURE__*/React.createElement("input", {
    type: "search",
    value: q,
    onChange: e => setQ(e.target.value),
    placeholder: sec === "faults" ? "Симптом или причина" : "Код или датчик",
    "aria-label": "\u041F\u043E\u0438\u0441\u043A"
  })), sec === "faults" && /*#__PURE__*/React.createElement("ul", {
    className: "faults"
  }, faults.map((f, i) => /*#__PURE__*/React.createElement("li", {
    key: i
  }, /*#__PURE__*/React.createElement("b", null, f.s), /*#__PURE__*/React.createElement("ol", null, f.c.map((c, j) => /*#__PURE__*/React.createElement("li", {
    key: j
  }, c))), ai.state === "ready" && /*#__PURE__*/React.createElement("button", {
    className: "btn sm ai-btn",
    onClick: () => askAi("Симптом: " + f.s + ". Помоги найти причину на моём мотоцикле.", true)
  }, /*#__PURE__*/React.createElement(Icon, {
    n: "ai",
    s: 15
  }), "\u0421\u043F\u0440\u043E\u0441\u0438\u0442\u044C \u0418\u0418"))), faults.length === 0 && /*#__PURE__*/React.createElement("li", {
    className: "empty"
  }, "\u041D\u0438\u0447\u0435\u0433\u043E \u043D\u0435 \u043D\u0430\u0448\u043B\u043E\u0441\u044C.")), sec === "codes" && /*#__PURE__*/React.createElement(React.Fragment, null, eng.groups.indexOf("efi") < 0 && /*#__PURE__*/React.createElement("div", {
    className: "callout info"
  }, "\u0423 \u0442\u0435\u0431\u044F \u043A\u0430\u0440\u0431\u044E\u0440\u0430\u0442\u043E\u0440 \u2014 \u043A\u043E\u0434\u044B \u043E\u0448\u0438\u0431\u043E\u043A \u043D\u0435 \u043D\u0443\u0436\u043D\u044B. \u0422\u0430\u0431\u043B\u0438\u0446\u0430 \u043F\u0440\u0438\u0433\u043E\u0434\u0438\u0442\u0441\u044F \u0434\u043B\u044F \u0438\u043D\u0436\u0435\u043A\u0442\u043E\u0440\u043D\u044B\u0445 \u043C\u043E\u0442\u043E\u0440\u043E\u0432."), /*#__PURE__*/React.createElement("div", {
    className: "table-wrap"
  }, /*#__PURE__*/React.createElement("table", {
    className: "codes"
  }, /*#__PURE__*/React.createElement("thead", null, /*#__PURE__*/React.createElement("tr", null, /*#__PURE__*/React.createElement("th", null, "\u041A\u043E\u0434"), /*#__PURE__*/React.createElement("th", null, "\u0427\u0442\u043E \u0437\u043D\u0430\u0447\u0438\u0442"), /*#__PURE__*/React.createElement("th", null, "\u0427\u0442\u043E \u043F\u0440\u043E\u0432\u0435\u0440\u0438\u0442\u044C"))), /*#__PURE__*/React.createElement("tbody", null, codes.map(c => /*#__PURE__*/React.createElement("tr", {
    key: c[0]
  }, /*#__PURE__*/React.createElement("td", {
    className: "code"
  }, c[0]), /*#__PURE__*/React.createElement("td", null, c[1]), /*#__PURE__*/React.createElement("td", null, c[2])))))), null), sec === "tables" && /*#__PURE__*/React.createElement("div", {
    className: "refs"
  }, /*#__PURE__*/React.createElement("div", {
    className: "adj-block"
  }, /*#__PURE__*/React.createElement("h3", null, "\u041C\u043E\u043C\u0435\u043D\u0442\u044B \u0437\u0430\u0442\u044F\u0436\u043A\u0438 (\u0442\u0438\u043F\u043E\u0432\u044B\u0435)"), /*#__PURE__*/React.createElement("table", null, /*#__PURE__*/React.createElement("tbody", null, REF.torque.map(r => /*#__PURE__*/React.createElement("tr", {
    key: r[0]
  }, /*#__PURE__*/React.createElement("th", null, r[0]), /*#__PURE__*/React.createElement("td", null, r[1])))))), /*#__PURE__*/React.createElement("div", {
    className: "adj-block"
  }, /*#__PURE__*/React.createElement("h3", null, "\u0414\u0430\u0432\u043B\u0435\u043D\u0438\u0435 \u0432 \u0448\u0438\u043D\u0430\u0445"), /*#__PURE__*/React.createElement("table", null, /*#__PURE__*/React.createElement("tbody", null, REF.tires.map(r => /*#__PURE__*/React.createElement("tr", {
    key: r[0]
  }, /*#__PURE__*/React.createElement("th", null, r[0]), /*#__PURE__*/React.createElement("td", null, r[1])))))), /*#__PURE__*/React.createElement("div", {
    className: "adj-block"
  }, /*#__PURE__*/React.createElement("h3", null, "\u0426\u0432\u0435\u0442 \u0441\u0432\u0435\u0447\u0438"), /*#__PURE__*/React.createElement("table", null, /*#__PURE__*/React.createElement("tbody", null, REF.plug.map(r => /*#__PURE__*/React.createElement("tr", {
    key: r[0]
  }, /*#__PURE__*/React.createElement("th", null, r[0]), /*#__PURE__*/React.createElement("td", null, r[1])))))), /*#__PURE__*/React.createElement("div", {
    className: "adj-block"
  }, /*#__PURE__*/React.createElement("h3", null, "\u0416\u0438\u0434\u043A\u043E\u0441\u0442\u0438"), /*#__PURE__*/React.createElement("table", null, /*#__PURE__*/React.createElement("tbody", null, REF.fluids.map(r => /*#__PURE__*/React.createElement("tr", {
    key: r[0]
  }, /*#__PURE__*/React.createElement("th", null, r[0]), /*#__PURE__*/React.createElement("td", null, r[1]))))))));
}

/* ===== Схема электрики под тип мотора: узлы кликаются, рядом — что мерить и какие нормы ===== */
function wireVal(s, eng) {
  return String(s).replace(/\{(\w+)\}/g, (_, k) => eng[k] || "по мануалу");
}
function WiringView({
  eng,
  go
}) {
  const type = wiringType(eng);
  const W = WIRING[type];
  const [sel, setSel] = useState(null);
  const [big, setBig] = useState(false);
  const NW = 104,
    NH = 52,
    X = c => 16 + c * 126,
    Y = r => 22 + r * 92;
  const rows = Math.max.apply(null, W.nodes.map(n => n[2])) + 1;
  const byId = {};
  W.nodes.forEach(n => byId[n[0]] = n);
  const node = sel ? byId[sel] : null;
  const used = W.wires.map(w => w[2]).filter((c, i, a) => a.indexOf(c) === i);
  /* провода идут по промежуткам между блоками: вниз/вверх в «коридор», вбок до столбца, к блоку сбоку */
  const laneR = c => X(c) + NW + 11,
    laneL = c => X(c) - 11,
    rowGap = (r, down) => down ? Y(r) + NH + 20 : Y(r) - 20;
  const path = (w, i) => {
    const A = byId[w[0]],
      B = byId[w[1]],
      o = (i % 5 - 2) * 3;
    const ax = X(A[1]) + NW / 2,
      ay = Y(A[2]) + NH / 2,
      by = Y(B[2]) + NH / 2 + o / 2;
    if (A[2] === B[2] && Math.abs(A[1] - B[1]) === 1) {
      const l = A[1] < B[1];
      return "M" + (l ? X(A[1]) + NW : X(A[1])) + " " + (ay + o) + "H" + (l ? X(B[1]) : X(B[1]) + NW);
    }
    const down = B[2] >= A[2],
      gy = rowGap(A[2], down) + o;
    const toLeft = B[1] > A[1],
      lx = (toLeft ? laneL(B[1]) : laneR(B[1])) + o,
      ex = toLeft ? X(B[1]) : X(B[1]) + NW;
    return "M" + (ax + o) + " " + (down ? Y(A[2]) + NH : Y(A[2])) + "V" + gy + "H" + lx + "V" + by + "H" + ex;
  };
  return /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("div", {
    className: "wr-head"
  }, /*#__PURE__*/React.createElement("b", null, W.t), /*#__PURE__*/React.createElement("p", null, W.d)), /*#__PURE__*/React.createElement("button", {
    className: "btn sm wr-zoom",
    onClick: () => setBig(!big)
  }, /*#__PURE__*/React.createElement(Icon, {
    n: big ? "close" : "search",
    s: 15
  }), big ? "Уменьшить схему" : "Увеличить схему"), /*#__PURE__*/React.createElement("div", {
    className: "wr-wrap" + (big ? " big" : "")
  }, /*#__PURE__*/React.createElement("svg", {
    className: "wr-svg",
    viewBox: "0 0 390 " + (Y(rows - 1) + NH + 34),
    role: "img",
    "aria-label": "Схема электрики: " + W.t
  }, W.wires.map((w, i) => {
    const c = WIRE[w[2]],
      on0 = !sel || w[0] === sel || w[1] === sel;
      on = !sel || w[0] === sel || w[1] === sel;
    return /*#__PURE__*/React.createElement("g", {
      key: i,
      className: "wr-wire" + (on ? "" : " dim")
    }, /*#__PURE__*/React.createElement("path", {
      d: path(w, i),
      stroke: "#0E1013",
      strokeWidth: w[2] === "hv" ? 9 : 7,
      fill: "none"
    }), /*#__PURE__*/React.createElement("path", {
      d: path(w, i),
      stroke: c[0],
      strokeWidth: w[2] === "hv" ? 6 : 4,
      fill: "none"
    }), c[3] && /*#__PURE__*/React.createElement("path", {
      d: path(w, i),
      stroke: c[3],
      strokeWidth: 4,
      strokeDasharray: "5 7",
      fill: "none"
    }));
  }), W.nodes.map(n => /*#__PURE__*/React.createElement("g", {
    key: n[0],
    className: "wr-node" + (sel === n[0] ? " on" : ""),
    transform: "translate(" + X(n[1]) + " " + Y(n[2]) + ")",
    role: "button",
    tabIndex: "0",
    "aria-label": n[3],
    onClick: () => setSel(sel === n[0] ? null : n[0]),
    onKeyDown: e => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        setSel(sel === n[0] ? null : n[0]);
      }
    }
  }, /*#__PURE__*/React.createElement("rect", {
    width: NW,
    height: NH,
    rx: 10
  }), /*#__PURE__*/React.createElement("foreignObject", {
    x: 4,
    y: 3,
    width: NW - 8,
    height: NH - 6
  }, /*#__PURE__*/React.createElement("div", {
    className: "wr-lbl"
  }, n[3])))))), /*#__PURE__*/React.createElement("p", {
    className: "muted small wr-tip"
  }, "Нажми на узел — покажу, что он делает и что мерить мультиметром."), node && /*#__PURE__*/React.createElement("div", {
    className: "wr-info panel",
    "aria-live": "polite"
  }, /*#__PURE__*/React.createElement("h3", null, node[3]), /*#__PURE__*/React.createElement("p", null, node[4]), /*#__PURE__*/React.createElement("table", null, /*#__PURE__*/React.createElement("tbody", null, node[5].map((r, i) => /*#__PURE__*/React.createElement("tr", {
    key: i
  }, /*#__PURE__*/React.createElement("th", null, r[0]), /*#__PURE__*/React.createElement("td", null, wireVal(r[1], eng))))))), /*#__PURE__*/React.createElement("h2", null, "Цвета проводов"), /*#__PURE__*/React.createElement("ul", {
    className: "wr-legend"
  }, used.map(k => /*#__PURE__*/React.createElement("li", {
    key: k
  }, /*#__PURE__*/React.createElement("i", {
    style: {
      background: WIRE[k][3] ? "repeating-linear-gradient(90deg," + WIRE[k][0] + " 0 6px," + WIRE[k][3] + " 6px 10px)" : WIRE[k][0]
    }
  }), /*#__PURE__*/React.createElement("b", null, WIRE[k][1]), /*#__PURE__*/React.createElement("span", null, WIRE[k][2])))), /*#__PURE__*/React.createElement("div", {
    className: "callout info"
  }, eng.jp ? "Цвета проводов у японских и европейских моделей свои — сверяй со схемой из сервис-мануала." : "Цвета — самые частые у китайских мотоциклов. У твоего могут отличаться: сверяй по фишкам и прозванивай."), /*#__PURE__*/React.createElement("div", {
    className: "g-video"
  }, /*#__PURE__*/React.createElement("b", null, "Видео"), /*#__PURE__*/React.createElement(VideoLinks, {
    q: "схема электрики проверка мультиметром " + eng.code
  })), /*#__PURE__*/React.createElement("div", {
    className: "row-gap wr-guides"
  }, [["coil-test", "Проверка зажигания мультиметром"], ["charging", "Проверка зарядки"]].filter(g => GUIDES.some(x => x.id === g[0]) && (g[0] !== "charging" || type !== "ac")).map(g => /*#__PURE__*/React.createElement("button", {
    key: g[0],
    className: "btn",
    onClick: () => go("repair", g[0])
  }, /*#__PURE__*/React.createElement(Icon, {
    n: "book",
    s: 18
  }), g[1]))));
}
/* ===== Проверка б/у перед покупкой: общий чек-лист + слабые места именно этого мотора ===== */
function buyChecks(eng, bike) {
  const two = eng.stroke === "2T",
    efi = eng.groups.indexOf("efi") >= 0,
    el = /Электро|электро/.test(eng.start || ""),
    cvt = !!eng.cvt;
  const S = [["Документы и номера", ["Номер рамы (VIN) и мотора совпадают с документами (ПТС/ЭПТС или договор с ГТД). Номер не перебит, площадка без следов шлифовки.", eng.jp ? "Год выпуска по VIN совпадает с заявленным." : "На картере выбит код мотора — сверь с " + eng.code + ": под видом одного мотора иногда продают другой.", "Продавец — владелец по документам, мотоцикл не в залоге и не в розыске (проверка на сайте ГИБДД и в реестре залогов)."]], ["Холодный пуск", ["Договорись, чтобы мотор был холодным — тёплый скрывает проблемы с пуском.", el ? "Стартер крутит бодро, без треска обгонной муфты." : "Заводится с 1–3 ударов кика.", efi ? "При включении зажигания насос жужжит 2–3 с, «чек» гаснет после пуска." : "Без подсоса держит холостые после прогрева, на подсосе не захлёбывается.", two ? "Дым сизый и умеренный — норма для 2T; густой белый после прогрева — плохо." : "Нет сизого дыма на перегазовке (масло горит — кольца/колпачки) и белого густого (антифриз)."]], ["Мотор " + eng.code, [two ? "Компрессия в норме (" + (eng.compression || "смотри характеристики") + "), без потерь при повторном замере." : "Компрессия: норма " + (eng.compression || "смотри характеристики") + "; разница между цилиндрами не больше 10%.", two ? "Нет звона поршня на перегазовке, сцепление не ведёт." : "Нет стука на холостых и шуршания цепи ГРМ на перегазовке.", "Нет течей масла: крышки, сальник у передней звезды, прокладка цилиндра.", "Масло на щупе не чёрное и без эмульсии (белая пена — вода или антифриз)."]]];
  if (eng.issues && eng.issues.length) S.push(["Слабые места этой модели — проверь особенно", eng.issues.map(i => i.t + " — " + (i.fix || ""))]);
  S.push(["Ходовая", [cvt ? "Вариатор: плавный старт без рывков и вибрации, нет свиста ремня." : /кардан/i.test(eng.gearbox || "") ? "Кардан: нет люфта и течи масла у главной пары, на ходу без гула и щелчков." : /ремень/i.test(eng.gearbox || "") ? "Ремень привода: без трещин, надрывов и выкрошенных зубьев, натяжение по метке." : "Цепь и звёзды: зубья не «акульи», цепь не оттягивается от задней звезды больше чем на ползвена.", "Вилка: нет масла на перьях, при нажатии на тормоз и раскачке нет стука.", "Рулевая колонка: колесо в воздухе, руль ходит свободно без «щелчка» в центре; на тормозе нет люфта.", "Колёса: нет люфта подшипников, спицы целые и одинаково звенят, обода без вмятин.", "Тормоза: диски без глубоких борозд, колодки не стёрты в металл, рычаг не проваливается."]], ["Рама и пластик", ["Нет сварки и трещин на раме и маятнике (особенно у рулевой колонки и креплений подрамника).", "Следы падений: погнутые рычаги, подножки, задиры на крышках двигателя, новый пластик на старом мотоцикле.", "Руль стоит ровно относительно колеса — иначе может быть повёрнута вилка или рама."]], ["Электрика", ["Работают фара, стоп, поворотники, сигнал.", el ? "Зарядка на 3000–5000 об/мин: 13.5–14.8 В на аккумуляторе." : "Свет не гаснет и не перегорает на оборотах.", "Нет «колхоза» в проводке: скрутки, изолента, лишние провода к CDI/ЭБУ."]], ["Тест-драйв", [cvt ? "Разгон ровный, максималка соответствует объёму, на горке не теряет тягу." : "Передачи включаются чётко, не выбивает под газом, нейтраль находится.", cvt ? "Тормоза держат, скутер не уводит в сторону." : "Сцепление не буксует на резком газе на 3–4 передаче и не ведёт при выжатом рычаге.", "Мотоцикл едет прямо, не виляет на отпущенном руле, тормоза не уводят в сторону.", "После поездки — проверь, не появились ли течи и нет ли запаха горелого."]]);
  return S;
}
function BuyCheckView({
  eng,
  bike,
  go
}) {
  const S = buyChecks(eng, bike);
  const [done, setDone] = useState({});
  const total = S.reduce((n, s) => n + s[1].length, 0),
    got = Object.keys(done).filter(k => done[k]).length;
  return /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("p", {
    className: "muted"
  }, "Чек-лист для ", bike.brand === "Любая модель" ? "мотоцикла с мотором " + eng.code : bike.brand + " " + bike.name, ". Проверил пункт — нажми галочку справа: ", got, " из ", total, "."), /*#__PURE__*/React.createElement("div", {
    className: "g-progress"
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      width: got / total * 100 + "%"
    }
  })), S.map((s, si) => /*#__PURE__*/React.createElement(React.Fragment, {
    key: si
  }, /*#__PURE__*/React.createElement("h2", null, s[0]), /*#__PURE__*/React.createElement("ol", {
    className: "g-steps"
  }, s[1].map((t, i) => {
    const k = si + ":" + i;
    return /*#__PURE__*/React.createElement("li", {
      key: k,
      className: "has-tick" + (done[k] ? " done" : "")
    }, /*#__PURE__*/React.createElement("span", {
      className: "g-check"
    }, i + 1), /*#__PURE__*/React.createElement("p", null, t), /*#__PURE__*/React.createElement(TickBtn, {
      on: !!done[k],
      label: "Проверено",
      onClick: () => setDone(Object.assign({}, done, {
        [k]: !done[k]
      }))
    }));
  })))), /*#__PURE__*/React.createElement("div", {
    className: "g-video"
  }, /*#__PURE__*/React.createElement("b", null, "Видео"), /*#__PURE__*/React.createElement(VideoLinks, {
    q: "как проверить б/у " + (eng.jp && bike.brand !== "Любая модель" ? bike.brand + " " + bike.name : eng.code) + " перед покупкой"
  })));
}
/* ===== Смесь бензин : масло для двухтактника — крупные кнопки, без клавиатуры ===== */
function MixCalc({
  eng
}) {
  const m = String(eng.oil || "").match(/1\s*:\s*(\d{2,3})|(\d{2,3})\s*:\s*1/),
    own = m ? Number(m[1] || m[2]) : 0;
  const [r, setR] = useState(own || 50);
  const [l, setL] = useState(5);
  const ml = Math.round(l * 1000 / r);
  const pick = (list, cur, set, fmt) => /*#__PURE__*/React.createElement("div", {
    className: "mix-row"
  }, list.map(x => /*#__PURE__*/React.createElement("button", {
    key: x,
    type: "button",
    className: "mix-btn" + (x === cur ? " on" : ""),
    "aria-pressed": x === cur,
    onClick: () => set(x)
  }, fmt(x))));
  return /*#__PURE__*/React.createElement("div", {
    className: "adj-block mix"
  }, /*#__PURE__*/React.createElement("h3", null, "Смесь бензин : масло"), /*#__PURE__*/React.createElement("p", {
    className: "muted small"
  }, "Бензина в канистре"), pick([1, 5, 10, 20], l, setL, x => x + " л"), /*#__PURE__*/React.createElement("p", {
    className: "muted small"
  }, "Пропорция", own ? " (для этого мотора — 1:" + own + ")" : ""), pick([25, 33, 40, 50], r, setR, x => "1:" + x), /*#__PURE__*/React.createElement("div", {
    className: "mix-out",
    "aria-live": "polite"
  }, ml, " мл масла"), /*#__PURE__*/React.createElement("p", {
    className: "muted small"
  }, own ? "" : "Пропорцию смотри на банке масла и в мануале: чаще всего 1:40–1:50 для синтетики. ", "На обкатке — гуще, 1:25–1:30. Масло лей в канистру до бензина и взбалтывай."));
}
/* ===== Шины и моменты затяжки под свой мотоцикл ===== */
function SpecsView({
  eng,
  bike
}) {
  const tr = tiresFor(bike, eng);
  const tq = torqueFor(eng, bike);
  const tbl = rows => /*#__PURE__*/React.createElement("table", null, /*#__PURE__*/React.createElement("tbody", null, rows.map((r, i) => /*#__PURE__*/React.createElement("tr", {
    key: i
  }, /*#__PURE__*/React.createElement("th", null, r[0]), /*#__PURE__*/React.createElement("td", null, r[1], r[2] && /*#__PURE__*/React.createElement(Vf, null))))));
  const tqOwn = tq.some(r => r[2]);
  return /*#__PURE__*/React.createElement("div", {
    className: "refs"
  }, isPremix(eng) && /*#__PURE__*/React.createElement(MixCalc, {
    eng: eng
  }), /*#__PURE__*/React.createElement("div", {
    className: "adj-block"
  }, /*#__PURE__*/React.createElement("h3", null, "Шины ", bike.brand === "Любая модель" ? "" : bike.brand + " " + bike.name), tbl([["Перед", tr.front], ["Зад", tr.rear]]), /*#__PURE__*/React.createElement("p", {
    className: "muted small"
  }, tr.exact ? "Размер по диаметрам колёс из названия модели." : bike.type === "Квадроцикл" ? "Размер шины квадроцикла пишут как «25x8-12»: высота × ширина — диаметр диска, в дюймах. Точный — на боковине." : "Типичный размер для такого мотоцикла — точный написан на боковине твоей шины."), /*#__PURE__*/React.createElement("h3", null, "Давление (перед / зад)"), tbl(tr.pressure), /*#__PURE__*/React.createElement("p", {
    className: "muted small"
  }, "Меряй на холодную шину." + (bike.type === "Квадроцикл" ? " Точное давление — на табличке на раме или в мануале; манометр нужен для низкого давления (до 1 бар)." : "") + (bike.type !== "Квадроцикл" && /^(enduro|cross|pit|kids|motard)$/.test(bikeClass(bike, eng)) ? " Ниже 0.8 бар без мусса или рим-лока колесо может провернуться на ободе." : bikeClass(bike, eng) === "trial" ? " На триале 0.3–0.5 бар — норма: обод бескамерный." : ""))), /*#__PURE__*/React.createElement("div", {
    className: "adj-block"
  }, /*#__PURE__*/React.createElement("h3", null, "Моменты затяжки ", eng.code), tbl(tq), /*#__PURE__*/React.createElement("p", {
    className: "muted small"
  }, tqOwn ? "\u2713 — из руководства этого мотора, остальное — типовые значения по резьбе. " : "", eng.jp ? "Типовые значения. Точные для своей модели — в сервис-мануале." : "Типовые значения для китайских моторов такого класса. Резьбу в алюминии не перетягивай — сорвать её легко.")), /*#__PURE__*/React.createElement("div", {
    className: "adj-block"
  }, /*#__PURE__*/React.createElement("h3", null, "Если узла нет в списке — по резьбе"), /*#__PURE__*/React.createElement("table", null, /*#__PURE__*/React.createElement("thead", null, /*#__PURE__*/React.createElement("tr", null, /*#__PURE__*/React.createElement("th", null, "Резьба"), /*#__PURE__*/React.createElement("th", null, "В алюминий"), /*#__PURE__*/React.createElement("th", null, "В сталь"))), /*#__PURE__*/React.createElement("tbody", null, TORQUE_BY_SIZE.map(r => /*#__PURE__*/React.createElement("tr", {
    key: r[0]
  }, /*#__PURE__*/React.createElement("th", null, r[0]), /*#__PURE__*/React.createElement("td", null, r[1]), /*#__PURE__*/React.createElement("td", null, r[2])))))), /*#__PURE__*/React.createElement("div", {
    className: "adj-block"
  }, /*#__PURE__*/React.createElement("h3", null, "Цвет свечи"), tbl(REF.plug)), /*#__PURE__*/React.createElement("div", {
    className: "adj-block"
  }, /*#__PURE__*/React.createElement("h3", null, "Жидкости"), tbl(REF.fluids.filter(r => r[0] === "Антифриз" ? eng.groups.indexOf("liquid") >= 0 : r[0] === "Масло 2T" ? isPremix(eng) : r[0] === "Смазка цепи" ? hasChain(eng) : true))));
}

/* ===== Тюнинг v4: конструктор, график, звёзды ===== */
/* карбюратор-доработка уже стоит с завода: в названии штатного есть этот карбюратор и нет меньшего
   («PZ27 / PE30» — бывает и PZ27, значит PE30 ещё есть смысл ставить) */
const TUNE_STOCK_RE = {
  pwk: [/PWK3|Racing 34|PE34|FCR/i, /PE30|PZ30/i],
  pe30: [/PE30/i, /PZ2\d|PE2\d/i],
  pwk28: [/PWK28|PE28/i, /PZ2[0-6]|PE2[0-6]/i],
  "carb-pz22": [/PZ22|PE22/i, /PZ19/i],
  "carb-pz26": [/PZ26|PE26/i, /PZ19|PE22/i],
  "carb-nibbi30": [/NIBBI PE30|PE30 Racing/i, /PZ30|PE28/i],
  "carb-pwk30": [/PWK30/i, /PZ|PE2/i],
  "carb-pwk32": [/PWK3[2-9]/i, /PZ|PE[23]\d/i]
};
function tuneStockInstalled(id, carb) {
  const r = TUNE_STOCK_RE[id];
  return !!r && r[0].test(carb || "") && !r[1].test(carb || "");
}
/* Прибавка мощности от набора доработок, % к заводской (оценка на коленвале). Не простая сумма:
   - свап — мощность нового мотора из базы, остальное считается от неё;
   - расточка (бигбор) — множитель;
   - «дыхание» (фильтр, выпуск, карбюратор, распредвал, каналы, резонатор…) упирается в одно и то же место,
     доли складываются как 1 − Π(1 − p) и ещё ×0.85;
   - без подбора смеси (жиклёры на карбюраторе, прошивка на инжекторе) от «дыхания» остаётся меньше половины,
     от расточки — половина: мотор беднеет и греется. tuned = считать, что смесь подобрана (для карточек);
   - электроника — небольшой довесок; CDI без ограничителя даёт обороты, а не силы (TUNE_RPM, speedFor). */
const TUNE_SWAP = {
  "swap-z190": "Z190",
  "swap-pr300": "PR300"
};
/* бигборы и карбюраторы-доработки — из данных: новые позиции сразу считаются правильно */
const TUNE_BORE = TUNING.filter(t => /^bore/.test(t.id)).map(t => t.id);
const TUNE_ELEC = ["cdi", "cdi-prog", "ecu", "jp-ecu"];
function tuneMixOk(items, eng) {
  const has = id => items.some(t => t.id === id),
    g = k => eng && eng.groups.indexOf(k) >= 0;
  return g("efi") ? has("ecu") || has("jp-ecu") : g("carb") ? has("jets") || has("jp-jetkit") : true;
}
function tuneGain(items, eng, tuned) {
  const p = items.filter(t => t.power > 0);
  if (!p.length) return 0;
  const mixOk = tuned || !eng || tuneMixOk(items, eng);
  const sw = p.find(t => TUNE_SWAP[t.id]),
    to = sw && ENGINES[TUNE_SWAP[sw.id]];
  const base = sw ? to && eng ? to.hp / (eng.stockHp || eng.hp) : 1 + sw.power / 100 : 1;
  let bore = 1,
    breath = 1,
    elec = 0;
  p.forEach(t => {
    if (TUNE_SWAP[t.id]) return;
    if (TUNE_BORE.indexOf(t.id) >= 0) bore *= 1 + t.power / 100 * (mixOk ? 1 : 0.5);else if (TUNE_ELEC.indexOf(t.id) >= 0) elec += t.power / 100;else breath *= 1 - t.power / 100;
  });
  const br = (1 - breath) * 0.85 * (mixOk ? 1 : 0.4);
  return Math.round((base * bore * (1 + br) * (1 + elec) - 1) * 100);
}
function tuneMeters(eng, items) {
  const gain = tuneGain(items, eng);
  return {
    hp: Math.round(eng.stockHp * (1 + gain / 100) * 10) / 10,
    gain: gain
  };
}
/* Ресурс мотора после доработок: на сколько раньше понадобится переборка (оценка «от–до», TUNE_WEAR в data.js).
   Несколько доработок складываются не суммой, а как доли: 1 − (1 − a)(1 − b)… */
function tuneWear(items) {
  const w = items.filter(t => t.wear).sort((a, b) => b.wear[1] - a.wear[1]);
  const comb = k => Math.round((1 - w.reduce((p, t) => p * (1 - t.wear[k] / 100), 1)) * 100);
  return {
    lo: comb(0),
    hi: comb(1),
    items: w,
    saves: items.filter(t => t.saves)
  };
}
const wearRange = (lo, hi) => (lo ? "−" + (lo === hi ? hi : lo + "–" + hi) : "до −" + hi) + "%";
const wearTxt = t => "ресурс " + wearRange(t.wear[0], t.wear[1]);
function Dyno({
  eng,
  items
}) {
  const pk = enginePeak(eng),
    gain = tuneGain(items, eng);
  let shift = 0;
  items.forEach(t => {
    shift += {
      full: 300,
      slip: 100,
      cam: 450,
      pipe: 500,
      pwk: 200,
      "bore300": -150,
      "flywheel-w": -100
    }[t.id] || 0;
  });
  const W = 600,
    H = 230,
    pl = 44,
    pr = 14,
    pt = 14,
    pb = 34;
  const rMax = pk.max,
    hpMax = Math.ceil(eng.stockHp * (1 + gain / 100) * 1.15 / 5) * 5;
  const curve = (peakHp, peakR) => {
    const pts = [];
    for (let r = 1500; r <= Math.min(rMax, peakR * 1.22); r += 250) {
      const x = r / peakR;
      const f = Math.pow(x, 1.5) * Math.exp(1.5 * (1 - x));
      pts.push([r, peakHp * f]);
    }
    return pts;
  };
  const X = r => pl + r / rMax * (W - pl - pr),
    Y = h => H - pb - h / hpMax * (H - pt - pb);
  const path = pts => pts.map((p, i) => (i ? "L" : "M") + X(p[0]).toFixed(1) + "," + Y(p[1]).toFixed(1)).join("");
  const stock = curve(eng.stockHp, pk.peak),
    tuned = curve(eng.stockHp * (1 + gain / 100), pk.peak + shift);
  const gridR = [];
  for (let r = 0; r <= rMax; r += 2000) gridR.push(r);
  const gridH = [];
  for (let h = 0; h <= hpMax; h += hpMax > 30 ? 10 : 5) gridH.push(h);
  return /*#__PURE__*/React.createElement("figure", {
    className: "dyno"
  }, /*#__PURE__*/React.createElement("svg", {
    viewBox: "0 0 " + W + " " + H,
    role: "img",
    "aria-label": "График мощности: сток " + eng.stockHp + " л.с., после доработок около " + Math.round(eng.stockHp * (1 + gain / 100) * 10) / 10 + " л.с."
  }, gridH.map(h => /*#__PURE__*/React.createElement("g", {
    key: "h" + h
  }, /*#__PURE__*/React.createElement("line", {
    x1: pl,
    x2: W - pr,
    y1: Y(h),
    y2: Y(h),
    className: "dg"
  }), /*#__PURE__*/React.createElement("text", {
    x: pl - 8,
    y: Y(h) + 4,
    textAnchor: "end",
    className: "dt"
  }, h))), gridR.map(r => /*#__PURE__*/React.createElement("g", {
    key: "r" + r
  }, /*#__PURE__*/React.createElement("line", {
    y1: pt,
    y2: H - pb,
    x1: X(r),
    x2: X(r),
    className: "dg"
  }), /*#__PURE__*/React.createElement("text", {
    x: X(r),
    y: H - pb + 18,
    textAnchor: "middle",
    className: "dt"
  }, r / 1000))), /*#__PURE__*/React.createElement("text", {
    x: W - pr,
    y: H - 4,
    textAnchor: "end",
    className: "dt"
  }, "\u0442\u044B\u0441. \u043E\u0431/\u043C\u0438\u043D"), /*#__PURE__*/React.createElement("text", {
    x: pl,
    y: pt - 2,
    className: "dt"
  }, "\u043B.\u0441."), /*#__PURE__*/React.createElement("path", {
    d: path(stock),
    className: "dl-stock"
  }), gain > 0 && /*#__PURE__*/React.createElement("path", {
    d: path(tuned),
    className: "dl-tuned"
  })), /*#__PURE__*/React.createElement("figcaption", null, /*#__PURE__*/React.createElement("span", {
    className: "lg lg-stock"
  }), "с завода ", eng.stockHp, " \u043B.\u0441.", gain > 0 && /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("span", {
    className: "lg lg-tuned"
  }), "\u043F\u043E\u0441\u043B\u0435 \u0434\u043E\u0440\u0430\u0431\u043E\u0442\u043E\u043A \u2248 ", Math.round(eng.stockHp * (1 + gain / 100) * 10) / 10, " \u043B.\u0441."), null));
}
function Meter({
  label,
  v,
  was
}) {
  const d = was != null ? v - was : 0;
  return /*#__PURE__*/React.createElement("div", {
    className: "meter"
  }, /*#__PURE__*/React.createElement("div", {
    className: "meter-top"
  }, /*#__PURE__*/React.createElement("span", null, label), /*#__PURE__*/React.createElement("b", null, v, d !== 0 && /*#__PURE__*/React.createElement("small", {
    className: d > 0 ? "up" : "down"
  }, d > 0 ? "+" : "", d))), /*#__PURE__*/React.createElement("div", {
    className: "meter-bar"
  }, was != null && /*#__PURE__*/React.createElement("span", {
    className: "was",
    style: {
      width: was + "%"
    }
  }), /*#__PURE__*/React.createElement("span", {
    className: "now",
    style: {
      width: v + "%"
    }
  })));
}
/* ===== Жиклёры под погоду и высоту: смесь беднеет/богатеет вместе с плотностью воздуха ===== */
function airDensityRatio(alt, temp) {
  const p = Math.pow(1 - 2.2557e-5 * alt, 5.2559),
    t = 293.15 / (273.15 + temp);
  return p * t;
}
function jetNum(s) {
  const m = String(s || "").match(/\d+(\.\d+)?/g);
  if (!m) return 0;
  const n = m.map(Number);
  return n.length > 1 ? (n[0] + n[1]) / 2 : n[0];
}
/* местность и погода — кнопками, точные цифры по желанию */
const JW_ALT = [[150, "Равнина", "до 300 м"], [800, "Холмы", "≈ 800 м"], [1500, "Горы", "≈ 1500 м"], [2500, "Высокогорье", "≈ 2500 м"]];
const JW_TEMP = [[-10, "Мороз", "−10 °C"], [5, "Прохладно", "+5 °C"], [20, "Тепло", "+20 °C"], [32, "Жара", "+32 °C"]];
function JetWeather({
  eng
}) {
  const [alt, setAlt] = useState(() => Number(load("jw-alt", 150)) || 0);
  const [temp, setTemp] = useState(() => {
    const t = Number(load("jw-temp", 20));
    return isNaN(t) ? 20 : t;
  });
  if (eng.groups.indexOf("carb") < 0) return null;
  const main = jetNum(eng.jetMain),
    pilot = jetNum(eng.jetPilot);
  if (!main) return null;
  const r = airDensityRatio(alt, temp),
    k = Math.sqrt(r);
  const step = main >= 100 ? 2.5 : 1;
  const round = v => Math.round(v / step) * step;
  const nm = round(main * k),
    np = pilot ? Math.round(pilot * k) : 0;
  const d = (r - 1) * 100;
  const needle = d < -6 ? "Клипсу иглы — на 1 канавку выше" : d > 6 ? "Клипсу иглы — на 1 канавку ниже" : "Иглу не трогать";
  const base = round(main);
  const diff = nm - base;
  const setA = v => {
    setAlt(v);
    save("jw-alt", v);
  };
  const setT = v => {
    setTemp(v);
    save("jw-temp", v);
  };
  const chips = (list, cur, setv) => /*#__PURE__*/React.createElement("div", {
    className: "jw-chips"
  }, list.map(x => /*#__PURE__*/React.createElement("button", {
    key: x[0],
    type: "button",
    className: "jw-chip" + (cur === x[0] ? " on" : ""),
    "aria-pressed": cur === x[0],
    onClick: () => setv(x[0])
  }, /*#__PURE__*/React.createElement("b", null, x[1]), /*#__PURE__*/React.createElement("span", null, x[2]))));
  return /*#__PURE__*/React.createElement("div", {
    className: "panel jetw"
  }, /*#__PURE__*/React.createElement("h2", null, "Жиклёры под погоду и местность"), /*#__PURE__*/React.createElement("div", {
    className: "jw-q"
  }, "Где катаешься"), chips(JW_ALT, alt, setA), /*#__PURE__*/React.createElement("div", {
    className: "jw-q"
  }, "Какая погода"), chips(JW_TEMP, temp, setT), /*#__PURE__*/React.createElement("details", {
    className: "jw-exact"
  }, /*#__PURE__*/React.createElement("summary", null, "Указать точно"), /*#__PURE__*/React.createElement("div", {
    className: "jetw-in"
  }, /*#__PURE__*/React.createElement("label", {
    className: "f"
  }, /*#__PURE__*/React.createElement("span", {
    className: "f-label"
  }, "Высота местности над морем, м"), /*#__PURE__*/React.createElement("input", {
    type: "number",
    inputMode: "numeric",
    value: alt,
    min: "0",
    max: "4500",
    step: "100",
    onChange: e => setA(Math.max(0, Number(e.target.value) || 0))
  })), /*#__PURE__*/React.createElement("label", {
    className: "f"
  }, /*#__PURE__*/React.createElement("span", {
    className: "f-label"
  }, "Температура воздуха, °C"), /*#__PURE__*/React.createElement("input", {
    type: "number",
    inputMode: "numeric",
    value: temp,
    min: "-30",
    max: "45",
    onChange: e => setT(Number(e.target.value) || 0)
  })))), /*#__PURE__*/React.createElement("div", {
    className: "jw-res"
  }, /*#__PURE__*/React.createElement("div", {
    className: "jw-main"
  }, /*#__PURE__*/React.createElement("span", null, "Главный жиклёр"), /*#__PURE__*/React.createElement("b", null, nm), /*#__PURE__*/React.createElement("em", {
    className: diff === 0 ? "same" : diff < 0 ? "down" : "up"
  }, diff === 0 ? "как с завода" : diff < 0 ? "меньше на " + Math.abs(diff) : "больше на " + diff), /*#__PURE__*/React.createElement("small", null, "с завода ", eng.jetMain)), /*#__PURE__*/React.createElement("div", {
    className: "jw-side"
  }, np > 0 && /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("span", null, "Холостой жиклёр"), /*#__PURE__*/React.createElement("b", null, np, " ", /*#__PURE__*/React.createElement("small", null, "с завода ", eng.jetPilot))), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("span", null, "Игла"), /*#__PURE__*/React.createElement("b", null, needle)))), /*#__PURE__*/React.createElement("p", {
    className: "muted small"
  }, Math.abs(d) < 1 ? "Воздух как в расчёте завода. " : "Воздух " + (d < 0 ? "реже" : "плотнее") + " на " + Math.abs(d).toFixed(0) + "%, чем тёплым днём у моря. ", "Дальше — по цвету свечи: светло-коричневая — норма."));
}
/* Звёзды: что даст другая пара звёзд — тяга на колесе, обороты мотора на трассе, максималка, цепь.
   Числа меняются кнопками −/+ (на телефоне это удобнее, чем вводить), рядом — готовые варианты. */
function Sprockets({
  eng,
  bike,
  cu,
  items
}) {
  const inst = TUNING.filter(t => eng.installed.indexOf(t.id) >= 0);
  /* звёзды «сейчас» — что стоит на мотоцикле; мощность — с доработками из проекта, как в «Проекте» выше */
  const all = items || inst,
    withProject = all.length > inst.length && all.some(t => t.power > 0 || t.rpm);
  const base = speedFor(eng, bike, cu, inst);
  const [f1, setF1] = useState(base.front),
    [r1, setR1] = useState(base.rear),
    [f2, setF2] = useState(base.front),
    [r2, setR2] = useState(base.rear),
    [editCur, setEditCur] = useState(false);
  useEffect(() => {
    setF1(base.front);
    setR1(base.rear);
    setF2(base.front);
    setR2(base.rear);
  }, [eng.id, bike.name, cu.sprF, cu.sprR]);
  /* у скутера вариатор — звёзд нет */
  if (eng.cvt) return /*#__PURE__*/React.createElement("div", {
    className: "panel sprockets"
  }, /*#__PURE__*/React.createElement("h2", null, "Вариатор"), /*#__PURE__*/React.createElement("p", {
    className: "muted"
  }, "У скутера передаточное меняет вариатор: тяжелее ролики — выше максималка, но вялее разгон; легче — наоборот. Жёстче пружина сцепления — подхват на более высоких оборотах."));
  const s1 = speedFor(eng, bike, cu, all, {
      front: f1,
      rear: r1
    }),
    s2 = speedFor(eng, bike, cu, all, {
      front: f2,
      rear: r2
    });
  const k1 = r1 / f1,
    k2 = r2 / f2,
    same = f1 === f2 && r1 === r2;
  /* тяга на колесе меняется ровно как передаточное число */
  const tr = Math.round((k2 / k1 - 1) * 1000) / 10;
  /* обороты сравниваем на ходовой скорости: ~70% от максималки, от 30 до 90 км/ч */
  const cruise = Math.max(30, Math.min(90, Math.round(s1.v * 0.7 / 10) * 10));
  const rpm = x => Math.round(cruise / x.perK * 1000 / 50) * 50;
  const rp1 = rpm(s1),
    rp2 = rpm(s2);
  /* цепь: каждый зуб спереди или сзади — примерно ползвена; ±1 звено выбирает натяжитель, дальше — по 2 звена */
  const dl = (f2 - f1 + (r2 - r1)) / 2;
  const chain = Math.abs(dl) <= 1 ? "та же" : (dl > 0 ? "+" : "−") + 2 * Math.ceil(Math.abs(dl) / 2) + " звена";
  const step = (v, set, min, max, label) => /*#__PURE__*/React.createElement("div", {
    className: "spr-step"
  }, /*#__PURE__*/React.createElement("span", null, label), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("button", {
    type: "button",
    "aria-label": label + ": меньше",
    disabled: v <= min,
    onClick: () => set(v - 1)
  }, "−"), /*#__PURE__*/React.createElement("b", null, v), /*#__PURE__*/React.createElement("button", {
    type: "button",
    "aria-label": label + ": больше",
    disabled: v >= max,
    onClick: () => set(v + 1)
  }, "+")));
  const preset = (t, f, r) => /*#__PURE__*/React.createElement("button", {
    key: t,
    type: "button",
    className: "chip" + (f2 === f && r2 === r ? " on" : ""),
    onClick: () => {
      setF2(f);
      setR2(r);
    }
  }, t);
  const verdict = same ? "" : tr > 0 ? "Резвее разгон и в подъёмах. На трассе мотор крутится выше: " + num(rp2) + " вместо " + num(rp1) + " об/мин на " + cruise + " км/ч." + (s2.v < s1.v ? " Максималка ниже." : "") : "Спокойнее на трассе: " + num(rp2) + " вместо " + num(rp1) + " об/мин на " + cruise + " км/ч. Разгон тяжелее." + (s2.v > s1.v ? " Максималка ≈ " + s2.v + " км/ч." : " Максималка не вырастет — не хватает мощности.");
  return /*#__PURE__*/React.createElement("div", {
    className: "panel sprockets"
  }, /*#__PURE__*/React.createElement("h2", null, "Звёзды: разгон или скорость"), /*#__PURE__*/React.createElement("div", {
    className: "spr-cur"
  }, /*#__PURE__*/React.createElement("span", null, "Сейчас ", /*#__PURE__*/React.createElement("b", null, f1, "/", r1), cu.sprF ? "" : " (типовые)", withProject ? " · с проектом ≈ " + s1.hp + " л.с." : ""), /*#__PURE__*/React.createElement("button", {
    type: "button",
    className: "link small",
    onClick: () => setEditCur(!editCur)
  }, editCur ? "Готово" : "Мои другие")), editCur && /*#__PURE__*/React.createElement("div", {
    className: "spr-steps"
  }, step(f1, setF1, 9, 20, "Передняя сейчас"), step(r1, setR1, 30, 60, "Задняя сейчас")), /*#__PURE__*/React.createElement("div", {
    className: "spr-presets"
  }, preset("Резвее: −1 спереди", f1 - 1, r1), preset("Резвее: +3 сзади", f1, r1 + 3), preset("Для трассы: +1 спереди", f1 + 1, r1), preset("Как сейчас", f1, r1)), /*#__PURE__*/React.createElement("div", {
    className: "spr-steps"
  }, step(f2, setF2, 9, 20, "Передняя"), step(r2, setR2, 30, 60, "Задняя")), /*#__PURE__*/React.createElement("div", {
    className: "spr-res"
  }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("span", null, "Тяга"), /*#__PURE__*/React.createElement("b", {
    className: tr > 0 ? "up" : tr < 0 ? "down" : ""
  }, same ? "—" : (tr > 0 ? "+" : "") + tr + "%")), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("span", null, "Обороты на ", cruise, " км/ч"), /*#__PURE__*/React.createElement("b", null, num(rp1), same ? "" : " → " + num(rp2))), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("span", null, "Максималка"), /*#__PURE__*/React.createElement("b", null, s1.v, same || s2.v === s1.v ? "" : " → " + s2.v, " км/ч")), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("span", null, "Цепь"), /*#__PURE__*/React.createElement("b", null, same ? "—" : chain))), verdict && /*#__PURE__*/React.createElement("p", {
    className: "spr-note"
  }, verdict));
}
function TopSpeed({
  eng,
  bike,
  cu,
  items,
  onEdit
}) {
  const sp = speedFor(eng, bike, cu, items);
  const up = speedFor(eng, bike, cu, items.concat([TUNING.find(t => t.id === "sp-sp")].filter(Boolean)));
  return /*#__PURE__*/React.createElement("div", {
    className: "vmax"
  }, /*#__PURE__*/React.createElement("div", {
    className: "vmax-n"
  }, /*#__PURE__*/React.createElement("b", null, sp.v), /*#__PURE__*/React.createElement("span", null, "\u043A\u043C/\u0447")), /*#__PURE__*/React.createElement("div", {
    className: "vmax-t"
  }, /*#__PURE__*/React.createElement("h3", null, "\u041C\u0430\u043A\u0441\u0438\u043C\u0430\u043B\u044C\u043D\u0430\u044F \u0441\u043A\u043E\u0440\u043E\u0441\u0442\u044C (\u043E\u0446\u0435\u043D\u043A\u0430)"), /*#__PURE__*/React.createElement("p", null, !hasChain(eng) ? (eng.cvt ? "Упирается в мощность и настройку вариатора: прибавку дадут ролики, пружина и тюнинг мотора." : "Передаточное число заводское (ремень или кардан): прибавку даст только мощность мотора.") : sp.limit === "power" ? "Упирается в мощность мотора: звезда на скорость почти ничего не добавит" + (up.v > sp.v ? " (≈ +" + (up.v - sp.v) + " км/ч)" : "") + ", прибавку даст тюнинг мотора." : "Упирается в предельные обороты " + num(sp.red) + " об/мин: передняя звезда +1 зуб даст ≈ +" + (up.v - sp.v) + " км/ч."), /*#__PURE__*/React.createElement("p", {
    className: "muted small"
  }, hasChain(eng) ? "Звёзды " + sp.front + "/" + sp.rear + ", заднее колесо " + sp.rim + "″, " : "", sp.hp, " \u043B.\u0441. \u041F\u043E\u0433\u0440\u0435\u0448\u043D\u043E\u0441\u0442\u044C \xB110\u201315%. ", hasChain(eng) && !cu.sprF && "Звёзды типовые для класса — ", hasChain(eng) && !cu.sprF && /*#__PURE__*/React.createElement("button", {
    className: "link inline",
    onClick: onEdit
  }, "\u0443\u043A\u0430\u0436\u0438 \u0441\u0432\u043E\u0438"))));
}
/* Цена доработки: деталь «от–до» (без установки), работа мастера — отдельно, «своими руками» — без денег */
function tunePrice(t) {
  if (t.hi === 0) return "своими руками";
  if (t.lo == null) return rub(t.price);
  return (t.lo === t.hi ? "" : num(t.lo) + "–") + rub(t.hi);
}
/* запрос в магазин: деталь для мотора ищем с кодом мотора («Бигбор 350 174MN-5»), остальное — «… мото» */
function tuneShopQuery(t, eng, bike) {
  if (t.q) return t.q;
  const base = t.title.replace(/\s*\(.*?\)/g, "").replace(/\s+для\s+.*$/i, "").replace(/\s+—\s+.*$/, "").replace(/\s+(вместо|под)\s+.*$/i, "").trim();
  /* generic — деталь не зависит от мотора (фильтр, термолента): искать без кода мотора */
  if (!t.generic && ["Двигатель", "Впуск", "Выпуск", "Электроника", "Охлаждение"].indexOf(t.cat) >= 0) return base + " " + (engForeign(eng) && bike ? shortModel(bike) : shopCode(eng));
  return base + " " + (bike ? engForeign(eng) ? shortModel(bike) : buyClassWord(bike, eng) : "мото");
}
/* Свёрнутый блок: заголовок и строка сути, содержимое — по нажатию (меньше текста на экране) */
function Fold({
  title,
  sub,
  children
}) {
  const [open, setOpen] = useState(false);
  return /*#__PURE__*/React.createElement("div", {
    className: "panel fold" + (open ? " open" : "")
  }, /*#__PURE__*/React.createElement("button", {
    type: "button",
    className: "fold-head",
    "aria-expanded": open,
    onClick: () => setOpen(!open)
  }, /*#__PURE__*/React.createElement("span", null, /*#__PURE__*/React.createElement("b", null, title), sub && /*#__PURE__*/React.createElement("small", null, sub)), /*#__PURE__*/React.createElement("i", {
    "aria-hidden": "true"
  }, "▾")), open && /*#__PURE__*/React.createElement("div", {
    className: "fold-body"
  }, children));
}
/* ===== Тюнинг (v42): по узлам, под класс мотоцикла =====
   Раздел листают так, как выбирают детали: «что поставить вместо карбюратора», «какой выхлоп», «какой фильтр».
   Каждый узел — короткий список вариантов одной строкой: название, что даёт, цена, «+». Подробности — по нажатию.
   Что предлагать, решает класс мотоцикла: защита картера и мусс — для эндуро, слайдеры — для дорожных,
   дуги и ветровик — для мопедов и круизеров. Быстрый подбор под цель — компактный рецепт над узлами. */
const TUNE_GOALS2 = [{
  id: "quick",
  t: "Резвее",
  ico: "bolt"
}, {
  id: "power",
  t: "Мощнее",
  ico: "engine"
}, {
  id: "speed",
  t: "Быстрее",
  ico: "next"
}, {
  id: "tough",
  t: "Надёжнее",
  ico: "check"
}];
/* с чем доработка несовместима в одном проекте (TUNE_EXCL: два карбюратора, две звезды, две банки…) */
function tuneExcl(id) {
  const out = [];
  TUNE_EXCL.forEach(g => {
    if (g.indexOf(id) >= 0) g.forEach(x => x !== id && out.indexOf(x) < 0 && out.push(x));
  });
  return out;
}
const TUNE_CARB_IDS = TUNING.filter(t => /^carb-|^(pe30|pwk|pwk28)$/.test(t.id)).map(t => t.id);
/* строка «диффузор и жиклёры» для карбюратора-доработки */
function tuneCarbSpec(t, eng) {
  return typeof tuneCarbJets === "function" ? tuneCarbJets(t, eng) : "";
}
function tuneStepSpec(t, eng) {
  if (TUNE_CARB_IDS.indexOf(t.id) >= 0) return tuneCarbSpec(t, eng);
  if (t.id === "jets") return eng.jetMain && !/—|мануал/.test(eng.jetMain) ? "с завода главный " + eng.jetMain + "; после доработок обычно +5…+10" : "главный и игла — по свече";
  if (t.id === "sp-tq" || t.id === "sp-sp") return "";
  const n = t.notes && Object.keys(t.notes).find(k => k === eng.id || eng.groups.indexOf(k) >= 0);
  return n ? t.notes[n] : "";
}
/* выхлоп под класс: первый подходящий вариант — самый ходовой */
const TUNE_EXHAUST = {
  off: ["ex-cn-akra", "ex-cn-fmf", "ex-fmf", "full"],
  adv: ["ex-road-cn", "ex-road-orig", "ex-road-full"],
  sm: ["ex-cn-fmf", "ex-cn-akra", "ex-fmf", "full"],
  road: ["ex-road-cn", "ex-road-orig", "ex-road-full"],
  cruise: ["ex-cruise-cn", "ex-cruise-vh"],
  moped: ["ex-moped"]
};
/* рецепт: шаги [доработка, роль, зачем]; info — подсказки без детали («карбюратор менять не нужно») */
function tuneRecipe(eng, goal, bike) {
  const g = k => eng.groups.indexOf(k) >= 0;
  const T = id => {
    const t = id && TUNING.find(x => x.id === id);
    return t && tuningFor(t, eng, bike).ok ? t : null;
  };
  const first = ids => ids.map(T).find(Boolean) || null;
  const row = typeof carbUpFor === "function" ? carbUpFor(eng) : null;
  const cls = tuneClassOf(bike);
  const steps = [],
    info = [];
  const add = (t, role, why) => {
    if (t && !steps.some(s => s.t.id === t.id)) steps.push({
      t: t,
      role: role,
      why: why || t.eff || ""
    });
  };
  const efi = g("efi"),
    carb = g("carb"),
    two = g("2t");
  const exh = () => two ? T("pipe") : first(TUNE_EXHAUST[cls] || []);
  const cool = () => g("cvt") ? null : g("air") ? add(T("oilcool"), g("small") ? "по желанию" : "обязательно", g("small") ? "мотор с ЦПГ побольше или свапом греется сильнее — летом и с пассажиром" : "больше мощности — больше тепла") : g("liquid") && !two ? add(T("fan"), "обязательно", "запас охлаждения") : null;
  const upT = row && row.up && T(row.up),
    upFree = upT && eng.installed.indexOf(upT.id) < 0 && !tuneStockInstalled(upT.id, eng.carb);
  if (goal === "quick") {
    if (upFree) add(upT, "главное");else if (row && row.tip) info.push(row.tip);
    /* штатный карбюратор уже хорош по размеру — следующий шаг из «лестницы» (например, FCR с ускорительным насосом) */
    const nextC = !upFree && row && (row.ladder || []).map(T).filter(t => t && eng.installed.indexOf(t.id) < 0 && !tuneStockInstalled(t.id, eng.carb))[0];
    if (nextC) add(nextC, "по желанию", nextC.eff);
    if (efi) add(T("ecu") || T("jp-ecu"), "главное", "чётче отклик на газ");
    add(T("filter"), carb || efi ? "обязательно" : "главное", "мотор дышит свободнее");
    if (carb) add(T("jets") || T("jp-jetkit"), "обязательно", "смесь после фильтра и карбюратора — по свече");
    if (two) add(T("reed"), "по желанию");
    add(T("sp-tq"), "по желанию", "разгон бодрее, максималка −5–7%");
    /* скутер: характер задаёт вариатор */
    add(T("cvt-unlock"), "главное", "заводской ограничитель держит 45 км/ч");
    add(T("cvt-rollers"), steps.some(s => s.role === "главное") ? "по желанию" : "главное", "ролики легче — разгон и в горку бодрее");
    add(T("cvt-spring"), "по желанию");
  } else if (goal === "power") {
    const bore = row && T(row.bore) || first(TUNE_BORE);
    const swap = !bore && first(["swap-z190", "swap-pr300"]);
    if (bore) add(bore, "главное");else if (swap) add(swap, "главное");else if (upFree) add(upT, "главное");
    if (bore && row) {
      if (row.boreCarb) add(T(row.boreCarb), "обязательно", row.boreNote);else if (row.boreNote) info.push(row.boreNote);
    } else if (upFree && !swap) add(upT, "по желанию");
    if (carb) add(T("jets") || T("jp-jetkit"), "обязательно", "без подбора смеси прибавка уходит в перегрев");
    if (efi) add(T("ecu") || T("jp-ecu"), "обязательно", "карта топлива под новый впуск и выпуск");
    const main = !steps.some(x => x.role === "главное");
    add(exh(), main ? "главное" : "по желанию");
    add(T("filter"), "по желанию");
    cool();
    if (g("big") && (bore || swap)) add(T("clutch"), "обязательно", "иначе сцепление начнёт буксовать");
    if (bore && g("cvt")) {
      add(T("carb-2t-175"), "обязательно", "штатный 12–14 мм душит ЦПГ 70");
      add(T("cvt-rollers"), "обязательно", "под новый мотор ролики подбирают заново");
      add(T("cvt-kit"), "по желанию");
    }
  } else if (goal === "speed") {
    add(T("sp-sp"), "главное", "длиннее передачи, если мотору хватает силы");
    /* маленькому мотору звезда +1 не по силам: максималку поднимает только мощность */
    if (!T("sp-sp") && !g("cvt")) add(row && T(row.bore) || first(TUNE_BORE) || first(["swap-z190", "swap-pr300"]), "главное", "на маленьком моторе максималку поднимает только мощность — звезда +1 сделает разгон вялым");
    add(T("cvt-unlock"), "главное", "заводской ограничитель держит 45 км/ч");
    add(T("cvt-kit"), steps.some(s => s.role === "главное") ? "по желанию" : "главное", "шире диапазон вариатора — выше максималка");
    add(T("cvt-rollers"), "по желанию", "ролики тяжелее — выше скорость, разгон спокойнее");
    add(exh(), "по желанию");
    add(T("filter"), "по желанию");
    if (carb) add(T("jets") || T("jp-jetkit"), "обязательно", "на газу в пол смесь должна быть чуть богаче");
    if (efi) add(T("ecu") || T("jp-ecu"), "по желанию", "снимает ограничение скорости, если оно есть");
    info.push(g("cvt") ? "Максималка скутера упирается в мощность и вариатор: без ограничителя и с вариатором шире — быстрее, но ремень и ролики изнашиваются чаще." : !T("sp-sp") ? "На маленьком моторе звезда +1 только отнимет разгон: максималку поднимает мощность и подобранная смесь." : "Максималка упирается в мощность и сопротивление воздуха: звезда +1 без прибавки мощности даёт скорость только на ровной трассе без ветра.");
  } else {
    const main = cls === "off" || cls === "adv" ? T("skid") : cls === "moped" ? T("moped-bars") : cls === "cruise" ? T("crashbars") : T("sliders");
    add(main, "главное");
    if (g("air")) add(T("oilcool"), "обязательно", "масло на 15–20 °C холоднее в жару и пробках");else if (g("liquid") && !two) add(T("fan"), "обязательно", "не закипает на медленной езде");
    ["hand", "radguard", "x-ring", "fuel-filter", "breather", "mosfet-rr", "battswitch", "pads"].forEach(id => add(T(id), "по желанию"));
  }
  const ord = ["главное", "обязательно", "по желанию"];
  return {
    steps: steps.map((s, i) => [s, i]).sort((a, b) => ord.indexOf(a[0].role) - ord.indexOf(b[0].role) || a[1] - b[1]).map(x => x[0]).slice(0, 6),
    info: info
  };
}
/* рецепт — компактный список: шаг одной строкой, «В проект» на каждый и на весь рецепт */
function TuneGoalRecipe({
  eng,
  bike,
  cu,
  goal,
  project,
  toggleProject,
  setProject,
  flash
}) {
  const h = React.createElement;
  const installed = TUNING.filter(t => eng.installed.indexOf(t.id) >= 0);
  const r = tuneRecipe(eng, goal, bike);
  const todo = r.steps.filter(s => eng.installed.indexOf(s.t.id) < 0 && !tuneStockInstalled(s.t.id, eng.carb));
  const items = installed.concat(todo.map(s => s.t));
  const hp0 = tuneMeters(eng, installed).hp,
    hp1 = Math.round(eng.stockHp * (1 + tuneGain(items, eng, true) / 100) * 10) / 10;
  const sp0 = speedFor(eng, bike, cu, installed).v,
    sp1 = speedFor(eng, bike, cu, items).v;
  const lo = todo.reduce((s, x) => s + (x.t.svc ? 0 : x.t.lo != null ? x.t.lo : x.t.price), 0),
    hi = todo.reduce((s, x) => s + (x.t.svc ? 0 : x.t.hi != null ? x.t.hi : x.t.price), 0);
  const allIn = todo.length > 0 && todo.every(s => project.indexOf(s.t.id) >= 0);
  const sum = [hp1 > hp0 && hp0 + " → " + hp1 + " л.с.", sp1 !== sp0 && sp0 + " → " + sp1 + " км/ч", hi > 0 && (lo === hi ? "" : num(lo) + "–") + rub(hi)].filter(Boolean).join(" · ");
  return h("div", {
    className: "trecipe"
  }, sum && h("p", {
    className: "tr-sum"
  }, sum), !r.steps.length ? h("p", {
    className: "muted"
  }, "Для этого мотора в базе нет подходящих доработок под эту цель.") : h("ol", {
    className: "tr-steps"
  }, r.steps.map((s, i) => {
    const inst = eng.installed.indexOf(s.t.id) >= 0 || tuneStockInstalled(s.t.id, eng.carb),
      on = project.indexOf(s.t.id) >= 0;
    return h("li", {
      key: s.t.id,
      className: "tr-step" + (on ? " on" : "") + (inst ? " done" : "")
    }, h("span", {
      className: "tr-n"
    }, i + 1), h("div", {
      className: "tr-body"
    }, h("b", null, s.t.title), h("small", null, h("i", {
      className: "tr-role r-" + (s.role === "главное" ? "main" : s.role === "обязательно" ? "must" : "opt")
    }, inst ? "уже стоит" : s.role), s.why ? " " + s.why : "", " · ", tunePrice(s.t))), !inst && h("button", {
      type: "button",
      className: "to-btn" + (on ? " on" : ""),
      "aria-pressed": on,
      "aria-label": (on ? "Убрать из проекта: " : "В проект: ") + s.t.title,
      onClick: () => toggleProject(s.t)
    }, h(Icon, {
      n: on ? "check" : "plus",
      s: 20
    })));
  })), r.info.map(t => h("p", {
    key: t,
    className: "callout info tr-info"
  }, t)), todo.length > 1 && h("button", {
    type: "button",
    className: "btn primary tr-all",
    disabled: allIn,
    onClick: () => {
      const add = todo.filter(s => project.indexOf(s.t.id) < 0).map(s => s.t.id);
      setProject(project.filter(id => !add.some(a => tuneExcl(a).indexOf(id) >= 0)).concat(add));
      add.forEach(() => bumpStat("tune"));
      flash("Рецепт добавлен в проект");
    }
  }, allIn ? "Весь рецепт в проекте" : "Весь рецепт в проект"));
}
/* вариант доработки одной строкой: название, что даёт, цена, «+»; «Подробнее» — описание, цифры для этого мотора,
   риски, «Уже стоит у меня», инструкция */
function TuneOpt({
  t,
  eng,
  bike,
  project,
  toggleProject,
  toggleInstalled,
  go
}) {
  const h = React.createElement;
  const [open, setOpen] = useState(false);
  const on = project.indexOf(t.id) >= 0,
    mine = eng.installed.indexOf(t.id) >= 0,
    stock = !mine && tuneStockInstalled(t.id, eng.carb);
  const r = tuningFor(t, eng, bike);
  const spec = tuneStepSpec(t, eng);
  const eff = t.eff || [t.power > 0 && "+" + tuneGain([t], eng, true) + "% мощности", t.wear && wearTxt(t), t.saves && !t.wear && "бережёт мотор"].filter(Boolean).join(" · ");
  let guide = null;
  try {
    guide = TUNE_GUIDE[t.id] && guidesFor(eng).find(g => g.id === TUNE_GUIDE[t.id]);
  } catch (e) {}
  return h("li", {
    className: "to" + (on ? " on" : "") + (mine || stock ? " done" : "")
  }, h("div", {
    className: "to-top"
  }, h("button", {
    type: "button",
    className: "to-name",
    "aria-expanded": open,
    onClick: () => setOpen(!open)
  }, h("b", null, t.title), eff && h("span", {
    className: "to-eff"
  }, eff), h("span", {
    className: "to-price"
  }, mine ? "стоит у тебя" : stock ? "стоит с завода" : tunePrice(t), h("i", null, open ? " · свернуть" : " · подробнее"))), !mine && !stock && h("button", {
    type: "button",
    className: "to-btn" + (on ? " on" : ""),
    "aria-pressed": on,
    "aria-label": (on ? "Убрать из проекта: " : "В проект: ") + t.title,
    onClick: () => toggleProject(t)
  }, h(Icon, {
    n: on ? "check" : "plus",
    s: 20
  }))), open && h("div", {
    className: "to-detail"
  }, t.body && h("p", null, t.body), spec && spec !== t.body && h("p", {
    className: "tr-spec"
  }, spec), r.note && r.note !== spec && h("p", {
    className: "tr-spec"
  }, r.note), t.risk && h("p", {
    className: "to-risk"
  }, "Если сделать не так: ", t.risk), t.wear && h("p", {
    className: "muted small"
  }, wearTxt(t), t.wearOf ? " — изнашивается: " + t.wearOf : ""), !t.svc && t.hi !== 0 && !stock && h("div", {
    className: "to-shops"
  }, h("span", null, "Где купить:"), SHOPS.filter(sh => sh[0] !== "AliExpress").map(sh => h("a", {
    key: sh[0],
    className: "chip",
    href: shopHref(sh, tuneShopQuery(t, eng, bike)),
    target: "_blank",
    rel: "noopener sponsored",
    title: shopAd(sh) || undefined
  }, shopLabel(sh)))), h("div", {
    className: "chips"
  }, guide && h("button", {
    type: "button",
    className: "chip",
    onClick: () => go("repair", guide.id)
  }, "Как поставить"), !stock && h("button", {
    type: "button",
    className: "chip",
    onClick: () => toggleInstalled(t.id)
  }, mine ? "Убрать «стоит у меня»" : "Уже стоит у меня"))));
}
/* узлы: аккордеон, в каждом — варианты под этот мотор и класс */
function TuneNodes({
  eng,
  bike,
  project,
  toggleProject,
  setProject,
  toggleInstalled,
  go,
  flash,
  onEdit
}) {
  const h = React.createElement;
  const efi = eng.groups.indexOf("efi") >= 0;
  const [open, setOpen] = useState(() => load("tuneNode", efi ? "exhaust" : "fuel"));
  const tog = id => {
    const v = open === id ? "" : id;
    setOpen(v);
    save("tuneNode", v);
  };
  const row = !efi && typeof carbUpFor === "function" ? carbUpFor(eng) : null;
  const ok = TUNING.filter(t => tuningFor(t, eng, bike).ok);
  const by = {};
  ok.forEach(t => (by[tuneNode(t)] = by[tuneNode(t)] || []).push(t));
  /* карбюратор: сначала лестница вариантов по порядку, потом жиклёры и остальное */
  const lad = row ? (row.ladder || []).concat(row.boreCarb ? [row.boreCarb] : []) : [];
  const rank = t => {
    const i = lad.indexOf(t.id);
    return i >= 0 ? i : t.id === "jets" ? 50 : 60;
  };
  /* выхлоп — по цене, от дешёвой копии к оригиналу и полной системе; набивка, термозащита и прочие мелочи — в конце */
  const exMain = t => /^ex-|^silencer2t$/.test(t.id) ? 0 : t.id === "full" ? 1 : /^(pipe|header)$/.test(t.id) ? 2 : 3,
    lo = t => t.lo != null ? t.lo : t.price;
  Object.keys(by).forEach(k => by[k].sort(k === "fuel" ? (a, b) => rank(a) - rank(b) : k === "exhaust" ? (a, b) => exMain(a) - exMain(b) || lo(a) - lo(b) : (a, b) => b.power - a.power || a.price - b.price));
  const T = id => ok.find(x => x.id === id);
  const bore = row && T(row.bore),
    bc = bore && T(row.boreCarb);
  const kit = bore ? [bore, bc, T("jets")].filter(Boolean).filter(t => eng.installed.indexOf(t.id) < 0 && !tuneStockInstalled(t.id, eng.carb)) : [];
  const kitIn = kit.length > 0 && kit.every(t => project.indexOf(t.id) >= 0);
  const opt = t => h(TuneOpt, {
    key: t.id,
    t: t,
    eng: eng,
    bike: bike,
    project: project,
    toggleProject: toggleProject,
    toggleInstalled: toggleInstalled,
    go: go
  });
  const guide = id => {
    try {
      return guidesFor(eng).some(g => g.id === id);
    } catch (e) {
      return false;
    }
  };
  const nodeSub = (id, list) => {
    const n = list.length,
      inP = list.filter(t => project.indexOf(t.id) >= 0).length;
    const now = id === "fuel" && !efi ? "сейчас " + String(eng.carb || "—").replace(/\s*\(.*$/, "") + " · " : "";
    return now + n + " " + plural(n, "вариант", "варианта", "вариантов") + (inP ? " · в проекте " + inP : "");
  };
  return h("div", {
    className: "panel tnodes"
  }, TUNE_NODES.filter(nd => (by[nd[0]] || []).length).map(nd => {
    const id = nd[0],
      list = by[id],
      isOpen = open === id;
    const title = id === "fuel" && efi ? "Впрыск и прошивка" : id === "drive" && !hasChain(eng) ? eng.cvt ? "Вариатор" : "Сцепление и привод" : nd[1];
    return h("div", {
      key: id,
      className: "tn" + (isOpen ? " open" : ""),
      id: "tn-" + id
    }, h("button", {
      type: "button",
      className: "tn-head",
      "aria-expanded": isOpen,
      onClick: () => tog(id)
    }, h("span", null, h("b", null, title), h("small", null, nodeSub(id, list))), h("i", {
      "aria-hidden": "true"
    }, "▾")), isOpen && h("div", {
      className: "tn-body"
    }, id === "fuel" && row && row.tip && h("p", {
      className: "callout info tn-tip"
    }, row.tip), h("ul", {
      className: "to-list"
    }, list.filter(t => !bore || t.id !== row.boreCarb || lad.indexOf(t.id) < (row.ladder || []).length).map(opt)), id === "fuel" && bore && h("div", {
      className: "tc-card" + (kitIn ? " on" : "")
    }, h("span", {
      className: "tc-kick"
    }, "Мощнее — с бигбором"), h("b", {
      className: "tc-name"
    }, bore.title, bc ? " + " + bc.title.replace(/^Карбюратор\s*/, "").replace(/\s*(вместо|под)\s.*$/, "") : ""), h("p", null, row.boreNote), kit.length > 0 ? h("button", {
      type: "button",
      className: "btn sm" + (kitIn ? " on" : ""),
      onClick: () => {
        if (kitIn) setProject(project.filter(x => !kit.some(t => t.id === x)));else {
          const add = kit.filter(t => project.indexOf(t.id) < 0).map(t => t.id);
          setProject(project.filter(x => !add.some(a => tuneExcl(a).indexOf(x) >= 0)).concat(add));
          add.forEach(() => bumpStat("tune"));
          flash("Бигбор с карбюратором — в проекте");
        }
      }
    }, kitIn ? "Комплект в проекте" : "Цилиндр + карбюратор + жиклёры в проект") : h("span", {
      className: "tr-role r-main"
    }, "уже стоит")), id === "fuel" && row && row.nuance && row.nuance.length > 0 && h("details", {
      className: "tn-nuance"
    }, h("summary", null, "Что учесть с карбюратором · ", row.nuance.length), h("ul", null, row.nuance.map(x => h("li", {
      key: x
    }, x)))), id === "fuel" && !efi && h("div", {
      className: "chips"
    }, guide("carb-sync") && h("button", {
      type: "button",
      className: "chip",
      onClick: () => go("repair", "carb-sync")
    }, "Подбор жиклёра по свече"), guide("carb-clean") && h("button", {
      type: "button",
      className: "chip",
      onClick: () => go("repair", "carb-clean")
    }, "Чистка карбюратора"), onEdit && h("button", {
      type: "button",
      className: "chip",
      onClick: onEdit
    }, "Поставил другой — указать")), id === "exhaust" && h("p", {
      className: "muted small tn-foot"
    }, "Любая банка или прямоток без подбора жиклёров (на инжекторе — без прошивки) даёт громкость, а не мощность.")));
  }));
}
function Tuning({
  eng,
  bike,
  cu,
  project: project0,
  setProject,
  toggleProject,
  toggleInstalled,
  go,
  flash,
  onEdit
}) {
  const h = React.createElement;
  const [goal, setGoal] = useState(() => load("tuneGoal2", ""));
  const pickGoal = id => {
    const v = goal === id ? "" : id;
    setGoal(v);
    save("tuneGoal2", v);
  };
  const fl = flash || (() => {});
  const installedItems = TUNING.filter(t => eng.installed.indexOf(t.id) >= 0);
  const chosen = TUNING.filter(t => project0.indexOf(t.id) >= 0);
  const before = tuneMeters(eng, installedItems),
    after = tuneMeters(eng, installedItems.concat(chosen)),
    wear = tuneWear(installedItems.concat(chosen));
  const baseSp = speedFor(eng, bike, cu, installedItems),
    afterSp = speedFor(eng, bike, cu, installedItems.concat(chosen));
  const parts = chosen.filter(t => !t.svc),
    svcs = chosen.filter(t => t.svc);
  const totLo = parts.reduce((s, t) => s + (t.lo != null ? t.lo : t.price), 0),
    totHi = parts.reduce((s, t) => s + (t.hi != null ? t.hi : t.price), 0);
  const has = id => project0.indexOf(id) >= 0 || eng.installed.indexOf(id) >= 0 || tuneStockInstalled(id, eng.carb);
  const isAir = eng.groups.indexOf("air") >= 0,
    isLiq = eng.groups.indexOf("liquid") >= 0,
    isCarb = eng.groups.indexOf("carb") >= 0;
  const gainAll = tuneGain(installedItems.concat(chosen), eng);
  /* чего не хватает проекту: коротко и с кнопкой «Добавить» */
  const BREATH = ["filter", "slip", "full", "header", "pipe", "cam", "porting"].concat(TUNE_BORE, TUNE_CARB_IDS, TUNING.filter(t => /^ex-/.test(t.id)).map(t => t.id));
  const fixes = [];
  if (gainAll > 0 && isAir && eng.groups.indexOf("2t") < 0 && !has("oilcool") && eng.groups.indexOf("big") >= 0) fixes.push(["Нужен маслорадиатор — иначе перегрев", "oilcool"]);
  if (gainAll > 0 && isLiq && !has("fan") && eng.stroke !== "2T") fixes.push(["Нужен вентилятор радиатора", "fan"]);
  if (isCarb && chosen.some(t => BREATH.indexOf(t.id) >= 0) && !has("jets")) fixes.push(["Нужен подбор жиклёров — без него прибавки почти нет", "jets"]);
  if (gainAll >= 12 && eng.groups.indexOf("big") >= 0 && !has("clutch")) fixes.push(["Нужны усиленные пружины сцепления", "clutch"]);
  if (eng.groups.indexOf("efi") >= 0 && chosen.some(t => t.id === "filter" || t.id === "full" || /^ex-/.test(t.id)) && !has("ecu") && !has("jp-ecu")) fixes.push(["Нужна прошивка ЭБУ — иначе бедная смесь", "ecu"]);
  chosen.forEach(t => {
    if (!t.withBore) return;
    if (!t.withBore.split("|").some(id => has(id))) fixes.push([t.title.replace(/\s*\(.*?\)/g, "") + " — только вместе с бигбором, на стоке пропадёт низ", null]);
  });
  if (eng.groups.indexOf("cvt") >= 0 && chosen.some(t => TUNE_BORE.indexOf(t.id) >= 0) && !has("cvt-rollers")) fixes.push(["Ролики вариатора подобрать заново — иначе мотор не выйдет на обороты мощности", "cvt-rollers"]);
  if (chosen.some(t => t.id === "filter")) fixes.push(["Нулевик пропитывать и чистить после 2–3 пыльных выездов", null]);
  if (wear.hi >= 25) fixes.push(["Масло менять в 1,5–2 раза чаще", null]);
  const fixItem = id => {
    const t = id && TUNING.find(x => x.id === id);
    return t && tuningFor(t, eng, bike).ok ? t : null;
  };
  const stat = (label, val, sub, cls) => h("div", {
    className: "pj-stat" + (cls ? " " + cls : "")
  }, h("span", null, label), h("b", null, val), sub && h("small", null, sub));
  const tags = t => [t.power > 0 && "+" + tuneGain([t], eng, true) + "%", t.wear && wearTxt(t)].filter(Boolean).join(" · ");
  const toProject = () => {
    const el = document.getElementById("tune-project");
    if (el) el.scrollIntoView({
      behavior: "smooth",
      block: "start"
    });
  };
  const proj = chosen.length > 0 && h("div", {
    className: "tstand panel has",
    id: "tune-project"
  }, h("div", {
    className: "panel-head"
  }, h("h2", null, "Мой проект · ", chosen.length), h("button", {
    className: "link",
    onClick: () => setProject([])
  }, "Сбросить")), h("div", {
    className: "pj-stats"
  }, stat("Мощность", before.hp + " → " + after.hp, "л.с., оценка", after.gain > before.gain ? "up" : ""), stat("Макс. скорость", baseSp.v + (afterSp.v !== baseSp.v ? " → " + afterSp.v : ""), "км/ч", afterSp.v > baseSp.v ? "up" : afterSp.v < baseSp.v ? "down" : ""), stat("Ресурс мотора", wear.hi > 0 ? wearRange(wear.lo, wear.hi) : "как с завода", wear.hi > 0 ? "раньше переборка" : "", wear.hi > 0 ? "down" : "up"), stat("Детали", (totLo === totHi ? "" : num(totLo) + "–") + rub(totHi), "без установки")), h(Dyno, {
    eng: eng,
    items: installedItems.concat(chosen)
  }), h("ul", {
    className: "plist"
  }, chosen.map(t => h("li", {
    key: t.id
  }, h("span", null, t.title.replace(/\s*\(.*?\)/g, ""), tags(t) && h("small", {
    className: "pl-tags" + (t.wear ? " bad" : "")
  }, tags(t))), h("span", {
    className: "pl-r"
  }, h("span", {
    className: "price"
  }, tunePrice(t)), h("button", {
    className: "mini",
    "aria-label": "Убрать",
    onClick: () => toggleProject(t)
  }, h(Icon, {
    n: "close",
    s: 14
  })))))), svcs.length > 0 && h("p", {
    className: "muted small"
  }, "+ работа мастера ≈ ", rub(svcs.reduce((s, t) => s + t.price, 0))), fixes.length > 0 && h("ul", {
    className: "pj-fix"
  }, fixes.map(f => {
    const it = fixItem(f[1]);
    return h("li", {
      key: f[0]
    }, h("span", null, f[0]), it && h("button", {
      className: "btn sm",
      onClick: () => toggleProject(it)
    }, "Добавить"));
  })), h("details", {
    className: "pj-how"
  }, h("summary", null, "Как считаем"), h("p", {
    className: "muted small"
  }, "Мощность — на коленвале, на колесе на 10–15% меньше. Фильтр, выпуск, карбюратор и распредвал упираются в одно, поэтому вместе дают меньше суммы. Без подбора жиклёров прибавка урезана. Цены — за деталь без установки, по магазинам РФ.")));
  return h(React.Fragment, null, h("div", {
    className: "panel tgoal-panel"
  }, h("div", {
    className: "tg-head"
  }, h("h2", null, "Тюнинг ", cu.nick || bike.name), h("small", null, TUNE_CLASS_T[tuneClassOf(bike)])), chosen.length > 0 && h("button", {
    type: "button",
    className: "tg-proj",
    onClick: toProject
  }, "В проекте ", chosen.length, " · ", before.hp !== after.hp ? before.hp + " → " + after.hp + " л.с. · " : "", (totLo === totHi ? "" : num(totLo) + "–") + rub(totHi), " ↓"), h("p", {
    className: "tg-q"
  }, "Быстрый подбор под цель:"), h("div", {
    className: "tgoals",
    role: "group",
    "aria-label": "Быстрый подбор под цель"
  }, TUNE_GOALS2.map(g => h("button", {
    key: g.id,
    type: "button",
    "aria-pressed": goal === g.id,
    className: "tgoal" + (goal === g.id ? " on" : ""),
    onClick: () => pickGoal(g.id)
  }, h(Icon, {
    n: g.ico,
    s: 18
  }), g.t))), goal && h(TuneGoalRecipe, {
    eng: eng,
    bike: bike,
    cu: cu,
    goal: goal,
    project: project0,
    toggleProject: toggleProject,
    setProject: setProject,
    flash: fl
  })), h("h3", {
    className: "ts-title"
  }, "По узлам"), h(TuneNodes, {
    eng: eng,
    bike: bike,
    project: project0,
    toggleProject: toggleProject,
    setProject: setProject,
    toggleInstalled: toggleInstalled,
    go: go,
    flash: fl,
    onEdit: onEdit
  }), proj, hasChain(eng) && h(Fold, {
    title: "Звёзды: разгон или скорость",
    sub: "Что даст другая пара звёзд"
  }, h(Sprockets, {
    eng: eng,
    bike: bike,
    cu: cu,
    items: installedItems.concat(chosen)
  })), isCarb && h(Fold, {
    title: "Жиклёры под погоду и высоту",
    sub: "С завода главный " + eng.jetMain
  }, h(JetWeather, {
    eng: eng
  })));
}
/* ===== Запчасти ===== */
function PartsPage(props) {
  const {
    cart
  } = props;
  return /*#__PURE__*/React.createElement("section", {
    className: "page"
  }, /*#__PURE__*/React.createElement(PageHero, {
    icon: "cart",
    kicker: props.eng.code,
    title: /*#__PURE__*/React.createElement(React.Fragment, null, "\u0417\u0430\u043F\u0447\u0430\u0441\u0442\u0438 ", /*#__PURE__*/React.createElement("span", {
      className: "grad"
    }, "\u043F\u043E\u0434 \u0442\u0432\u043E\u0439 \u043C\u043E\u0442\u043E\u0440")),
    sub: "Детали под твой мотор: аналоги, сложность установки, где купить.",
    stats: [[cart.length + " " + plural(cart.length, "деталь", "детали", "деталей"), "в корзине"], [rub(cartTotal(cart)), "на сумму"]]
  }), /*#__PURE__*/React.createElement(Parts, props));
}

/* ===== ИИ: контекст ===== */
/* ИИ видит не только свой мотоцикл: модели и моторы, названные в вопросе, ищем по всей базе */
function aiLookup(text) {
  const toks = bfTokens(String(text).replace(/[?!.,;:()«»"]/g, " ")).filter(t => t.length >= 3 || /\d/.test(t) && /[a-zа-я]/.test(t));
  if (!toks.length) return "";
  const hit = [];
  BIKES.forEach(b => {
    if (b.brand === "Любая модель" || hit.length >= 8) return;
    const nb = bfNorm(b.brand),
      nn = bfNorm(b.name);
    const brandHit = toks.some(t => bfHas(nb, t)),
      nameHit = toks.some(t => t.length >= 2 && bfHas(nn, t) && !bfHas(nb, t));
    if (brandHit && nameHit) hit.push(b);
  });
  /* моторы — по коду с буквами («nb300», «172fmm»); голое число («250») подходит слишком многим, его берём, только если моделей не нашлось */
  const used = t => hit.some(b => bfHas(bfNorm(b.name), t));
  const engToks = toks.filter(t => !used(t) && (/[a-zа-я]/.test(t) && /\d/.test(t) || !hit.length && /^\d{3}$/.test(t)));
  const engs = Object.keys(ENGINES).filter(id => engToks.some(t => bfHas(bfNorm(ENGINES[id].code + " " + (ENGINE_AKA[id] || "")), t))).slice(0, 3);
  if (!hit.length && !engs.length) return "";
  const line = e => e.code + " — " + e.cc + " см³, " + e.hp + " л.с., " + e.stroke + ", " + e.cam + ", " + e.cooling + ", питание: " + e.carb + ", свеча " + e.spark + ", клапаны " + e.valveIn + "/" + e.valveEx + ", масло " + e.oil + " " + e.oilVol;
  return "\n\n=== ИЗ БАЗЫ ПО ВОПРОСУ (другие модели и моторы) ===\n" + hit.map(b => b.brand + " " + b.name + " (" + b.type + "): " + b.versions.map(v => (v.years ? v.years + ": " : "") + line(ENGINES[v.engine])).join("; ")).concat(engs.map(id => "Мотор " + line(ENGINES[id]))).join("\n");
}
/* База знаний сайта по вопросу: подходящие инструкции (с цифрами этого мотора), проверка по неисправности и вероятные
   причины — через тот же поиск, что на сайте. ИИ берёт цифры отсюда и даёт ссылку на страницу с подробностями. */
const AI_STOP = "как что где когда почему зачем нет не да на в во и с со у к по от до за из мой моя моё мои мне меня мотоцикл мотоцикла мотоцикле питбайк питбайка мот мота байк байка какое какой какая какие лить делать надо нужно сделать это после при очень если или уже есть был была было стал стала стало можно ли чем там тут сам сама".split(" ");
function aiWords(t) {
  return String(t || "").toLowerCase().replace(/ё/g, "е").split(/[^a-zа-я0-9]+/).filter(w => w.length >= 4 && AI_STOP.indexOf(w) < 0);
}
/* слова «одного корня»: общий префикс не короче 4 букв и не короче (короткое слово − 2) — «клапана/клапанов», «искры/искра» */
function aiSame(a, b) {
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i++;
  /* короткий общий префикс (4 буквы) — только у коротких слов: «горячую» и «горят» — не одно и то же */
  return i >= Math.max(4, Math.min(a.length, b.length) - 2) && (i >= 5 || Math.max(a.length, b.length) <= 6);
}
function aiKnowledge(text, eng) {
  const q = aiWords(String(text || "").slice(0, 300));
  if (!q.length) return "";
  const score = t => {
    const w = aiWords(t);
    return w.length ? q.filter(x => w.some(y => aiSame(x, y))).length : 0;
  };
  const res = [];
  guidesFor(eng).forEach(g => res.push({ type: "Инструкция", k: "g" + g.id, s: score(g.title) }));
  diagFor(eng).forEach(d => res.push({ type: "Проверка", k: "d" + d.id, s: score(d.title) + 0.5 }));
  [].concat.apply([], SYMPTOMS.map(c => c.items)).filter(i => symOk(i, eng)).forEach(sy => res.push({ type: "Симптом", k: "s" + sy[0], s: score(sy[1]) }));
  CAUSES.filter(c => okFor(c, eng)).forEach(c => res.push({ type: "Причина", k: "c" + c.id, s: score(c.t) - 0.5 }));
  const best = res.filter(r => r.s >= 1).sort((a, b) => b.s - a.s);
  if (!best.length) return "";
  /* только то, что совпало почти так же хорошо, как лучшее — иначе ИИ получит лишнее */
  for (let i = best.length - 1; i >= 0; i--) if (best[i].s < best[0].s - 1) best.splice(i, 1);
  const res2 = best;
  const pick = (type, n) => res2.filter(r => r.type === type).slice(0, n);
  const out = [];
  pick("Инструкция", 2).forEach(r => {
    const g = GUIDES.find(x => x.id === r.k.slice(1));
    if (g) out.push("Инструкция «" + g.title + "» (" + [g.time, g.diff].filter(Boolean).join(", ") + "), страница: https://motohelper.ru/m/remont/" + g.id + "/\n" + g.steps.map((st, i) => i + 1 + ". " + sub(st, eng)).join("\n"));
  });
  pick("Проверка", 1).forEach(r => {
    const d = DIAG.find(x => x.id === r.k.slice(1));
    if (d) out.push("Проверка «" + d.title + "», страница: https://motohelper.ru/m/polomka/" + d.id + "/\n" + d.steps.map((st, i) => {
      const ends = [[st.no || "Нет", st.onNo], [st.yes || "Да", st.onYes]].filter(x => x[1] && typeof x[1] === "object").map(x => x[0] + " → " + x[1].result + ": " + sub(x[1].action, eng));
      return i + 1 + ". " + sub(st.q, eng) + (ends.length ? " (" + ends.join("; ") + ")" : "");
    }).join("\n"));
  });
  const syms = pick("Симптом", 2).map(r => r.k.slice(1));
  const causes = [];
  if (syms.length) CAUSES.filter(c => okFor(c, eng) && syms.some(sy => c.w[sy])).sort((a, b) => syms.reduce((s, sy) => s + (b.w[sy] || 0), 0) - syms.reduce((s, sy) => s + (a.w[sy] || 0), 0)).slice(0, 4).forEach(c => causes.push(c));
  pick("Причина", 2).forEach(r => {
    const c = CAUSES.find(x => x.id === r.k.slice(1));
    if (c && causes.indexOf(c) < 0) causes.push(c);
  });
  if (causes.length) out.push("Вероятные причины (по базе, от частых к редким):\n" + causes.slice(0, 5).map(c => "- " + c.t + ". Проверить: " + (c.check || []).map(x => sub(x, eng)).join(" ") + (c.fix ? " Исправить: " + sub(c.fix, eng) : "")).join("\n"));
  if (!out.length) return "";
  const txt = out.join("\n\n");
  return "\n\n=== ИЗ БАЗЫ MOTOHELPER ПО ВОПРОСУ ===\n" + (txt.length > 4000 ? txt.slice(0, 4000) + "…" : txt);
}
function aiCardBase(eng, bike, ver, cu, mt) {
  /* электромотоцикл: мотор + батарея, без масла, свечей, клапанов и карбюратора — так и говорим ИИ, чтобы не советовал ДВС-ремонт */
  if (isEV(eng)) {
    const fk = typeof forkRows === "function" ? forkRows(bike) : [];
    return ["Мотоцикл: " + bike.brand + " " + bike.name + (cu.nick ? " («" + cu.nick + "»)" : "") + ", тип: " + bike.type + ".", "ЭТО ЭЛЕКТРОМОТОЦИКЛ: двигателя внутреннего сгорания, масла в моторе, свечей, клапанов, карбюратора, воздушного фильтра, сцепления и КПП НЕТ — не советуй их проверять или менять."].concat(evSpecRows(eng).map(r => r[0] + ": " + r[1] + "."), ["Обслуживание: " + EV_TO.map(r => r[0] + " — " + r[1]).join("; ") + ".", fk.length ? "Масло в вилке (из мануала): " + fk.map(r => r[0] + " — " + r[1]).join("; ") + "." : "Объёма масла в вилке в базе нет.", "Известные слабые места: " + eng.issues.map(i => i.t + " (" + i.fix + ")").join("; "), "Силовую проводку, батарею и контроллер под напряжением сам не вскрывай — это работа для сервиса."]).join("\n");
  }
  const S = eng.stock,
    efi = eng.groups.indexOf("efi") >= 0;
  const L = [];
  L.push("Мотоцикл: " + bike.brand + " " + bike.name + (cu.nick ? " («" + cu.nick + "»)" : "") + ", тип: " + bike.type + ".");
  L.push("Двигатель: " + eng.name + ", код " + eng.code + (eng.swapped ? " — СВАП, с завода стоял " + ENGINES[ver.engine].code : "") + ".");
  L.push("Схема: " + eng.stroke + ", " + eng.cam + "; охлаждение: " + eng.cooling + "; объём " + eng.cc + " см³; мощность около " + eng.hp + " л.с. (сток " + eng.stockHp + "); компрессия " + eng.compression + "; топливо " + eng.fuel + "; зажигание " + eng.ignition + "; привод ГРМ: " + eng.timing + "; запуск: " + eng.start + "; КПП: " + eng.gearbox + ".");
  if (efi) L.push("Питание: инжектор. Холостой ход " + eng.idle + ".");else L.push("Карбюратор: " + eng.carb + (eng.carb !== S.carb ? " (с завода " + S.carb + ")" : "") + "; главный жиклёр " + eng.jetMain + "; холостой " + eng.jetPilot + "; игла " + eng.needle + "; холостой ход " + eng.idle + " об/мин" + (eng.jetsFromPreset ? " (жиклёры типовые для карбюратора, точные владелец не указал)" : "") + ".");
  /* тюнинг карбюратора: что ставят вместо заводского — те же рекомендации, что в разделе «Тюнинг» */
  const cup = !efi && typeof carbUpFor === "function" ? carbUpFor(eng) : null;
  if (cup) {
    const tt = id => {
      const t = id && TUNING.find(x => x.id === id);
      return t && tuningFor(t, eng).ok ? t : null;
    };
    const up = tt(cup.up),
      bore = tt(cup.bore),
      bc = tt(cup.boreCarb);
    const lad = (cup.ladder || []).map(tt).filter(Boolean);
    L.push("Карбюратор побольше (рекомендации базы): " + (cup.tip || "") + (lad.length ? " Варианты по порядку: " + lad.map(t => t.title + " (" + tuneCarbSpec(t, eng) + ")").join("; ") + "." : "") + (cup.nuance ? " Нюансы: " + cup.nuance.join(" ") : "") + (bore ? " С бигбором (" + bore.title + "): " + (bc ? bc.title + ". " : "") + cup.boreNote : ""));
  }
  const kick = eng.groups.indexOf("kick") >= 0,
    est = eng.groups.indexOf("estart") >= 0;
  L.push("Запуск: " + eng.start + (cu.start ? " (так у владельца, с завода — " + (ENGINES[cu.engine] || ENGINES[ver.engine]).start + ")" : "") + ". " + (!kick ? "КИКСТАРТЕРА НА ЭТОМ МОТОРЕ НЕТ — не предлагай проверять или чинить кик. " : "") + (!est ? "ЭЛЕКТРОСТАРТЕРА НЕТ — запуск только кикстартером. " : "") + "КПП: " + eng.gearbox + ". ГРМ: " + (eng.timing || "—") + ".");
  /* привод на колесо — чтобы не советовать цепь скутеру или кардану */
  const gr = k => eng.groups.indexOf(k) >= 0;
  L.push("Привод на колесо: " + (gr("cvt") ? "вариатор с ремнём и редуктор — цепи, звёзд и ручной коробки нет" : gr("shaft") ? "кардан — цепи и звёзд нет" : gr("belt") ? "зубчатый ремень — цепи нет" : "цепь и звёзды") + ".");
  if (eng.stroke === "4T") L.push("Клапаны на холодную: впуск " + eng.valveIn + ", выпуск " + eng.valveEx + ", интервал " + kmHours(eng.valveInt, eng, bike) + ".");
  L.push(eng.hours ? "Обслуживание — по моточасам (кроссовая техника / питбайк)" + (eng.oilInt ? ": масло каждые " + eng.oilInt + " моточ." : "") + ". Пробег считай в моточасах, км — только для ориентира." : "Обслуживание — по пробегу: масло каждые " + eng.oilInt + " км.");
  L.push("Свеча " + eng.spark + ", зазор " + eng.gap + ", затяжка " + eng.sparkTorque + ". Масло " + eng.oil + ", " + eng.oilVol + (eng.coolant ? ". Антифриз " + eng.coolant : "") + ".");
  const inst = TUNING.filter(t => eng.installed.indexOf(t.id) >= 0).map(t => t.title);
  if (inst.length) L.push("Установлено владельцем: " + inst.join(", ") + ".");
  if (cu.notes) L.push("Заметки владельца: " + cu.notes);

  const exNames = {
    oilVol: "объём масла",
    coolant: "антифриз",
    spark: "свеча",
    gap: "зазор свечи",
    sparkTorque: "затяжка свечи",
    valveIn: "зазор впуска",
    valveEx: "зазор выпуска",
    torque: "крутящий момент",
    compression: "компрессия",
    jetMain: "главный жиклёр",
    jetPilot: "жиклёр ХХ",
    needle: "игла",
    carb: "карбюратор",
    idle: "холостые",
    gearbox: "КПП"
  };
  const ex = Object.keys(exNames).filter(k => isEx(eng, k) && (!S || String(eng[k]) === String(S[k]))).map(k => exNames[k]);
  L.push(ex.length ? "Сверено с руководством производителя или официального дилера: " + ex.join(", ") + ". Остальные цифры — типовые для мотора такого класса: так и говори, когда их называешь." : "Цифры по этому мотору — типовые для его класса, заводских данных в базе нет: когда называешь цифру, говори, что она типовая, и советуй сверить с мануалом.");
  if (eng.torq && eng.torq.length) L.push("Моменты затяжки из руководства этого мотора: " + eng.torq.map(t => (t[2] || t[0]) + " — " + t[1]).join("; ") + ".");
  const cr = crossRows(bike);
  if (cr.length) L.push("Аналоги расходников этой модели (каталоги HiFlo, K&N, EBC, Yuasa; называй номер и советуй сверить по году): " + cr.map(r => r[0] + " — " + r[1]).join("; ") + ".");
  const fk = typeof forkRows === "function" ? forkRows(bike) : [];
  L.push(fk.length ? "Масло в вилке (из мануала этой модели, называй дословно): " + fk.map(r => r[0] + " — " + r[1]).join("; ") + "." : "Объёма масла в вилке для этой модели в базе нет — не называй цифру как точную: советуй менять по уровню из мануала вилки, одинаково в обоих перьях.");
  if (isPremix(eng)) L.push("Смазка смесью (premix): на 1 л бензина при 1:50 — 20 мл масла, 1:40 — 25 мл, 1:33 — 30 мл.");
  L.push("Известные слабые места этого мотора: " + eng.issues.map(i => i.t + " (" + i.fix + ")").join("; "));
  return L.join("\n");
}
function aiCard(eng, bike, ver, cu, mt) {
  let s = aiCardBase(eng, bike, ver, cu, mt);
  if (isEV(eng)) return s;
  try {
    const sp = speedFor(eng, bike, cu, TUNING.filter(t => eng.installed.indexOf(t.id) >= 0));
    s += "\nМакс. скорость (оценка приложения): " + sp.v + " км/ч, звёзды " + sp.front + "/" + sp.rear + ", ограничение: " + (sp.limit === "power" ? "мощность" : "отсечка");
  } catch (e) {}
  return s;
}
function aiCatalog(eng, max) {
  const list = PARTS.filter(p => partFor(p, eng, window.mhBike));
  const own = list.filter(p => p.fit && p.fit.indexOf(eng.id) >= 0);
  const rest = list.filter(p => own.indexOf(p) < 0);
  return own.concat(rest).slice(0, max || 220).map(p => p.id + "|" + p.name + "|" + p.price).join("\n");
}
const AI_RULES = "Ты — ИИ-механик в приложении MotoHelper. Помогаешь владельцам мотоциклов, питбайков и мопедов (от китайских эндуро до японских и европейских моделей) с диагностикой и ремонтом. Отвечай по-русски, по делу, простым гаражным языком, без воды. Начинай сразу с сути — без приветствий и вступлений вроде «Привет» или «Отличный вопрос».\n" + "Правила:\n" + "1. Опирайся на карточку мотоцикла ниже: там характеристики именно этого экземпляра с изменениями владельца. Если нужного числа нет — так и скажи и дай типовой диапазон с пометкой «сверь с мануалом».\n" + "2. Диагностику веди от простого и дешёвого к сложному. Если данных мало — задай 1–2 уточняющих вопроса и остановись.\n" + "3. Для ремонта: пронумерованные шаги, нужный инструмент, на что обратить внимание.\n" + "4. Безопасность: если неисправность угрожает безопасности (тормоза, течь бензина, заклинивание), прямо скажи не ездить. Сложные работы (расточка, коленвал, сварка рамы) — советуй сервис.\n" + "5. Если советуешь купить или заменить деталь из каталога ниже, ставь метку [[p:ID]] сразу после её названия, например «замени ремкомплект карбюратора [[p:rk-pe30]]» — под ответом появится кнопка «в корзину». Не больше 3 меток на ответ и только для того, что действительно нужно купить (не для деталей, которые просто упоминаешь). Используй только ID из каталога, не выдумывай.\n" + "6. Форматирование: короткие абзацы, списки через «- » или «1. », важное выделяй **жирным**. Без таблиц и без заголовков крупнее «### ».\n" + "7. Ответ обычно до 250 слов, если пользователь не просит подробнее.\n" + "8. Если ниже есть раздел «ИЗ БАЗЫ MOTOHELPER» — опирайся на него в первую очередь и бери цифры оттуда. Если ответ основан на инструкции или проверке оттуда, закончи строкой «Подробно: <ссылка на страницу>».\n" + "9. Ты — основной механик MotoHelper: не отправляй человека в Telegram-бота, чаты или к другим ИИ.\n" + "10. Учитывай конструкцию именно этого мотора из карточки: запуск (кик / электростартер), охлаждение, питание, привод ГРМ, КПП. Если узла на моторе нет (например, кикстартера), не предлагай его проверять и не называй его поломки причиной. Если владелец пишет, что что-то снял или переделал, исходи из его слов, а не из заводской комплектации. У кроссовой техники и питбайков ресурс и регламент считай в моточасах.\n" + "11. Цифры, от которых зависит жизнь мотора и подвески (зазоры клапанов, объём масла, свеча, моменты затяжки, масло в вилке), бери только из карточки и раздела «ИЗ БАЗЫ MOTOHELPER», дословно, без округления и без «обычно у таких моторов». Если в карточке сказано, что цифра сверена с руководством, — не спорь с ней. Если нужной цифры в карточке нет — прямо скажи, что точной цифры в базе нет, дай типовой диапазон и пометь «типовое — сверь с мануалом». Под ответом человек видит автоматическую сверку твоих цифр с базой.\n" + "12. Это разговор, а не отдельные вопросы. Перед ответом перечитай переписку: что ты уже предлагал и что человек уже проверил или сделал. Не повторяй уже названные причины и проверки и не начинай заново со списка всех причин. Если человек пишет, что проверил или сделал и не помогло, — считай это исключённым и иди дальше: следующая по вероятности причина и один конкретный тест, который её подтвердит или исключит (что измерить или что должно получиться). Если простые причины исчерпаны — прямо скажи об этом и переходи к глубоким проверкам (компрессия, искра под нагрузкой, зазоры клапанов, разбор и продувка каналов карбюратора, подсос воздуха, фазы ГРМ) или посоветуй сервис.";

/* ===== Мини-markdown ===== */
function Inline({
  text,
  onPart,
  cartIds
}) {
  const out = [];
  const re = /(\*\*[^*]+\*\*|\[\[p:[\w-]+\]\]|`[^`]+`|https:\/\/motohelper\.ru\/[\w\-\/#=&.%]*[\w\/]|\*(?=[^\s*])[^*\n]*[^\s*]\*(?![\w*]))/g;
  let last = 0,
    m,
    k = 0;
  while (m = re.exec(text)) {
    if (m.index > last) out.push(text.slice(last, m.index));
    const tok = m[0];
    /* *курсив* — только если перед звёздочкой не буква/цифра (не «2*3*4») */
    if (tok[0] === "*" && tok[1] !== "*" && m.index > 0 && /[\w\u0400-\u04FF]/.test(text[m.index - 1])) continue;
    if (tok.startsWith("https://")) {
      out.push(/*#__PURE__*/React.createElement("a", {
        key: k++,
        href: tok,
        target: "_blank",
        rel: "noopener"
      }, tok.replace(/^https:\/\//, "")));
      last = m.index + tok.length;
      continue;
    }
    if (tok[0] === "*" && tok[1] !== "*") out.push(/*#__PURE__*/React.createElement("i", {
      key: k++
    }, tok.slice(1, -1)));else if (tok.startsWith("**")) out.push(/*#__PURE__*/React.createElement("b", {
      key: k++
    }, tok.slice(2, -2)));else if (tok.startsWith("`")) out.push(/*#__PURE__*/React.createElement("code", {
      key: k++
    }, tok.slice(1, -1)));else {
      /* метка детали [[p:ID]]: в тексте не показываем (детали — отдельной строкой под ответом, см. Md),
         убираем и пробел перед ней, чтобы не было «свечу .» */
      const prev = out[out.length - 1];
      if (typeof prev === "string") out[out.length - 1] = prev.replace(/\s+$/, "");
    }
    last = m.index + tok.length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}
function Md({
  text,
  onPart,
  cartIds
}) {
  const lines = text.split("\n");
  const blocks = [];
  let para = [],
    list = null;
  const flushP = () => {
    if (para.length) {
      blocks.push({
        t: "p",
        v: para.join(" ")
      });
      para = [];
    }
  };
  const flushL = () => {
    if (list) {
      blocks.push(list);
      list = null;
    }
  };
  lines.forEach(raw => {
    const l = raw.trim();
    if (!l) {
      flushP();
      flushL();
      return;
    }
    let m;
    /* таблица «| a | b |»: строка-разделитель «|---|» пропускается */
    if (/^\|.*\|$/.test(l)) {
      flushP();
      const cells = l.slice(1, -1).split("|").map(c => c.trim());
      if (cells.every(c => /^:?-{2,}:?$/.test(c))) return;
      if (!list || list.t !== "tb") {
        flushL();
        list = {
          t: "tb",
          v: []
        };
      }
      list.v.push(cells);
      return;
    }
    /* «---» / «***» — разделитель, не текст */
    if (/^([-*_])\1{2,}$/.test(l)) {
      flushP();
      flushL();
      return;
    }
    if (m = l.match(/^#{1,6}\s+(.*)/)) {
      flushP();
      flushL();
      blocks.push({
        t: "h",
        v: m[1]
      });
      return;
    }
    if (m = l.match(/^(\d+)[.)]\s+(.*)/)) {
      flushP();
      if (!list || list.t !== "ol") {
        flushL();
        list = {
          t: "ol",
          v: [],
          start: +m[1] || 1
        };
      }
      list.v.push(m[2]);
      return;
    }
    if (m = l.match(/^[-*•]\s+(.*)/)) {
      flushP();
      if (!list || list.t !== "ul") {
        flushL();
        list = {
          t: "ul",
          v: []
        };
      }
      list.v.push(m[1]);
      return;
    }
    flushL();
    para.push(l);
  });
  flushP();
  flushL();
  const I = t => /*#__PURE__*/React.createElement(Inline, {
    text: t,
    onPart: onPart,
    cartIds: cartIds
  });
  /* детали, которые механик советует купить, — одной строкой под ответом */
  const parts = onPart ? Array.from(new Set((text.match(/\[\[p:[\w-]+\]\]/g) || []).map(x => x.slice(4, -2)))).map(partById).filter(Boolean).slice(0, 6) : [];
  return /*#__PURE__*/React.createElement("div", {
    className: "md"
  }, blocks.map((b, i) => b.t === "h" ? /*#__PURE__*/React.createElement("h4", {
    key: i
  }, I(b.v)) : b.t === "p" ? /*#__PURE__*/React.createElement("p", {
    key: i
  }, I(b.v)) : b.t === "tb" ? /*#__PURE__*/React.createElement("div", {
    key: i,
    className: "md-table"
  }, /*#__PURE__*/React.createElement("table", null, /*#__PURE__*/React.createElement("tbody", null, b.v.map((row, j) => /*#__PURE__*/React.createElement("tr", {
    key: j
  }, row.map((c, n) => /*#__PURE__*/React.createElement(j === 0 ? "th" : "td", {
    key: n
  }, I(c)))))))) : b.t === "ol" ? /*#__PURE__*/React.createElement("ol", {
    key: i,
    start: b.start > 1 ? b.start : undefined
  }, b.v.map((x, j) => /*#__PURE__*/React.createElement("li", {
    key: j
  }, I(x)))) : /*#__PURE__*/React.createElement("ul", {
    key: i
  }, b.v.map((x, j) => /*#__PURE__*/React.createElement("li", {
    key: j
  }, I(x))))), parts.length > 0 && /*#__PURE__*/React.createElement("div", {
    className: "md-parts"
  }, parts.map(p => {
    const inC = cartIds.indexOf(p.id) >= 0;
    return /*#__PURE__*/React.createElement("button", {
      key: p.id,
      className: "part-tag" + (inC ? " in" : ""),
      onClick: () => onPart(p),
      title: inC ? "Уже в корзине" : "Добавить в корзину"
    }, /*#__PURE__*/React.createElement(Icon, {
      n: inC ? "check" : "plus",
      s: 13
    }), /*#__PURE__*/React.createElement("span", null, p.name), /*#__PURE__*/React.createElement("b", null, rub(p.price)));
  })));
}
/* ===== Сверка ответа ИИ с базой =====
   Под ответом механика — цифры из базы по теме вопроса (масло, клапаны, свеча, моменты, антифриз) с пометкой ✓ «по мануалу» или «типовое»,
   и предупреждение, если в ответе зазор клапанов, объём масла или свеча не совпадают с базой: ИИ может ошибиться, база — сверена. */
const FC_NUM = /(\d+(?:[.,]\d+)?)(?:\s*[–—-]\s*(\d+(?:[.,]\d+)?))?/g;
function fcRanges(str) {
  const out = [];
  String(str || "").replace(FC_NUM, (m, a, b) => {
    const x = parseFloat(a.replace(",", ".")), y = b ? parseFloat(b.replace(",", ".")) : x;
    out.push([Math.min(x, y), Math.max(x, y)]);
    return m;
  });
  return out;
}
const fcIn = (v, R, tol) => R.some(r => v >= r[0] - tol && v <= r[1] + tol);
/* без lookbehind в регулярке — его не понимает Safari старше 16.4, а ошибка разбора уронила бы всё приложение */
const fcSentences = t => String(t || "").replace(/\*\*/g, "").replace(/([.!?;])\s+/g, "$1\n").split(/\n+/);
const fcShort = x => String(x == null ? "" : x).replace(/\s*\([^)]*\)/g, "").trim();
const fcReal = x => x != null && /\d/.test(String(x)) && !/мануал/i.test(fcShort(x)) && String(x) !== "—";
function aiFactCheck(eng, q, a, bike) {
  if (!eng || !a) return null;
  const t = (String(q || "") + " " + String(a)).toLowerCase(), rows = [], warn = [];
  const mark = k => (Array.isArray(k) ? k : [k]).every(x => isEx(eng, x));
  const ql = String(q || "").toLowerCase();
  const oilTopic = /масл/.test(ql) && !/вилк|амортиз/.test(ql) || /масл[^.]{0,60}\d[.,]?\d*\s*(л|литр)(?![а-яё])/i.test(a);
  if (oilTopic && fcReal(eng.oilVol)) rows.push(["Масло", fcShort(eng.oil) + ", " + fcShort(eng.oilVol), mark("oilVol")]);
  if ((/клапан/.test(t) || /зазор[^.]{0,30}(впуск|выпуск)/.test(t)) && eng.stroke !== "2T" && fcReal(eng.valveIn)) rows.push(["Клапаны на холодную", "впуск " + fcShort(eng.valveIn) + ", выпуск " + fcShort(eng.valveEx), mark(["valveIn", "valveEx"])]);
  if (/свеч/.test(t) && eng.spark) rows.push(["Свеча", fcShort(eng.spark) + (fcReal(eng.gap) ? ", зазор " + fcShort(eng.gap) : ""), mark("spark")]);
  if (/момент|затяж|н·м|нм\b|динамометр/.test(t)) {
    const tq = typeof torqueFor === "function" ? torqueFor(eng, null) : [];
    const own = tq.filter(r => r[2]).slice(0, 4);
    (own.length ? own : tq.slice(0, 3)).forEach(r => rows.push([r[0], fcShort(r[1]), !!r[2]]));
  }
  if (/антифриз|охлаждающ/.test(t) && fcReal(eng.coolant)) rows.push(["Антифриз", fcShort(eng.coolant), mark("coolant")]);
  const fkL = bike && typeof FORK === "object" ? FORK[bike.brand + "|" + bike.name] : null;
  if (/вилк/.test(t) && fkL) forkRows(bike).forEach(r => rows.push([r[0], r[1], true]));
  /* объём масла в вилке: числа в мл / см³ в предложениях про вилку сверяем со всеми объёмами из мануала модели */
  if (fkL) {
    const fR = fcRanges(fkL.map(x => x[2]).join(" ")), bad = [];
    fcSentences(a).forEach(s => {
      const l = s.toLowerCase();
      if (!/вилк|в пер[оа]|на перо|каждое перо/.test(l) || /моторн|двигател|картер|амортизатор/.test(l)) return;
      s.replace(/(\d+(?:[.,]\d+)?)\s*(?:мл|см³|см3|cc|сс)/gi, (m, x) => {
        const v = parseFloat(x.replace(",", "."));
        if (v >= 80 && v <= 1500 && !fcIn(v, fR, 5) && bad.indexOf(v) < 0) bad.push(v);
        return m;
      });
    });
    if (bad.length) warn.push(["масло в вилке", bad.join(", ") + " мл", fkL.map(x => (fkL.length > 1 && x[0] ? x[0] + ": " : "") + x[2]).join("; "), true]);
  }
  /* расхождения: только там, где в базе есть числа, и только в предложениях про этот узел */
  const vR = fcRanges(String(eng.valveIn) + " " + String(eng.valveEx));
  if (eng.stroke !== "2T" && fcReal(eng.valveIn) && vR.length) {
    const bad = [];
    fcSentences(a).forEach(s => {
      const l = s.toLowerCase();
      if (!/клапан|зазор/.test(l) || /свеч|цеп|колод|люфт|поршн|кольц|подшип|толщин/.test(l)) return;
      fcRanges(s).forEach(r => [r[0], r[1]].forEach(v => { if (v > 0 && v < 0.5 && !fcIn(v, vR, 0.006) && bad.indexOf(v) < 0) bad.push(v); }));
    });
    if (bad.length) warn.push(["клапаны", bad.join(", ") + " мм", "впуск " + fcShort(eng.valveIn) + ", выпуск " + fcShort(eng.valveEx), mark(["valveIn", "valveEx"])]);
  }
  const oR = fcRanges(eng.oilVol);
  if (fcReal(eng.oilVol) && oR.length) {
    const bad = [];
    fcSentences(a).forEach(s => {
      const l = s.toLowerCase();
      if (!/масл/.test(l) || /вилк|амортиз|бак|бензин|антифриз|охлажд|смес|1\s*:\s*\d|редуктор|кардан/.test(l)) return;
      s.replace(/(\d+(?:[.,]\d+)?)(?:\s*[–—-]\s*(\d+(?:[.,]\d+)?))?\s*(?:л|литр)(?![а-яё])/gi, (m, x, y) => {
        [x, y].filter(Boolean).forEach(v => { v = parseFloat(v.replace(",", ".")); if (v >= 0.3 && v <= 8 && !fcIn(v, oR, 0.05) && bad.indexOf(v) < 0) bad.push(v); });
        return m;
      });
    });
    if (bad.length) warn.push(["объём масла", bad.join(", ") + " л", fcShort(eng.oilVol), mark("oilVol")]);
  }
  if (eng.spark) {
    const base = (String(eng.spark).toUpperCase().match(/\b[A-Z]{1,5}\d{1,2}[A-Z]{0,6}(?:-\d+[A-Z]?)?\b/g) || []).concat(...(typeof sparkCross === "function" ? sparkCross(eng.spark) : []).map(x => x.map(y => y.replace(/^(NGK|Denso|Torch)\s+/i, "").toUpperCase())));
    const norm = c => c.replace(/-/g, "");
    if (base.length) {
      const bad = [];
      fcSentences(a).forEach(s => {
        if (!/свеч/i.test(s)) return;
        (s.toUpperCase().match(/\b[A-Z]{1,5}\d{1,2}[A-Z]{0,6}(?:-\d+[A-Z]?)?\b/g) || []).forEach(c => {
          if (/^(M|М)\d+$|^[A-Z]\d$|^(JASO|API|SAE|MA|SJ|SL|SN)\d*$|^\d/.test(c) || c.length < 4) return;
          if (!base.some(b => norm(c) === norm(b) || norm(c).indexOf(norm(b)) === 0 || norm(b).indexOf(norm(c)) === 0) && bad.indexOf(c) < 0) bad.push(c);
        });
      });
      if (bad.length) warn.push(["свеча", bad.join(", "), fcShort(eng.spark), mark("spark")]);
    }
  }
  return rows.length || warn.length ? { rows, warn } : null;
}
function FactCheck({
  eng,
  bike,
  q,
  text
}) {
  const fc = useMemo(() => aiFactCheck(eng, q, text, bike), [eng, q, text, bike]);
  if (!fc) return null;
  return /*#__PURE__*/React.createElement("div", {
    className: "factcheck"
  }, fc.warn.map(w => /*#__PURE__*/React.createElement("p", {
    key: w[0],
    className: "fc-warn"
  }, "⚠ ", /*#__PURE__*/React.createElement("b", null, "Сверь: "), "в ответе ", w[0], " — ", w[1], ", а в базе MotoHelper — ", w[2], w[3] ? " (✓ по мануалу). Верь мануалу." : " (типовое значение — проверь по мануалу своего мотора).")), fc.rows.length > 0 && /*#__PURE__*/React.createElement("div", {
    className: "fc-rows"
  }, /*#__PURE__*/React.createElement("small", null, "Цифры из базы для ", eng.code), fc.rows.map((r, i) => /*#__PURE__*/React.createElement("div", {
    key: i,
    className: "fc-row"
  }, /*#__PURE__*/React.createElement("span", null, r[0]), /*#__PURE__*/React.createElement("b", null, nbv(r[1])), r[2] ? /*#__PURE__*/React.createElement("em", {
    className: "fc-src ok"
  }, "✓ по мануалу") : /*#__PURE__*/React.createElement("em", {
    className: "fc-src"
  }, "типовое")))));
}
function AreaPanel({
  area,
  eng,
  go,
  ai,
  askAi,
  addToCart,
  cart,
  onClose
}) {
  const A = AREAS[area];
  const specs = A.spec.map(s => [s[0], eng[s[1]]]).filter(s => s[1] != null && s[1] !== "—" && s[1] !== "");
  const issues = eng.issues.filter(i => A.re.test(i.t + " " + i.fix));
  const diags = diagFor(eng).filter(d => A.diag.indexOf(d.id) >= 0);
  const guides = guidesFor(eng).filter(g => A.guides.indexOf(g.id) >= 0 || g.area === area);
  const parts = [];
  A.kinds.forEach(k => {
    const p = partByKind(k, eng);
    if (p && parts.indexOf(p) < 0) parts.push(p);
  });
  const cartIds = cart.map(c => c.id);
  return /*#__PURE__*/React.createElement("section", {
    className: "area",
    "aria-live": "polite"
  }, /*#__PURE__*/React.createElement("div", {
    className: "area-head"
  }, /*#__PURE__*/React.createElement("h2", null, A.t), /*#__PURE__*/React.createElement("button", {
    className: "icon-btn",
    "aria-label": "\u0417\u0430\u043A\u0440\u044B\u0442\u044C",
    onClick: onClose
  }, /*#__PURE__*/React.createElement(Icon, {
    n: "close",
    s: 18
  }))), /*#__PURE__*/React.createElement("div", {
    className: "area-grid"
  }, /*#__PURE__*/React.createElement("div", null, specs.length > 0 && /*#__PURE__*/React.createElement("table", {
    className: "kv"
  }, /*#__PURE__*/React.createElement("tbody", null, specs.map((s, i) => /*#__PURE__*/React.createElement("tr", {
    key: i
  }, /*#__PURE__*/React.createElement("th", null, s[0]), /*#__PURE__*/React.createElement("td", null, s[1]))))), issues.length > 0 && /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("h3", null, "\u0421\u043B\u0430\u0431\u044B\u0435 \u043C\u0435\u0441\u0442\u0430"), /*#__PURE__*/React.createElement("ul", {
    className: "issues compact"
  }, issues.map((x, i) => /*#__PURE__*/React.createElement("li", {
    key: i,
    className: "sev-" + x.sev
  }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("b", null, x.t), /*#__PURE__*/React.createElement("p", null, x.fix))))))), /*#__PURE__*/React.createElement("div", null, diags.length > 0 && /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("h3", null, "\u041F\u0440\u043E\u0432\u0435\u0440\u0438\u0442\u044C \u043F\u043E \u0448\u0430\u0433\u0430\u043C"), /*#__PURE__*/React.createElement("div", {
    className: "tags"
  }, diags.map(d => /*#__PURE__*/React.createElement("button", {
    key: d.id,
    className: "chip",
    onClick: () => go("diag", d.id)
  }, d.icon, " ", d.title)))), guides.length > 0 && /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("h3", null, "\u0418\u043D\u0441\u0442\u0440\u0443\u043A\u0446\u0438\u0438"), /*#__PURE__*/React.createElement("div", {
    className: "tags"
  }, guides.map(g => /*#__PURE__*/React.createElement("button", {
    key: g.id,
    className: "chip",
    onClick: () => go("repair", g.id)
  }, /*#__PURE__*/React.createElement(Icon, {
    n: "book",
    s: 15
  }), " ", g.title)))), parts.length > 0 && /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("h3", null, "\u0414\u0435\u0442\u0430\u043B\u0438 \u0434\u043B\u044F ", eng.code), /*#__PURE__*/React.createElement("ul", {
    className: "plist"
  }, parts.slice(0, 7).map(p => /*#__PURE__*/React.createElement("li", {
    key: p.id
  }, /*#__PURE__*/React.createElement("span", null, p.name, /*#__PURE__*/React.createElement(BuyLinks, {
      q: buyQuery(p, eng)
    })), /*#__PURE__*/React.createElement("span", {
    className: "pl-r"
  }, /*#__PURE__*/React.createElement("span", {
    className: "price"
  }, rub(p.price)), /*#__PURE__*/React.createElement("button", {
    className: "mini" + (cartIds.indexOf(p.id) >= 0 ? " in" : ""),
    "aria-label": "\u0412 \u043A\u043E\u0440\u0437\u0438\u043D\u0443",
    onClick: () => addToCart(p)
  }, cartIds.indexOf(p.id) >= 0 ? /*#__PURE__*/React.createElement(Icon, {
    n: "check",
    s: 14
  }) : /*#__PURE__*/React.createElement(Icon, {
    n: "plus",
    s: 14
  }))))))), ai.state === "ready" && /*#__PURE__*/React.createElement("button", {
    className: "btn ai-btn",
    onClick: () => askAi("Расскажи про узел «" + A.t + "» на моём моторе: что проверять, какие типовые поломки и как их предупредить.", true)
  }, /*#__PURE__*/React.createElement(Icon, {
    n: "ai",
    s: 18
  }), "\u0421\u043F\u0440\u043E\u0441\u0438\u0442\u044C \u0418\u0418-\u043C\u0435\u0445\u0430\u043D\u0438\u043A\u0430 \u043F\u0440\u043E \u044D\u0442\u043E\u0442 \u0443\u0437\u0435\u043B"))));
}
/* ===== «Сообщить о неточности»: сообщение уходит владельцу сайта через сервер ИИ (хранится в Cloudflare KV) ===== */
function FeedbackBox({
  eng,
  bike,
  ver,
  ai,
  flash
}) {
  /* открыть сразу — пришёл по ссылке «Сверить с мануалом» из паспорта на главной */
  const [open, setOpen] = useState(() => {
    try {
      if (sessionStorage.getItem("mh-fb-open")) {
        sessionStorage.removeItem("mh-fb-open");
        return "link";
      }
    } catch (e) {}
    return false;
  });
  const boxRef = useRef(null);
  useEffect(() => {
    if (open === "link" && boxRef.current) boxRef.current.scrollIntoView({
      block: "start",
      behavior: "smooth"
    });
  }, [open]);
  const [text, setText] = useState("");
  const [contact, setContact] = useState("");
  const [st, setSt] = useState("");
  /* сверка владельцем: по каждому значению «верно» / «не так» + как у него и откуда знает */
  const [marks, setMarks] = useState({});
  const [vals, setVals] = useState({});
  const [src, setSrc] = useState("");
  useEffect(() => {
    setMarks({});
    setVals({});
  }, [eng.id]);
  const has = v => v && v !== "—";
  const rows = [["Масло", eng.oil], ["Объём масла", eng.oilVol], ["Свеча", eng.spark], ["Зазор свечи", eng.gap], ["Клапаны, впуск", eng.valveIn], ["Клапаны, выпуск", eng.valveEx], ["Карбюратор", eng.carb], ["Главный жиклёр", eng.jetMain], ["Жиклёр холостого хода", eng.jetPilot], ["Игла", eng.needle], ["Холостые обороты", eng.idle]].filter(r => has(r[1]));
  const marked = rows.filter(r => marks[r[0]]);
  const info = (bike.brand === "Любая модель" ? "" : bike.brand + " " + bike.name) + (ver && ver.years ? " (" + ver.years + ")" : "");
  function report() {
    const lines = marked.map(r => marks[r[0]] === "ok" ? "✓ " + r[0] + ": " + r[1] : "✗ " + r[0] + ": на сайте «" + r[1] + "», у меня «" + (vals[r[0]] || "?").trim() + "»");
    return (lines.length ? "Сверка владельцем" + (src ? " (источник: " + src + ")" : "") + ":\n" + lines.join("\n") + (text.trim() ? "\n\n" : "") : "") + text.trim();
  }
  async function send() {
    const body = report();
    if (!body) return;
    setSt("busy");
    let ep = ai && ai.endpoint;
    try {
      if (!ep) {
        const r = await fetch("ai-config.json", {
          cache: "no-cache"
        });
        ep = r.ok ? (await r.json()).endpoint : "";
      }
      const r2 = ep ? await fetch(ep, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          feedback: {
            bike: info,
            engine: eng.code + (eng.id && eng.id !== eng.code ? " [" + eng.id + "]" : ""),
            text: body,
            contact: contact,
            page: location.href
          }
        })
      }) : null;
      const j = r2 ? await r2.json().catch(() => ({})) : {};
      if (j.ok) {
        setSt("ok");
        setText("");
        setMarks({});
        setVals({});
        flash && flash("Спасибо! Сообщение отправлено");
      } else setSt("fail");
    } catch (e) {
      setSt("fail");
    }
  }
  function copy() {
    const t = "MotoHelper: " + info + ", мотор " + eng.code + "\n" + report();
    try {
      navigator.clipboard.writeText(t);
      flash && flash("Текст скопирован");
    } catch (e) {}
  }
  if (!open) return /*#__PURE__*/React.createElement("button", {
    className: "btn fb-open",
    onClick: () => setOpen(true)
  }, /*#__PURE__*/React.createElement(Icon, {
    n: "edit",
    s: 17
  }), "Сверить с мануалом или сообщить о неточности");
  return /*#__PURE__*/React.createElement("div", {
    className: "panel fb-box",
    ref: boxRef
  }, /*#__PURE__*/React.createElement("h3", null, "Сверь данные ", info || eng.code, " со своим мотоциклом"), /*#__PURE__*/React.createElement("p", {
    className: "muted small"
  }, "Отметь, что совпадает с мануалом, наклейкой или тем, что стоит у тебя, и что нет. Модель и мотор подставятся сами — по таким отметкам данные и уточняются."), rows.length > 0 && /*#__PURE__*/React.createElement("div", {
    className: "fb-rows"
  }, rows.map(r => /*#__PURE__*/React.createElement("div", {
    key: r[0],
    className: "fb-row" + (marks[r[0]] ? " " + marks[r[0]] : "")
  }, /*#__PURE__*/React.createElement("span", {
    className: "fb-k"
  }, r[0]), /*#__PURE__*/React.createElement("b", {
    className: "fb-v"
  }, nbv(r[1])), /*#__PURE__*/React.createElement("span", {
    className: "fb-btns"
  }, [["ok", "Верно"], ["no", "Не так"]].map(m => /*#__PURE__*/React.createElement("button", {
    key: m[0],
    type: "button",
    className: "chip" + (marks[r[0]] === m[0] ? " on" : ""),
    "aria-pressed": marks[r[0]] === m[0],
    onClick: () => setMarks(o => Object.assign({}, o, {
      [r[0]]: o[r[0]] === m[0] ? undefined : m[0]
    }))
  }, m[1]))), marks[r[0]] === "no" && /*#__PURE__*/React.createElement("input", {
    className: "fb-val",
    value: vals[r[0]] || "",
    maxLength: 120,
    placeholder: "Как у тебя",
    onChange: e => setVals(o => Object.assign({}, o, {
      [r[0]]: e.target.value
    }))
  })))), marked.length > 0 && /*#__PURE__*/React.createElement("div", {
    className: "fb-src"
  }, /*#__PURE__*/React.createElement("span", {
    className: "muted small"
  }, "Откуда знаешь:"), ["мануал", "наклейка или сервисная книжка", "сервис или дилер", "свой опыт"].map(x => /*#__PURE__*/React.createElement("button", {
    key: x,
    type: "button",
    className: "chip" + (src === x ? " on" : ""),
    onClick: () => setSrc(src === x ? "" : x)
  }, x))), /*#__PURE__*/React.createElement("textarea", {
    value: text,
    rows: 4,
    maxLength: 2000,
    placeholder: rows.length ? "Ещё что-то не так? Например: «у моего другой мотор»" : "Что неверно и как правильно",
    onChange: e => setText(e.target.value)
  }), /*#__PURE__*/React.createElement("input", {
    value: contact,
    maxLength: 120,
    placeholder: "Как с тобой связаться (необязательно)",
    onChange: e => setContact(e.target.value)
  }), /*#__PURE__*/React.createElement("div", {
    className: "row-gap"
  }, /*#__PURE__*/React.createElement("button", {
    className: "btn primary",
    disabled: st === "busy" || !text.trim() && !marked.length || marked.some(r => marks[r[0]] === "no" && !(vals[r[0]] || "").trim()),
    onClick: send
  }, st === "busy" ? "Отправляю…" : "Отправить"), /*#__PURE__*/React.createElement("button", {
    className: "btn",
    onClick: () => {
      setOpen(false);
      setSt("");
    }
  }, "Закрыть")), st === "ok" && /*#__PURE__*/React.createElement("p", {
    className: "ok-msg"
  }, "Спасибо! Проверим и поправим."), st === "fail" && /*#__PURE__*/React.createElement("p", {
    className: "muted small"
  }, "Не получилось отправить — сервер сайта пока не принимает сообщения. ", /*#__PURE__*/React.createElement("button", {
    className: "link inline",
    onClick: copy
  }, "Скопировать текст"), ", чтобы переслать владельцу сайта."));
}
function Overview({
  eng,
  ai,
  sameEngineBikes,
  onPickBike,
  setTab,
  flash,
  bike,
  cu,
  ver
}) {
  const S = eng.stock;
  const main = [["Объём", eng.cc + " см³"], ["Мощность", /*#__PURE__*/React.createElement(Val, {
    v: eng.hp + " л.с.",
    stock: S.hp + " л.с."
  })], ["Крутящий момент", /*#__PURE__*/React.createElement(Val, {
    v: eng.torque,
    ok: isEx(eng, "torque")
  })], ["Схема", eng.stroke + ", " + eng.cam], ["Охлаждение", eng.cooling], ["Компрессия", /*#__PURE__*/React.createElement(Val, {
    v: eng.compression,
    ok: isEx(eng, "compression")
  })], ["Топливо", /*#__PURE__*/React.createElement(Val, {
    v: eng.fuel,
    stock: S.fuel
  })], ["Зажигание", eng.ignition], eng.stroke !== "2T" && ["Привод ГРМ", eng.timing], ["КПП", eng.gearbox]].filter(Boolean);
  const efi = eng.groups.indexOf("efi") >= 0;
  const adj = [{
    h: "Питание",
    r: efi ? [["Система", eng.carb], ["Холостой ход", /*#__PURE__*/React.createElement(Val, {
      v: eng.idle,
      stock: S.idle,
      ok: isEx(eng, "idle")
    })]] : [["Карбюратор", /*#__PURE__*/React.createElement(Val, {
      v: eng.carb,
      stock: S.carb,
      ok: isEx(eng, "carb")
    })], ["Главный жиклёр", /*#__PURE__*/React.createElement(Val, {
      v: eng.jetMain,
      stock: S.jetMain,
      ok: isEx(eng, "jetMain")
    })], ["Холостой жиклёр", /*#__PURE__*/React.createElement(Val, {
      v: eng.jetPilot,
      stock: S.jetPilot,
      ok: isEx(eng, "jetPilot")
    })], ["Игла", /*#__PURE__*/React.createElement(Val, {
      v: eng.needle,
      stock: S.needle,
      ok: isEx(eng, "needle")
    })], ["Холостой ход", /*#__PURE__*/React.createElement(Val, {
      v: eng.idle,
      stock: S.idle,
      ok: isEx(eng, "idle")
    })]]
  }, {
    h: "Клапаны, на холодную",
    r: eng.stroke === "2T" ? [["Клапаны", "нет (2T)"]] : [["Впуск", /*#__PURE__*/React.createElement(Val, {
      v: eng.valveIn,
      stock: S.valveIn,
      ok: isEx(eng, "valveIn"),
      risky: true,
      dis: !!(eng.dis && eng.dis.valveIn)
    })], ["Выпуск", /*#__PURE__*/React.createElement(Val, {
      v: eng.valveEx,
      stock: S.valveEx,
      ok: isEx(eng, "valveEx"),
      risky: true,
      dis: !!(eng.dis && eng.dis.valveEx)
    })], ["Интервал", eng.valveInt ? kmHours(eng.valveInt, eng, bike) : "—"]]
  }, {
    h: "Зажигание и масло",
    r: [["Свеча", /*#__PURE__*/React.createElement(Val, {
      v: eng.spark,
      stock: S.spark,
      ok: isEx(eng, "spark"),
      dis: !!(eng.dis && eng.dis.spark)
    })], ["Зазор", /*#__PURE__*/React.createElement(Val, {
      v: eng.gap,
      stock: S.gap,
      ok: isEx(eng, "gap")
    })]].concat(sparkCross(eng.spark).length ? [["Аналоги свечи", sparkCross(eng.spark).map(x => x.join(" = ")).join("; ")]] : [], [["Затяжка", /*#__PURE__*/React.createElement(Val, {
      v: eng.sparkTorque,
      ok: isEx(eng, "sparkTorque")
    })], ["Масло", /*#__PURE__*/React.createElement(Val, {
      v: eng.oil,
      stock: S.oil,
      ok: isEx(eng, "oil")
    })], ["Объём", /*#__PURE__*/React.createElement(Val, {
      v: eng.oilVol,
      stock: S.oilVol,
      ok: isEx(eng, "oilVol"),
      dis: !!(eng.dis && eng.dis.oilVol),
      risky: true
    })]]).concat(eng.coolant ? [["Антифриз", /*#__PURE__*/React.createElement(Val, {
      v: eng.coolant,
      ok: isEx(eng, "coolant")
    })]] : [])
  }].concat(crossRows(bike).length ? [{
    h: "Аналоги расходников",
    r: crossRows(bike)
  }] : [], [{
    /* масло в вилке — из мануала модели (FORK в data.js); если данных нет, так и пишем */
    h: "Вилка",
    r: typeof forkRows === "function" && forkRows(bike).length ? forkRows(bike).map(x => [x[0], /*#__PURE__*/React.createElement(Val, {
      v: x[1],
      ok: true
    })]) : [["Масло в вилке", "заводского объёма в базе нет — меняй по уровню, одинаково в обоих перьях"]]
  }]);
  const inst = TUNING.filter(t => eng.installed.indexOf(t.id) >= 0);
  function card() {
    const L = [(cu.nick ? cu.nick + ": " : "") + bike.brand + " " + bike.name, "Двигатель: " + eng.name + (eng.swapped ? " (свап)" : ""), "Мощность: " + eng.hp + " л.с.", "Карбюратор: " + eng.carb + ", гл. " + eng.jetMain + ", хол. " + eng.jetPilot + ", игла " + eng.needle, "Клапаны: " + eng.valveIn + " / " + eng.valveEx, "Свеча: " + eng.spark + ", зазор " + eng.gap, "Масло: " + eng.oil + ", " + eng.oilVol];
    if (inst.length) L.push("Установлено: " + inst.map(t => t.title).join(", "));
    if (cu.notes) L.push("Заметки: " + cu.notes);
    copyText(L.join("\n")).then(ok => flash(ok ? "Карточка скопирована" : "Не удалось скопировать"));
  }
  return /*#__PURE__*/React.createElement(React.Fragment, null, ver && ver.approx && !eng.swapped && /*#__PURE__*/React.createElement("div", {
    className: "callout warn-soft"
  }, "\u0414\u043B\u044F \u044D\u0442\u043E\u0439 \u043C\u043E\u0434\u0435\u043B\u0438 \u043C\u043E\u0442\u043E\u0440 \u0443\u043A\u0430\u0437\u0430\u043D \u043E\u0440\u0438\u0435\u043D\u0442\u0438\u0440\u043E\u0432\u043E\u0447\u043D\u043E: \u043F\u0440\u043E\u0438\u0437\u0432\u043E\u0434\u0438\u0442\u0435\u043B\u044C \u043C\u0435\u043D\u044F\u0435\u0442 \u043A\u043E\u043C\u043F\u043B\u0435\u043A\u0442\u0430\u0446\u0438\u0438. \u0421\u0432\u0435\u0440\u044C \u043A\u043E\u0434 \u043D\u0430 \u043A\u0430\u0440\u0442\u0435\u0440\u0435 (\u0432\u044B\u0431\u0438\u0442 \u0440\u044F\u0434\u043E\u043C \u0441 \u043A\u0440\u044B\u0448\u043A\u043E\u0439 \u0433\u0435\u043D\u0435\u0440\u0430\u0442\u043E\u0440\u0430). \u0415\u0441\u043B\u0438 \u0442\u0430\u043C \u0434\u0440\u0443\u0433\u043E\u0439 \u2014 \u0432\u044B\u0431\u0435\u0440\u0438 \u0435\u0433\u043E \u0432 \xAB\u041D\u0430\u0441\u0442\u0440\u043E\u0438\u0442\u044C \u2192 \u0414\u0432\u0438\u0433\u0430\u0442\u0435\u043B\u044C\xBB."), eng.jetsFromPreset && /*#__PURE__*/React.createElement("div", {
    className: "callout info"
  }, "\u0416\u0438\u043A\u043B\u0451\u0440\u044B \u043F\u043E\u043A\u0430\u0437\u0430\u043D\u044B \u0442\u0438\u043F\u043E\u0432\u044B\u0435 \u0434\u043B\u044F ", eng.carb, ". \u041F\u043E\u0434\u0431\u0435\u0440\u0438 \u0442\u043E\u0447\u043D\u044B\u0435 \u043F\u043E \u0446\u0432\u0435\u0442\u0443 \u0441\u0432\u0435\u0447\u0438 \u0438 \u0432\u043F\u0438\u0448\u0438 \u0432\u043E \u0432\u043A\u043B\u0430\u0434\u043A\u0435 \xAB\u0418\u0437\u043C\u0435\u043D\u0438\u0442\u044C\xBB."), /*#__PURE__*/React.createElement(TopSpeed, {
    eng: eng,
    bike: bike,
    cu: cu,
    items: inst,
    onEdit: () => setTab("edit")
  }), /*#__PURE__*/React.createElement("h2", null, "\u0425\u0430\u0440\u0430\u043A\u0442\u0435\u0440\u0438\u0441\u0442\u0438\u043A\u0438"), /*#__PURE__*/React.createElement("dl", {
    className: "specs"
  }, main.map((m, i) => /*#__PURE__*/React.createElement("div", {
    key: i
  }, /*#__PURE__*/React.createElement("dt", null, m[0]), /*#__PURE__*/React.createElement("dd", null, m[1])))), /*#__PURE__*/React.createElement("h2", null, "\u0420\u0435\u0433\u0443\u043B\u0438\u0440\u043E\u0432\u043A\u0438"), /*#__PURE__*/React.createElement("div", {
    className: "adj"
  }, adj.map((b, i) => /*#__PURE__*/React.createElement("div", {
    key: i,
    className: "adj-block"
  }, /*#__PURE__*/React.createElement("h3", null, b.h), /*#__PURE__*/React.createElement("table", null, /*#__PURE__*/React.createElement("tbody", null, b.r.map((r, j) => /*#__PURE__*/React.createElement("tr", {
    key: j
  }, /*#__PURE__*/React.createElement("th", null, r[0]), /*#__PURE__*/React.createElement("td", null, r[1])))))))), inst.length > 0 && /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("h2", null, "\u0423\u0441\u0442\u0430\u043D\u043E\u0432\u043B\u0435\u043D\u043E \u043D\u0430 \u043C\u043E\u0442\u043E\u0446\u0438\u043A\u043B\u0435"), /*#__PURE__*/React.createElement("div", {
    className: "tags"
  }, inst.map(t => /*#__PURE__*/React.createElement("span", {
    key: t.id,
    className: "chip static"
  }, t.title)))), cu.notes && /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("h2", null, "\u0417\u0430\u043C\u0435\u0442\u043A\u0438"), /*#__PURE__*/React.createElement("p", {
    className: "notes"
  }, cu.notes)), /*#__PURE__*/React.createElement("div", {
    className: "row-gap"
  }, /*#__PURE__*/React.createElement("button", {
    className: "btn primary",
    onClick: () => setTab("edit")
  }, /*#__PURE__*/React.createElement(Icon, {
    n: "edit",
    s: 18
  }), "\u0418\u0437\u043C\u0435\u043D\u0438\u0442\u044C \u0445\u0430\u0440\u0430\u043A\u0442\u0435\u0440\u0438\u0441\u0442\u0438\u043A\u0438"), /*#__PURE__*/React.createElement("button", {
    className: "btn",
    onClick: card
  }, "\u0421\u043A\u043E\u043F\u0438\u0440\u043E\u0432\u0430\u0442\u044C \u043A\u0430\u0440\u0442\u043E\u0447\u043A\u0443")), sameEngineBikes.length > 0 && /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("h2", null, "Детали мотора подходят от"), /*#__PURE__*/React.createElement("p", {
    className: "muted"
  }, "Тот же мотор ", eng.code, " — детали мотора подходят, можно искать запчасти по любой из этих моделей. Ходовая у них своя."), /*#__PURE__*/React.createElement("div", {
    className: "tags"
  }, sameEngineBikes.slice(0, 12).map(b => /*#__PURE__*/React.createElement("button", {
    key: bikeKey(b),
    className: "chip",
    onClick: () => onPickBike(b)
  }, b.brand, " ", b.name))), sameEngineBikes.length > 12 && /*#__PURE__*/React.createElement("details", {
    className: "more-chips"
  }, /*#__PURE__*/React.createElement("summary", null, "Ещё ", sameEngineBikes.length - 12, " ", plural(sameEngineBikes.length - 12, "модель", "модели", "моделей")), /*#__PURE__*/React.createElement("div", {
    className: "tags"
  }, sameEngineBikes.slice(12, 80).map(b => /*#__PURE__*/React.createElement("button", {
    key: bikeKey(b),
    className: "chip",
    onClick: () => onPickBike(b)
  }, b.brand, " ", b.name))))), /*#__PURE__*/React.createElement(FeedbackBox, {
    eng: eng,
    bike: bike,
    ver: ver,
    ai: ai,
    flash: flash
  }));
}
/* «Обзор» электромотоцикла: фото, мотор и батарея, обслуживание, вилка — без 3D-мотора, жиклёров и клапанов */
function EVOverview({
  eng,
  bike,
  ver,
  ai,
  flash
}) {
  const h = React.createElement;
  const fork = typeof forkRows === "function" ? forkRows(bike) : [];
  return h(React.Fragment, null, h(BikeView, {
    bike: bike,
    ver: ver,
    running: false
  }), h("h2", null, "Мотор и батарея"), h("dl", {
    className: "specs"
  }, evSpecRows(eng).map((r, i) => h("div", {
    key: i
  }, h("dt", null, r[0]), h("dd", null, r[1])))), h("h2", null, "Обслуживание"), h("div", {
    className: "adj"
  }, h("div", {
    className: "adj-block"
  }, h("h3", null, "Что обслуживать вместо масла и свечей"), h("table", null, h("tbody", null, EV_TO.map((r, j) => h("tr", {
    key: j
  }, h("th", null, r[0]), h("td", null, r[1])))))), h("div", {
    className: "adj-block"
  }, h("h3", null, "Вилка"), h("table", null, h("tbody", null, (fork.length ? fork : [["Масло в вилке", "заводского объёма в базе нет — меняй по уровню, одинаково в обоих перьях"]]).map((r, j) => h("tr", {
    key: j
  }, h("th", null, r[0]), h("td", null, r[1]))))))), h("p", {
    className: "muted"
  }, "Цифры — из данных производителя и дилеров; где источники расходятся, указан диапазон. Сверь со своим мануалом."), h(FeedbackBox, {
    eng: eng,
    bike: bike,
    ver: ver,
    ai: ai,
    flash: flash
  }));
}
function TreeRunner({
  eng,
  bike,
  cu,
  addToCart,
  flash,
  go,
  ai,
  askAi,
  treeId,
  onClose
}) {
  const [s, setS] = useState({
    id: treeId,
    step: 0,
    ans: [],
    done: false
  });
  const list = diagFor(eng);
  const tree = s ? DIAG.find(d => d.id === s.id) : null;
  const step = tree && !s.done ? tree.steps[s.step] : null;
  const isEfi = eng.groups.indexOf("efi") >= 0;
  function finish(r, answers) {
    let action = r.action,
      parts = r.parts || [];
    if (r.skip2t && eng.stroke === "2T") {
      action = "Для 2T: износ поршня и колец, проверь лепестковый клапан и прокладки картера.";
      parts = ["piston", "reed", "basegasket"];
    } else if (isEfi && eng.groups.indexOf("carb") < 0 && /жикл|игл[аеуы]|поплав|подсос|карбюр/i.test(action || "")) {
      /* на инжекторе нет жиклёров, иглы и поплавка — смесь считает ЭБУ */
      action = "На инжекторе: проверь давление топлива и форсунку, датчики (температуры, дросселя, лямбда) и ошибки ЭБУ — смесь считает блок, жиклёров нет.";
      parts = parts.filter(k => ["jets", "jets2", "needle", "carbkit", "floatvalve", "carb", "choke"].indexOf(k) < 0);
    }
    const resolved = [];
    parts.forEach(k => {
      const p = partByKind(k, eng);
      if (p && resolved.indexOf(p) < 0) resolved.push(p);
    });
    setS({
      id: s.id,
      step: s.step,
      ans: answers,
      done: true,
      res: {
        result: r.result,
        action: sub(action, eng),
        parts: resolved
      }
    });
  }
  function answer(kind, idx) {
    const qText = sub(isEfi && step.efiQ ? step.efiQ : step.q, eng);
    if (kind === "opt") {
      const o = step.options[idx];
      return finish(o.result, s.ans.concat([[qText, o.text]]));
    }
    const br = kind === "yes" ? step.onYes : step.onNo;
    const a = s.ans.concat([[qText, kind === "yes" ? step.yes : step.no]]);
    if (br === "next" || !br) {
      if (s.step + 1 >= tree.steps.length) return finish({
        result: "Причина не найдена",
        action: "Простые проверки пройдены. Обсуди с ИИ-механиком или обратись в сервис.",
        parts: []
      }, a);
      setS({
        id: s.id,
        step: s.step + 1,
        ans: a,
        done: false
      });
    } else finish(br, a);
  }
  function back() {
    if (s.done) setS({
      id: s.id,
      step: Math.max(0, s.ans.length - 1),
      ans: s.ans.slice(0, -1),
      done: false
    });else if (s.step > 0) setS({
      id: s.id,
      step: s.step - 1,
      ans: s.ans.slice(0, -1),
      done: false
    });else onClose();
  }
  function summary() {
    const L = ["Симптом: " + tree.title];
    s.ans.forEach((a, i) => L.push(i + 1 + ". " + a[0] + " — " + a[1]));
    L.push("Вывод приложения: " + s.res.result + ". " + s.res.action);
    return L.join("\n");
  }
  function report() {
    const L = ["MotoHelper — диагностика", new Date().toLocaleString("ru-RU"), "Мотоцикл: " + (cu.nick ? cu.nick + ", " : "") + bike.brand + " " + bike.name, "Двигатель: " + eng.name + ", " + eng.carb, "", summary()];
    if (s.res.parts.length) {
      L.push("", "Детали:");
      s.res.parts.forEach(p => L.push("— " + p.name + ", " + rub(p.price)));
    }
    copyText(L.join("\n")).then(ok => flash(ok ? "Отчёт скопирован" : "Не удалось скопировать"));
  }
  return /*#__PURE__*/React.createElement(React.Fragment, null, s && tree && /*#__PURE__*/React.createElement("div", {
    className: "wizard"
  }, /*#__PURE__*/React.createElement("div", {
    className: "wz-head"
  }, /*#__PURE__*/React.createElement("b", null, tree.icon, " ", tree.title), /*#__PURE__*/React.createElement("button", {
    className: "icon-btn",
    "aria-label": "\u0417\u0430\u043A\u0440\u044B\u0442\u044C",
    onClick: onClose
  }, /*#__PURE__*/React.createElement(Icon, {
    n: "close",
    s: 18
  }))), !s.done && step && /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("ol", {
    className: "wz-steps",
    "aria-label": "Шаг " + (s.step + 1) + " из " + tree.steps.length
  }, tree.steps.map((_, i) => /*#__PURE__*/React.createElement("li", {
    key: i,
    className: i < s.step ? "done" : i === s.step ? "cur" : ""
  }))), /*#__PURE__*/React.createElement("p", {
    className: "wz-q"
  }, sub(isEfi && step.efiQ ? step.efiQ : step.q, eng)), step.hint && /*#__PURE__*/React.createElement("p", {
    className: "wz-hint"
  }, sub(step.hint, eng)), step.options ? /*#__PURE__*/React.createElement("div", {
    className: "wz-opts"
  }, step.options.map((o, i) => /*#__PURE__*/React.createElement("button", {
    key: i,
    className: "wz-opt",
    onClick: () => answer("opt", i)
  }, o.text))) : /*#__PURE__*/React.createElement("div", {
    className: "wz-yn"
  }, /*#__PURE__*/React.createElement("button", {
    className: "btn primary",
    onClick: () => answer("yes")
  }, step.yes), /*#__PURE__*/React.createElement("button", {
    className: "btn",
    onClick: () => answer("no")
  }, step.no)), /*#__PURE__*/React.createElement("button", {
    className: "link",
    onClick: back
  }, "\u041D\u0430\u0437\u0430\u0434")), s.done && s.res && /*#__PURE__*/React.createElement("div", {
    className: "wz-res"
  }, /*#__PURE__*/React.createElement("h3", null, s.res.result), /*#__PURE__*/React.createElement("p", null, s.res.action), s.res.parts.length > 0 && /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("h4", null, "\u041C\u043E\u0436\u0435\u0442 \u043F\u043E\u043D\u0430\u0434\u043E\u0431\u0438\u0442\u044C\u0441\u044F"), /*#__PURE__*/React.createElement("ul", {
    className: "plist"
  }, s.res.parts.map(p => /*#__PURE__*/React.createElement("li", {
    key: p.id
  }, /*#__PURE__*/React.createElement("span", null, p.name, /*#__PURE__*/React.createElement(BuyLinks, {
      q: buyQuery(p, eng)
    })), /*#__PURE__*/React.createElement("span", {
    className: "price"
  }, rub(p.price))))), /*#__PURE__*/React.createElement("button", {
    className: "btn primary",
    onClick: () => {
      s.res.parts.forEach(addToCart);
      flash("Детали в корзине");
      go("parts");
    }
  }, "\u0414\u043E\u0431\u0430\u0432\u0438\u0442\u044C \u0434\u0435\u0442\u0430\u043B\u0438 \u0432 \u043A\u043E\u0440\u0437\u0438\u043D\u0443")), ai.state === "ready" && /*#__PURE__*/React.createElement("button", {
    className: "btn ai-btn",
    onClick: () => askAi("Я прошёл диагностику в приложении. Помоги разобраться дальше и составь план ремонта.\n\n" + summary(), true)
  }, /*#__PURE__*/React.createElement(Icon, {
    n: "ai",
    s: 18
  }), "\u041E\u0431\u0441\u0443\u0434\u0438\u0442\u044C \u0441 \u0418\u0418-\u043C\u0435\u0445\u0430\u043D\u0438\u043A\u043E\u043C"), /*#__PURE__*/React.createElement("div", {
    className: "row-gap"
  }, /*#__PURE__*/React.createElement("button", {
    className: "btn",
    onClick: back
  }, "\u0418\u0437\u043C\u0435\u043D\u0438\u0442\u044C \u043E\u0442\u0432\u0435\u0442"), /*#__PURE__*/React.createElement("button", {
    className: "btn",
    onClick: report
  }, "\u0421\u043A\u043E\u043F\u0438\u0440\u043E\u0432\u0430\u0442\u044C \u043E\u0442\u0447\u0451\u0442"), /*#__PURE__*/React.createElement("button", {
    className: "btn",
    onClick: onClose
  }, "\u0414\u0440\u0443\u0433\u043E\u0439 \u0441\u0438\u043C\u043F\u0442\u043E\u043C")))));
}

/* ===== ИИ-механик ===== */
const AI_ERR = {
  rate_limited: "Дневной лимит ИИ исчерпан или слишком много запросов. Попробуй позже или завтра.",
  not_allowed: "ИИ не отвечает на этом адресе сайта. Открой https://motohelper.ru и спроси ещё раз.",
  session_expired: "Нужно заново войти в Claude.",
  refused: "ИИ не стал отвечать на этот запрос. Переформулируй вопрос.",
  image_rejected: "Фото не подошло: нужен JPEG, PNG или WebP до 20 МБ.",
  images_unavailable: "Фото в этом просмотре не поддерживаются — опиши словами.",
  prompt_too_large: "Разговор слишком длинный — начни новый.",
  empty_completion: "Ответ получился пустым — спроси по-другому.",
  upstream_error: "Связь прервалась. Нажми «Повторить»."
};
const AI_OFF_CODES = ["not_granted", "sampling_disabled", "not_declared", "capability_disabled", "capability_removed"];
/* ===== v28: ссылка на модель — «…/#bike=Kayo T2 250&v=0» открывает этот мотоцикл ===== */
function bikeFromHash() {
  try {
    const h = new URLSearchParams(String(location.hash || "").replace(/^#/, ""));
    let key = h.get("bike");
    if (!key) return null;
    let vi = Math.max(0, parseInt(h.get("v") || "0", 10) || 0);
    const al = typeof BIKE_ALIASES === "object" && BIKE_ALIASES[key];
    if (al) {
      key = al[0];
      vi = aliasVi(al, vi);
    }
    const b = BIKES.find(x => bikeKey(x) === key);
    if (!b) return null;
    return {
      key: key,
      vi: Math.min(vi, b.versions.length - 1)
    };
  } catch (e) {
    return null;
  }
}
/* «…/#bike=…&g=spark» — сразу открыть эту инструкцию */
/* /#d=start — сразу открыть проверку по неисправности (ссылки со страниц /m/polomka/) */
function diagFromHash() {
  try {
    const d = new URLSearchParams(String(location.hash || "").replace(/^#/, "")).get("d");
    return d && (!window.MH_KB || DIAG.find(x => x.id === d)) ? d : null;
  } catch (e) {
    return null;
  }
}
/* «…/#bike=…&r=wiring» — сразу открыть раздел «Ремонта» (схема электрики, моменты и шины, ТО, поломки…);
   «&r=tune» — тюнинг мотоцикла (жиклёры под погоду, звёзды и скорость). Ссылки — с кнопок на страницах каталога */
function rvFromHash() {
  try {
    const r = new URLSearchParams(String(location.hash || "").replace(/^#/, "")).get("r");
    return r && (RV_TITLE[r] || r === "tune") ? r : null;
  } catch (e) {
    return null;
  }
}
/* «…/#bike=…&ai=1» — сразу открыть ИИ-механика (ссылки со страниц каталога) */
function aiFromHash() {
  return /(^|[#&])ai=1(&|$)/.test(String(location.hash || ""));
}
function guideFromHash() {
  try {
    const g = new URLSearchParams(String(location.hash || "").replace(/^#/, "")).get("g");
    const id = g && (GUIDE_ALIAS[g] || g);
    return id && (!window.MH_KB || GUIDES.find(x => x.id === id)) ? id : null;
  } catch (e) {
    return null;
  }
}
function shareGuide(guide, bike, vi, flash) {
  const url = bikeLink(bike, vi) + "&g=" + encodeURIComponent(guide.id),
    title = guide.title + (bike.brand === "Любая модель" ? "" : " — " + bike.brand + " " + bike.name);
  if (navigator.share) {
    navigator.share({
      title: title,
      text: title,
      url: url
    }).catch(() => {});
    return;
  }
  (navigator.clipboard ? navigator.clipboard.writeText(url) : Promise.reject()).then(() => flash("Ссылка на инструкцию скопирована"), () => window.prompt("Скопируй ссылку:", url));
}
function bikeLink(bike, vi) {
  const q = new URLSearchParams();
  q.set("bike", bikeKey(bike));
  if (vi) q.set("v", String(vi));
  return location.origin + location.pathname + "#" + q.toString();
}
/* делимся страницей модели в каталоге (/m/<модель>/): у неё своё превью в Telegram и ВКонтакте, и ссылка работает на поиск;
   оттуда одна кнопка — в приложение с этой моделью */
function shareBike(bike, vi, flash) {
  const url = bike.brand === "Любая модель" ? bikeLink(bike, vi) : location.origin + "/m/" + catSlug(bike.brand + " " + bike.name) + "/",
    title = bike.brand + " " + bike.name + " — MotoHelper";
  if (navigator.share) {
    navigator.share({
      title: title,
      text: title,
      url: url
    }).catch(() => {});
    return;
  }
  (navigator.clipboard ? navigator.clipboard.writeText(url) : Promise.reject()).then(() => flash("Ссылка скопирована — отправь её другу"), () => window.prompt("Скопируй ссылку:", url));
}
/* ===== v28: резервная копия данных в файл =====
   Всё своё (гараж, журнал ТО, сметы, заправки, настройки, чаты) лежит в localStorage с префиксом «mh2-».
   «Сохранить копию» скачивает их одним JSON-файлом, «Загрузить из файла» возвращает и перезагружает страницу. */
const BACKUP_APP = "MotoHelper";
function backupCollect() {
  const data = {};
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (k && k.indexOf("mh2-") === 0) data[k] = localStorage.getItem(k);
  }
  return {
    app: BACKUP_APP,
    version: 1,
    date: new Date().toISOString(),
    data: data
  };
}
function backupRestore(obj) {
  if (!obj || obj.app !== BACKUP_APP || !obj.data || typeof obj.data !== "object") throw new Error("not a backup");
  const keys = Object.keys(obj.data).filter(k => k.indexOf("mh2-") === 0 && typeof obj.data[k] === "string");
  if (!keys.length) throw new Error("empty backup");
  const old = [];
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (k && k.indexOf("mh2-") === 0) old.push(k);
  }
  old.forEach(k => localStorage.removeItem(k));
  keys.forEach(k => localStorage.setItem(k, obj.data[k]));
  return keys.length;
}
/* Ссылка на Telegram-канал — на главной и в боковом меню */
const TG_CHANNEL = "https://t.me/motohelperru";
const VK_GROUP = "https://vk.com/motohelper_ru37";
const TG_PATH = "M21.9 4.3 18.7 19.4c-.2 1-.9 1.3-1.7.8l-4.8-3.6-2.3 2.2c-.3.3-.5.5-1 .5l.3-4.9 8.9-8c.4-.3-.1-.5-.6-.2L6.5 13.1 1.8 11.6c-1-.3-1-1 .2-1.5L20.6 3c.9-.3 1.6.2 1.3 1.3z";
function TgIcon({
  s
}) {
  return /*#__PURE__*/React.createElement("svg", {
    width: s || 18,
    height: s || 18,
    viewBox: "0 0 24 24",
    fill: "currentColor",
    "aria-hidden": "true"
  }, /*#__PURE__*/React.createElement("path", {
    d: TG_PATH
  }));
}
function TgCard() {
  return /*#__PURE__*/React.createElement("a", {
    className: "tg-card",
    href: TG_CHANNEL,
    target: "_blank",
    rel: "noopener"
  }, /*#__PURE__*/React.createElement("span", {
    className: "tg-ico"
  }, /*#__PURE__*/React.createElement(TgIcon, {
    s: 22
  })), /*#__PURE__*/React.createElement("span", {
    className: "tg-txt"
  }, /*#__PURE__*/React.createElement("b", null, "Канал MotoHelper в Telegram"), /*#__PURE__*/React.createElement("span", null, "Советы по ремонту и ТО каждый день в 18:00")), /*#__PURE__*/React.createElement("span", {
    className: "tg-go"
  }, "Открыть"));
}
function BackupBar({
  flash
}) {
  const fileRef = useRef(null);
  function exportFile() {
    try {
      const b = backupCollect();
      const blob = new Blob([JSON.stringify(b, null, 1)], {
        type: "application/json"
      });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "motohelper-backup-" + b.date.slice(0, 10) + ".json";
      document.body.appendChild(a);
      a.click();
      setTimeout(() => {
        URL.revokeObjectURL(a.href);
        a.remove();
      }, 1000);
      flash("Копия сохранена в файл");
    } catch (e) {
      flash("Не получилось сохранить копию");
    }
  }
  function importFile(f) {
    const r = new FileReader();
    r.onload = () => {
      let obj;
      try {
        obj = JSON.parse(String(r.result));
        if (!obj || obj.app !== BACKUP_APP) throw 0;
      } catch (e) {
        flash("Это не файл копии MotoHelper");
        return;
      }
      const when = obj.date ? new Date(obj.date).toLocaleDateString("ru-RU") : "?";
      if (!window.confirm("Заменить данные на этом устройстве копией от " + when + "? Гараж, настройки и сметы станут как в файле.")) return;
      try {
        backupRestore(obj);
        location.reload();
      } catch (e) {
        flash("Файл копии повреждён");
      }
    };
    r.readAsText(f);
  }
  return /*#__PURE__*/React.createElement("div", {
    className: "backup-bar"
  }, /*#__PURE__*/React.createElement("span", null, /*#__PURE__*/React.createElement("b", null, "Резервная копия"), /*#__PURE__*/React.createElement("small", null, "Гараж, настройки и отметки — в файл, чтобы перенести на другой телефон")), /*#__PURE__*/React.createElement("div", {
    className: "row-gap"
  }, /*#__PURE__*/React.createElement("button", {
    className: "btn sm",
    onClick: exportFile
  }, "Сохранить копию"), /*#__PURE__*/React.createElement("button", {
    className: "btn sm ghost",
    onClick: () => fileRef.current && fileRef.current.click()
  }, "Загрузить из файла"), /*#__PURE__*/React.createElement("input", {
    ref: fileRef,
    type: "file",
    accept: "application/json,.json",
    hidden: true,
    onChange: e => {
      const f = e.target.files && e.target.files[0];
      if (f) importFile(f);
      e.target.value = "";
    }
  })));
}
/* ===== v27: удобства ИИ-механика ===== */
/* коды моторов из базы, которые ИИ может назвать в ответе («ZS174MN-5», «172FMM») */
const AI_ENG_CODES = Object.keys(ENGINES).map(id => ({
  id: id,
  code: ENGINES[id].code
})).filter(x => /\d/.test(x.code) && x.code.length >= 5).sort((a, b) => b.code.length - a.code.length);
function aiEngineMentions(text) {
  const t = String(text || "").toUpperCase().replace(/\s+/g, ""),
    out = [];
  AI_ENG_CODES.forEach(x => {
    const c = x.code.toUpperCase().replace(/\s+/g, "");
    if (t.indexOf(c) >= 0 && !out.some(o => o.code.toUpperCase().replace(/\s+/g, "").indexOf(c) >= 0)) out.push(x);
  });
  return out.slice(0, 3);
}
function openEnginePicker(id) {
  window.dispatchEvent(new CustomEvent("mh-open-picker", {
    detail: id ? {
      engine: id
    } : {
      mode: "engines"
    }
  }));
}
const AI_FOLLOW = ["Распиши по шагам подробнее", "Какие запчасти понадобятся?", "Как проверить это самому?", "Сколько это стоит в сервисе?"];
const SpeechRec = typeof window !== "undefined" && (window.SpeechRecognition || window.webkitSpeechRecognition);
function AiChat({
  eng,
  bike,
  ver,
  cu,
  mt,
  chat,
  setChat,
  draft,
  clearDraft,
  ai,
  addToCart,
  cart,
  flash,
  go,
  connectAi
}) {
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [tier, setTier] = useState("default");
  const [photo, setPhoto] = useState(null);
  const [err, setErr] = useState("");
  const [denied, setDenied] = useState(false);
  const [listening, setListening] = useState(false);
  const recRef = useRef(null);
  const taRef = useRef(null);
  useEffect(() => {
    const ta = taRef.current;
    if (!ta) return;
    ta.style.height = "auto";
    ta.style.height = Math.min(ta.scrollHeight, 180) + "px";
  }, [input]);
  useEffect(() => () => {
    if (recRef.current) try {
      recRef.current.abort();
    } catch (e) {}
  }, []);
  function toggleVoice() {
    if (listening && recRef.current) {
      recRef.current.stop();
      return;
    }
    const r = new SpeechRec();
    r.lang = "ru-RU";
    r.interimResults = true;
    r.continuous = false;
    const base = input ? input.replace(/\s+$/, "") + " " : "";
    r.onresult = e => {
      let t = "";
      for (let i = 0; i < e.results.length; i++) t += e.results[i][0].transcript;
      setInput(base + t);
    };
    r.onend = () => setListening(false);
    r.onerror = e => {
      setListening(false);
      if (e.error === "not-allowed") flash("Разреши доступ к микрофону в настройках браузера");
    };
    recRef.current = r;
    setListening(true);
    try {
      r.start();
    } catch (e) {
      setListening(false);
    }
  }
  function copyAnswer(text) {
    /* в буфер — обычный текст: метки деталей → «название (цена)», без звёздочек и решёток разметки */
    const t = String(text || "").replace(/\[\[p:([\w-]+)\]\]/g, (m, id) => {
      const p = partById(id);
      return p ? p.name + " (" + rub(p.price) + ")" : "";
    }).replace(/\*\*([^*]+)\*\*/g, "$1").replace(/(^|[^\w*])\*([^*\s][^*\n]*?)\*(?![\w*])/g, "$1$2").replace(/^#{1,6}\s+/gm, "").replace(/^\|?\s*:?-{2,}.*$/gm, "").replace(/\n{3,}/g, "\n\n").trim();
    copyText(t).then(ok => flash(ok ? "Ответ скопирован" : "Не удалось скопировать"));
  }
  const ctl = useRef(null);
  const listRef = useRef(null);
  const fileRef = useRef(null);
  const cartIds = cart.map(c => c.id);
  const ready = ai.state === "ready" && !denied;
  /* Прокрутка: только один раз — когда отправил вопрос, он встаёт наверх экрана, а ответ пишется под ним.
     Пока ИИ пишет, страницу не двигаем (раньше её тянуло вниз за каждым словом и после ручной прокрутки). */
  const lastLen = useRef(chat.length);
  useEffect(() => {
    const grew = chat.length > lastLen.current;
    lastLen.current = chat.length;
    const el = listRef.current;
    if (!grew || !el) return;
    const qs = el.querySelectorAll(".msg.user"),
      q = qs[qs.length - 1];
    if (!q) return;
    /* на компьютере сообщения листаются внутри окна чата, на телефоне — вся страница */
    if (el.scrollHeight > el.clientHeight + 4) el.scrollTop += q.getBoundingClientRect().top - el.getBoundingClientRect().top - 8;else {
      const head = document.querySelector(".topbar, .top");
      const top = q.getBoundingClientRect().top - (head ? head.getBoundingClientRect().bottom : 0) - 12;
      /* без плавности: плавную прокрутку обрывает перерисовка, пока приходит ответ */
      if (Math.abs(top) > 8) window.scrollTo({
        top: window.scrollY + top,
        behavior: "instant"
      });
    }
  }, [chat.length]);
  useEffect(() => {
    if (!draft) return;
    if (draft.auto && ready && !busy) send(draft.text);else setInput(draft.text);
    clearDraft();
  }, [draft, ready]);
  useEffect(() => () => {
    if (ctl.current) ctl.current.abort();
  }, []);
  async function send(textArg) {
    const text = (textArg != null ? textArg : input).trim();
    if (!text || busy || !ready) return;
    bumpStat("ai");
    const img = photo;
    setInput("");
    setPhoto(null);
    setErr("");
    const history = chat.concat([{
      role: "user",
      text: text,
      img: !!img
    }]);
    setChat(history.concat([{
      role: "assistant",
      text: "",
      pending: true
    }]));
    setBusy(true);
    const c = new AbortController();
    ctl.current = c;
    if (!window.MH_KB && window.mhLoadKb) await window.mhLoadKb().catch(() => {});
    const context = AI_RULES + (ai.provider === "worker" ? "\nВсегда отвечай только на русском языке." : "") + "\n\n=== КАРТОЧКА МОТОЦИКЛА ===\n" + aiCard(eng, bike, ver, cu, mt) + "\n\n=== КАТАЛОГ ЗАПЧАСТЕЙ (ID|название|цена ₽) ===\n" + aiCatalog(eng, ai.provider === "worker" ? 40 : 220) + aiLookup(history.slice(-3).filter(m => m.role === "user").map(m => m.text).join(" ")) + aiKnowledge(text, eng);
    const turns = [{
      role: "user",
      content: context
    }].concat(history.slice(-14).map(m => ({
      role: m.role,
      content: m.text + (m.img ? "\n[К сообщению приложено фото]" : "")
    })));
    const opts = {
      signal: c.signal,
      cache: false,
      modelTier: tier,
      onText: u => setChat(cur => {
        const n = cur.slice();
        n[n.length - 1] = {
          role: "assistant",
          text: u.text,
          pending: true
        };
        return n;
      })
    };
    if (img) opts.images = [img];
    try {
      const res = await ai.fn(turns, opts);
      setChat(cur => {
        const n = cur.slice();
        n[n.length - 1] = {
          role: "assistant",
          text: res.text + (res.truncated ? "\n\n_Ответ обрезан — попроси продолжить._" : "")
        };
        return n;
      });
    } catch (e) {
      const code = e && e.code;
      const partial = e && e.text ? e.text : "";
      setChat(cur => {
        const n = cur.slice();
        if (partial) n[n.length - 1] = {
          role: "assistant",
          text: partial + (code === "cancelled" ? "\n\n_Остановлено._" : "")
        };else n.pop();
        return n;
      });
      if (code === "cancelled") {} else if (AI_OFF_CODES.indexOf(code) >= 0) setDenied(true);else setErr(AI_ERR[code] || AI_ERR.upstream_error);
    } finally {
      setBusy(false);
      ctl.current = null;
    }
  }
  function retry() {
    const lastUser = [].concat(chat).reverse().find(m => m.role === "user");
    if (!lastUser) return;
    setChat(chat.slice(0, chat.lastIndexOf(lastUser)));
    setTimeout(() => send(lastUser.text), 0);
  }
  const efi = eng.groups.indexOf("efi") >= 0;
  /* подсказки: [короткая надпись на кнопке, вопрос, который уйдёт механику] */
  const sugg = [["Глохнет на холодную", "Глохнет на холодную — с чего начать?"], eng.stroke === "4T" ? ["Регулировка клапанов", "Как отрегулировать клапаны на моём моторе?"] : ["Когда менять поршень", "Как понять, что пора менять поршень?"], efi ? ["Горит Check Engine", "Горит лампа Check Engine — что проверить в первую очередь?"] : ["Жиклёр после прямотока", "Какой главный жиклёр поставить после прямотока и фильтра нулевого?"], ["Слабые места " + eng.code, "Какие слабые места у " + eng.code + " и как их предупредить?"]].concat(ai.images ? [["Фото свечи", "Посмотри фото свечи и скажи, что со смесью"]] : []);
  return /*#__PURE__*/React.createElement("section", {
    className: "page ai-page"
  }, /*#__PURE__*/React.createElement("div", {
    className: "ai-bar"
  }, /*#__PURE__*/React.createElement("span", {
    className: "ai-ava",
    "aria-hidden": "true"
  }, /*#__PURE__*/React.createElement(Icon, {
    n: "ai",
    s: 18
  })), /*#__PURE__*/React.createElement("div", {
    className: "ai-who"
  }, /*#__PURE__*/React.createElement("h1", null, "\u0418\u0418-\u043C\u0435\u0445\u0430\u043D\u0438\u043A"), /*#__PURE__*/React.createElement("span", null, bike.brand, " ", bike.name, " \xB7 ", eng.code)), ready && ai.provider === "claude" && /*#__PURE__*/React.createElement("div", {
    className: "seg sm",
    role: "group",
    "aria-label": "\u0420\u0435\u0436\u0438\u043C \u043E\u0442\u0432\u0435\u0442\u0430"
  }, /*#__PURE__*/React.createElement("button", {
    className: tier === "default" ? "on" : "",
    onClick: () => setTier("default")
  }, "\u041F\u043E\u0434\u0440\u043E\u0431\u043D\u043E"), /*#__PURE__*/React.createElement("button", {
    className: tier === "quick" ? "on" : "",
    onClick: () => setTier("quick")
  }, "\u0411\u044B\u0441\u0442\u0440\u043E")), ready && chat.length > 0 && /*#__PURE__*/React.createElement("button", {
    className: "btn sm ghost ai-new",
    onClick: () => {
      if (ctl.current) ctl.current.abort();
      setChat([]);
      setErr("");
    }
  }, "\u041D\u043E\u0432\u044B\u0439 \u0447\u0430\u0442"), /*#__PURE__*/React.createElement("a", {
    className: "ai-tgbtn",
    href: "https://t.me/motohelperru",
    target: "_blank",
    rel: "noopener",
    title: "\u041A\u0430\u043D\u0430\u043B MotoHelper \u0432 Telegram",
    "aria-label": "\u041A\u0430\u043D\u0430\u043B MotoHelper \u0432 Telegram"
  }, /*#__PURE__*/React.createElement(TgIcon, {
    s: 18
  }))), ai.state === "checking" && /*#__PURE__*/React.createElement("div", {
    className: "panel"
  }, /*#__PURE__*/React.createElement("p", {
    className: "muted"
  }, "\u041F\u043E\u0434\u043A\u043B\u044E\u0447\u0430\u044E \u0418\u0418-\u043C\u0435\u0445\u0430\u043D\u0438\u043A\u0430\u2026")), (ai.state === "off" || denied) && /*#__PURE__*/React.createElement("div", {
    className: "panel ai-off"
  }, /*#__PURE__*/React.createElement("h2", null, denied ? "Доступ к ИИ не разрешён" : "ИИ-механик не подключён"), /*#__PURE__*/React.createElement("p", null, denied ? "Ты отказался разрешить странице использовать Claude, или это отключено в аккаунте. Обнови страницу, чтобы спросить ещё раз." : "Чтобы ИИ работал на этом сайте, нужен бесплатный ИИ-сервер на Cloudflare. Владелец сайта создаёт его один раз и прописывает адрес в файле ai-config.json — тогда ИИ заработает у всех посетителей."), !denied && /*#__PURE__*/React.createElement(AiConnect, {
    connectAi: connectAi
  }), /*#__PURE__*/React.createElement("p", {
    className: "muted"
  }, "\u0411\u0435\u0437 \u0418\u0418 \u043E\u0441\u0442\u0430\u044E\u0442\u0441\u044F \u043F\u043E\u0448\u0430\u0433\u043E\u0432\u0430\u044F \u0434\u0438\u0430\u0433\u043D\u043E\u0441\u0442\u0438\u043A\u0430, \u0438\u043D\u0441\u0442\u0440\u0443\u043A\u0446\u0438\u0438 \u0438 \u0441\u043F\u0440\u0430\u0432\u043E\u0447\u043D\u0438\u043A \u043D\u0435\u0438\u0441\u043F\u0440\u0430\u0432\u043D\u043E\u0441\u0442\u0435\u0439."), /*#__PURE__*/React.createElement("div", {
    className: "row-gap"
  }, /*#__PURE__*/React.createElement("button", {
    className: "btn primary",
    onClick: () => go("diag")
  }, "\u0414\u0438\u0430\u0433\u043D\u043E\u0441\u0442\u0438\u043A\u0430 \u043F\u043E \u0448\u0430\u0433\u0430\u043C"), /*#__PURE__*/React.createElement("button", {
    className: "btn",
    onClick: () => go("repair")
  }, "\u0418\u043D\u0441\u0442\u0440\u0443\u043A\u0446\u0438\u0438"))), ready && /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("div", {
    className: "chat",
    ref: listRef
  }, chat.length === 0 && /*#__PURE__*/React.createElement("div", {
    className: "chat-empty"
  }, /*#__PURE__*/React.createElement("p", {
    className: "ai-hello"
  }, "\u0427\u0442\u043E \u0441\u043B\u0443\u0447\u0438\u043B\u043E\u0441\u044C \u0441 ", bike.name, "?"), /*#__PURE__*/React.createElement("div", {
    className: "sugg"
  }, sugg.map(sg => /*#__PURE__*/React.createElement("button", {
    key: sg[0],
    className: "chip",
    onClick: () => {
      if (sg[1].indexOf("фото") < 0) return send(sg[1]);
      setInput(sg[1]);
      if (fileRef.current) fileRef.current.click();
    }
  }, sg[0]))), /*#__PURE__*/React.createElement("button", {
    className: "link ai-findeng",
    onClick: () => openEnginePicker()
  }, "\u041D\u0435 \u0437\u043D\u0430\u0435\u0448\u044C \u0441\u0432\u043E\u0439 \u043C\u043E\u0442\u043E\u0440? \u041D\u0430\u0439\u0442\u0438 \u043F\u043E \u043A\u043E\u0434\u0443 \u043D\u0430 \u043A\u0430\u0440\u0442\u0435\u0440\u0435")), chat.map((m, i) => /*#__PURE__*/React.createElement("div", {
    key: i,
    className: "msg " + m.role
  }, m.role === "user" ? /*#__PURE__*/React.createElement("div", {
    className: "bubble"
  }, m.img && /*#__PURE__*/React.createElement("span", {
    className: "msg-photo"
  }, /*#__PURE__*/React.createElement(Icon, {
    n: "photo",
    s: 14
  }), " \u0444\u043E\u0442\u043E"), m.text) : /*#__PURE__*/React.createElement("div", {
    className: "bubble"
  }, m.pending && !m.text ? /*#__PURE__*/React.createElement("span", {
    className: "thinking",
    "aria-label": "\u0414\u0443\u043C\u0430\u044E"
  }, /*#__PURE__*/React.createElement("i", null), /*#__PURE__*/React.createElement("i", null), /*#__PURE__*/React.createElement("i", null), " \u0414\u0443\u043C\u0430\u044E\u2026") : /*#__PURE__*/React.createElement(Md, {
    text: m.text,
    cartIds: cartIds,
    onPart: p => {
      addToCart(p);
      flash("В корзине: " + p.name);
    }
  }), !m.pending && m.text && /*#__PURE__*/React.createElement(FactCheck, {
    eng: eng,
    bike: bike,
    q: i > 0 && chat[i - 1] && chat[i - 1].role === "user" ? chat[i - 1].text : "",
    text: m.text
  })), m.role === "assistant" && !m.pending && m.text && /*#__PURE__*/React.createElement("div", {
    className: "msg-actions"
  }, /*#__PURE__*/React.createElement("button", {
    className: "chip sm",
    onClick: () => copyAnswer(m.text)
  }, "Копировать"), aiEngineMentions(m.text).map(x => /*#__PURE__*/React.createElement("button", {
    key: x.id,
    className: "chip sm eng",
    onClick: () => openEnginePicker(x.id)
  }, "Модели с мотором ", x.code))), m.role === "assistant" && !m.pending && !busy && i === chat.length - 1 && /*#__PURE__*/React.createElement("div", {
    className: "sugg follow"
  }, AI_FOLLOW.map(f => /*#__PURE__*/React.createElement("button", {
    key: f,
    className: "chip",
    onClick: () => send(f)
  }, f))))), err && /*#__PURE__*/React.createElement("div", {
    className: "chat-err"
  }, err, " ", err === AI_ERR.upstream_error && /*#__PURE__*/React.createElement("button", {
    className: "link",
    onClick: retry
  }, "\u041F\u043E\u0432\u0442\u043E\u0440\u0438\u0442\u044C"))), /*#__PURE__*/React.createElement("div", {
    className: "composer"
  }, photo && /*#__PURE__*/React.createElement("div", {
    className: "photo-chip"
  }, /*#__PURE__*/React.createElement(Icon, {
    n: "photo",
    s: 16
  }), photo.name || "фото", /*#__PURE__*/React.createElement("button", {
    className: "link",
    onClick: () => setPhoto(null)
  }, "\u0443\u0431\u0440\u0430\u0442\u044C")), /*#__PURE__*/React.createElement("div", {
    className: "comp-row"
  }, ai.images && /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("input", {
    ref: fileRef,
    type: "file",
    accept: (ai.imageTypes || []).join(",") || "image/*",
    hidden: true,
    onChange: e => {
      const f = e.target.files && e.target.files[0];
      if (f) setPhoto(f);
      e.target.value = "";
    }
  }), /*#__PURE__*/React.createElement("button", {
    className: "icon-btn",
    "aria-label": "\u041F\u0440\u0438\u043A\u0440\u0435\u043F\u0438\u0442\u044C \u0444\u043E\u0442\u043E",
    onClick: () => fileRef.current && fileRef.current.click()
  }, /*#__PURE__*/React.createElement(Icon, {
    n: "photo",
    s: 20
  }))), /*#__PURE__*/React.createElement("textarea", {
    ref: taRef,
    rows: "1",
    value: input,
    placeholder: "\u041E\u043F\u0438\u0448\u0438, \u0447\u0442\u043E \u0441\u043B\u0443\u0447\u0438\u043B\u043E\u0441\u044C",
    onChange: e => setInput(e.target.value),
    onKeyDown: e => {
      if (e.key === "Enter" && !e.shiftKey && window.matchMedia("(min-width: 760px)").matches) {
        e.preventDefault();
        send();
      }
    },
    "aria-label": "\u0421\u043E\u043E\u0431\u0449\u0435\u043D\u0438\u0435 \u0418\u0418-\u043C\u0435\u0445\u0430\u043D\u0438\u043A\u0443"
  }), SpeechRec && !busy && /*#__PURE__*/React.createElement("button", {
    className: "icon-btn mic" + (listening ? " on" : ""),
    "aria-label": listening ? "Остановить запись" : "Сказать голосом",
    "aria-pressed": listening,
    onClick: toggleVoice
  }, /*#__PURE__*/React.createElement("svg", {
    width: 20,
    height: 20,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 2,
    strokeLinecap: "round",
    strokeLinejoin: "round",
    "aria-hidden": "true"
  }, /*#__PURE__*/React.createElement("rect", {
    x: 9,
    y: 3,
    width: 6,
    height: 11,
    rx: 3
  }), /*#__PURE__*/React.createElement("path", {
    d: "M5 11a7 7 0 0 0 14 0M12 18v3"
  }))), busy ? /*#__PURE__*/React.createElement("button", {
    className: "send stop",
    "aria-label": "\u041E\u0441\u0442\u0430\u043D\u043E\u0432\u0438\u0442\u044C",
    onClick: () => ctl.current && ctl.current.abort()
  }, /*#__PURE__*/React.createElement(Icon, {
    n: "stop",
    s: 18
  })) : /*#__PURE__*/React.createElement("button", {
    className: "send",
    "aria-label": "\u041E\u0442\u043F\u0440\u0430\u0432\u0438\u0442\u044C",
    disabled: !input.trim(),
    onClick: () => send()
  }, /*#__PURE__*/React.createElement(Icon, {
    n: "send",
    s: 20
  }))))));
}
ReactDOM.createRoot(document.getElementById("root")).render(/*#__PURE__*/React.createElement(App, null));;document.getElementById("root").dataset.ok="1";
