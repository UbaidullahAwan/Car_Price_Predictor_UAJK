/* CarWorth PK – frontend logic. Talks to the FastAPI backend at /api/*. */
const $ = (id) => document.getElementById(id);
const PALETTE = ["#7c9cff", "#b06cff", "#22d3ee", "#34d399", "#fbbf24", "#fb7185"];
const DEFAULTS = { age: 5, km: 60000, cng: false };

const state = { model: null, models: [], age: DEFAULTS.age, km: DEFAULTS.km, cng: DEFAULTS.cng, trend: "all" };
let last = null, reqId = 0, timer = null;
const charts = {};

/* ---------- helpers ---------- */
const css = (v) => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
const fmt = (n, d = 2) => Number(n).toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
const signed = (n, d = 2) => (n > 0 ? "+" : n < 0 ? "−" : "") + fmt(Math.abs(n), d);
const cls = (n) => (n > 0 ? "pos" : n < 0 ? "neg" : "");
const colorOf = (m) => PALETTE[state.models.indexOf(m) % PALETTE.length];
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

function toast(msg) {
  const t = $("toast");
  t.textContent = msg; t.hidden = false;
  clearTimeout(toast.t); toast.t = setTimeout(() => (t.hidden = true), 3500);
}

function tween(el, to, fmtFn, dur = 550) {
  const from = parseFloat(el.dataset.v || "0");
  el.dataset.v = to;
  const t0 = performance.now();
  cancelAnimationFrame(el._raf);
  const step = (now) => {
    const p = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - p, 3);
    el.textContent = fmtFn(from + (to - from) * e);
    if (p < 1) el._raf = requestAnimationFrame(step);
  };
  el._raf = requestAnimationFrame(step);
}

/* ---------- controls ---------- */
function paintSlider(el) {
  const pct = clamp(((el.value - el.min) / (el.max - el.min)) * 100, 0, 100);
  el.style.setProperty("--pct", pct + "%");
}

function syncControls() {
  $("age").value = state.age; $("ageNum").value = state.age;
  $("km").value = state.km; $("kmNum").value = state.km;
  $("cng").checked = state.cng;
  paintSlider($("age")); paintSlider($("km"));
  document.querySelectorAll(".chip").forEach((c) => {
    const on = c.dataset.model === state.model;
    c.classList.toggle("active", on); c.setAttribute("aria-checked", on);
  });
}

function schedule() { clearTimeout(timer); timer = setTimeout(predict, 120); }
function update(patch) { Object.assign(state, patch); syncControls(); schedule(); }

function buildChips() {
  $("chips").innerHTML = state.models.map((m) =>
    `<button class="chip" role="radio" data-model="${m}" style="--dot:${colorOf(m)}"><i></i>${m}</button>`).join("");
  $("chips").querySelectorAll(".chip").forEach((c) => c.addEventListener("click", () => update({ model: c.dataset.model })));
}

function bindControls() {
  $("age").addEventListener("input", (e) => update({ age: +e.target.value }));
  $("km").addEventListener("input", (e) => update({ km: +e.target.value }));
  $("ageNum").addEventListener("input", (e) => { if (e.target.value !== "") update({ age: clamp(+e.target.value, 0, 40) }); });
  $("kmNum").addEventListener("input", (e) => { if (e.target.value !== "") update({ km: clamp(+e.target.value, 0, 1000000) }); });
  $("cng").addEventListener("change", (e) => update({ cng: e.target.checked }));
  $("reset").addEventListener("click", () => update({ ...DEFAULTS }));
  $("trendMode").querySelectorAll("button").forEach((b) => b.addEventListener("click", () => {
    $("trendMode").querySelectorAll("button").forEach((x) => x.classList.toggle("on", x === b));
    state.trend = b.dataset.mode;
    if (last) renderTrends(last);
  }));
  $("theme").addEventListener("click", () => setTheme(document.documentElement.dataset.theme === "dark" ? "light" : "dark"));
}

