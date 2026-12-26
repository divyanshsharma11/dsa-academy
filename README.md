# DSA Academy

DSA Academy is an offline JavaScript practice app that opens in your browser. It has 20 problems on arrays and strings.

[![npm](https://img.shields.io/npm/v/dsa-academy?color=orange)](https://www.npmjs.com/package/dsa-academy)
[![Monthly Downloads](https://img.shields.io/npm/dm/dsa-academy?color=green)](https://www.npmjs.com/package/dsa-academy)
[![Downloads](https://img.shields.io/npm/d18m/dsa-academy?color=blue)](https://npm-stat.com/charts.html?package=dsa-academy)
[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)
[![CI](https://github.com/divyanshsharma11/dsa-academy/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/divyanshsharma11/dsa-academy/actions/workflows/ci.yml)

## Why I built it

I wanted one place to practice JavaScript and pick up where I left off. You can step through an example, write your own solution, and run tests on your computer. After installing, you can do all of that offline, and your progress stays in your browser.

## Installation

Install with Node.js 24 and npm. [View the npm package](https://www.npmjs.com/package/dsa-academy)

```sh
npm install -g dsa-academy
dsa-academy
```

Open http://127.0.0.1:4174.

If port 4174 is occupied, close the other service or set `DSA_ACADEMY_PORT` before starting the app. Keep using the same address and browser profile to see saved progress.

## Try your first problem

Open **Day 1** and choose **Sum of array elements**. Step through the example, then write your solution. Click **Run sample** to check the example and **Submit solution** to run all five tests.

![Day 1 showing the array sum exercise and its step-by-step example](https://raw.githubusercontent.com/divyanshsharma11/dsa-academy/main/docs/dsa-academy.png)

## Progress and backups

Progress, drafts, notes, and recent submissions are saved in the current browser profile at the dashboard's exact address. Use **Export backup** to keep a copy. To transfer progress from another address or browser profile, open the old app, export a backup, and choose **Import backup** in the new app.

## Add your own problems

Clone the [GitHub repo](https://github.com/divyanshsharma11/dsa-academy) and open a lesson file such as `curriculum/arrays/day-01.json`. Copy an entry in `exercises`, give it a new ID, and update the prompt, starter code, reference solution, and tests. Run `npm ci` and `npm start` to try it locally. Keep existing IDs so your saved progress still matches the right problems.

## Development

From a clone of the repo, run `npm ci` once, then:

- `npm test` checks the exercises, grading, progress and optional AI review.
- `npm run test:package` builds the npm tarball, checks its file list, installs it in a temporary folder and starts the app.
- `npm run test:browser` runs the browser smoke test in Microsoft Edge.

GitHub Actions runs the first two on pushes and pull requests to `main` and `develop`.

## Discussion

Have an idea for a problem or a way to make the app better? I'd like to hear it. [Join the discussion on GitHub](https://github.com/divyanshsharma11/dsa-academy/discussions). If something breaks, [open an issue](https://github.com/divyanshsharma11/dsa-academy/issues).

## How it runs

The server binds to the IPv4 loopback address and serves the dashboard, editor, and lessons. JavaScript solutions run in QuickJS compiled to WebAssembly in a browser Worker, with memory and execution limits. The browser receives the grading cases, so they can be inspected. The runtime has not undergone an adversarial security audit.

## License

DSA Academy is licensed under the MIT License. See [LICENSE](LICENSE).
