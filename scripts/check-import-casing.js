/*
 * Verifies every relative import in src/ resolves with EXACT path casing.
 *
 * Windows and macOS are case-insensitive by default, so a mismatched import
 * (e.g. `hooks/` vs the on-disk `Hooks/`) builds fine locally but fails on
 * Linux CI. This guard catches those latent bugs before they reach a deploy.
 *
 * Usage: npm run check:imports
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const SRC = path.join(ROOT, 'src');

function walk(dir, out = []) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const p = path.join(dir, entry.name);
        if (entry.isDirectory()) walk(p, out);
        else if (/\.(js|jsx)$/.test(entry.name)) out.push(p);
    }
    return out;
}

function resolveExactCase(baseFile, spec) {
    const parts = spec.split('/').filter(Boolean);
    let current = path.dirname(baseFile);
    for (const part of parts) {
        // Handle relative traversal before touching the filesystem.
        if (part === '..') {
            current = path.dirname(current);
            continue;
        }
        if (part === '.') {
            continue;
        }
        let entries;
        try {
            entries = fs.readdirSync(current);
        } catch {
            return { ok: false, reason: `missing directory ${current}` };
        }
        const exact = entries.find((e) => e === part);
        if (!exact) {
            const ci = entries.find((e) => e.toLowerCase() === part.toLowerCase());
            return {
                ok: false,
                reason: ci
                    ? `CASE MISMATCH: '${part}' should be '${ci}'`
                    : `MISSING: '${part}' inside ${current}`,
            };
        }
        current = path.join(current, exact);
    }
    return { ok: true, path: current };
}

const EXTS = ['', '.js', '.jsx', '.css', '.json', '/index.js', '/index.jsx'];

let problems = 0;
let checked = 0;
const files = walk(SRC);

for (const file of files) {
    const code = fs.readFileSync(file, 'utf8');
    const re = /(?:from|import)\s*['"](\.[^'"]+)['"]/g;
    let match;
    while ((match = re.exec(code)) !== null) {
        const spec = match[1];
        checked += 1;
        const bare = spec.replace(/\.(js|jsx|css|json)$/, '');
        let resolved = null;
        let lastReason = '';
        for (const ext of EXTS) {
            const result = resolveExactCase(file, bare + ext);
            if (result.ok) {
                resolved = result;
                break;
            }
            lastReason = result.reason;
        }
        if (!resolved) {
            problems += 1;
            console.log(`  ${path.relative(SRC, file)}\n    import '${spec}'\n    -> ${lastReason}\n`);
        }
    }
}

console.log(`Checked ${checked} relative imports across ${files.length} files.`);
if (problems === 0) {
    console.log('OK: all relative imports resolve with exact casing.');
} else {
    console.error(`FAILED: ${problems} import path problem(s) found.`);
    process.exit(1);
}