/* ---------- theme ---------- */
function setTheme(t) {
  document.documentElement.dataset.theme = t;
  $("theme").textContent = t === "dark" ? "☾" : "☀";
  try { localStorage.setItem("theme", t); } catch (e) { /* ignore */ }
  if (Chart && Object.keys(charts).length) { destroyCharts(); initCharts(); if (last) renderCharts(last); }
}

/* ---------- API ---------- */
async function predict() {
  const id = ++reqId;
  try {
    const res = await fetch("/api/predict", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ model: state.model, age: state.age, km: state.km, cng: state.cng }),
    });
    if (!res.ok) throw new Error("The server rejected those inputs. Please check them.");
    const data = await res.json();
    if (id !== reqId) return;          // a newer request is already in flight
    last = data; render(data);
  } catch (e) { toast(e.message || "Could not reach the server."); }
}

/* ---------- charts ---------- */
const guide = {
  id: "guide",
  afterDatasetsDraw(chart, _a, opts) {
    if (opts.x == null) return;
    const { ctx, chartArea: a, scales: { x } } = chart;
    const px = x.getPixelForValue(opts.x);
    if (px < a.left || px > a.right) return;
    ctx.save(); ctx.setLineDash([5, 5]); ctx.strokeStyle = css("--accent"); ctx.globalAlpha = 0.7;
    ctx.beginPath(); ctx.moveTo(px, a.top); ctx.lineTo(px, a.bottom); ctx.stroke(); ctx.restore();
  },
};

function baseOptions(extra = {}) {
  return {
    responsive: true, maintainAspectRatio: false, animation: { duration: 450 },
    plugins: { legend: { display: false }, tooltip: { backgroundColor: css("--bg2"), titleColor: css("--text"), bodyColor: css("--text"),
      borderColor: css("--border"), borderWidth: 1, padding: 12, cornerRadius: 10, boxPadding: 5 } },
    ...extra,
  };
}

function trendOptions(xTitle, xMax, xTick, onPick) {
  return baseOptions({
    interaction: { mode: "nearest", axis: "x", intersect: false },
    onClick: (e, _els, chart) => onPick(chart.scales.x.getValueForPixel(e.x)),
    scales: {
      x: { type: "linear", min: 0, max: xMax, title: { display: true, text: xTitle }, ticks: xTick, grid: { display: false } },
      y: { beginAtZero: true, title: { display: true, text: "Price (lakh PKR)" }, grid: { color: css("--grid") } },
    },
    plugins: {
      guide: { x: null },
      legend: { position: "bottom", labels: { usePointStyle: true, boxWidth: 8, filter: (i) => i.text !== "Your car" } },
      tooltip: { ...baseOptions().plugins.tooltip, itemSort: (a, b) => b.parsed.y - a.parsed.y,
        callbacks: { title: (items) => items.length ? xTitle.split(" ")[0] + " " + items[0].parsed.x : "",
          label: (c) => ` ${c.dataset.label}: ${fmt(c.parsed.y)} lakh` } },
    },
  });
}

function initCharts() {
  Chart.defaults.color = css("--muted");
  Chart.defaults.borderColor = css("--grid");
  Chart.defaults.font.family = getComputedStyle(document.body).fontFamily;

  charts.waterfall = new Chart($("cWaterfall"), {
    type: "bar", data: { labels: [], datasets: [{ data: [], backgroundColor: [], borderRadius: 8, borderSkipped: false }] },
    options: baseOptions({
      scales: { x: { grid: { display: false } }, y: { title: { display: true, text: "lakh PKR" }, grid: { color: css("--grid") } } },
      plugins: { legend: { display: false }, tooltip: { ...baseOptions().plugins.tooltip, callbacks: {
        label: (c) => { const s = charts.waterfall.$steps[c.dataIndex];
          return s.final ? ` Estimated: ${fmt(s.value)} lakh` : ` ${signed(s.value)} lakh`; } } } },
    }),
  });

  charts.age = new Chart($("cAge"), { type: "line", data: { datasets: [] },
    options: trendOptions("Age (years)", 20, { stepSize: 2 }, (v) => update({ age: clamp(Math.round(v), 0, 20) })), plugins: [guide] });

  charts.km = new Chart($("cKm"), { type: "line", data: { datasets: [] },
    options: trendOptions("Mileage (km)", 300000, { callback: (v) => v / 1000 + "k", stepSize: 50000 },
      (v) => update({ km: clamp(Math.round(v / 5000) * 5000, 0, 300000) })), plugins: [guide] });

  charts.compare = new Chart($("cCompare"), {
    type: "bar", data: { labels: [], datasets: [{ data: [], backgroundColor: [], borderRadius: 10 }] },
    options: baseOptions({
      indexAxis: "y",
      onClick: (_e, els) => { if (els.length) update({ model: charts.compare.data.labels[els[0].index] }); },
      onHover: (e, els) => { e.native.target.style.cursor = els.length ? "pointer" : "default"; },
      scales: { x: { beginAtZero: true, title: { display: true, text: "Price (lakh PKR)" }, grid: { color: css("--grid") } }, y: { grid: { display: false } } },
      plugins: { legend: { display: false }, tooltip: { ...baseOptions().plugins.tooltip, callbacks: { label: (c) => ` ${fmt(c.parsed.x)} lakh` } } },
    }),
  });
}

