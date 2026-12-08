const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const DIR = path.join(ROOT, "creators");
const SITES = {
  mmf: ["myminifactory.com"],
  cults: ["cults3d.com"],
  ks: ["kickstarter.com"],
  ig: ["instagram.com"],
  patreon: ["patreon.com"],
  facebook: ["facebook.com", "fb.com"],
  twitter: ["twitter.com", "x.com"]
};
// Instagram profile URLs have no /users/ part, so these first path segments are not profiles.
const IG_RESERVED = new Set(["p", "reel", "reels", "explore", "accounts", "direct", "stories", "tv", "about",
  "legal", "developer", "web", "challenge", "emails", "press", "privacy", "directory", "nametag", "oauth", "session"]);
// Patreon creator pages are patreon.com/<name>, patreon.com/c/<name> or patreon.com/cw/<name>.
// Anything else in the first path segment (posts, join, login, ...) is not a profile.
const PATREON_RESERVED = new Set(["profile", "posts", "home", "login", "signup", "join", "explore", "search", "pledges", "settings",
  "apps", "policy", "legal", "about", "membership", "product", "checkout", "messages", "notifications", "collection",
  "user", "api", "oauth2", "become-a-patron", "bepatron", "portal", "download", "pricing", "creators", "support"]);
// Facebook: facebook.com/<name>, facebook.com/p/<name-id>, facebook.com/people/<name>/<id>, facebook.com/pages/<name>/<id>,
// facebook.com/profile.php?id=<id>. These first path segments are not profiles.
const FB_RESERVED = new Set(["groups", "pages", "watch", "marketplace", "events", "share", "sharer", "sharer.php", "login",
  "photo", "photos", "posts", "permalink.php", "story.php", "reel", "reels", "videos", "video", "hashtag", "help", "policies",
  "settings", "notifications", "messages", "gaming", "stories", "public", "l.php", "dialog", "plugins", "home.php", "friends",
  "bookmarks", "ads", "business", "about", "privacy", "search", "r.php", "recover", "checkpoint", "tr", "fundraisers", "login.php",
  "saved", "feeds", "live", "memories", "media", "notes", "places", "jobs", "lite", "me", "menu", "directory", "maps",
  "messenger", "commerce", "reg", "signup", "ajax"]);
// Twitter/X profiles are twitter.com/<name> or x.com/<name>; these first path segments are not profiles.
const TWITTER_RESERVED = new Set(["home", "explore", "search", "notifications", "messages", "i", "settings", "compose",
  "login", "signup", "intent", "share", "hashtag", "tos", "privacy", "about", "jobs", "download", "following", "followers",
  "lists", "bookmarks", "communities", "premium", "verified", "account", "logout", "oauth", "web", "who_to_follow"]);
const LEVELS = ["sloplist", "warnlist", "switchlist"];
// Older names, still read from existing records and converted the next time a record is written.
const LEGACY_LEVELS = { fraudlist: "switchlist", traitorlist: "switchlist", userlist: "sloplist" };
// MyMiniFactory names can contain spaces (/users/Arcanum%20Workshop), so inner spaces are allowed.
const HANDLE_RE = /^[A-Za-z0-9._-](?:[A-Za-z0-9._ -]{0,98}[A-Za-z0-9._-])?$/;

// key: how an account is written in lists.json (and shown). ident: how two accounts are compared.
// A Facebook "name-<digits>" handle and the bare numeric id are the same page, so ident reduces
// both to the id (same rule as the extension's canon()).
const key = a => a.site + ":" + a.handle.toLowerCase();
// label: like key, but the handle keeps its original case. Used for the creators table, whose accounts
// are turned into links (Cults addresses are case sensitive).
const label = a => a.site + ":" + a.handle;
const ident = a => {
  const h = a.handle.toLowerCase();
  if (a.site === "facebook") {
    const m = h.match(/-(\d{8,})$/);
    if (m) return "facebook:" + m[1];
  }
  return a.site + ":" + h;
};

function readAll() {
  fs.mkdirSync(DIR, { recursive: true });
  return fs.readdirSync(DIR)
    .filter(f => f.endsWith(".json"))
    .sort()
    .map(file => {
      try {
        const rec = JSON.parse(fs.readFileSync(path.join(DIR, file), "utf8"));
        if (LEGACY_LEVELS[rec.level]) rec.level = LEGACY_LEVELS[rec.level];
        return { file, rec };
      } catch (e) {
        throw new Error(`${file}: not valid JSON (${e.message})`);
      }
    });
}

