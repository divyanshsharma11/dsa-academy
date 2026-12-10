export const KEY = 'dsa-academy-v4';
export const MAX_IMPORT = 32 * 1024 * 1024;
const object = value => value && typeof value === 'object' && !Array.isArray(value);
const count = value => Number.isSafeInteger(value) && value >= 0 ? value : 0;
const string = (value, max = 50000) => typeof value === 'string' ? value.slice(0, max) : '';
const list = value => Array.isArray(value) ? value : [];
const flags = value => list(value).map(flag => flag === true);
const entries = value => Object.entries(object(value) ? value : {}).filter(([id]) => /^[a-zA-Z0-9-]+$/.test(id));
const attempt = item => ({
  at: string(item?.at, 48), code: string(item?.code), passed: item?.passed === true,
  result: string(item?.result, 5000),
});

export function fresh() { return { version: 4, days: {}, problems: {} }; }
export function problem(state, id) {
  return state.problems[id] ??= cleanProblem({});
}
export function dayState(state, id) {
  return state.days[id] ??= cleanDay({});
}
function cleanProblem(data) {
  return {
    draft: typeof data?.draft === 'string' ? string(data.draft) : null,
    solved: data?.solved === true, legacy: count(data?.legacy),
    runs: count(data?.runs), submits: count(data?.submits),
    result: string(data?.result, 5000), history: list(data?.history).slice(0, 5).map(attempt),
    hints: count(data?.hints), revealed: data?.revealed === true, bookmark: data?.bookmark === true,
    revision: data?.revision === true, notes: string(data?.notes, 8000),
  };
}
function cleanDay(data) {
  const answers = value => list(value).slice(0, 100).map(answer => Number.isInteger(answer) && answer >= 0 ? answer : null);
  return {
    lessons: flags(data?.lessons), external: flags(data?.external),
    answers: answers(data?.answers), last: answers(data?.last),
    best: count(data?.best), attempts: count(data?.attempts),
  };
}

export function importProgress(json) {
  const data = JSON.parse(json);
  if (data?.version === 4 && object(data.days) && object(data.problems)) {
    return {
      version: 4,
      days: Object.fromEntries(entries(data.days).map(([id, day]) => [id, cleanDay(day)])),
      problems: Object.fromEntries(entries(data.problems).map(([id, item]) => [id, cleanProblem(item)])),
    };
  }
  const ids = [
    ['sumArray', 'largest', 'countOccurrences', 'linearSearch', 'reverseArray'],
    ['runningSum', 'isSorted', 'secondLargest', 'moveZeroes', 'uniqueSorted'],
  ];
  if (data?.version !== 3 || !Array.isArray(data.days) || data.days.length !== 2 ||
      !data.days.every(day => object(day) &&
        ['lessons', 'answers', 'code', 'external'].every(key => Array.isArray(day[key])))) {
    throw new Error('Select a valid v3 or v4 progress backup.');
  }
  const state = fresh();
  data.days.forEach((day, index) => {
    state.days[`arrays-day-0${index + 1}`] = cleanDay(day);
    ids[index].forEach((id, slot) => {
      const item = day.code[slot];
      state.problems[id] = cleanProblem({ draft: item?.draft, solved: item?.passed,
        legacy: item?.attempts, result: item?.result });
    });
  });
  return state;
}
export function loadProgress(storage) {
  try {
    const saved = storage().getItem(KEY);
    return { state: saved === null ? fresh() : importProgress(saved), readable: true };
  } catch { return { state: fresh(), readable: false }; }
}
export function saveProgress(storage, state) {
  try { storage().setItem(KEY, JSON.stringify(state)); return true; }
  catch { return false; }
}
export function recordAttempt(item, mode, code, result, passed) {
  item.result = result.slice(0, 5000);
  if (mode === 'run') { item.runs++; return; }
  item.submits++;
  item.solved ||= passed;
  item.history.unshift({ at: new Date().toISOString(), code, result: item.result, passed });
  item.history.length = Math.min(item.history.length, 5);
}
export function metrics(state, days) {
  const result = { solved: 0, problems: 0, attempted: 0, earned: 0, total: 0, completed: 0, days: {} };
  for (const day of days) {
    const items = day.exercises.map(exercise => state.problems[exercise.id]);
    const solved = items.filter(item => item?.solved).length;
    const attempted = items.filter(item => item && (item.runs || item.submits || item.legacy || item.solved)).length;
    const quiz = (state.days[day.id]?.best ?? 0) >= day.quizPass;
    const earned = solved + Number(quiz);
    const total = day.exercises.length + 1;
    result.days[day.id] = { earned, total, solved, attempted };
    result.solved += solved;
    result.problems += items.length;
    result.attempted += attempted;
    result.earned += earned;
    result.total += total;
    result.completed += Number(earned === total);
  }
  return result;
}
