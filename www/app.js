(function (global) {
  "use strict";

  const TYPE_INCOME = "ចំណូល";
  const TYPE_EXPENSE = "ចំណាយ";
  const STORAGE_KEY = "khmer_ledger_v8_state";
  const SYNC_CFG_KEY = "khmer_ledger_v8_sync_cfg";

  function genId() {
    if (typeof crypto !== "undefined" && crypto.randomUUID) return crypto.randomUUID();
    return "tx-" + Date.now() + "-" + Math.random().toString(36).slice(2, 8);
  }

  const DEFAULT_PRICES = [
    { code: "P01", name: "ទឹកដបតូច (500ml)", unit: "យួរ", price: 2000 },
    { code: "P02", name: "ទឹកដបធំ (1500ml)", unit: "យួរ", price: 3500 },
    { code: "P03", name: "កាដុងធំ (20L)", unit: "ធុង", price: 2000 },
    { code: "P04", name: "តែមដបតូច", unit: "សន្លឹក", price: 2000 },
    { code: "P05", name: "សំបកដប", unit: "ដុំ", price: 18000 },
    { code: "P06", name: "ផ្សេងៗ", unit: "ដប", price: 0 },
    { code: "P07", name: "សេវាកម្ម", unit: "ដង", price: 2000 },
    { code: "P08", name: "", unit: "", price: 0 },
    { code: "P09", name: "", unit: "", price: 0 },
    { code: "P10", name: "", unit: "", price: 0 },
    { code: "P11", name: "", unit: "", price: 0 },
    { code: "P12", name: "", unit: "", price: 0 },
    { code: "P13", name: "", unit: "", price: 0 },
    { code: "P14", name: "", unit: "", price: 0 },
    { code: "P15", name: "", unit: "", price: 0 }
  ];

  const COMMON_PRICES = [2000, 1900, 1800, 3500, 3400, 18000, 1720, 2500, 1500, 0];

  const DEFAULT_TRANSACTIONS = [
    { date: "2026-12-01", itemName: "សំបកដប", type: TYPE_EXPENSE, qty: 100, price: 18000, note: "ឡើងថ្លៃ" },
    { date: "2026-12-02", itemName: "ទឹកដបតូច (500ml)", type: TYPE_INCOME, qty: 120, price: 2000, note: "" },
    { date: "2026-12-02", itemName: "ទឹកដបធំ (1500ml)", type: TYPE_INCOME, qty: 4, price: 3500, note: "" },
    { date: "2026-12-03", itemName: "ទឹកដបតូច (500ml)", type: TYPE_INCOME, qty: 25, price: 1900, note: "តម្លៃពិសេស 1,900៛" },
    { date: "2026-12-03", itemName: "កាដុងធំ (20L)", type: TYPE_INCOME, qty: 4, price: 2000, note: "" },
    { date: "2026-12-06", itemName: "តែមដបតូច", type: TYPE_INCOME, qty: 11, price: 2000, note: "" },
    { date: "2026-12-10", itemName: "សេវាកម្ម", type: TYPE_EXPENSE, qty: 50, price: 2000, note: "" }
  ];

  function clone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function formatMoney(n) {
    const val = Number(n) || 0;
    return val.toLocaleString("en-US", { maximumFractionDigits: 2 }) + " ៛";
  }

  function normalizeIsoDate(val) {
    if (val instanceof Date && !Number.isNaN(val.getTime())) {
      const y = val.getFullYear();
      const m = String(val.getMonth() + 1).padStart(2, "0");
      const d = String(val.getDate()).padStart(2, "0");
      return `${y}-${m}-${d}`;
    }
    const s = String(val || "").trim();
    if (!s) return "";
    if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
    const dmy = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
    if (dmy) {
      return `${dmy[3]}-${dmy[2].padStart(2, "0")}-${dmy[1].padStart(2, "0")}`;
    }
    const parsed = new Date(s);
    if (!Number.isNaN(parsed.getTime())) {
      const y = parsed.getFullYear();
      const m = String(parsed.getMonth() + 1).padStart(2, "0");
      const d = String(parsed.getDate()).padStart(2, "0");
      return `${y}-${m}-${d}`;
    }
    return s;
  }

  function formatDateDisplay(val) {
    const iso = normalizeIsoDate(val);
    if (!iso) return "";
    const parts = iso.split("-");
    if (parts.length !== 3) return iso;
    return parts[2] + "/" + parts[1] + "/" + parts[0];
  }

  function findItemByName(prices, name) {
    return prices.find((p) => p.name && p.name.trim() === String(name || "").trim()) || null;
  }

  function sortTransactions(list) {
    return list
      .map((t) => ({ ...t, date: normalizeIsoDate(t.date) }))
      .sort((a, b) => String(a.date).localeCompare(String(b.date)));
  }

  function addTransactionToList(list, tx) {
    const date = String(tx.date || "").trim();
    const itemName = String(tx.itemName || "").trim();
    const type = String(tx.type || "").trim();
    const qty = Number(tx.qty);
    const price = Number(tx.price);
    const note = String(tx.note || "").trim();

    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error("សូមជ្រើសរើសកាលបរិច្ឆេទត្រឹមត្រូវ។");
    if (!itemName) throw new Error("សូមជ្រើសរើសឈ្មោះទំនិញ។");
    if (type !== TYPE_INCOME && type !== TYPE_EXPENSE) throw new Error("សូមជ្រើសរើសប្រភេទ ចំណូល ឬ ចំណាយ។");
    if (!Number.isFinite(qty) || qty <= 0) throw new Error("សូមបញ្ចូលបរិមាណធំជាង 0។");
    if (!Number.isFinite(price) || price < 0) throw new Error("សូមបញ្ចូលតម្លៃរាយត្រឹមត្រូវ។");

    return sortTransactions([...list, { id: tx.id || genId(), date, itemName, type, qty, price, note }]);
  }

  function updateTransactionInList(list, tx) {
    const id = String(tx.id || "").trim();
    const date = normalizeIsoDate(tx.date);
    const itemName = String(tx.itemName || "").trim();
    const type = String(tx.type || "").trim();
    const qty = Number(tx.qty);
    const price = Number(tx.price);
    const note = String(tx.note || "").trim();

    if (!id) throw new Error("រកមិនឃើញលេខសម្គាល់ប្រតិបត្តិការ។");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error("សូមជ្រើសរើសកាលបរិច្ឆេទត្រឹមត្រូវ។");
    if (!itemName) throw new Error("សូមជ្រើសរើសឈ្មោះទំនិញ។");
    if (type !== TYPE_INCOME && type !== TYPE_EXPENSE) throw new Error("សូមជ្រើសរើសប្រភេទ ចំណូល ឬ ចំណាយ។");
    if (!Number.isFinite(qty) || qty <= 0) throw new Error("សូមបញ្ចូលបរិមាណធំជាង 0។");
    if (!Number.isFinite(price) || price < 0) throw new Error("សូមបញ្ចូលតម្លៃរាយត្រឹមត្រូវ។");

    const updated = list.map((item) =>
      String(item.id) === id ? { id, date, itemName, type, qty, price, note } : item
    );
    return sortTransactions(updated);
  }

  function computeSummary(transactions, prices, startDate, endDate) {
    const s = startDate ? String(startDate).trim() : "";
    const e = endDate ? String(endDate).trim() : "";

    const activePrices = prices.filter((p) => p.name && p.name.trim() !== "");
    const map = new Map();
    for (const p of activePrices) {
      map.set(p.code, {
        code: p.code,
        name: p.name,
        unit: p.unit,
        qty: 0,
        income: 0,
        expense: 0,
        net: 0
      });
    }

    for (const tx of transactions) {
      if (s && tx.date < s) continue;
      if (e && tx.date > e) continue;
      const item = findItemByName(prices, tx.itemName);
      if (!item || !map.has(item.code)) continue;
      const row = map.get(item.code);
      const amount = (Number(tx.qty) || 0) * (Number(tx.price) || 0);
      row.qty += Number(tx.qty) || 0;
      if (tx.type === TYPE_INCOME) row.income += amount;
      if (tx.type === TYPE_EXPENSE) row.expense += amount;
      row.net = row.income - row.expense;
    }

    return Array.from(map.values());
  }

  function buildExcelWorkbook(XLSX, state, startDate, endDate) {
    const wb = XLSX.utils.book_new();
    const sorted = sortTransactions(state.transactions);

    // Sheet 1: កត់ត្រា (ចំណូល-ចំណាយ)
    const s1Rows = [
      ["ប្រព័ន្ធកត់ត្រា (ចំណូល-ចំណាយ) — Exported from Android App"],
      [],
      [
        "កាលបរិច្ឆេទ",
        "ឈ្មោះមុខទំនិញ",
        "កូដទំនិញ",
        "ប្រភេទ",
        "បរិមាណ",
        "ឯកតា",
        "តម្លៃរាយ (៛)",
        "ចំណូល (៛)",
        "ចំណាយ (៛)",
        "កំណត់សំគាល់"
      ]
    ];

    sorted.forEach((tx, idx) => {
      const r = idx + 4;
      const item = findItemByName(state.prices, tx.itemName);
      const code = item ? item.code : "";
      const unit = item ? item.unit : "";
      const amount = tx.qty * tx.price;
      const inc = tx.type === TYPE_INCOME ? amount : 0;
      const exp = tx.type === TYPE_EXPENSE ? amount : 0;

      s1Rows.push([
        formatDateDisplay(tx.date),
        tx.itemName,
        code,
        tx.type,
        tx.qty,
        unit,
        tx.price,
        { t: "n", v: inc, f: `IF(AND(D${r}="${TYPE_INCOME}",ISNUMBER(E${r}),ISNUMBER(G${r})),E${r}*G${r},0)` },
        { t: "n", v: exp, f: `IF(AND(D${r}="${TYPE_EXPENSE}",ISNUMBER(E${r}),ISNUMBER(G${r})),E${r}*G${r},0)` },
        tx.note || ""
      ]);
    });

    const lastDataRow = Math.max(4, sorted.length + 3);
    s1Rows.push([
      "សរុប (TOTAL)",
      "",
      "",
      "",
      { t: "n", v: sorted.reduce((acc, t) => acc + t.qty, 0), f: `SUM(E4:E${lastDataRow})` },
      "",
      "",
      {
        t: "n",
        v: sorted.filter((t) => t.type === TYPE_INCOME).reduce((acc, t) => acc + t.qty * t.price, 0),
        f: `SUM(H4:H${lastDataRow})`
      },
      {
        t: "n",
        v: sorted.filter((t) => t.type === TYPE_EXPENSE).reduce((acc, t) => acc + t.qty * t.price, 0),
        f: `SUM(I4:I${lastDataRow})`
      },
      ""
    ]);

    const ws1 = XLSX.utils.aoa_to_sheet(s1Rows);
    ws1["!cols"] = [
      { wch: 13 }, { wch: 24 }, { wch: 10 }, { wch: 10 },
      { wch: 10 }, { wch: 10 }, { wch: 14 }, { wch: 16 }, { wch: 16 }, { wch: 24 }
    ];
    XLSX.utils.book_append_sheet(wb, ws1, "កត់ត្រា (ចំណូល-ចំណាយ)");

    // Sheet 2: សង្ខេបតាមមុខទំនិញ
    const summary = computeSummary(sorted, state.prices, startDate, endDate);
    const s2Rows = [
      ["តារាងសង្ខេបបរិមាណ និងទឹកប្រាក់តាមកូដទំនិញ"],
      ["ចាប់ពីថ្ងៃទី :", startDate ? formatDateDisplay(startDate) : "ទាំងអស់", "ដល់ថ្ងៃទី :", endDate ? formatDateDisplay(endDate) : "ទាំងអស់"],
      [],
      ["កូដទំនិញ", "ឈ្មោះមុខទំនិញ", "ឯកតា", "បរិមាណសរុប", "ចំណូលសរុប (៛)", "ចំណាយសរុប (៛)", "សមតុល្យសុទ្ធ (៛)"]
    ];

    summary.forEach((row, idx) => {
      const r = idx + 5;
      s2Rows.push([
        row.code,
        row.name,
        row.unit,
        row.qty,
        row.income,
        row.expense,
        { t: "n", v: row.net, f: `E${r}-F${r}` }
      ]);
    });

    const ws2 = XLSX.utils.aoa_to_sheet(s2Rows);
    ws2["!cols"] = [
      { wch: 12 }, { wch: 24 }, { wch: 10 }, { wch: 14 }, { wch: 16 }, { wch: 16 }, { wch: 18 }
    ];
    XLSX.utils.book_append_sheet(wb, ws2, "សង្ខេបតាមមុខទំនិញ");

    // Sheet 3: បញ្ជីតម្លៃទំនិញ
    const s3Rows = [
      ["បញ្ជីកំណត់កូដ និងតម្លៃទំនិញ"],
      ["កូដទំនិញ", "ឈ្មោះមុខទំនិញ", "ឯកតា", "តម្លៃរាយស្តង់ដារ (៛)", "ជម្រើសបង្ហាញ", "តម្លៃញឹកញាប់"]
    ];
    state.prices.forEach((p, idx) => {
      const common = idx < COMMON_PRICES.length ? COMMON_PRICES[idx] : "";
      s3Rows.push([
        p.code,
        p.name,
        p.unit,
        p.price,
        p.name ? `${p.code} - ${p.name}` : "",
        common
      ]);
    });

    const ws3 = XLSX.utils.aoa_to_sheet(s3Rows);
    ws3["!cols"] = [{ wch: 12 }, { wch: 24 }, { wch: 10 }, { wch: 18 }, { wch: 28 }, { wch: 14 }];
    XLSX.utils.book_append_sheet(wb, ws3, "បញ្ជីតម្លៃទំនិញ");

    return wb;
  }

  // Export for Node.js testing
  if (typeof module !== "undefined" && module.exports) {
    module.exports = {
      TYPE_INCOME,
      TYPE_EXPENSE,
      DEFAULT_PRICES,
      DEFAULT_TRANSACTIONS,
      normalizeIsoDate,
      formatDateDisplay,
      addTransactionToList,
      updateTransactionInList,
      sortTransactions,
      computeSummary,
      buildExcelWorkbook
    };
  }

  if (typeof document === "undefined") return;

  // --- Browser / Capacitor UI ---
  function loadSyncConfig() {
    try {
      const raw = localStorage.getItem(SYNC_CFG_KEY);
      if (raw) {
        const cfg = JSON.parse(raw);
        return { url: String(cfg.url || "").trim(), key: String(cfg.key || "").trim() };
      }
    } catch (_) {}
    return { url: "", key: "" };
  }

  function saveSyncConfig(cfg) {
    localStorage.setItem(SYNC_CFG_KEY, JSON.stringify(cfg));
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed.prices) && Array.isArray(parsed.transactions)) {
          parsed.transactions = parsed.transactions.map((t) => ({ id: t.id || genId(), ...t }));
          return parsed;
        }
      }
    } catch (_) {}
    return {
      prices: clone(DEFAULT_PRICES),
      transactions: sortTransactions(clone(DEFAULT_TRANSACTIONS).map((t) => ({ id: genId(), ...t })))
    };
  }

  function saveState() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }

  let syncCfg = loadSyncConfig();
  let state = loadState();

  const el = (id) => document.getElementById(id);

  function setSyncStatus(text, kind) {
    const badge = el("syncBadge");
    if (!badge) return;
    badge.textContent = text;
    badge.className = "sync-badge" + (kind ? " " + kind : "");
    const btn = el("btnQuickSync");
    if (btn) btn.hidden = !syncCfg.url;
  }

  function applyCloudPayload(data) {
    if (Array.isArray(data.prices) && data.prices.length > 0) {
      state.prices = data.prices;
    }
    if (Array.isArray(data.transactions)) {
      state.transactions = sortTransactions(data.transactions);
    }
    saveState();
    renderItemDropdown();
    renderLedger();
    renderSummary();
    renderPrices();
  }

  async function parseCloudResponse(res) {
    const text = await res.text();
    if (text.trim().startsWith("<")) {
      throw new Error("Google Apps Script មិនទាន់កំណត់ 'Who has access: Anyone' ឬ URL មិនត្រឹមត្រូវ។");
    }
    const data = JSON.parse(text);
    if (!data.ok) throw new Error(data.error || "Sync failed");
    return data;
  }

  async function pullFromCloud(silent) {
    if (!syncCfg.url) {
      setSyncStatus("Local Only", "");
      return false;
    }
    setSyncStatus("កំពុង Sync...", "");
    try {
      const sep = syncCfg.url.includes("?") ? "&" : "?";
      const url = syncCfg.key ? `${syncCfg.url}${sep}key=${encodeURIComponent(syncCfg.key)}` : syncCfg.url;
      const res = await fetch(url, { method: "GET", redirect: "follow" });
      const data = await parseCloudResponse(res);
      applyCloudPayload(data);
      setSyncStatus("Synced ✓", "ok");
      if (!silent) showToast("បានទាញទិន្នន័យពី Google Sheets!");
      return true;
    } catch (err) {
      setSyncStatus("Sync Error", "err");
      if (!silent) showToast("Sync Error: " + (err.message || err));
      return false;
    }
  }

  async function pushToCloud(payload) {
    if (!syncCfg.url) return false;
    setSyncStatus("កំពុង Sync...", "");
    try {
      const body = JSON.stringify({ ...payload, key: syncCfg.key });
      const res = await fetch(syncCfg.url, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body,
        redirect: "follow"
      });
      const data = await parseCloudResponse(res);
      applyCloudPayload(data);
      setSyncStatus("Synced ✓", "ok");
      return true;
    } catch (err) {
      setSyncStatus("Sync Error", "err");
      showToast("Cloud Sync Error: " + (err.message || err));
      return false;
    }
  }

  function showToast(msg) {
    const t = el("toast");
    t.textContent = msg;
    t.hidden = false;
    clearTimeout(showToast._timer);
    showToast._timer = setTimeout(() => { t.hidden = true; }, 2800);
  }

  function renderItemDropdown() {
    const sel = el("inpItem");
    const prev = sel.value;
    sel.innerHTML = "";
    state.prices.filter((p) => p.name.trim() !== "").forEach((p) => {
      const opt = document.createElement("option");
      opt.value = p.name;
      opt.textContent = `${p.code} - ${p.name}`;
      sel.appendChild(opt);
    });
    if (prev && Array.from(sel.options).some((o) => o.value === prev)) {
      sel.value = prev;
    }
    syncSelectedItemDetails(false);
  }

  function renderCommonPrices() {
    const dl = el("commonPricesList");
    dl.innerHTML = "";
    COMMON_PRICES.forEach((p) => {
      const opt = document.createElement("option");
      opt.value = String(p);
      dl.appendChild(opt);
    });
  }

  function syncSelectedItemDetails(overwritePrice) {
    const item = findItemByName(state.prices, el("inpItem").value);
    el("inpCode").value = item ? item.code : "";
    el("inpUnit").value = item ? item.unit : "";
    if (overwritePrice && item) {
      el("inpPrice").value = item.price;
    }
    updateLivePreview();
  }

  function updateLivePreview() {
    const q = Number(el("inpQty").value);
    const p = Number(el("inpPrice").value);
    const total = Number.isFinite(q) && Number.isFinite(p) && q > 0 && p >= 0 ? q * p : 0;
    el("livePreview").textContent = "សរុប: " + formatMoney(total);
  }

  function renderLedger() {
    const tbody = el("ledgerBody");
    tbody.innerHTML = "";
    state.transactions = sortTransactions(state.transactions);

    let totalQty = 0;
    let totalInc = 0;
    let totalExp = 0;

    state.transactions.forEach((tx, idx) => {
      const item = findItemByName(state.prices, tx.itemName);
      const code = item ? item.code : "";
      const unit = item ? item.unit : "";
      const amount = tx.qty * tx.price;
      const inc = tx.type === TYPE_INCOME ? amount : 0;
      const exp = tx.type === TYPE_EXPENSE ? amount : 0;

      totalQty += tx.qty;
      totalInc += inc;
      totalExp += exp;

      const tr = document.createElement("tr");
      tr.dataset.idx = String(idx);
      tr.style.cursor = "pointer";
      tr.title = "ចុច ២ ដងដើម្បីកែប្រែ";
      tr.innerHTML = `
        <td>${formatDateDisplay(tx.date)}</td>
        <td>${tx.itemName}</td>
        <td>${code}</td>
        <td><span class="badge ${tx.type === TYPE_INCOME ? "badge-income" : "badge-expense"}">${tx.type}</span></td>
        <td class="num">${tx.qty.toLocaleString("en-US")}</td>
        <td>${unit}</td>
        <td class="num">${formatMoney(tx.price)}</td>
        <td class="num income-text">${inc ? formatMoney(inc) : "-"}</td>
        <td class="num expense-text">${exp ? formatMoney(exp) : "-"}</td>
        <td>${tx.note || ""}</td>
        <td>
          <button class="btn btn-ghost btn-edit" data-idx="${idx}" type="button" style="padding:4px 8px;font-size:12px;margin-right:4px;">កែ</button>
          <button class="btn btn-del" data-idx="${idx}" type="button">លុប</button>
        </td>
      `;
      tbody.appendChild(tr);
    });

    el("txCount").textContent = String(state.transactions.length);
    el("footQty").innerHTML = `<strong>${totalQty.toLocaleString("en-US")}</strong>`;
    el("footIncome").innerHTML = `<strong>${formatMoney(totalInc)}</strong>`;
    el("footExpense").innerHTML = `<strong>${formatMoney(totalExp)}</strong>`;

    el("cardIncome").textContent = formatMoney(totalInc);
    el("cardExpense").textContent = formatMoney(totalExp);
    el("cardProfit").textContent = formatMoney(totalInc - totalExp);
  }

  function renderSummary() {
    const start = el("filterStart").value;
    const end = el("filterEnd").value;
    const rows = computeSummary(state.transactions, state.prices, start, end);

    const tbody = el("summaryBody");
    tbody.innerHTML = "";
    let tQty = 0, tInc = 0, tExp = 0, tNet = 0;

    rows.forEach((r) => {
      tQty += r.qty;
      tInc += r.income;
      tExp += r.expense;
      tNet += r.net;

      const tr = document.createElement("tr");
      tr.dataset.idx = String(idx);
      tr.style.cursor = "pointer";
      tr.title = "ចុច ២ ដងដើម្បីកែប្រែ";
      tr.innerHTML = `
        <td><strong>${r.code}</strong></td>
        <td>${r.name}</td>
        <td>${r.unit}</td>
        <td class="num">${r.qty.toLocaleString("en-US")}</td>
        <td class="num income-text">${formatMoney(r.income)}</td>
        <td class="num expense-text">${formatMoney(r.expense)}</td>
        <td class="num"><strong>${formatMoney(r.net)}</strong></td>
      `;
      tbody.appendChild(tr);
    });

    el("sumTotalQty").innerHTML = `<strong>${tQty.toLocaleString("en-US")}</strong>`;
    el("sumTotalIncome").innerHTML = `<strong>${formatMoney(tInc)}</strong>`;
    el("sumTotalExpense").innerHTML = `<strong>${formatMoney(tExp)}</strong>`;
    el("sumTotalNet").innerHTML = `<strong>${formatMoney(tNet)}</strong>`;

    renderChart(rows);
  }

  function renderChart(rows) {
    const container = el("chartContainer");
    const maxVal = Math.max(1, ...rows.map((r) => Math.max(r.income, r.expense)));
    const barGroupW = 76;
    const width = Math.max(340, rows.length * barGroupW + 48);
    const height = 210;
    const plotH = 140;
    const baseY = 165;

    let barsSvg = "";
    rows.forEach((r, i) => {
      const x = 32 + i * barGroupW;
      const incH = Math.round((r.income / maxVal) * plotH);
      const expH = Math.round((r.expense / maxVal) * plotH);
      barsSvg += `
        <rect x="${x}" y="${baseY - incH}" width="22" height="${incH}" rx="4" fill="#16a34a" />
        <rect x="${x + 26}" y="${baseY - expH}" width="22" height="${expH}" rx="4" fill="#dc2626" />
        <text x="${x + 24}" y="${baseY + 18}" text-anchor="middle" font-size="11" fill="#334155" font-weight="600">${r.code}</text>
      `;
    });

    container.innerHTML = `
      <svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg">
        <line x1="20" y1="${baseY}" x2="${width - 12}" y2="${baseY}" stroke="#cbd5e1" stroke-width="1.5" />
        ${barsSvg}
        <rect x="24" y="8" width="12" height="12" rx="2" fill="#16a34a" />
        <text x="42" y="18" font-size="11" fill="#15803d" font-weight="600">ចំណូល</text>
        <rect x="104" y="8" width="12" height="12" rx="2" fill="#dc2626" />
        <text x="122" y="18" font-size="11" fill="#b91c1c" font-weight="600">ចំណាយ</text>
      </svg>
    `;
  }

  function renderPrices() {
    const tbody = el("pricesBody");
    tbody.innerHTML = "";
    state.prices.forEach((p, idx) => {
      const tr = document.createElement("tr");
      tr.dataset.idx = String(idx);
      tr.style.cursor = "pointer";
      tr.title = "ចុច ២ ដងដើម្បីកែប្រែ";
      tr.innerHTML = `
        <td><strong>${p.code}</strong></td>
        <td><input class="price-input" data-idx="${idx}" data-field="name" value="${p.name}" /></td>
        <td><input class="price-input" data-idx="${idx}" data-field="unit" value="${p.unit}" /></td>
        <td class="num"><input class="price-input num" type="number" min="0" data-idx="${idx}" data-field="price" value="${p.price}" /></td>
      `;
      tbody.appendChild(tr);
    });
  }

  async function exportToExcel() {
    if (typeof XLSX === "undefined") {
      showToast("មិនអាចផ្ទុក SheetJS បានទេ។");
      return;
    }
    const start = el("filterStart").value;
    const end = el("filterEnd").value;
    const wb = buildExcelWorkbook(XLSX, state, start, end);
    const filename = `កត់ត្រា_ចំណូល_ចំណាយ_${new Date().toISOString().slice(0, 10)}.xlsx`;

    const cap = window.Capacitor;
    if (cap && cap.isNativePlatform && cap.isNativePlatform() && cap.Plugins && cap.Plugins.Filesystem) {
      try {
        const base64 = XLSX.write(wb, { bookType: "xlsx", type: "base64" });
        const saved = await cap.Plugins.Filesystem.writeFile({
          path: filename,
          data: base64,
          directory: "DOCUMENTS"
        });
        if (cap.Plugins.Share) {
          await cap.Plugins.Share.share({
            title: filename,
            url: saved.uri
          });
        }
        showToast("បាន Export ទៅ " + filename);
        return;
      } catch (err) {
        showToast("Export Error: " + (err.message || err));
        return;
      }
    }

    // Web / Desktop fallback
    XLSX.writeFile(wb, filename);
    showToast("បានទាញយក " + filename);
  }

  function handleImportExcel(file) {
    if (!file || typeof XLSX === "undefined") return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const data = new Uint8Array(ev.target.result);
        const wb = XLSX.read(data, { type: "array" });
        const ws = wb.Sheets[wb.SheetNames[0]];
        const rows = XLSX.utils.sheet_to_json(ws, { header: 1, raw: true });
        const imported = [];
        for (const r of rows) {
          if (!r || !r[0] || !r[1]) continue;
          const dStr = String(r[0]).trim();
          let iso = "";
          if (/^\d{2}\/\d{2}\/\d{4}$/.test(dStr)) {
            const [dd, mm, yyyy] = dStr.split("/");
            iso = `${yyyy}-${mm}-${dd}`;
          } else if (/^\d{4}-\d{2}-\d{2}$/.test(dStr)) {
            iso = dStr;
          } else {
            continue;
          }
          const t = String(r[3] || "").trim();
          if (t !== TYPE_INCOME && t !== TYPE_EXPENSE) continue;
          const qty = Number(r[4]);
          const price = Number(r[6]);
          if (!Number.isFinite(qty) || qty <= 0 || !Number.isFinite(price)) continue;
          imported.push({
            date: iso,
            itemName: String(r[1]).trim(),
            type: t,
            qty,
            price,
            note: String(r[9] || "").trim()
          });
        }
        if (imported.length === 0) {
          showToast("រកមិនឃើញទិន្នន័យត្រឹមត្រូវក្នុងឯកសារ Excel ទេ។");
          return;
        }
        state.transactions = sortTransactions(imported.map((t) => ({ id: genId(), ...t })));
        saveState();
        renderLedger();
        renderSummary();
        pushToCloud({ action: "replaceAll", transactions: state.transactions });
        showToast(`បាននាំចូល ${imported.length} ប្រតិបត្តិការ!`);
      } catch (err) {
        showToast("Import Error: " + err.message);
      }
    };
    reader.readAsArrayBuffer(file);
  }

  function init() {
    // Tabs
    document.querySelectorAll(".tab-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll(".tab-btn").forEach((b) => b.classList.remove("active"));
        document.querySelectorAll(".tab-panel").forEach((p) => p.classList.remove("active"));
        btn.classList.add("active");
        el("tab-" + btn.dataset.tab).classList.add("active");
        if (btn.dataset.tab === "summary") renderSummary();
      });
    });

    el("inpDate").value = new Date().toISOString().slice(0, 10);
    renderItemDropdown();
    renderCommonPrices();
    syncSelectedItemDetails(true);
    renderLedger();
    renderSummary();
    renderPrices();

    el("inpItem").addEventListener("change", () => syncSelectedItemDetails(true));
    el("inpQty").addEventListener("input", updateLivePreview);
    el("inpPrice").addEventListener("input", updateLivePreview);

    let editingId = null;

    function cancelEdit() {
      editingId = null;
      el("formTitle").textContent = "បញ្ចូលប្រតិបត្តិការថ្មី";
      el("btnSubmitTx").textContent = "+ បញ្ចូល & តម្រៀបថ្ងៃ";
      el("btnCancelEdit").hidden = true;
      el("inpQty").value = "";
      el("inpNote").value = "";
      updateLivePreview();
    }

    function startEditTransaction(idx) {
      const tx = state.transactions[idx];
      if (!tx) return;
      editingId = tx.id;
      el("inpDate").value = normalizeIsoDate(tx.date);
      el("inpItem").value = tx.itemName;
      syncSelectedItemDetails(false);
      el("inpType").value = tx.type;
      el("inpQty").value = tx.qty;
      el("inpPrice").value = tx.price;
      el("inpNote").value = tx.note || "";
      updateLivePreview();

      el("formTitle").textContent = "កែប្រែប្រតិបត្តិការ";
      el("btnSubmitTx").textContent = "រក្សាទុកការកែប្រែ";
      el("btnCancelEdit").hidden = false;
      el("txForm").scrollIntoView({ behavior: "smooth", block: "start" });
      showToast("កំពុងកែប្រែទិន្នន័យ — កែរួចចុច រក្សាទុកការកែប្រែ");
    }

    el("btnCancelEdit").addEventListener("click", cancelEdit);

    el("txForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      try {
        const txData = {
          id: editingId || genId(),
          date: el("inpDate").value,
          itemName: el("inpItem").value,
          type: el("inpType").value,
          qty: Number(el("inpQty").value),
          price: Number(el("inpPrice").value),
          note: el("inpNote").value.trim()
        };

        if (editingId) {
          state.transactions = updateTransactionInList(state.transactions, txData);
          saveState();
          cancelEdit();
          renderLedger();
          renderSummary();
          const ok = await pushToCloud({ action: "update", tx: txData });
          if (!ok && syncCfg.url) {
            await pushToCloud({ action: "replaceAll", transactions: state.transactions });
          }
          showToast("បានកែប្រែទិន្នន័យរួចរាល់!");
        } else {
          state.transactions = addTransactionToList(state.transactions, txData);
          saveState();
          el("inpQty").value = "";
          el("inpNote").value = "";
          updateLivePreview();
          renderLedger();
          renderSummary();
          pushToCloud({ action: "add", tx: txData });
          showToast("បានបញ្ចូល និងតម្រៀបតាមថ្ងៃរួចរាល់!");
        }
      } catch (err) {
        showToast(err.message);
      }
    });

    el("ledgerBody").addEventListener("click", (e) => {
      const editBtn = e.target.closest(".btn-edit");
      if (editBtn) {
        startEditTransaction(Number(editBtn.dataset.idx));
        return;
      }
      const btn = e.target.closest(".btn-del");
      if (!btn) return;
      const idx = Number(btn.dataset.idx);
      const removed = state.transactions[idx];
      if (removed && removed.id === editingId) cancelEdit();
      state.transactions.splice(idx, 1);
      saveState();
      renderLedger();
      renderSummary();
      if (removed && removed.id) {
        pushToCloud({ action: "delete", id: removed.id });
      }
      showToast("បានលុបទិន្នន័យ។");
    });

    // Desktop double-click to edit row
    el("ledgerBody").addEventListener("dblclick", (e) => {
      if (e.target.closest(".btn-del, .btn-edit")) return;
      const tr = e.target.closest("tr[data-idx]");
      if (!tr) return;
      startEditTransaction(Number(tr.dataset.idx));
    });

    // Mobile double-tap to edit row
    let lastTapTime = 0;
    let lastTapIdx = null;
    el("ledgerBody").addEventListener("touchend", (e) => {
      if (e.target.closest(".btn-del, .btn-edit")) return;
      const tr = e.target.closest("tr[data-idx]");
      if (!tr) return;
      const now = Date.now();
      const idx = tr.dataset.idx;
      if (lastTapIdx === idx && now - lastTapTime < 450) {
        e.preventDefault();
        lastTapTime = 0;
        lastTapIdx = null;
        startEditTransaction(Number(idx));
      } else {
        lastTapTime = now;
        lastTapIdx = idx;
      }
    });

    el("btnResetSample").addEventListener("click", () => {
      state.transactions = sortTransactions(clone(DEFAULT_TRANSACTIONS).map((t) => ({ id: genId(), ...t })));
      saveState();
      renderLedger();
      renderSummary();
      pushToCloud({ action: "replaceAll", transactions: state.transactions });
      showToast("បានស្ដារទិន្នន័យគំរូដើម។");
    });

    el("filterStart").addEventListener("change", renderSummary);
    el("filterEnd").addEventListener("change", renderSummary);
    el("btnClearFilter").addEventListener("click", () => {
      el("filterStart").value = "";
      el("filterEnd").value = "";
      renderSummary();
    });

    el("btnSavePrices").addEventListener("click", () => {
      document.querySelectorAll("#pricesBody .price-input").forEach((inp) => {
        const idx = Number(inp.dataset.idx);
        const field = inp.dataset.field;
        state.prices[idx][field] = field === "price" ? Number(inp.value) || 0 : inp.value.trim();
      });
      saveState();
      renderItemDropdown();
      renderSummary();
      pushToCloud({ action: "savePrices", prices: state.prices });
      showToast("បានរក្សាទុកបញ្ជីតម្លៃទំនិញ!");
    });

    el("inpSyncUrl").value = syncCfg.url;
    el("inpSyncKey").value = syncCfg.key;
    if (syncCfg.url) {
      pullFromCloud(true);
    } else {
      setSyncStatus("Local Only", "");
    }

    el("btnQuickSync").addEventListener("click", () => pullFromCloud(false));

    el("btnSaveSync").addEventListener("click", () => {
      syncCfg = {
        url: el("inpSyncUrl").value.trim(),
        key: el("inpSyncKey").value.trim()
      };
      saveSyncConfig(syncCfg);
      if (!syncCfg.url) {
        setSyncStatus("Local Only", "");
        showToast("សូមបញ្ចូល Web App URL ជាមុនសិន។");
        return;
      }
      pullFromCloud(false);
    });

    el("btnPushLocal").addEventListener("click", async () => {
      syncCfg = {
        url: el("inpSyncUrl").value.trim(),
        key: el("inpSyncKey").value.trim()
      };
      saveSyncConfig(syncCfg);
      if (!syncCfg.url) {
        showToast("សូមបញ្ចូល Web App URL ជាមុនសិន។");
        return;
      }
      const ok1 = await pushToCloud({ action: "savePrices", prices: state.prices });
      const ok2 = await pushToCloud({ action: "replaceAll", transactions: state.transactions });
      if (ok1 && ok2) showToast("បានរុញទិន្នន័យទាំងអស់ឡើង Google Sheets!");
    });

    el("btnDisconnectSync").addEventListener("click", () => {
      syncCfg = { url: "", key: "" };
      saveSyncConfig(syncCfg);
      el("inpSyncUrl").value = "";
      el("inpSyncKey").value = "";
      setSyncStatus("Local Only", "");
      showToast("បានផ្តាច់ការភ្ជាប់ Google Sheets។");
    });

    el("btnExportExcel").addEventListener("click", exportToExcel);
    el("fileImportExcel").addEventListener("change", (e) => {
      if (e.target.files && e.target.files[0]) {
        handleImportExcel(e.target.files[0]);
        e.target.value = "";
      }
    });
  }

  document.addEventListener("DOMContentLoaded", init);
})(typeof globalThis !== "undefined" ? globalThis : window);
