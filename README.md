# DSA Academy

DSA Academy has 20 JavaScript problems on arrays and strings.

## Why I built it

I wanted one place to practice JavaScript and pick up where I left off. You can step through an example, write your own solution, and run tests on your computer. After installing, you can do all of that offline, and your progress stays in your browser.

## Installation

<<<<<<< Updated upstream
DSA Academy is available on npm. Install it with Node.js 24 and npm. [View the npm package](https://www.npmjs.com/package/dsa-academy)
=======
Install with Node.js 24 and npm. [View DSA Academy on npm](https://www.npmjs.com/package/dsa-academy)
>>>>>>> Stashed changes

```sh
npm install -g dsa-academy
dsa-academy
```

Open http://127.0.0.1:4174. After installation, you can work through the lessons, run tests, and save progress offline.

If port 4174 is occupied, close the other service or set `DSA_ACADEMY_PORT` before starting the app. Keep using the same address and browser profile to see saved progress.

## Progress and backups

Progress, drafts, notes, and recent submissions are saved in the current browser profile at the dashboard's exact address. Use **Export backup** to keep a copy. To transfer progress from another address or browser profile, open the old app, export a backup, and choose **Import backup** in the new app.

## Add your own problems

Clone the repo and open a lesson JSON file in `curriculum/`. Copy an entry in `exercises`, give it a new ID, and add your own prompt, starter code, and test cases. Run `npm ci` and `npm start` to try it locally. Keep existing IDs so your saved progress still matches the right problems.

## Discussion

Have an idea for a problem or a way to make the app better? I'd like to hear it. [Join the discussion on GitHub](https://github.com/divyanshsharma11/dsa-academy/discussions).

## How it runs

The server binds to the IPv4 loopback address and serves the dashboard, editor, and lessons. JavaScript solutions run in QuickJS compiled to WebAssembly in a browser Worker, with memory and execution limits. The browser receives the grading cases, so they can be inspected. The runtime has not undergone an adversarial security audit.

## License

DSA Academy is licensed under the MIT License. See [LICENSE](LICENSE).