function destroyCharts() { Object.values(charts).forEach((c) => c.destroy()); for (const k in charts) delete charts[k]; }

function renderWaterfall(d) {
  const steps = d.waterfall.map((s, i) => ({ ...s, label: s.label }));
  let run = 0; const labels = [], data = [], colors = [], meta = [];
  steps.forEach((s, i) => {
    const start = i === 0 ? 0 : run; run = i === 0 ? s.value : run + s.value;
    labels.push(i === 2 ? `Age (${state.age} yrs)` : i === 3 ? `Mileage (${fmt(state.km / 1000, 0)}k km)` : s.label);
    data.push([start, run]);
    colors.push(i === 0 ? css("--accent2") : s.value >= 0 ? css("--pos") : css("--neg"));
    meta.push(s);
  });
  labels.push("Estimated price"); data.push([0, run]); colors.push(css("--accent")); meta.push({ value: run, final: true });
  const c = charts.waterfall; c.$steps = meta;
  c.data.labels = labels; c.data.datasets[0].data = data; c.data.datasets[0].backgroundColor = colors; c.update();
}

function renderTrendChart(chart, t, curX, price) {
  const only = state.trend === "selected";
  const sets = state.models.filter((m) => !only || m === state.model).map((m) => ({
    label: m, data: t.x.map((x, i) => ({ x, y: t.series[m][i] })),
    borderColor: colorOf(m), backgroundColor: colorOf(m), tension: 0.35, pointRadius: 0, pointHoverRadius: 5,
    borderWidth: m === state.model ? 4 : 1.6, order: m === state.model ? 1 : 2, fill: false,
  }));
  sets.push({ label: "Your car", data: [{ x: curX, y: price }], showLine: false, pointRadius: 9, pointHoverRadius: 11,
    pointBackgroundColor: "#fff", pointBorderColor: css("--accent"), pointBorderWidth: 4, order: 0 });
  chart.data.datasets = sets;
  chart.options.plugins.guide.x = curX;
  chart.update();
}

function renderTrends(d) {
  renderTrendChart(charts.age, d.trends.age, state.age, d.price_lakh);
  renderTrendChart(charts.km, d.trends.km, state.km, d.price_lakh);
}

function renderCompare(d) {
  const entries = Object.entries(d.compare).sort((a, b) => b[1] - a[1]);
  const c = charts.compare;
  c.data.labels = entries.map((e) => e[0]);
  c.data.datasets[0].data = entries.map((e) => e[1]);
  c.data.datasets[0].backgroundColor = entries.map((e) => (e[0] === state.model ? css("--accent") : colorOf(e[0]) + "66"));
  c.update();
}

function renderCharts(d) { renderWaterfall(d); renderTrends(d); renderCompare(d); }

