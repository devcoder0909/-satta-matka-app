import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const repoRoot = path.resolve(import.meta.dirname, '../../..');
const legacyChartsPath = path.join(repoRoot, 'web app', 'js', 'market_charts.js');
const outDir = path.join(repoRoot, 'apps', 'web', 'data', 'charts');
const seedSqlPath = path.join(repoRoot, 'apps', 'web', 'migrations', '0002_seed_charts.sql');

fs.mkdirSync(outDir, { recursive: true });

const code = fs.readFileSync(legacyChartsPath, 'utf8');
const sandbox = { window: {} };
vm.runInNewContext(code, sandbox);

const chartsHtml = sandbox.window.MARKET_CHARTS_HTML || {};
const sqlRows = [];

function stripTags(str) {
  return str.replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').trim();
}

function toIsoDate(dmy) {
  const m = /^(\d{2})-(\d{2})-(\d{4})$/.exec(dmy.trim());
  if (!m) return dmy;
  return `${m[3]}-${m[2]}-${m[1]}`;
}

function parseTableRows(html) {
  const rows = [];
  const tbodyMatch = /<tbody>([\s\S]*?)<\/tbody>/i.exec(html);
  const body = tbodyMatch ? tbodyMatch[1] : html;
  const trRegex = /<tr>([\s\S]*?)<\/tr>/gi;
  let trMatch;
  while ((trMatch = trRegex.exec(body)) !== null) {
    const tr = trMatch[1];
    const dateMatch = /<td class="date-cell">([\s\S]*?)<\/td>/i.exec(tr);
    if (!dateMatch) continue;
    const dates = stripTags(dateMatch[1].replace(/<br\s*\/?>/gi, '\n'))
      .split(/\n+/)
      .map((s) => s.trim())
      .filter((s) => /^\d{2}-\d{2}-\d{4}$/.test(s));
    if (dates.length < 2) continue;

    const weekStart = toIsoDate(dates[0]);
    const weekEnd = toIsoDate(dates[1]);

    // Extract <td> blocks after date-cell: groups of (openPatti, jodi, closePatti)
    const tdRegex = /<td class="([^"]*)">([\s\S]*?)<\/td>/gi;
    const cells = [];
    let tdMatch;
    while ((tdMatch = tdRegex.exec(tr)) !== null) {
      if (tdMatch[1].includes('date-cell')) continue;
      cells.push({ cls: tdMatch[1], html: tdMatch[2] });
    }

    const days = [];
    for (let i = 0; i + 2 < cells.length; i += 3) {
      const openCell = cells[i];
      const jodiCell = cells[i + 1];
      const closeCell = cells[i + 2];
      const openDigits = stripTags(openCell.html).replace(/\s+/g, '');
      const jodi = stripTags(jodiCell.html).replace(/\s+/g, '');
      const closeDigits = stripTags(closeCell.html).replace(/\s+/g, '');
      days.push({
        open: openDigits || '***',
        jodi: jodi || '**',
        close: closeDigits || '***',
        red: jodiCell.html.includes('redword') || openCell.cls.includes('red-cell'),
      });
    }

    rows.push({ weekStart, weekEnd, days });
  }
  return rows;
}

const summary = [];
for (const [marketName, html] of Object.entries(chartsHtml)) {
  const weeks = parseTableRows(String(html));
  const slug = marketName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
  fs.writeFileSync(path.join(outDir, `${slug}.json`), JSON.stringify({ marketName, weeks }));
  summary.push({ marketName, slug, weeks: weeks.length });

  // Keep latest 52 weeks per market in D1 initial seed so SQL migration stays lightweight and fast
  const recentWeeks = weeks.slice(-52);
  for (const w of recentWeeks) {
    const escapedMarket = marketName.replace(/'/g, "''");
    const escapedEntries = JSON.stringify(w.days).replace(/'/g, "''");
    sqlRows.push(
      `INSERT OR IGNORE INTO market_charts (market_name, week_start, week_end, entries_json) VALUES ('${escapedMarket}', '${w.weekStart}', '${w.weekEnd}', '${escapedEntries}');`
    );
  }
}

fs.writeFileSync(
  seedSqlPath,
  `-- Auto-generated recent 52 weeks chart seed from legacy market_charts.js\n${sqlRows.join('\n')}\n`
);

console.log(JSON.stringify({ extractedMarkets: summary.length, totalSqlRows: sqlRows.length, summary }, null, 2));
