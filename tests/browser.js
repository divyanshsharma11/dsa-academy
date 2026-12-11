import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { createInterface } from 'node:readline';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';

const edge = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const executablePath = process.env.DSA_ACADEMY_BROWSER ?? (existsSync(edge) ? edge : undefined);
const browser = await chromium.launch(executablePath ? { executablePath } : { channel: 'msedge' });
let server;
try {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    serviceWorkers: 'block',
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => {
    if (message.type() === 'error' && /Content Security Policy/i.test(message.text())) errors.push(message.text());
  });
  page.on('dialog', dialog => dialog.accept());
  let legacyBackup;
  const reference = process.env.DSA_ACADEMY_REFERENCE;
  if (reference) {
    await page.goto(pathToFileURL(reference).href);
    await page.locator('#code0').fill('function sumArray(nums) { let sum = 0; for (const n of nums) sum += n; return sum; }');
    await page.locator('[data-run="0"]').click();
    await page.waitForFunction(() => document.querySelector('#result0').textContent.includes('5/5'));
    const download = page.waitForEvent('download');
    await page.locator('#export').click();
    legacyBackup = await readFile(await (await download).path());
    assert.equal(JSON.parse(legacyBackup).days[0].code[0].passed, true);
    console.log('Reference: sample run and v3 export passed.');
  }

  server = spawn(process.execPath, [process.argv[2] ?? 'server.js'], {
    env: { ...process.env, DSA_ACADEMY_PORT: '0', OPENAI_API_KEY: '' },
  });
  const url = await new Promise((resolve, reject) => {
    const lines = createInterface({ input: server.stdout });
    const timer = setTimeout(() => reject(new Error('Server startup timed out')), 10000);
    lines.on('line', line => {
      if (line.startsWith('DSA Academy: ')) { clearTimeout(timer); resolve(line.slice(13)); }
    });
    server.on('exit', code => { clearTimeout(timer); reject(new Error('Server exited: ' + code)); });
    server.stderr.on('data', buffer => process.stderr.write(buffer));
  });
  const externalRequests = [];
  await context.route(/^https?:\/\//, route => {
    const requestedUrl = new URL(route.request().url());
    if (requestedUrl.origin === url) return route.continue();
    externalRequests.push(requestedUrl.origin);
    return route.abort();
  });
  await page.goto(url);
  await page.getByRole('heading', { name: 'Sum of array elements' }).waitFor();
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390);
  await page.setViewportSize({ width: 1280, height: 900 });
  const editor = page.getByRole('textbox', { name: 'JavaScript solution' });
  const width = (await editor.boundingBox()).width;
  assert.ok(width > 850, 'Editor should span the lesson panel on desktop');
  await page.setViewportSize({ width: 390, height: 844 });
  const showBackup = () => page.locator('.backup-menu:not([open]) summary').click();
  const waitForSolved = () => page.waitForFunction(() =>
    document.querySelector('#problem-status')?.textContent === 'Solved');
  await page.getByRole('combobox', { name: 'Exercise' }).selectOption('2');
  assert.equal(await page.locator('.example code').first().textContent(), 'countOccurrences([2, 1, 2, 2], 2)');
  await page.getByText('Walk through the example', { exact: true }).click();
  const walkthrough = page.locator('#walkthrough');
  await walkthrough.getByRole('button', { name: 'Next step' }).click();
  assert.equal(await walkthrough.locator('[aria-current="step"] code').textContent(), '2');
  assert.equal(await walkthrough.locator('.trace-value').textContent(), 'Matches: 1');
  await walkthrough.getByRole('slider').press('End');
  assert.equal(await walkthrough.locator('.trace-value').textContent(), 'Return: 3');
  await walkthrough.getByRole('button', { name: 'Play walkthrough' }).click();
  await page.waitForFunction(() => document.querySelector('.trace-count')?.textContent.startsWith('Step 2 '));
  await walkthrough.getByRole('button', { name: 'Pause walkthrough' }).click();
  assert.equal(await walkthrough.getByRole('button', { name: 'Play walkthrough' }).count(), 1);

  await page.getByRole('button', { name: 'Previous exercise' }).click();
  await page.getByRole('heading', { name: 'Find the largest element' }).waitFor();
  await page.getByRole('combobox', { name: 'Exercise' }).selectOption('0');
  if (legacyBackup) {
    await showBackup();
    await page.locator('#backup').setInputFiles({ name: 'v3.json', mimeType: 'application/json', buffer: legacyBackup });
    await waitForSolved();
    await page.getByRole('button', { name: 'Reset progress' }).click();
  }

  await editor.fill(Array.from({ length: 60 }, (_, i) => '// Line ' + (i + 1)).join('\n'));
  await page.waitForFunction(() => {
    const scroller = document.querySelector('#code .cm-scroller');
    return scroller.clientHeight > window.innerHeight && scroller.scrollHeight <= scroller.clientHeight + 1;
  });
  await page.getByRole('button', { name: 'Reset editor' }).click();

  await page.getByRole('button', { name: 'Run sample' }).click();
  await page.waitForFunction(() => document.querySelector('.output').textContent.includes('0/1'));
  await editor.fill('function sumArray(nums) { while (true) {} }');
  await page.getByRole('button', { name: 'Run sample' }).click();
  await page.waitForFunction(() => /time limit/i.test(document.querySelector('.output').textContent));
  await editor.fill('function sumArray(nums) { let sum = 0; for (const n of nums) sum += n; return sum; }');
  await page.getByRole('button', { name: 'Run sample' }).click();
  await page.waitForFunction(() => document.querySelector('.output').textContent.includes('1/1'));
  const passingCode = await editor.innerText();
  await editor.fill('');
  await page.keyboard.insertText('function sumArray(nums) {');
  await editor.press('Enter');
  await page.keyboard.insertText('if (nums.length) {');
  await editor.press('Enter');
  await page.keyboard.insertText('return 12;');
  assert.equal(await editor.locator('.cm-line').nth(1).textContent(), '  if (nums.length) {');
  assert.equal(await editor.locator('.cm-line').nth(2).textContent(), '    return 12;');
  await editor.press('Escape');
  await editor.press('Tab');
  assert.equal(await page.getByRole('button', { name: 'Run sample' }).evaluate(button => button === document.activeElement), true);
  await page.getByRole('button', { name: 'Reset editor' }).click();
  assert.match(await editor.innerText(), /Write your solution here/);
  await editor.press('Control+a');
  await page.keyboard.insertText(passingCode);
  assert.equal(await page.locator('#problem-status').textContent(), 'Unsolved');
  await page.locator('#hints summary').click();
  await page.getByRole('button', { name: 'Reveal next hint' }).click();
  await page.locator('#solution summary').click();
  assert.equal(await page.locator('#problem-status').textContent(), 'Unsolved');
  const history = page.locator('#submission-history');
  await history.locator(':scope > summary').click();
  assert.match(await history.textContent(), /Submission history \(0 recent\)/);
  await page.getByRole('button', { name: 'Submit solution' }).click();
  await waitForSolved();
  assert.equal(await history.getAttribute('open'), '');
  assert.match(await history.textContent(), /Submission history \(1 recent\)/);
  await history.locator('details summary').click();
  assert.equal((await history.locator('details pre').last().textContent()).trimEnd(), passingCode);
  assert.match(await page.locator('.output').textContent(), /sumArray\(\[\]\)/);
  await page.getByLabel('Notes').fill('Review negative values.');
  await page.getByLabel('Bookmark').check();
  await page.getByLabel('Flag for revision').check();

  await page.getByRole('button', { name: 'Learn', exact: true }).click();
  await page.getByRole('button', { name: 'Next step' }).click();
  await page.getByRole('button', { name: 'Next step' }).click();
  assert.match(await page.locator('#trace').textContent(), /Return 2/);
  await page.getByRole('button', { name: 'Quiz', exact: true }).click();
  for (const [index, value] of [0, 1, 2, 0, 1].entries()) {
    await page.locator(`input[name="q${index}"][value="${value}"]`).check();
  }
  await page.getByRole('button', { name: 'Submit quiz' }).click();
  assert.match(await page.locator('#view').textContent(), /Latest: 5\/5/);
  await page.getByRole('button', { name: 'Review', exact: true }).click();
  assert.match(await page.locator('#view').textContent(), /Bookmarked, Revise/);
  await page.getByRole('button', { name: 'Sum of array elements', exact: true }).click();
  assert.equal(await page.getByLabel('Notes').inputValue(), 'Review negative values.');
  await page.getByRole('button', { name: 'Review', exact: true }).click();

  await page.getByRole('button', { name: 'Go to next day' }).click();
  await page.getByRole('heading', { name: 'Running sum' }).waitFor();
  await page.reload();
  await waitForSolved();
  assert.match(await history.textContent(), /Submission history \(1 recent\)/);
  assert.equal(await page.getByLabel('Notes').inputValue(), 'Review negative values.');
  assert.equal((await editor.innerText()).trimEnd(), passingCode);

  await showBackup();
  const exported = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export backup' }).click();
  const backup = await readFile(await (await exported).path());
  await page.getByRole('button', { name: 'Reset progress' }).click();
  await page.locator('#backup').setInputFiles({ name: 'restored.json', mimeType: 'application/json', buffer: backup });
  await waitForSolved();
  assert.equal(await page.getByLabel('Notes').inputValue(), 'Review negative values.');
  assert.equal((await editor.innerText()).trimEnd(), passingCode);
  const aiPanel = page.locator('#ai-review');
  const provider = aiPanel.getByRole('combobox', { name: 'AI provider' });
  const requestReview = aiPanel.getByRole('button', { name: 'Request review' });
  const aiOpen = page.getByRole('button', { name: 'AI review', exact: true });
  const aiLatest = page.getByRole('button', { name: 'Review latest submission', exact: true });
  await aiOpen.click();
  assert.equal(await provider.inputValue(), 'off');
  assert.ok(await requestReview.isDisabled());
  await provider.selectOption('openai');
  await aiPanel.getByText(/Set OPENAI_API_KEY/).waitFor();
  assert.ok(await requestReview.isDisabled());
  await aiPanel.getByRole('button', { name: 'Close AI review' }).click();
  assert.ok(await aiPanel.isHidden());
  assert.ok(await aiOpen.evaluate(button => button === document.activeElement));

  const reviewRequests = [];
  await page.route('**/api/ai-review', async route => {
    if (route.request().method() === 'GET') return route.fulfill({ json: { enabled: true } });
    reviewRequests.push(route.request().postDataJSON());
    await route.fulfill({
      json: { text: 'Approach: <b>Plain text feedback</b>\n\n## Complexity\nLinear time.', incomplete: false },
    });
  });
  await page.reload();
  await waitForSolved();
  await editor.fill('function sumArray(nums) { return 0; }');
  await aiLatest.click();
  assert.equal(await provider.inputValue(), 'off');
  assert.ok(await aiPanel.getByRole('radio', { name: /^Latest submission/ }).isChecked());
  await provider.selectOption('openai');
  assert.equal(reviewRequests.length, 0);
  await requestReview.click();
  await aiPanel.getByText('<b>Plain text feedback</b>', { exact: true }).waitFor();
  assert.equal(await aiPanel.getByRole('heading', { name: 'Complexity' }).count(), 1);
  assert.deepEqual({ ...reviewRequests[0], code: reviewRequests[0].code.trimEnd() }, {
    provider: 'openai', exerciseId: 'sumArray', code: passingCode,
  });
  await aiPanel.getByRole('button', { name: 'Close AI review' }).click();
  assert.ok(await aiLatest.evaluate(button => button === document.activeElement));
  await aiOpen.click();
  assert.ok(await aiPanel.getByRole('radio', { name: /^Editor draft/ }).isChecked());
  await requestReview.click();
  await page.waitForFunction(() => document.querySelector('#ai-status').textContent.startsWith('Feedback on your draft'));
  assert.equal(reviewRequests[1].code.trimEnd(), 'function sumArray(nums) { return 0; }');
  await provider.selectOption('off');
  assert.ok(await requestReview.isDisabled());
  assert.equal(reviewRequests.length, 2);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390);
  await page.getByRole('button', { name: /^Day 3/ }).click();
  await page.getByRole('heading', { name: 'Sum values at even indices' }).waitFor();
  await page.getByRole('button', { name: 'Run sample' }).click();
  await page.waitForFunction(() => document.querySelector('.output').textContent.includes('0/1'));
  await page.getByRole('button', { name: /^Day 4/ }).click();
  await page.getByRole('heading', { name: 'Count vowels' }).waitFor();
  await page.getByText('Walk through the example', { exact: true }).click();
  await page.locator('#walkthrough').getByRole('slider').press('End');
  assert.equal(await page.locator('.trace-value').textContent(), 'Return: 3');
  await page.getByRole('button', { name: 'Quiz', exact: true }).click();
  assert.equal(await page.locator('#view fieldset').count(), 5);
  await page.getByRole('button', { name: /^Day 1/ }).click();
  await waitForSolved();
  assert.equal(await page.getByLabel('Notes').inputValue(), 'Review negative values.');

  // A server without the extension header still supports the first two days.
  await page.route('**/curriculum/day-02.json', async route => {
    const response = await route.fetch();
    const headers = response.headers();
    delete headers['x-academy-extended-curriculum'];
    await route.fulfill({ response, headers });
  });
  await page.reload();
  await waitForSolved();
  assert.equal(await page.locator('#days button').count(), 2);
  assert.equal(await page.getByLabel('Notes').inputValue(), 'Review negative values.');
  assert.deepEqual(errors, []);
  assert.deepEqual(externalRequests, []);
  if (process.env.DSA_ACADEMY_SCREENSHOT) {
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.screenshot({ path: process.env.DSA_ACADEMY_SCREENSHOT });
  }
  console.log('Edge browser smoke test passed at a 390 px viewport.');
} finally {
  server?.kill();
  await browser.close();
}
