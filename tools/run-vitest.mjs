// Starts Vitest with a normalised working directory.
// On Windows, a lower-case drive letter (as some editor terminals give, e.g. "c:\…") makes
// Vite resolve two copies of the test runner and every suite fails with
// "Cannot read properties of undefined (reading 'config')". Upper-casing the drive letter fixes it.
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import path from 'node:path';

const require = createRequire(import.meta.url);
const upperDrive = (p) => (process.platform === 'win32' && /^[a-z]:/.test(p) ? p.charAt(0).toUpperCase() + p.slice(1) : p);
const bin = upperDrive(path.join(path.dirname(require.resolve('vitest/package.json')), 'vitest.mjs'));
const result = spawnSync(process.execPath, [bin, ...process.argv.slice(2)], { cwd: upperDrive(process.cwd()), stdio: 'inherit' });
process.exit(result.status ?? 1);
