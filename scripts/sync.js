// Syncs creator records from the Google Sheet (published as CSV), then rebuilds lists.json.
//
// Sheet columns (header row, any order, extra columns ignored):
//   name, level, mmf, cults, ks, ig, since, id
// - level: sloplist | warnlist | fraudlist. An empty level means "not listed" (a draft row).
// - site columns: one or more handles or profile URLs separated by spaces or commas.
//   Put ? in front of an alias that is NOT confirmed (kept in the repo, never listed or shown).
// - rows whose name starts with # are ignored.
// - id is optional and only used to name a NEW record; existing records are matched by their accounts.
// - "evidence" and "note" columns are never read. This repo is public, so anything synced from the
//   sheet ends up public. Keep evidence in the form responses tab only.
//
// The sync only deletes records it created itself (source "sheet"), and refuses to run if the sheet
// looks broken or would delete a lot (set FORCE=1 to allow that).
const fs = require("fs");
const path = require("path");
const lib = require("./lib");

const SITE_COLUMNS = Object.keys(lib.SITES);
const ID_RE = /^[a-z0-9][a-z0-9._-]{0,99}$/;
const today = () => new Date().toISOString().slice(0, 10);

function parseCsv(text) {
  const rows = [];
  let row = [], field = "", inQuotes = false;
  text = text.replace(/^\uFEFF/, "");
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inQuotes) {
      if (c === '"') { if (text[i + 1] === '"') { field += '"'; i++; } else inQuotes = false; }
      else field += c;
    } else if (c === '"') inQuotes = true;
    else if (c === ",") { row.push(field); field = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(field); rows.push(row); row = []; field = "";
    } else field += c;
  }
  if (field !== "" || row.length) { row.push(field); rows.push(row); }
  return rows;
}

function slugify(s) {
  return String(s).toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9._-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 100);
}

function accountsFromCell(cell, site, where, errors) {
  const out = [];
  for (let tok of String(cell || "").split(/[\s,;]+/).filter(Boolean)) {
    let verified = true;
    if (tok.startsWith("?")) { verified = false; tok = tok.slice(1); }
    if (!tok) continue;
    let handle;
    if (/^https?:\/\//i.test(tok)) {
      const p = lib.parseProfileUrl(tok);
      if (!p || p.site !== site) { errors.push(`${where}: "${tok}" is not a ${site} profile URL`); continue; }
      handle = p.handle;
    } else {
      handle = tok.replace(/^@/, "").toLowerCase();
      if (!lib.HANDLE_RE.test(handle)) { errors.push(`${where}: "${tok}" is not a valid ${site} handle`); continue; }
    }
    out.push({ site, handle, verified });
  }
  return out;
}

function parseSheet(text) {
  const table = parseCsv(text);
  if (!table.length || !table[0].some(c => c.trim())) throw new Error("The sheet is empty.");
  const header = table[0].map(h => h.trim().toLowerCase());
  if (/^<(!doctype|html)/i.test(text.trim())) throw new Error("The sheet URL returned a web page, not CSV. Publish the tab as CSV.");
  const col = {};
  header.forEach((h, i) => { if (h && !(h in col)) col[h] = i; });
  for (const need of ["name", "level"]) {
    if (!(need in col)) throw new Error(`The sheet has no "${need}" column. Header row found: ${header.join(", ")}`);
  }
  if (!SITE_COLUMNS.some(s => s in col)) throw new Error(`The sheet needs at least one site column (${SITE_COLUMNS.join(", ")}).`);

  for (const private_ of ["evidence", "note"]) {
    if (private_ in col) console.log(`::warning::The sheet has a "${private_}" column. It is ignored on purpose: this repo is public, so it is never copied here.`);
  }

  const errors = [];
  const rows = [];
  table.slice(1).forEach((cells, i) => {
    const no = i + 2; // row number as shown in the sheet
    if (!cells.some(c => c.trim())) return;
    const get = name => (name in col ? String(cells[col[name]] || "").trim() : "");
    const name = get("name");
    if (name.startsWith("#")) return;
    let level = get("level").toLowerCase();
    level = lib.LEGACY_LEVELS[level] || level;
    if (!level) return; // draft row: not listed
    const where = `Row ${no}`;
    if (!lib.LEVELS.includes(level)) { errors.push(`${where}: level "${level}" must be one of ${lib.LEVELS.join(", ")}`); return; }

    const accounts = [];
    for (const site of SITE_COLUMNS) accounts.push(...accountsFromCell(get(site), site, where, errors));
    if (!accounts.some(a => a.verified)) { errors.push(`${where}: needs at least one confirmed account (an account without ? in front)`); return; }

    let explicitId = get("id").toLowerCase();
    if (explicitId && !ID_RE.test(explicitId)) { errors.push(`${where}: id "${explicitId}" may only use a-z, 0-9, dot, dash and underscore`); explicitId = ""; }
    const first = accounts.find(a => a.verified);
    const baseId = explicitId || slugify(name) || `${first.site}-${first.handle}`;
    rows.push({
      no, name, level, accounts, explicitId, baseId,
      since: get("since")
    });
  });

  const seenAccount = new Map();
  for (const r of rows) for (const a of r.accounts) {
    const k = lib.key(a);
    if (seenAccount.has(k) && seenAccount.get(k) !== r.no) errors.push(`${k} appears in row ${seenAccount.get(k)} and row ${r.no}`);
    seenAccount.set(k, r.no);
  }
  if (errors.length) throw new Error(errors.join("\n"));
  return rows;
}

