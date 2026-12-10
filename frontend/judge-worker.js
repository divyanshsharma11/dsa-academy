import { judge } from './judge.js';

self.onmessage = async ({ data }) => {
  try {
    self.postMessage({ rows: await judge(data.code, data.exercise, data.cases) });
  } catch (error) {
    self.postMessage({ error: String(error.message || error) });
  }
};