/* ---------- text panels ---------- */
function renderTable(d) {
  const maxAbs = Math.max(...d.features.map((f) => Math.abs(f.contribution)), 0.01);
  const rows = d.features.map((f) => {
    const isModel = f.feature.startsWith("Model_"), active = isModel ? f.value === 1 : true;
    const w = Math.round((Math.abs(f.contribution) / maxAbs) * 70);
    const inputTxt = f.feature === "KM_k" ? fmt(f.value, 1) + "k" : isModel ? (f.value ? "Yes" : "No") : f.feature === "CNG" ? (f.value ? "Yes" : "No") : fmt(f.value, 0);
    return `<tr class="${isModel ? (active ? "active" : "dim") : ""}">
      <td>${f.label}</td><td class="r">${inputTxt}</td><td class="r">${signed(f.coef, 3)}</td>
      <td><div class="eff"><div class="bar ${cls(f.contribution)}" style="width:${w}px"></div><span class="${cls(f.contribution)}">${signed(f.contribution)}</span></div></td></tr>`;
  }).join("");
  const head = `<tr class="sum"><td>Base price (intercept)</td><td></td><td></td><td>${fmt(d.intercept)}</td></tr>`;
  const foot = `<tr class="sum"><td>Total</td><td></td><td></td><td>${fmt(d.raw_lakh)} lakh</td></tr>`;
  document.querySelector("#ftable tbody").innerHTML = head + rows + foot;
}

function renderRules(d) {
  const f = Object.fromEntries(d.features.map((x) => [x.feature, x.coef]));
  const items = [
    ["Each extra year of age", f.Age], ["Every extra 10,000 km", f.KM_k * 10], ["Adding a CNG kit", f.CNG],
  ];
  $("rules").innerHTML = items.map(([t, v]) => `<div class="rule"><span>${t}</span><b class="${cls(v)}">${signed(v)} lakh</b></div>`).join("");
}

function renderEquation(d) {
  const coef = Object.fromEntries(d.features.map((x) => [x.feature, x.coef]));
  const term = (name, label) => `<span class="term"><b class="${cls(coef[name])}">${signed(coef[name], 3)}</b> × ${label}</span>`;
  const models = d.features.filter((x) => x.feature.startsWith("Model_"))
    .map((x) => `${x.label.replace("Car model: ", "")} <b class="${cls(x.coef)}">${signed(x.coef)}</b>`).join(" · ");
  $("equation").innerHTML =
    `<span class="term base"><b>${fmt(d.intercept)}</b><small>base (Alto)</small></span>` +
    term("Age", "Age") + term("KM_k", "Mileage (k km)") + term("CNG", "CNG (0/1)") +
    `<span class="term"><small style="margin:0 6px 0 0">+ model effect:</small>${models}</span>`;
}

function renderVsAlto(d) {
  const el = $("vsAlto");
  const base = d.compare["Alto"];
  if (state.model === "Alto" || base == null) { el.innerHTML = "Alto is the baseline model in this regression."; return; }
  const diff = d.price_lakh - base;
  el.innerHTML = `Compared with an Alto of the same age and mileage: <b class="${cls(diff)}">${signed(diff)} lakh</b>`;
}

function render(d) {
  tween($("lakh"), d.price_lakh, (v) => fmt(v, 2));
  $("pkr").textContent = "≈ Rs " + d.price_pkr.toLocaleString("en-PK");
  $("notice").hidden = !d.below_zero;
  $("statModels").textContent = state.models.length;
  $("statFeatures").textContent = d.features.length;
  renderVsAlto(d); renderRules(d); renderTable(d); renderEquation(d); renderCharts(d);
}

/* ---------- start ---------- */
function reveal() {
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }), { threshold: 0.08 });
  document.querySelectorAll(".reveal").forEach((el) => io.observe(el));
}

async function start() {
  let theme = "dark";
  try { theme = localStorage.getItem("theme") || "dark"; } catch (e) { /* ignore */ }
  document.documentElement.dataset.theme = theme;
  $("theme").textContent = theme === "dark" ? "☾" : "☀";
  reveal(); bindControls();
  try {
    const res = await fetch("/api/models");
    state.models = (await res.json()).models;
  } catch (e) { toast("Could not load car models. Please refresh."); return; }
  state.model = state.models.includes("Civic") ? "Civic" : state.models[0];
  buildChips(); initCharts(); syncControls(); predict();
}
start();