function plan(rows) {
  const existing = lib.readAll();
  const byId = new Map(existing.map(e => [e.rec.id, e]));
  const byAccount = new Map();
  for (const e of existing) for (const a of e.rec.accounts) byAccount.set(lib.key(a), e);

  const errors = [];
  const taken = new Set(existing.map(e => e.rec.id));
  const used = new Map(); // existing file -> row number
  const writes = []; // { file, rec }
  const stats = { added: 0, updated: 0, moved: 0, removed: 0 };

  for (const r of rows) {
    const cands = new Set();
    if (r.explicitId && byId.has(r.explicitId)) cands.add(byId.get(r.explicitId));
    for (const a of r.accounts) if (byAccount.has(lib.key(a))) cands.add(byAccount.get(lib.key(a)));
    if (cands.size > 1) { errors.push(`Row ${r.no} matches ${cands.size} existing records (${[...cands].map(c => c.file).join(", ")}). Merge them by hand first.`); continue; }
    const match = cands.size ? [...cands][0] : null;
    if (match && used.has(match.file)) { errors.push(`Rows ${used.get(match.file)} and ${r.no} both belong to ${match.file}`); continue; }

    let id, old = null;
    if (match) { old = match.rec; id = old.id; used.set(match.file, r.no); }
    else {
      id = r.baseId;
      for (let n = 2; taken.has(id); n++) id = `${r.baseId}-${n}`;
      taken.add(id);
    }

    let history = old && Array.isArray(old.history) ? [...old.history] : [];
    if (old && !history.length) history = [{ date: old.added || today(), level: old.level }];
    if (!old) history = [{ date: today(), level: r.level }];
    else if (old.level !== r.level) { history.push({ date: today(), level: r.level, from: old.level }); stats.moved++; }

    const rec = { id };
    if (r.name) rec.name = r.name;
    rec.level = r.level;
    if (r.since) rec.since = r.since;
    rec.accounts = r.accounts;
    // Evidence and notes are not synced from the sheet. Keep whatever the record already had
    // (for example from the "add" workflow) instead of wiping it.
    rec.evidence = (old && Array.isArray(old.evidence)) ? old.evidence : [];
    if (old && old.note) rec.note = old.note;
    rec.added = (old && old.added) || today();
    rec.source = "sheet";
    rec.history = history;

    const file = id + ".json";
    const text = JSON.stringify(rec, null, 2) + "\n";
    const current = match ? fs.readFileSync(path.join(lib.DIR, match.file), "utf8") : null;
    if (current !== text) { writes.push({ file, text }); if (match) stats.updated++; else stats.added++; }
  }
  if (errors.length) throw new Error(errors.join("\n"));

  const removals = existing.filter(e => e.rec.source === "sheet" && !used.has(e.file));
  stats.removed = removals.length;
  return { writes, removals, stats, managed: existing.filter(e => e.rec.source === "sheet").length };
}

async function loadCsv() {
  if (process.env.SHEET_CSV_FILE) return fs.readFileSync(process.env.SHEET_CSV_FILE, "utf8");
  const url = process.env.SHEET_CSV_URL;
  if (!url) throw new Error("The SHEET_CSV_URL secret is not set. Add it in the repo settings under Secrets and variables, Actions.");
  const res = await fetch(url, { redirect: "follow" });
  if (!res.ok) throw new Error(`Could not download the sheet (HTTP ${res.status}). Check that the tab is published as CSV.`);
  return res.text();
}

async function main() {
  const rows = parseSheet(await loadCsv());
  const { writes, removals, stats, managed } = plan(rows);

  if (!rows.length && managed > 0) {
    throw new Error(`The sheet has no listed rows but the repo has ${managed} sheet-managed records. Refusing to delete them all.`);
  }
  const limit = Math.max(5, Math.ceil(managed * 0.2));
  if (removals.length > limit && !process.env.FORCE) {
    throw new Error(`This would delete ${removals.length} records (limit ${limit}). If the rows really were removed, run the workflow by hand with "force" ticked.`);
  }

  for (const w of writes) fs.writeFileSync(path.join(lib.DIR, w.file), w.text);
  for (const r of removals) fs.unlinkSync(path.join(lib.DIR, r.file));
  lib.build();

  const summary = `Sync from sheet: ${stats.added} added, ${stats.updated} updated (${stats.moved} moved between lists), ${stats.removed} removed`;
  fs.writeFileSync(path.join(lib.ROOT, "sync-summary.txt"), summary + "\n");
  return summary;
}

main().then(s => console.log(s)).catch(e => { console.error("Error: " + e.message); process.exit(1); });
