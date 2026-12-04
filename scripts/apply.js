// Adds, updates or removes a creator record, then rebuilds lists.json.
// Called by the "Add or remove a creator" workflow, which passes ACTION
// (sloplist | warnlist | fraudlist | remove), PROFILES and EVIDENCE as environment variables.
// Potential for more lists, depending on future situations?
// The text is only parsed for URLs; it is never executed or passed to a shell.
const fs = require("fs");
const path = require("path");
const lib = require("./lib");

const urls = text =>
  [...new Set((String(text || "").match(/https?:\/\/[^\s<>)"']+/gi) || []).map(u => u.replace(/[.,;]+$/, "")))];

function main() {
  const action = process.env.ACTION;
  if (!["sloplist", "warnlist", "fraudlist", "remove"].includes(action)) {
    throw new Error("ACTION must be sloplist, warnlist, fraudlist or remove.");
  }

  const accounts = [];
  for (const u of urls(process.env.PROFILES)) {
    const p = lib.parseProfileUrl(u);
    if (p && !accounts.some(a => lib.key(a) === lib.key(p))) accounts.push(p);
  }
  if (!accounts.length) {
    throw new Error("No valid profile URL found. Supported sites: " + Object.keys(lib.SITES).join(", ") + ".");
  }

  const match = lib.readAll().filter(({ rec }) =>
    rec.accounts.some(a => accounts.some(n => lib.key(n) === lib.key(a))));

  if (action === "remove") {
    if (!match.length) throw new Error("None of these profiles is on the lists.");
    for (const m of match) fs.unlinkSync(path.join(lib.DIR, m.file));
    lib.build();
    return `Removed ${match.length} record(s).`;
  }

  if (match.length > 1) {
    throw new Error(`These accounts belong to ${match.length} different records (${match.map(m => m.file).join(", ")}). Merge them by hand first.`);
  }

  const evidence = urls(process.env.EVIDENCE).slice(0, 10);
  const today = new Date().toISOString().slice(0, 10);
  let rec, file;
  if (match.length === 1) {
    rec = match[0].rec;
    file = match[0].file;
    for (const a of accounts) if (!rec.accounts.some(x => lib.key(x) === lib.key(a))) rec.accounts.push(a);
    rec.evidence = [...new Set([...(rec.evidence || []), ...evidence])];
    if (rec.level !== action) rec.history = [...(rec.history || []), { date: today, level: action, from: rec.level }];
    rec.level = action;
  } else {
    const id = (accounts[0].site + "-" + accounts[0].handle).toLowerCase().replace(/[^a-z0-9._-]/g, "-");
    rec = { id, level: action, accounts, evidence, added: today, source: "manual", history: [{ date: today, level: action }] };
    file = id + ".json";
  }
  fs.writeFileSync(path.join(lib.DIR, file), JSON.stringify(rec, null, 2) + "\n");
  lib.build();
  return `${match.length ? "Updated" : "Added"} ${file} (${rec.level}, ${rec.accounts.length} account(s)).`;
}

try {
  console.log(main());
} catch (e) {
  console.error("Error: " + e.message);
  process.exit(1);
}
