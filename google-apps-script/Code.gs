/**
 * Google Apps Script Web App for Khmer Ledger (កត់ត្រា ចំណូល-ចំណាយ)
 * -------------------------------------------------------------------
 * Setup:
 * 1. Open your Google Sheet -> Extensions -> Apps Script
 * 2. Paste this entire file into Code.gs and Save
 * 3. (Optional) Set SYNC_KEY below if you want a shared PIN/key
 * 4. Click Deploy -> New deployment -> Web app:
 *    - Execute as: Me
 *    - Who has access: Anyone
 * 5. Copy the Web App URL and paste it into the Android App's "ភ្ជាប់ Google Sheets" tab.
 */

const SYNC_KEY = ""; // Optional: e.g. "1234" (leave "" for no key)
const SHEET_TX = "Transactions";
const SHEET_PRICES = "Prices";

const DEFAULT_PRICES = [
  ["P01", "ទឹកដបតូច (500ml)", "យួរ", 2000],
  ["P02", "ទឹកដបធំ (1500ml)", "យួរ", 3500],
  ["P03", "កាដុងធំ (20L)", "ធុង", 2000],
  ["P04", "តែមដបតូច", "សន្លឹក", 2000],
  ["P05", "សំបកដប", "ដុំ", 18000],
  ["P06", "ផ្សេងៗ", "ដប", 0],
  ["P07", "សេវាកម្ម", "ដង", 2000],
  ["P08", "", "", 0],
  ["P09", "", "", 0],
  ["P10", "", "", 0],
  ["P11", "", "", 0],
  ["P12", "", "", 0],
  ["P13", "", "", 0],
  ["P14", "", "", 0],
  ["P15", "", "", 0]
];

function jsonOut(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function checkKey(key) {
  if (!SYNC_KEY) return true;
  return String(key || "") === SYNC_KEY;
}

function ensureSheets() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();

  let wsTx = ss.getSheetByName(SHEET_TX);
  if (!wsTx) {
    wsTx = ss.insertSheet(SHEET_TX);
    wsTx.appendRow(["id", "date", "itemName", "type", "qty", "price", "note", "updatedAt"]);
    wsTx.setFrozenRows(1);
  }

  let wsPr = ss.getSheetByName(SHEET_PRICES);
  if (!wsPr) {
    wsPr = ss.insertSheet(SHEET_PRICES);
    wsPr.appendRow(["code", "name", "unit", "price"]);
    wsPr.setFrozenRows(1);
    wsPr.getRange(2, 1, DEFAULT_PRICES.length, 4).setValues(DEFAULT_PRICES);
  }

  return { wsTx, wsPr };
}

function formatCellDate(val) {
  if (val instanceof Date) {
    return Utilities.formatDate(val, Session.getScriptTimeZone(), "yyyy-MM-dd");
  }
  const s = String(val || "").trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
  const dmy = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (dmy) {
    return dmy[3] + "-" + ("0" + dmy[2]).slice(-2) + "-" + ("0" + dmy[1]).slice(-2);
  }
  const parsed = new Date(s);
  if (!isNaN(parsed.getTime())) {
    return Utilities.formatDate(parsed, Session.getScriptTimeZone(), "yyyy-MM-dd");
  }
  return s;
}

function readAllData() {
  const { wsTx, wsPr } = ensureSheets();

  const txValues = wsTx.getDataRange().getValues();
  const transactions = [];
  for (let i = 1; i < txValues.length; i++) {
    const r = txValues[i];
    if (!r[1] && !r[2]) continue;
    transactions.push({
      id: String(r[0] || ("row-" + i)),
      date: formatCellDate(r[1]),
      itemName: String(r[2] || ""),
      type: String(r[3] || ""),
      qty: Number(r[4]) || 0,
      price: Number(r[5]) || 0,
      note: String(r[6] || ""),
      updatedAt: String(r[7] || "")
    });
  }

  const prValues = wsPr.getDataRange().getValues();
  const prices = [];
  for (let i = 1; i < prValues.length; i++) {
    const r = prValues[i];
    if (!r[0]) continue;
    prices.push({
      code: String(r[0]),
      name: String(r[1] || ""),
      unit: String(r[2] || ""),
      price: Number(r[3]) || 0
    });
  }

  return { transactions, prices };
}

