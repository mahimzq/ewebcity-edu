/** Verify the actual production files and, by default, the running HTTP server. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const crypto = require('node:crypto');
const { spawn } = require('node:child_process');
const { once } = require('node:events');
const { setTimeout: delay } = require('node:timers/promises');

async function main() {
  const root = path.resolve(__dirname, '..');
  const dist = path.join(root, 'dist');
  const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
  const html = fs.readFileSync(path.join(dist, 'index.html'), 'utf8');
  const refs = [...html.matchAll(/(?:src|href)=["'](\/?assets\/[^"']+)["']/g)].map((m) => m[1]);
  assert.ok(refs.length > 0, 'Built HTML must reference client assets');
  for (const ref of [...refs, 'server.cjs', 'sw.js', 'icon.png']) {
    assert.ok(fs.statSync(path.join(dist, ref.replace(/^\//, ''))).size > 0, `Missing/empty build artifact: ${ref}`);
  }
  // Icons must be generated before Vite copies them and Workbox hashes them.
  assert.deepEqual(fs.readFileSync(path.join(dist, 'icon.png')), fs.readFileSync(path.join(root, 'public/icon.png')));
  console.log(`Production artifacts verified (${refs.length} client assets, server, PWA, icons).`);
  if (process.argv.includes('--assets-only')) return;

  const data = fs.mkdtempSync(path.join(os.tmpdir(), 'ewebcity-smoke-'));
  const child = spawn(process.execPath, ['dist/server.cjs'], {
    cwd: root,
    env: {
      ...process.env,
      NODE_ENV: 'production',
      DATABASE_URL: '', PG_PASSWORD: '', POSTGRES_PASSWORD: '',
      EWEBCITY_ALLOW_EMBEDDED_DB: 'true', EWEBCITY_EMBEDDED_DB_DIR: data,
      EWEBCITY_EDU_HOST: '127.0.0.1', EWEBCITY_EDU_PORT: '0',
      PLATFORM_ADMIN_USERNAME: 'smoke-admin', PLATFORM_ADMIN_PASSWORD: crypto.randomBytes(32).toString('base64url'),
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let output = '';
  let failure;
  child.on('error', (error) => { failure = error; });
  child.stdout.on('data', (chunk) => { output = (output + chunk).slice(-12000); });
  child.stderr.on('data', (chunk) => { output = (output + chunk).slice(-12000); });
  const closed = once(child, 'close');
  try {
    let port;
    for (let i = 0; i < 300; i++) {
      if (failure) throw failure;
      if (child.exitCode !== null || /EPERM|EACCES/.test(output)) throw new Error(`Server startup failed: ${output}`);
      const match = output.match(/Running on http:\/\/127\.0\.0\.1:(\d+)/);
      if (match && Number(match[1]) > 0) { port = match[1]; break; }
      await delay(100);
    }
    assert.ok(port, `Server did not become ready: ${output}`);
    const base = `http://127.0.0.1:${port}`;
    const health = await fetch(`${base}/api/health`);
    assert.equal(health.status, 200);
    const status = await health.json();
    assert.equal(status.status, 'ok');
    assert.equal(status.version, pkg.version);
    const page = await fetch(base);
    assert.equal(page.status, 200);
    assert.match(await page.text(), /<div id="root"><\/div>/);
    console.log(`Production HTTP smoke passed (health v${pkg.version}, client HTML).`);
  } finally {
    if (child.exitCode === null) {
      child.kill('SIGTERM');
      const killTimer = setTimeout(() => child.kill('SIGKILL'), 5000);
      await closed;
      clearTimeout(killTimer);
    }
    fs.rmSync(data, { recursive: true, force: true });
  }
}

main().catch((error) => { console.error(error.message); process.exitCode = 1; });
