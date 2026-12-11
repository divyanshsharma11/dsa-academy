# DSA Academy

DSA Academy is a local browser app for learning data structures and algorithms in JavaScript. It includes three array lessons and one beginner ASCII strings lesson, with 20 coding exercises, walkthroughs, quizzes, and progress tracking. The project owner created the original two lessons with ChatGPT.

## Installation

DSA Academy is available on npm. Install it with Node.js 24 and npm. [View the npm package](https://www.npmjs.com/package/dsa-academy)

```sh
npm install -g dsa-academy
dsa-academy
```

Open http://127.0.0.1:4174 in your browser. Installing the package requires an internet connection. The lessons and editor run locally after installation. Links to external readings and practice sites require internet access.

If port 4174 is occupied, close the other service or set `DSA_ACADEMY_PORT` before starting the app. Keep using the same address and browser profile to see saved progress.

## Progress and backups

Progress, drafts, notes, and recent submissions are saved in the current browser profile at the dashboard's exact address. Use **Export backup** to keep a copy. To transfer progress from another address or browser profile, open the old app, export a backup, and choose **Import backup** in the new app.

## Optional AI review

AI review starts **Off**. Practice, grading, and progress work offline after installation. To enable review, set your own `OPENAI_API_KEY` in the environment of the terminal that starts DSA Academy, then restart the app. Keep your key out of the browser and Git. The CLI reads its process environment. It does not load `.env` files automatically.

In the Coding Lab, open **AI review** or **Review latest submission**. Choose **OpenAI**, select the editor draft or latest submission, and click **Request review**. The local server sends the selected code and the public exercise requirements to OpenAI. Notes, other submissions, hidden grading cases, and progress stay local. Feedback is advisory and does not affect grading.

Review requires internet access and an OpenAI API account with access to the model. API usage may incur charges. The default model is `gpt-5.4-mini`. Set `DSA_ACADEMY_AI_MODEL` to override it with a compatible Responses API model. DSA Academy requests `store: false`. OpenAI's abuse-monitoring retention rules can still apply. [API key safety](https://help.openai.com/en/articles/5112595-best-practices-for-api-key-safety) · [OpenAI API data controls](https://developers.openai.com/api/docs/guides/your-data)

## How it runs

The server binds to the IPv4 loopback address and serves the dashboard, editor, and lessons. JavaScript solutions run in QuickJS compiled to WebAssembly in a browser Worker, with memory and execution limits. The browser receives the grading cases, so they can be inspected. The runtime has not undergone an adversarial security audit.

## License

DSA Academy is licensed under the MIT License. See [LICENSE](LICENSE).
