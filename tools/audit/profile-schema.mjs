#!/usr/bin/env node
// Prints the actual schema of each official dataset: every JSONPath, its types,
// occurrence count, empty/null/false count and up to two sample values.
// Usage: node tools/audit/profile-schema.mjs [--depth N] [--diff]
//   --depth N  only print paths up to N segments deep (default: all)
//   --diff     only print the paths that exist in one dataset but not the other
import { loadDatasets } from './lib.mjs';

const args = process.argv.slice(2);
const depthIndex = args.indexOf('--depth');
const maxDepth = depthIndex >= 0 ? Number(args[depthIndex + 1]) : Infinity;
const diffOnly = args.includes('--diff');

function typeOf(value) {
  if (value === null) return 'null';
  if (Array.isArray(value)) return 'array';
  return typeof value;
}

function profile(root) {
  const stats = new Map();
  const visit = (node, path) => {
    const entry = stats.get(path) ?? { types: new Map(), count: 0, empty: 0, samples: [], lengths: [] };
    stats.set(path, entry);
    entry.count += 1;
    const type = typeOf(node);
    entry.types.set(type, (entry.types.get(type) ?? 0) + 1);
    if (type === 'array') {
      entry.lengths.push(node.length);
      node.forEach((child) => visit(child, `${path}[]`));
    } else if (type === 'object') {
      for (const [key, child] of Object.entries(node)) visit(child, `${path}.${key}`);
    } else {
      if (node === null || node === '' || node === false || node === 0) entry.empty += 1;
      if (entry.samples.length < 2) entry.samples.push(JSON.stringify(node).slice(0, 70));
    }
  };
  visit(root, '$');
  return stats;
}

const depthOf = (path) => (path.match(/\.|\[\]/g) ?? []).length;
const { datasets } = await loadDatasets();
const profiles = datasets.map((dataset) => ({ id: dataset.id, stats: profile(dataset.data) }));

for (const { id, stats } of profiles) {
  const others = profiles.filter((p) => p.id !== id);
  console.log(`\n=== ${id} (${stats.size} paths)`);
  for (const [path, entry] of stats) {
    if (depthOf(path) > maxDepth) continue;
    const onlyHere = others.every((other) => !other.stats.has(path));
    if (diffOnly && !onlyHere) continue;
    const types = [...entry.types].map(([t, n]) => `${t}:${n}`).join(',');
    const lengths = entry.lengths.length ? ` len=${Math.min(...entry.lengths)}..${Math.max(...entry.lengths)}` : '';
    const empty = entry.empty ? ` empty/false=${entry.empty}` : '';
    const marker = onlyHere ? ' [only here]' : '';
    const samples = entry.samples.length ? `  e.g. ${entry.samples.join(' | ')}` : '';
    console.log(`${path} <${types}>${lengths}${empty}${marker}${samples}`);
  }
}
