#!/usr/bin/env node
import { randomBytes } from 'node:crypto';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { createAiReview } from './ai-review.js';

const root = new URL('./', import.meta.url);
const host = '127.0.0.1';
const portInput = process.env.DSA_ACADEMY_PORT ?? '4174';
const port = Number(portInput);
if (!/^\d+$/.test(portInput) || port > 65535) {
  console.error('DSA_ACADEMY_PORT must be a whole number from 0 through 65535.');
  process.exit(1);
}
const editorNonce = randomBytes(24).toString('base64');
const bundle = async entry => {
  const result = await build({
    entryPoints: [fileURLToPath(new URL(entry, root))],
    bundle: true, write: false, format: 'esm', platform: 'browser',
  });
  return result.outputFiles[0].contents;
};
const [workerBundle, editorBundle] = await Promise.all([
  bundle('frontend/judge-worker.js'),
  bundle('frontend/editor.js'),
]);
const curriculumRoutes = [
  ...['01', '02', '03'].map(day => [`/curriculum/day-${day}.json`, `curriculum/arrays/day-${day}.json`]),
  ['/curriculum/day-04.json', 'curriculum/strings/day-04.json'],
];
const routes = new Map([
  ['/', ['frontend/index.html', 'text/html']],
  ...['app', 'progress', 'runner', 'trace'].map(name => [`/${name}.js`, [`frontend/${name}.js`, 'text/javascript']]),
  ['/style.css', ['frontend/style.css', 'text/css']],
  ...curriculumRoutes.map(([path, file]) => [path, [file, 'application/json']]),
]);
const aiReview = createAiReview({
  key: process.env.OPENAI_API_KEY?.trim(),
  model: process.env.DSA_ACADEMY_AI_MODEL?.trim() || 'gpt-5.4-mini',
  async findExercise(id) {
    for (const [, file] of curriculumRoutes) {
      const day = JSON.parse(await readFile(new URL(file, root), 'utf8'));
      const exercise = day.exercises.find(item => item.id === id);
      if (exercise) return exercise;
    }
  },
});
const policy = `default-src 'none'; script-src 'self'; style-src 'self' 'nonce-${editorNonce}'; style-src-attr 'unsafe-inline'; connect-src 'self'; worker-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'`;
const server = createServer(async (request, response) => {
  const path = request.url.split('?')[0];
  response.setHeader('X-Content-Type-Options', 'nosniff');
  response.setHeader('Cache-Control', 'no-store');
  response.setHeader('Content-Security-Policy', path === '/judge-worker.js'
    ? "default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; connect-src 'none'" : policy);
  if (path === '/api/ai-review') return aiReview(request, response, server.address().port);
  if (request.method !== 'GET') { response.writeHead(405).end(); return; }
  if (path === '/judge-worker.js' || path === '/editor.js') {
    response.writeHead(200, { 'Content-Type': 'text/javascript' }).end(path === '/judge-worker.js' ? workerBundle : editorBundle);
    return;
  }
  const route = routes.get(path);
  if (!route) { response.writeHead(404).end(); return; }
  try {
    const source = await readFile(new URL(route[0], root), 'utf8');
    if (path === '/curriculum/day-02.json') {
      response.setHeader('X-Academy-Extended-Curriculum', 'days-03-04');
    }
    const body = path === '/' ? source.replace('EDITOR_STYLE_NONCE', editorNonce) : source;
    response.writeHead(200, { 'Content-Type': route[1] + '; charset=utf-8' }).end(body);
  } catch { response.writeHead(500).end('Could not load application file.'); }
});
server.on('error', error => {
  const message = error.code === 'EADDRINUSE'
    ? `Port ${port} is already in use. Close the other server or set DSA_ACADEMY_PORT.`
    : error.message;
  console.error(`DSA Academy could not start. ${message}`);
  process.exitCode = 1;
});
server.listen(port, host, () => {
  console.log(`DSA Academy: http://${host}:${server.address().port}`);
});
