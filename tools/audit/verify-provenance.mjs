#!/usr/bin/env node
// Verifies that data/*.json are byte-identical to the pinned official datasets.
// Usage: node tools/audit/verify-provenance.mjs [--remote]
//   --remote  also downloads the files from the pinned upstream commit and compares hashes.
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fetchWithTimeout, loadManifest, repoRoot } from './lib.mjs';

const sha256 = (buffer) => createHash('sha256').update(buffer).digest('hex');
const remote = process.argv.includes('--remote');
const manifest = await loadManifest();
let failures = 0;

console.log(`Upstream: ${manifest.upstream.repository} @ ${manifest.upstream.commit}`);
for (const entry of manifest.datasets) {
  const local = await readFile(path.join(repoRoot, entry.file));
  const localHash = sha256(local);
  const localOk = localHash === entry.sha256 && local.length === entry.bytes;
  console.log(`${localOk ? 'OK  ' : 'FAIL'} local  ${entry.file}  ${local.length} B  sha256=${localHash}`);
  if (!localOk) failures += 1;

  if (remote) {
    const url = `${manifest.upstream.rawBaseUrl}/${path.basename(entry.file)}`;
    try {
      const response = await fetchWithTimeout(url, { timeoutMs: 60000, retries: 2 });
      const body = Buffer.from(await response.arrayBuffer());
      const remoteHash = sha256(body);
      const remoteOk = response.ok && remoteHash === entry.sha256;
      console.log(`${remoteOk ? 'OK  ' : 'FAIL'} remote ${url}  HTTP ${response.status}  sha256=${remoteHash}`);
      if (!remoteOk) failures += 1;
    } catch (error) {
      console.log(`FAIL remote ${url}  ${error.message}`);
      failures += 1;
    }
  }
}

if (failures > 0) {
  console.error(`${failures} provenance check(s) failed.`);
  process.exit(1);
}
console.log('All provenance checks passed.');
