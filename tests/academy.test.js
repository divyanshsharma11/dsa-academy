import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildTrace } from '../frontend/trace.js';
import { judge } from '../frontend/judge.js';
import { fresh, importProgress, loadProgress, metrics, problem, recordAttempt, saveProgress } from '../frontend/progress.js';

const days = [
  'arrays/day-01', 'arrays/day-02', 'arrays/day-03', 'strings/day-04',
].map(path => ({
  ...JSON.parse(readFileSync(new URL(`../curriculum/${path}.json`, import.meta.url))), quizPass: 4,
}));
for (const day of days) {
  for (const exercise of day.exercises) {
    test(exercise.name + ' reference passes samples and edge cases', async () => {
      const cases = [...exercise.samples, ...exercise.submission];
      const rows = await judge(exercise.solution, exercise, cases);
      assert.equal(rows.length, cases.length);
      assert.ok(rows.every(row => row.pass), JSON.stringify(rows));
    });
  }
}
test('judge reports wrong results, mutation, identity and errors', async () => {
  const sum = days[0].exercises[0];
  const move = days[1].exercises[3];
  for (const [code, exercise] of [
    ['function sumArray() { return 0; }', sum],
    ['function sumArray(nums) { nums.push(0); return 12; }', sum],
    ['function sumArray( {}', sum],
    ['function moveZeroes() { return [4,-2,0,0]; }', move],
  ]) assert.equal((await judge(code, exercise, exercise.samples))[0].pass, false);
});
test('guest has no browser APIs and a loop is interrupted', async () => {
  const exercise = days[0].exercises[0];
  const [row] = await judge('function sumArray() { return typeof fetch + typeof postMessage + typeof localStorage; }',
    exercise, [[[], 'undefinedundefinedundefined']]);
  assert.equal(row.pass, true);
  const [timeout] = await judge('function sumArray() { while (true) {} }', exercise, exercise.samples);
  assert.match(timeout.detail, /time limit/i);
});
test('only passing submissions earn new credit, which survives later misses', () => {
  const state = fresh();
  const item = problem(state, 'sumArray');
  item.revealed = true;
  recordAttempt(item, 'run', 'sample', 'pass', true);
  assert.equal(metrics(state, days).solved, 0);
  recordAttempt(item, 'submit', 'solution', 'pass', true);
  recordAttempt(item, 'submit', 'revision', 'fail', false);
  assert.equal(metrics(state, days).solved, 1);
  assert.equal(item.submits, 2);
  assert.equal(item.history[1].code, 'solution');
});
test('migration preserves v3 fields and stable IDs survive curriculum growth', () => {
  const day = { lessons: [true], answers: [1], last: [1], best: 4, attempts: 2, external: [true],
    code: [{ draft: 'old', passed: true, attempts: 3, result: '5/5' }] };
  const state = importProgress(JSON.stringify({ version: 3, days: [day, day] }));
  assert.equal(state.problems.sumArray.draft, 'old');
  assert.equal(state.problems.sumArray.legacy, 3);
  assert.equal(state.problems.sumArray.result, '5/5');
  assert.equal(state.days['arrays-day-01'].best, 4);
  assert.ok(state.days['arrays-day-01'].external[0]);
  assert.equal(metrics(state, days).earned, 4);
  assert.equal(metrics(state, days).total, 24);
  assert.deepEqual(importProgress(JSON.stringify(state)), state);
  assert.throws(() => importProgress('{"version":3,"days":[]}'));
});
test('storage round trips and reports failures', () => {
  const map = new Map();
  const storage = () => ({ setItem: (key, value) => map.set(key, value), getItem: key => map.get(key) ?? null });
  const state = fresh();
  problem(state, 'sumArray').notes = 'Review signed values.';
  assert.equal(saveProgress(storage, state), true);
  assert.deepEqual(loadProgress(storage), { state, readable: true });
  const blocked = () => { throw new Error('Unavailable'); };
  assert.equal(saveProgress(blocked, state), false);
  assert.equal(loadProgress(blocked).readable, false);
});

test('walkthroughs match all exercise contracts on samples and edge cases', () => {
  for (const exercise of days.flatMap(day => day.exercises)) {
    for (const example of [...exercise.samples, ...exercise.submission]) {
      const [args, expected] = example;
      const trace = buildTrace({ ...exercise, samples: [example] });
      assert.deepEqual(trace.input, args[0]);
      assert.deepEqual(trace.frames.at(-1).value, expected, exercise.id);
      assert.ok(trace.frames.every(frame => frame.index === -1 || frame.index < trace.input.length));
    }
  }
});

test('Day 1 completion and Day 2 progress survive the real curriculum expansion', () => {
  const original = fresh();
  const [dayOne, dayTwo] = days;
  original.days[dayOne.id] = { best: 5, attempts: 1, answers: [0, 1, 2, 0, 1], last: [0, 1, 2, 0, 1], lessons: [true] };
  original.days[dayTwo.id] = { best: 2, attempts: 1, answers: [0, 1, 2] };
  for (const exercise of dayOne.exercises) {
    recordAttempt(problem(original, exercise.id), 'submit', exercise.solution, '5/5 passed', true);
  }
  const draft = problem(original, dayTwo.exercises[0].id);
  draft.draft = 'function runningSum(nums) { /* still working */ }';
  draft.notes = 'Try a running total.';
  draft.bookmark = true;
  const backup = JSON.stringify(original);
  const restored = importProgress(backup);
  for (const day of [dayOne, dayTwo]) {
    for (const exercise of day.exercises) {
      assert.deepEqual(restored.problems[exercise.id], original.problems[exercise.id]);
    }
    assert.deepEqual(restored.days[day.id].answers, original.days[day.id].answers);
  }
  const previous = metrics(restored, days.slice(0, 2));
  const expanded = metrics(restored, days);
  assert.equal(expanded.completed, 1);
  assert.equal(expanded.earned, previous.earned);
  assert.equal(previous.total, 12);
  assert.equal(expanded.total, 24);
  assert.deepEqual(expanded.days[dayOne.id], previous.days[dayOne.id]);
  assert.deepEqual(expanded.days[dayTwo.id], previous.days[dayTwo.id]);
  assert.deepEqual(expanded.days[days[2].id], { earned: 0, total: 6, solved: 0, attempted: 0 });
  assert.equal(new Set(days.flatMap(day => day.exercises.map(exercise => exercise.id))).size, 20);
  assert.equal(new Set(days.map(day => day.id)).size, 4);
});
