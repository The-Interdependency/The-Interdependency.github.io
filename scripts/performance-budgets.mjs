// Usage: run `npm run test:performance` after `npm run build`.
// Counts the uncompressed bytes on disk in the generated static artifact.
// These deterministic byte budgets complement, but do not claim, real-user performance data.
// === MODULE_BUILD ===
// id: static_publication_performance_budgets
//   module_name: static-publication-performance-budgets
//   module_kind: verification
//   summary: Prevents unbounded growth in generated HTML, first-party CSS/JS, and the complete Pages artifact.
//   owner: Erin Spencer
//   public_surface: npm run test:performance
//   internal_surface: _site generated files
//   auth_boundary: none
//   storage_boundary: read
//   network_boundary: none
//   user_data_boundary: none
//   admin_only: false
//   tests: npm run test:performance
//   rollout: required by npm run check
//   rollback: revise budgets with measured evidence; do not restore a placeholder
// === END MODULE_BUILD ===
import { readFile, readdir, stat } from 'node:fs/promises';
import path from 'node:path';

const siteRoot = path.resolve('_site');
const budgets = Object.freeze({
  // The previous 8 MiB budget continues to bound ordinary pages, assets, search and navigation.
  coreSiteBytes: 8 * 1024 * 1024,
  // Measured on the twelve published collections: 39.4 MiB of records and under 5 MiB of map JSON.
  metadataCorpusBytes: 56 * 1024 * 1024,
  largestMetadataHtmlBytes: 64 * 1024,
  totalFirstPartyCssBytes: 96 * 1024,
  totalFirstPartyJsBytes: 128 * 1024,
  // The parser and Markdown renderer load only after a reader requests a live refresh and the service fails.
  directRefreshJsBytes: 256 * 1024,
  largestHtmlBytes: 192 * 1024
});

async function walk(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const absolute = path.join(directory, entry.name);
    if (entry.isDirectory()) files.push(...await walk(absolute));
    else if (entry.isFile()) files.push(absolute);
  }
  return files;
}

const files = await walk(siteRoot);
const records = await Promise.all(files.map(async file => ({
  file,
  relative: path.relative(siteRoot, file).split(path.sep).join('/'),
  bytes: (await stat(file)).size
})));

const sum = predicate => records.filter(predicate).reduce((total, record) => total + record.bytes, 0);
const htmlRecords = records.filter(record => record.relative.endsWith('.html'));
const largestHtml = htmlRecords.reduce((largest, record) => record.bytes > largest.bytes ? record : largest, { relative: 'none', bytes: 0 });
const readerPage = record => /^projects\/[^/]+\/metadata\//.test(record.relative);
const mapPath = 'assets/data/org-msdmd.json';
const metadataCorpus = record => readerPage(record) || record.relative === mapPath;
const observed = {
  coreSiteBytes: sum(record => !metadataCorpus(record)),
  metadataCorpusBytes: sum(metadataCorpus),
  largestMetadataHtmlBytes: htmlRecords.reduce((max, record) => readerPage(record) ? Math.max(max, record.bytes) : max, 0),
  totalFirstPartyCssBytes: sum(record => record.relative.startsWith('assets/') && record.relative.endsWith('.css')),
  totalFirstPartyJsBytes: sum(record => record.relative.startsWith('assets/') && record.relative.endsWith('.js') && record.relative !== 'assets/project-refresh/github.js'),
  directRefreshJsBytes: sum(record => record.relative === 'assets/project-refresh/github.js'),
  largestHtmlBytes: largestHtml.bytes
};

function metadataFileClass(relative) {
  if (relative === mapPath) return 'mapJson';
  if (/\/\d+\/index\.html$/.test(relative)) return 'recordPageHtml';
  if (/\/(?:index|files-\d+)\.html$/.test(relative)) return 'indexHtml';
  if (/\/record-\d+\.json$/.test(relative)) return 'completeRecordJson';
  if (/\/shared-\d+\.json$/.test(relative)) return 'sharedProvenanceJson';
  return 'other';
}

const bytesByClass = {
  mapJson: 0,
  recordPageHtml: 0,
  indexHtml: 0,
  completeRecordJson: 0,
  sharedProvenanceJson: 0,
  other: 0
};
for (const record of records.filter(metadataCorpus)) {
  bytesByClass[metadataFileClass(record.relative)] += record.bytes;
}
const mapRecord = records.find(record => record.relative === mapPath);
const map = mapRecord ? JSON.parse(await readFile(mapRecord.file, 'utf8')) : null;
const metadata = {
  stateDigest: map?.sourceSnapshot?.stateDigest ?? null,
  fallback: map?.fallback ?? null,
  bytesByClass
};

const failures = Object.entries(budgets)
  .filter(([name, limit]) => observed[name] > limit)
  .map(([name, limit]) => `${name}: ${observed[name]} bytes exceeds ${limit} bytes`);

console.log(JSON.stringify({ budgets, observed, metadata, largestHtml: largestHtml.relative }, null, 2));
if (failures.length) {
  console.error('static performance budget failed:');
  for (const failure of failures) console.error(`- ${failure}`);
  process.exitCode = 1;
} else {
  console.log('static performance budgets passed');
}