function validate(items) {
  const errors = [];
  const seen = new Map();
  for (const { file, rec } of items) {
    if (rec.id !== file.replace(/\.json$/, "")) errors.push(`${file}: "id" must match the file name`);
    if (!LEVELS.includes(rec.level)) errors.push(`${file}: "level" must be one of ${LEVELS.join(", ")}`);
    if (rec.name !== undefined && typeof rec.name !== "string") errors.push(`${file}: "name" must be text`);
    if (rec.source !== undefined && !["sheet", "manual"].includes(rec.source)) errors.push(`${file}: "source" must be sheet or manual`);
    if (rec.history !== undefined && !Array.isArray(rec.history)) errors.push(`${file}: "history" must be a list`);
    if (!Array.isArray(rec.accounts) || !rec.accounts.length) {
      errors.push(`${file}: needs at least one account`);
      continue;
    }
    for (const a of rec.accounts) {
      if (!a || !SITES[a.site]) { errors.push(`${file}: unknown site "${a && a.site}"`); continue; }
      if (!HANDLE_RE.test(a.handle || "")) { errors.push(`${file}: bad handle "${a.handle}"`); continue; }
      if (a.verified !== undefined && typeof a.verified !== "boolean") { errors.push(`${file}: "verified" must be true or false`); continue; }
      const k = ident(a);
      if (seen.has(k) && seen.get(k) !== file) errors.push(`${k} is in both ${seen.get(k)} and ${file}`);
      seen.set(k, file);
    }
  }
  return errors;
}

const sortKeys = o => Object.fromEntries(Object.entries(o).sort(([x], [y]) => (x < y ? -1 : x > y ? 1 : 0)));
const siteOrder = a => Object.keys(SITES).indexOf(a.site);

// Reads every creator file, validates, and writes lists.json. Throws if anything is wrong,
// so a bad record can never replace the last good lists.json.
// Only verified accounts are listed (an account without "verified" counts as verified).
function build() {
  const items = readAll();
  const errors = validate(items);
  if (errors.length) throw new Error(errors.join("\n"));
  const out = { version: 3 };
  for (const l of LEVELS) out[l] = [];
  const creators = {};
  const index = {};
  for (const { rec } of items) {
    const listed = rec.accounts.filter(a => a.verified !== false);
    if (!listed.length) continue;
    for (const a of listed) { out[rec.level].push(key(a)); index[key(a)] = rec.id; }
    const c = {
      name: rec.name || rec.id,
      accounts: [...listed].sort((x, y) => siteOrder(x) - siteOrder(y) || (x.handle.toLowerCase() < y.handle.toLowerCase() ? -1 : 1)).map(label)
    };
    creators[rec.id] = c;
  }
  for (const l of LEVELS) out[l] = [...new Set(out[l])].sort();
  out.creators = sortKeys(creators);
  out.index = sortKeys(index);
  fs.writeFileSync(path.join(ROOT, "lists.json"), JSON.stringify(out, null, 2) + "\n");
  return out;
}

function parseProfileUrl(raw) {
  let u;
  try { u = new URL(String(raw).trim()); } catch (e) { return null; }
  if (!/^https?:$/.test(u.protocol)) return null;
  const host = u.hostname.toLowerCase().replace(/^www\./, "");
  const site = Object.keys(SITES).find(s => SITES[s].some(d => host === d || host.endsWith("." + d)));
  if (!site) return null;
  let m;
  if (site === "ig") {
    m = u.pathname.match(/^\/([^\/?#]+)/);
    if (m && IG_RESERVED.has(m[1].toLowerCase())) m = null;
  } else if (site === "patreon") {
    // Older and share links use the numeric user id: /user?u=71638207, /profile/creators?u=71638207
    const uid = u.searchParams.get("u");
    if (/^\/(?:user|profile)(?:\/|$)/i.test(u.pathname) && /^\d{1,20}$/.test(uid || "")) m = [null, uid];
    else m = u.pathname.match(/^\/(?:cw?\/)?([^\/?#]+)/i);
    if (m && m[0] !== null && !/^\/cw?\//i.test(u.pathname) && PATREON_RESERVED.has(m[1].toLowerCase())) m = null;
    if (m && /^cw?$/i.test(m[1])) m = null;
  } else if (site === "twitter") {
    m = u.pathname.match(/^\/([^\/?#]+)/);
    if (m && TWITTER_RESERVED.has(m[1].toLowerCase())) m = null;
  } else if (site === "facebook") {
    const parts = u.pathname.split("/").filter(Boolean);
    const first = (parts[0] || "").toLowerCase();
    let h = null;
    if (first === "profile.php") h = /^\d+$/.test(u.searchParams.get("id") || "") ? u.searchParams.get("id") : null;
    else if (first === "people" || first === "pages") h = /^\d+$/.test(parts[2] || "") ? parts[2] : null;
    else if (first === "p" || first === "pg") h = parts[1] || null;
    else if (first && !FB_RESERVED.has(first) && !first.endsWith(".php")) h = parts[0];
    m = h ? [null, h] : null;
  } else {
    m = u.pathname.match(/\/(?:users|profile)\/([^\/?#]+)/i);
  }
  if (!m) return null;
  let handle;
  try { handle = decodeURIComponent(m[1]); } catch (e) { return null; }
  handle = handle.replace(/^@/, "");
  if (!HANDLE_RE.test(handle)) return null;
  return { site, handle }; // case kept: some sites (Cults) are case sensitive in the address; comparing uses key()/ident()
}

module.exports = { ROOT, DIR, SITES, LEVELS, LEGACY_LEVELS, HANDLE_RE, key, ident, label, readAll, validate, build, parseProfileUrl };
