const lib = require("./lib");
try {
  const out = lib.build();
  const counts = {};
  for (const c of Object.values(out.creators)) counts[c.level] = (counts[c.level] || 0) + 1;
  console.log(`lists.json built: ${Object.keys(out.creators).length} creators (${Object.entries(counts).map(([l, n]) => n + " " + l).join(", ")})`);
} catch (e) {
  console.error(e.message);
  process.exit(1);
}
