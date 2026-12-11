# Release preparation

## Scope

Version 0.1.0 packages the existing four-day dashboard as a Node.js CLI. This repository is the release workspace. The private Academy is the source for reviewed copies and continues to use its own server address.

## Packaging decisions

- npm maps `dsa-academy` to `server.js`. Assets are resolved relative to the installed source, so the executable can run from any directory. The allowlist includes the runtime assets and excludes release notes and tests. Updating the runtime file set requires updating the allowlist.
- The default address is `127.0.0.1:4174`. The private app already uses port 4173. Distinct addresses let both run and keep their browser storage separate. Existing progress transfers through the app's export and import controls.
- The current server bundles the editor and judge Worker at startup. Reusing this architecture keeps the release close to the tested app and requires esbuild at runtime. Node.js 24 is the first supported major. Widen compatibility after testing the package on another major.
- The Day 2 response advertises the two additional curriculum routes. Earlier servers without the header still show Days 1 and 2. The added lessons use the existing progress schema and leave the original lesson and exercise IDs intact.
- The Coding Lab defaults to Off and offers OpenAI as the first AI review provider. The selection stays in the current page session. A localhost JSON endpoint accepts a review only from the matching browser origin and sends the selected code and allowlisted exercise fields to the fixed OpenAI Responses API endpoint. The key comes from the Node process environment. Review requests have a size limit, output token cap, 30-second upstream timeout, and one review in flight per server. Model feedback is rendered as plain text, and the app makes no automatic retries.

## Release criteria

1. The MIT license is recorded in `LICENSE` and the npm manifest. The manifest links to the GitHub repository and issue tracker.
2. Run source tests and inspect the tarball. Install it in an isolated npm prefix and exercise the installed CLI, including startup, grading, progress and backup import. Record the tested Node versions, platforms and browsers.
3. Build the npm release from `main`. Review the exact Git tree intended for public release and the exact npm tarball. The manifest is private during preparation. Remove that flag for publication after the content and release are authorized.
4. Publish the verified tarball with npm account 2FA and smoke-test the exact registry version. Consider npm Trusted Publishing for later releases.

## Curriculum provenance

The project owner confirmed they created the original v3 HTML using ChatGPT. Day 1 and Day 2 retain its ten prompts, starters, reference solutions, theory and quizzes. At the owner's request, the release workspace also includes the existing Day 3 array scans and Day 4 beginner ASCII strings lessons from the private Academy. The linked MDN, LeetCode and HackerRank pages are external reading and practice references.

## Optional code review setup

Set `OPENAI_API_KEY` in the terminal environment and restart DSA Academy. Keep the key out of the browser and Git. The CLI does not load `.env` files automatically. In the Coding Lab, choose **OpenAI** and select the editor draft or latest submission before clicking **Request review**.

The server sends the selected code and public exercise requirements to OpenAI. Notes, other submissions, grading cases, and progress stay local. Feedback does not affect grades. Review requires internet access and may incur API charges. The default model is `gpt-5.4-mini`. Set `DSA_ACADEMY_AI_MODEL` to use another compatible Responses API model. DSA Academy requests `store: false`. OpenAI's abuse-monitoring retention rules can still apply. [API key safety](https://help.openai.com/en/articles/5112595-best-practices-for-api-key-safety) · [OpenAI API data controls](https://developers.openai.com/api/docs/guides/your-data)

## Verification on 2026-12-10

The original two-day release candidate passed 17 unit tests and a fresh Windows install passed the Edge browser smoke test, including v3 backup import. Its production dependency audit reported zero known npm advisories at the time of the check.

The four-day package contained exactly 16 intended files. All 28 unit tests passed, covering the 20 reference solutions and preservation of progress across the expansion. The installed package passed the Windows Edge smoke test, including the two added lessons, original v3 import, restoration of earlier progress and the fallback for servers that only advertise the first two days. The installed package used a temporary npm prefix with lifecycle scripts disabled.

- Windows, Node.js 24.22.1 and Edge. All 17 unit tests passed. The installed app passed the browser smoke test with nonlocal HTTP requests blocked. It graded JavaScript submissions, persisted progress across reloads, restored an exported backup, and imported a v3 backup generated from the original HTML in an isolated browser profile. The installed Windows command also rejected an invalid port.
- Ubuntu under WSL, Node.js 24.24.0. The four-day package's installed command started from an unrelated directory at the default loopback address, served the editor, Worker and original two lesson routes, and reported an occupied port. The Worker response included its restrictive content security policy. Browser behavior on Linux and macOS compatibility are still unverified.

## Changelog

- 2026-12-10. Created the separate release candidate, added the npm executable and package allowlist, and selected a distinct loopback origin for public builds.
- 2026-12-10. Recorded the owner's curriculum provenance confirmation and added the two lesson JSON files to the release workspace.
- 2026-12-10. Imported the existing Day 3 and Day 4 lessons, their walkthroughs and the associated progress and compatibility tests.
- 2026-12-11. Added opt-in OpenAI review for the editor draft or latest submission. All 29 Node tests passed. The 17-file npm tarball installed into a temporary prefix and passed the Windows Edge smoke test, including v3 migration, provider selection, and draft and submission review using mocked AI responses. The production dependency audit reported zero known npm advisories at the time of verification. A live OpenAI request has not been verified.
- 2026-12-11. Added the MIT license and set the package license identifier to `MIT`.
- 2026-12-11. Prepared 0.1.1 with a shorter package README and moved optional code review setup into these notes.
