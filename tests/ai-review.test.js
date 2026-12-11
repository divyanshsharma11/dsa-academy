import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { createAiReview } from '../ai-review.js';

test('AI review is optional, rejects foreign origins, and sends only selected code and requirements', async () => {
  const calls = [];
  let providerFailure;
  const exercise = {
    name: 'Move zeroes', prompt: 'Move zeroes in place.',
    input: 'Array', output: 'Same array', constraints: 'Integer values',
    solution: 'Reference code stays local', submission: ['Private cases stay local'],
  };
  function review(key) {
    return createAiReview({
      key, model: 'test-model',
      findExercise: id => id === 'moveZeroes' ? exercise : undefined,
      fetchApi(url, request) {
        calls.push({ url, request });
        if (providerFailure) return new Response(JSON.stringify({ error: providerFailure }), { status: 429 });
        return new Response(JSON.stringify({
          status: 'completed',
          output: [{ type: 'message', content: [{ type: 'output_text', text: 'Approach: Use a write index.' }] }],
        }));
      },
    });
  }
  let handler = review('');
  const server = createServer((req, res) => handler(req, res, server.address().port));
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const origin = `http://127.0.0.1:${server.address().port}`;
  const url = origin + '/api/ai-review';
  const code = 'function moveZeroes(nums) { return nums; }';
  const post = (body, headers = {}) => fetch(url, {
    method: 'POST', headers: { Origin: origin, 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(body && { provider: 'openai', ...body }),
  });
  try {
    assert.deepEqual(await (await fetch(url)).json(), { enabled: false });
    assert.equal((await post({ exerciseId: 'moveZeroes', code })).status, 503);
    handler = review('fake-test-key');
    assert.deepEqual(await (await fetch(url)).json(), { enabled: true });
    assert.equal((await post({ exerciseId: 'moveZeroes', code }, { Origin: 'https://example.org' })).status, 403);
    assert.equal((await post({ exerciseId: 'moveZeroes', code }, { 'Content-Type': 'text/plain' })).status, 415);
    assert.equal((await post({ provider: 'other', exerciseId: 'moveZeroes', code })).status, 400);
    assert.equal((await post({ exerciseId: 'moveZeroes', code: 'x'.repeat(45057) })).status, 413);
    assert.equal((await post(null)).status, 400);
    assert.equal((await post({ exerciseId: 'other', code })).status, 404);
    assert.equal(calls.length, 0);

    const result = await post({ exerciseId: 'moveZeroes', code, history: ['Keep history local'] });
    assert.deepEqual(await result.json(), { text: 'Approach: Use a write index.', incomplete: false });
    assert.equal(calls.length, 1);
    const { url: actualUrl, request } = calls[0];
    assert.equal(actualUrl, 'https://api.openai.com/v1/responses');
    assert.equal(request.redirect, 'error');
    assert.equal(request.headers.Authorization, 'Bearer fake-test-key');
    const outgoing = JSON.parse(request.body);
    assert.equal(outgoing.store, false);
    assert.equal(outgoing.max_output_tokens, 750);
    assert.equal(outgoing.tools, undefined);
    assert.deepEqual(JSON.parse(outgoing.input), {
      exercise: exercise.name, requirements: exercise.prompt,
      input: exercise.input, output: exercise.output, constraints: exercise.constraints, code,
    });
    for (const [failure, message] of [
      [{ code: 'credit_balance_exhausted', type: 'insufficient_quota' }, /credit balance is exhausted/],
      [{ code: 'project_spend_limit_exceeded', type: 'insufficient_quota' }, /project spend limit/],
      [{ code: 'insufficient_quota' }, /ChatGPT subscriptions are billed separately/],
      [{ code: 'rate_limit_exceeded' }, /temporarily rate limited/],
      [{ code: 'unknown' }, /HTTP 429/],
    ]) {
      providerFailure = failure;
      const rejected = await post({ exerciseId: 'moveZeroes', code });
      assert.equal(rejected.status, 502);
      assert.match((await rejected.json()).error, message);
    }
  } finally {
    await new Promise(resolve => server.close(resolve));
  }
});
