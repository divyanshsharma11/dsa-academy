export function runTests(code, exercise, mode) {
  const cases = mode === 'run' ? exercise.samples : [...exercise.samples, ...exercise.submission];
  return new Promise(resolve => {
    let worker;
    try { worker = new Worker('/judge-worker.js', { type: 'module' }); }
    catch (error) { resolve({ error: error.message }); return; }
    const finish = result => {
      clearTimeout(timer);
      worker.terminate();
      resolve(result);
    };
    const timer = setTimeout(() => finish({ error: 'Time limit exceeded (3 seconds).' }), 3000);
    worker.onerror = () => finish({ error: 'The test worker could not run.' });
    worker.onmessage = ({ data }) => {
      if (typeof data?.error === 'string') return finish({ error: data.error });
      if (!Array.isArray(data?.rows) || data.rows.length !== cases.length ||
          !data.rows.every(row => typeof row?.pass === 'boolean')) {
        return finish({ error: 'Invalid test result.' });
      }
      finish({ rows: data.rows });
    };
    try { worker.postMessage({ code, exercise: {
      fn: exercise.fn, sameArray: exercise.sameArray, newArray: exercise.newArray, noMutation: exercise.noMutation,
    }, cases }); }
    catch { finish({ error: 'Could not start the test run.' }); }
  });
}
