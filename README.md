# DSA Academy

DSA Academy is a local browser app for learning data structures and algorithms in JavaScript. It includes three array lessons and one beginner ASCII strings lesson, with 20 coding exercises, walkthroughs, quizzes, and progress tracking. The project owner created the original two lessons with ChatGPT.

## Installation

The package is in local release preparation. After publication, use Node.js 24 and npm to install it.

```sh
npm install -g dsa-academy
dsa-academy
```

Open http://127.0.0.1:4174 in your browser. Installing the package requires an internet connection. The lessons and editor run locally after installation. Links to external readings and practice sites require internet access.

If port 4174 is occupied, close the other service or set `DSA_ACADEMY_PORT` before starting the app. Keep using the same address and browser profile to see saved progress.

## Progress and backups

Progress, drafts, notes, and recent submissions are saved in the current browser profile at the dashboard's exact address. Use **Export backup** to keep a copy. To transfer progress from another address or browser profile, open the old app, export a backup, and choose **Import backup** in the new app.

## How it runs

The server binds to the IPv4 loopback address and serves the dashboard, editor, and lessons. JavaScript solutions run in QuickJS compiled to WebAssembly in a browser Worker, with memory and execution limits. The browser receives the grading cases, so they can be inspected. The runtime has not undergone an adversarial security audit.
