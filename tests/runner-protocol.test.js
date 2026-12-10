import test from 'node:test';
import assert from 'node:assert/strict';
import { runTests } from '../frontend/runner.js';

test('the runner rejects an invalid reply and disposes its worker', async () => {
  const original = globalThis.Worker;
  let terminated = false;
  globalThis.Worker = class {
    postMessage() { queueMicrotask(() => this.onmessage({ data: { rows: [{ pass: 'yes' }] } })); }
    terminate() { terminated = true; }
  };
  try {
    const exercise = { fn: 'sum', samples: [[[[1]], 1]], submission: [] };
    const result = await runTests('function sum() {}', exercise, 'run');
    assert.deepEqual(result, { error: 'Invalid test result.' });
    assert.ok(terminated);
  } finally {
    if (original === undefined) delete globalThis.Worker;
    else globalThis.Worker = original;
  }
});
