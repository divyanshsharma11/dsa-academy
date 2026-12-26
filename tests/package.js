import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { once } from 'node:events';
import { existsSync } from 'node:fs';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));

// npm_execpath is set by `npm run`, and avoids spawning npm.cmd through a shell on Windows.
function npm(args, cwd) {
  assert.ok(process.env.npm_execpath, 'Run this test with: npm run test:package');
  return execFileSync(process.execPath, [process.env.npm_execpath, ...args], { cwd, encoding: 'utf8' });
}

test('the packed tarball installs and serves the app', { timeout: 180_000 }, async t => {
  const temp = await mkdtemp(join(tmpdir(), 'dsa-academy-package-'));
  let server;
  t.after(async () => {
    if (server && server.exitCode === null && server.signalCode === null) {
      const exited = once(server, 'exit');
      server.kill();
      await exited;
    }
    await rm(temp, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  });

  const [packed] = JSON.parse(npm(['pack', '--json', '--pack-destination', temp], root));
  const manifest = JSON.parse(await readFile(join(root, 'package.json'), 'utf8'));
  assert.deepEqual(
    packed.files.map(file => file.path).sort(),
    [...manifest.files, 'LICENSE', 'README.md', 'package.json'].sort(),
  );

  npm(['install', '--prefix', temp, '--ignore-scripts', '--no-audit', '--no-fund', join(temp, packed.filename)], temp);
  const installed = join(temp, 'node_modules', manifest.name);
  assert.ok(existsSync(join(temp, 'node_modules', '.bin', manifest.name)), 'CLI command was not linked');

  server = spawn(process.execPath, [join(installed, manifest.bin[manifest.name])], {
    cwd: temp,
    env: { ...process.env, DSA_ACADEMY_PORT: '0', OPENAI_API_KEY: '' },
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  const address = await new Promise((resolve, reject) => {
    createInterface({ input: server.stdout }).on('line', line => {
      const match = line.match(/http:\/\/\S+/);
      if (match) resolve(match[0]);
    });
    server.on('error', reject);
    server.on('exit', code => reject(new Error(`Server exited before listening (code ${code}).`)));
  });

  const paths = [
    '/', '/app.js', '/progress.js', '/runner.js', '/trace.js', '/style.css', '/editor.js', '/judge-worker.js',
    ...['01', '02', '03', '04'].map(day => `/curriculum/day-${day}.json`),
  ];
  for (const path of paths) {
    const response = await fetch(address + path);
    assert.equal(response.status, 200, path);
    const body = await response.text();
    assert.ok(body.length > 0, `${path} is empty`);
    if (path.endsWith('.json')) assert.ok(JSON.parse(body).exercises.length > 0, path);
  }
});