function doGet(e) {
  try {
    const key = e && e.parameter ? e.parameter.key : "";
    if (!checkKey(key)) {
      return jsonOut({ ok: false, error: "Invalid sync key" });
    }
    const data = readAllData();
    return jsonOut({ ok: true, ...data });
  } catch (err) {
    return jsonOut({ ok: false, error: err.message });
  }
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const body = JSON.parse((e && e.postData && e.postData.contents) ? e.postData.contents : "{}");
    if (!checkKey(body.key)) {
      return jsonOut({ ok: false, error: "Invalid sync key" });
    }

    const { wsTx, wsPr } = ensureSheets();
    const action = body.action;

    if (action === "add" && body.tx) {
      const tx = body.tx;
      const id = String(tx.id || Utilities.getUuid());
      const now = new Date().toISOString();
      wsTx.appendRow([
        id,
        String(tx.date || ""),
        String(tx.itemName || ""),
        String(tx.type || ""),
        Number(tx.qty) || 0,
        Number(tx.price) || 0,
        String(tx.note || ""),
        now
      ]);
    } else if (action === "update" && body.tx && body.tx.id) {
      const tx = body.tx;
      const targetId = String(tx.id);
      const now = new Date().toISOString();
      const vals = wsTx.getDataRange().getValues();
      for (let i = 1; i < vals.length; i++) {
        if (String(vals[i][0]) === targetId) {
          wsTx.getRange(i + 1, 1, 1, 8).setValues([[
            targetId,
            String(tx.date || ""),
            String(tx.itemName || ""),
            String(tx.type || ""),
            Number(tx.qty) || 0,
            Number(tx.price) || 0,
            String(tx.note || ""),
            now
          ]]);
          break;
        }
      }
    } else if (action === "delete" && body.id) {
      const targetId = String(body.id);
      const vals = wsTx.getDataRange().getValues();
      for (let i = vals.length - 1; i >= 1; i--) {
        if (String(vals[i][0]) === targetId) {
          wsTx.deleteRow(i + 1);
          break;
        }
      }
    } else if (action === "savePrices" && Array.isArray(body.prices)) {
      const rows = body.prices.map((p) => [
        String(p.code || ""),
        String(p.name || ""),
        String(p.unit || ""),
        Number(p.price) || 0
      ]);
      if (wsPr.getLastRow() > 1) {
        wsPr.getRange(2, 1, wsPr.getLastRow() - 1, 4).clearContent();
      }
      if (rows.length > 0) {
        wsPr.getRange(2, 1, rows.length, 4).setValues(rows);
      }
    } else if (action === "replaceAll" && Array.isArray(body.transactions)) {
      const now = new Date().toISOString();
      if (wsTx.getLastRow() > 1) {
        wsTx.getRange(2, 1, wsTx.getLastRow() - 1, 8).clearContent();
      }
      const rows = body.transactions.map((tx) => [
        String(tx.id || Utilities.getUuid()),
        String(tx.date || ""),
        String(tx.itemName || ""),
        String(tx.type || ""),
        Number(tx.qty) || 0,
        Number(tx.price) || 0,
        String(tx.note || ""),
        now
      ]);
      if (rows.length > 0) {
        wsTx.getRange(2, 1, rows.length, 8).setValues(rows);
      }
    } else {
      return jsonOut({ ok: false, error: "Unknown action" });
    }

    const data = readAllData();
    return jsonOut({ ok: true, ...data });
  } catch (err) {
    return jsonOut({ ok: false, error: err.message });
  } finally {
    lock.releaseLock();
  }
}
