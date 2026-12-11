import { createEditor } from '/editor.js';
import { MAX_IMPORT, dayState, fresh, importProgress, loadProgress, metrics, problem, recordAttempt, saveProgress } from './progress.js';
import { runTests } from './runner.js';
import { mountTrace } from './trace.js';

const $ = selector => document.querySelector(selector);
const esc = value => String(value).replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[char]);
const valueText = value => Array.isArray(value) ? '[' + value.map(valueText).join(', ') + ']' : JSON.stringify(value);
const callText = (fn, args) => fn + '(' + args.map(valueText).join(', ') + ')';
const storage = () => localStorage;
async function loadDay(number) {
  const response = await fetch(`/curriculum/day-${number}.json`);
  if (!response.ok) throw new Error('Could not load curriculum.');
  return { day: { ...await response.json(), quizPass: 4 }, response };
}

let curriculumNotice = '';
const days = await Promise.all(['01', '02'].map(loadDay)).then(async base => {
  const available = base.map(({ day }) => day);
  // A running server from the earlier release can still serve the first two days.
  if (base[1].response.headers.get('X-Academy-Extended-Curriculum') === 'days-03-04') {
    try {
      const added = await Promise.all(['03', '04'].map(loadDay));
      available.push(...added.map(({ day }) => day));
    } catch {
      curriculumNotice = ' Days 3 and 4 could not load. Reload to try again.';
    }
  }
  return available;
}).catch(() => {
  $('#storage').textContent = 'Could not load the curriculum. Restart the local server and reload.';
});
if (days) start();

function start() {
  const loaded = loadProgress(storage);
  let state = loaded.state;
  let writable = loaded.readable;
  let currentDay = 0;
  let currentProblem = 0;
  let section = 'Coding lab';
  let step = 0;
  let editor;
  let editingItem;
  let stopTrace;
  let stopReview;
  const pending = new Map();

  function save() {
    const saved = writable && saveProgress(storage, state);
    $('#storage').dataset.error = String(!saved);
    $('#storage').textContent = saved ? 'Progress saved in this browser.' + curriculumNotice :
      'Browser progress could not be saved. Export a backup before closing.';
  }

  function dashboard() {
    const score = metrics(state, days);
    const topics = [...new Set(days.map(day => day.topic))];
    const cards = topics.map(topic => {
      const group = metrics(state, days.filter(day => day.topic === topic));
      return `<div class="card"><small>${esc(topic)}</small><strong>${group.solved} / ${group.problems} solved</strong>${group.attempted} attempted</div>`;
    });
    const bestQuiz = days.reduce((sum, day) => sum + Math.min(day.quiz.length, state.days[day.id]?.best ?? 0), 0);
    const quizTotal = days.reduce((sum, day) => sum + day.quiz.length, 0);
    $('#dashboard').innerHTML = `<div class="progress-total"><span>Overall progress</span>
      <strong>${Math.round(score.earned / score.total * 100)}%</strong></div>
      <progress aria-label="Overall progress" value="${score.earned}" max="${score.total}"></progress>
      <div class="progress-caption">${score.earned} of ${score.total} milestones</div>${cards.join('')}
      <dl class="progress-stats"><div><dt>Days completed</dt><dd>${score.completed} / ${days.length}</dd></div>
      <div><dt>Best quiz total</dt><dd>${bestQuiz} / ${quizTotal}</dd></div></dl>`;
    const buttons = $('#days').querySelectorAll('button');
    days.forEach((day, index) => {
      const progress = score.days[day.id];
      buttons[index].innerHTML = `<span class="day-name">Day ${index + 1}</span>
        <span class="day-topic">${esc(day.title.split('\u00b7').at(-1).trim())}</span>
        <small>${progress.earned === progress.total ? 'Complete' : progress.solved + ' of ' + day.exercises.length + ' solved'}</small>`;
      buttons[index].setAttribute('aria-current', index === currentDay);
    });
    const daily = $('#daily');
    if (daily) {
      const { earned, total } = score.days[days[currentDay].id];
      daily.value = earned;
      daily.max = total;
    }
  }

  function render(focus) {
    stopTrace?.();
    stopReview?.();
    stopReview = undefined;
    stopTrace = undefined;
    const day = days[currentDay];
    const saved = dayState(state, day.id);
    const tabs = ['Coding lab', 'Learn', 'Quiz', 'Review'];
    $('#lesson').innerHTML = `<h2>Day ${currentDay + 1} / ${esc(day.title)}</h2>
      <p class="day-goal">${esc(day.goal)}</p><progress id="daily" aria-label="Daily progress"></progress>
      <nav class="tabs" aria-label="Lesson sections">${tabs.map(tab =>
        `<button data-tab="${tab}" aria-current="${tab === section}">${tab}</button>`).join('')}</nav><div id="view"></div>`;
    document.querySelectorAll('[data-tab]').forEach(button => {
      button.onclick = () => { section = button.dataset.tab; render('[aria-current="true"][data-tab]'); };
    });
    if (section === 'Coding lab') lab(day, saved);
    else {
      editor?.destroy();
      editor = editingItem = undefined;
    }
    if (section === 'Learn') learn(day, saved);
    if (section === 'Quiz') quiz(day, saved);
    if (section === 'Review') review(day);
    dashboard();
    if (focus) $(focus)?.focus();
  }

  const links = items => items.map(([label, url, note]) =>
    `<p><a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(label)}</a><br><small>${esc(note)}</small></p>`).join('');

  function lab(day, saved) {
    const exercise = day.exercises[currentProblem];
    const item = problem(state, exercise.id);
    const [args, expected] = exercise.samples[0];
    const isPending = pending.has(exercise.id);
    $('#view').innerHTML = `<div class="lab"><label class="field-label" for="problem-picker">Exercise</label>
      <div class="problem-navigation">
        <select id="problem-picker">${day.exercises.map((entry, index) =>
          `<option value="${index}" ${index === currentProblem ? 'selected' : ''}>${index + 1}. ${esc(entry.name)}${state.problems[entry.id]?.solved ? ' (solved)' : ''}</option>`).join('')}</select>
        <div class="actions exercise-actions"><button id="prev-problem" aria-label="Previous exercise" ${currentProblem === 0 ? 'disabled' : ''}>Previous</button>
        <button id="next-problem" aria-label="Next exercise" ${currentProblem === day.exercises.length - 1 ? 'disabled' : ''}>Next</button></div>
      </div>
      <div class="problem-heading"><h3>${esc(exercise.name)}</h3><span id="problem-status" class="badge" data-solved="${item.solved}">${item.solved ? 'Solved' : 'Unsolved'}</span></div>
      <div class="problem-brief">
        <div><p class="prompt">${esc(exercise.prompt)}</p>
        <dl class="problem-contract"><div><dt>Input</dt><dd>${esc(exercise.input)}</dd></div>
        <div><dt>Return</dt><dd>${esc(exercise.output)}</dd></div>
        <div><dt>Constraints</dt><dd>${esc(exercise.constraints)}</dd></div></dl></div>
        <article class="example"><h4>Example call</h4>
        <pre><code>${esc(callText(exercise.fn, args))}</code></pre>
        <h4>Expected return</h4><pre><code>${esc(valueText(expected))}</code></pre>
        <p>${esc(exercise.exampleExplanation)}</p></article>
      </div>
      <details id="walkthrough" class="trace"></details>
      <section class="editor-panel" aria-labelledby="code-label">
        <div class="editor-heading"><h4 id="code-label">JavaScript solution</h4>
          <div class="actions"><button type="button" id="ai-open" class="ai-entry" aria-controls="ai-review" aria-expanded="false">AI review</button>
          <button id="starter">Reset editor</button></div>
        </div>
        <div id="code"></div>
        <div class="editor-footer">
          <p id="code-help"><small>Tab indents. Shift+Tab outdents. Esc then Tab leaves the editor.</small></p>
          <div class="actions">
            <button id="run" ${isPending ? 'disabled' : ''}>Run sample</button>
            <button class="primary" id="submit" ${isPending ? 'disabled' : ''}>Submit solution</button>
          </div>
        </div>
      </section>
      <section class="results" aria-labelledby="results-title">
        <div class="result-heading"><div><h4 id="results-title">Test results</h4><small id="attempts">${attemptText(item)}</small></div>
          <button type="button" id="ai-review-latest" aria-controls="ai-review" aria-expanded="false" ${item.history.length ? '' : 'hidden'}>Review latest submission</button>
        </div>
        <pre role="status" class="output">${esc(isPending ? 'Running tests...' : item.result || 'Run the sample to check your code.')}</pre>
      </section>
      <section id="ai-review" class="ai-review" aria-labelledby="ai-title" hidden>
        <div class="ai-heading">
          <div><h4 id="ai-title" tabindex="-1">AI code review</h4><p>Get feedback on your approach, edge cases, and complexity.</p></div>
          <button type="button" id="ai-close" aria-label="Close AI review">Close</button>
        </div>
        <label for="ai-provider">AI provider</label>
        <select id="ai-provider">
          <option value="off">Off</option>
          <option value="openai">OpenAI</option>
        </select>
        <fieldset id="ai-sources">
          <legend>Which code should I review?</legend>
          <div class="ai-choices">
            <label><input type="radio" name="ai-source" value="draft" checked>
              <span><strong>Editor draft</strong><small>Use the code currently in your editor.</small></span></label>
            <label><input type="radio" name="ai-source" value="latest" ${item.history.length ? '' : 'disabled'}>
              <span><strong>Latest submission</strong><small id="ai-latest-label">${item.history.length ? 'Use the last code you submitted.' : 'Available after you submit a solution.'}</small></span></label>
          </div>
        </fieldset>
        <div class="ai-request-row">
          <button type="button" id="ai-request" class="primary" aria-describedby="ai-disclosure" disabled>Request review</button>
          <small id="ai-disclosure">Request review sends the selected code and exercise requirements to OpenAI. API charges may apply.</small>
        </div>
        <p id="ai-status" role="status"></p>
        <section id="ai-feedback" aria-label="Review feedback" hidden></section>
      </section>
      <section class="study-tools" aria-label="Study tools">
      <details id="hints"><summary>Hints (${Math.min(item.hints, exercise.hints.length)}/${exercise.hints.length})</summary>
      <ol>${exercise.hints.slice(0, item.hints).map(hint => `<li>${esc(hint)}</li>`).join('')}</ol>
      ${item.hints < exercise.hints.length ? '<button id="hint">Reveal next hint</button>' : ''}</details>
      <details id="solution"><summary>Reference solution and complexity</summary>
      <pre>${esc(exercise.solution)}</pre><p>${esc(exercise.analysis)} Passing tests checks behavior on selected inputs. Review complexity separately.</p></details>
      <label class="option"><input id="bookmark" type="checkbox" ${item.bookmark ? 'checked' : ''}> Bookmark</label>
      <label class="option"><input id="revision" type="checkbox" ${item.revision ? 'checked' : ''}> Flag for revision</label>
      <label for="notes">Notes</label><textarea id="notes" maxlength="8000"></textarea>
      <details id="submission-history">${historyContent(item.history)}</details>
      <details><summary>Related practice</summary>${links(exercise.practice)}</details>
      </section></div>
      <details><summary>Optional external practice for this day</summary>${day.external.map((link, index) =>
        `${links([link])}<label><input type="checkbox" data-external="${index}" ${saved.external[index] ? 'checked' : ''}> Completed externally</label>`).join('')}</details>`;
    stopTrace = mountTrace($('#walkthrough'), exercise);
    if (editor && editingItem === item) {
      $('#code').append(editor.dom);
    } else {
      editor?.destroy();
      editingItem = item;
      editor = createEditor($('#code'), item.draft ?? exercise.starter, draft => {
        item.draft = draft;
        save();
      });
    }
    stopReview = mountAiReview(exercise, item);
    $('#notes').value = item.notes;
    $('#notes').oninput = event => { item.notes = event.target.value; save(); };
    for (const field of ['bookmark', 'revision']) {
      $('#' + field).onchange = event => { item[field] = event.target.checked; save(); };
    }
    function selectProblem(index) {
      currentProblem = index;
      render('#problem-picker');
    }
    $('#problem-picker').onchange = event => selectProblem(Number(event.target.value));
    $('#prev-problem').onclick = () => selectProblem(currentProblem - 1);
    $('#next-problem').onclick = () => selectProblem(currentProblem + 1);
    document.querySelectorAll('[data-external]').forEach(box => {
      box.onchange = () => { saved.external[Number(box.dataset.external)] = box.checked; save(); };
    });
    $('#starter').onclick = () => {
      editor.dispatch({
        changes: { from: 0, to: editor.state.doc.length, insert: exercise.starter },
        selection: { anchor: 0 },
      });
      editor.focus();
    };
    if ($('#hint')) $('#hint').onclick = () => {
      item.hints++; save(); render(); $('#hints').open = true;
      ($('#hint') ?? $('#hints summary')).focus();
    };
    $('#solution').ontoggle = event => {
      if (event.target.open && !item.revealed) { item.revealed = true; save(); }
    };
    $('#run').onclick = () => assess(exercise, item, 'run');
    $('#submit').onclick = () => assess(exercise, item, 'submit');
  }

  function renderAiFeedback(container, text) {
    const sections = [];
    const heading = /^(?:#{1,6}\s*)?(?:\*\*)?(Approach|Correctness and edge cases|Complexity|Next step)(?:\*\*)?(?:\s*:\s*(?:\*\*)?(.*)|\s*)$/i;
    for (const line of text.split('\n')) {
      const match = line.trim().match(heading);
      if (match) sections.push({ title: match[1], lines: match[2] ? [match[2]] : [] });
      else {
        if (!sections.length) sections.push({ lines: [] });
        sections.at(-1).lines.push(line);
      }
    }
    container.replaceChildren(...sections.filter(section => section.lines.join('').trim()).map(section => {
      const card = document.createElement('article');
      if (section.title) {
        const title = document.createElement('h5');
        title.textContent = section.title;
        card.append(title);
      }
      const body = document.createElement('p');
      body.textContent = section.lines.join('\n').trim();
      card.append(body);
      return card;
    }));
  }

  let reviewProvider = 'off';

  function mountAiReview(exercise, item) {
    const panel = $('#ai-review');
    const button = $('#ai-request');
    const provider = $('#ai-provider');
    const sources = $('#ai-sources');
    const status = $('#ai-status');
    const feedback = $('#ai-feedback');
    const editorOpen = $('#ai-open');
    const latestOpen = $('#ai-review-latest');
    const controller = new AbortController();
    let opener;
    provider.value = reviewProvider;

    function open(trigger, source) {
      opener = trigger;
      if (!sources.disabled) sources.querySelector(`[value="${source}"]`).checked = true;
      panel.hidden = false;
      editorOpen.setAttribute('aria-expanded', 'true');
      latestOpen.setAttribute('aria-expanded', 'true');
      $('#ai-title').focus({ preventScroll: true });
      panel.scrollIntoView({ block: 'start' });
      if (!provider.disabled) void checkProvider();
    }

    async function checkProvider() {
      button.disabled = true;
      if (provider.value === 'off') {
        status.textContent = 'AI review is off.';
        return;
      }
      provider.disabled = true;
      status.textContent = 'Checking AI availability...';
      try {
        const response = await fetch('/api/ai-review', { signal: controller.signal });
        if (!response.ok) throw new Error();
        const { enabled } = await response.json();
        button.disabled = !enabled;
        status.textContent = enabled ? '' : 'OpenAI is unavailable. Set OPENAI_API_KEY on the server and restart it.';
      } catch {
        if (!controller.signal.aborted) status.textContent = 'AI review is unavailable. Restart the Academy server and try again.';
      } finally {
        provider.disabled = false;
      }
    }

    provider.onchange = () => {
      reviewProvider = provider.value;
      feedback.hidden = true;
      void checkProvider();
    };
    editorOpen.onclick = () => open(editorOpen, 'draft');
    latestOpen.onclick = () => open(latestOpen, 'latest');
    $('#ai-close').onclick = () => {
      panel.hidden = true;
      editorOpen.setAttribute('aria-expanded', 'false');
      latestOpen.setAttribute('aria-expanded', 'false');
      opener?.focus();
    };

    button.onclick = async () => {
      const latest = sources.querySelector('input:checked').value === 'latest';
      const code = latest ? item.history[0]?.code : editor.state.doc.toString();
      if (!code?.trim() || code.length > 6000) {
        status.textContent = 'Choose a nonempty solution of up to 6,000 characters.';
        return;
      }
      button.disabled = sources.disabled = provider.disabled = true;
      button.textContent = 'Reviewing...';
      feedback.hidden = true;
      status.textContent = 'Review in progress.';
      try {
        const response = await fetch('/api/ai-review', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ provider: provider.value, exerciseId: exercise.id, code }),
          signal: controller.signal,
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error ?? 'AI review is unavailable.');
        renderAiFeedback(feedback, result.text);
        feedback.hidden = false;
        status.textContent = (latest ? 'Feedback on the submission you selected.' : 'Feedback on your draft when you clicked Request review.') +
          (result.incomplete ? ' The response reached its output limit.' : '');
      } catch (error) {
        if (!controller.signal.aborted) status.textContent = error.message;
      } finally {
        button.textContent = 'Request review';
        button.disabled = sources.disabled = provider.disabled = false;
      }
    };
    return () => controller.abort();
  }

  function historyContent(history) {
    const entries = history.map(entry => `<details>
      <summary>${esc(new Date(entry.at).toLocaleString())} / ${entry.passed ? 'Passed' : 'Failed'}</summary>
      <pre>${esc(entry.result)}</pre><pre>${esc(entry.code)}</pre></details>`).join('');
    return `<summary>Submission history (${history.length} recent)</summary>${entries || '<p>No submissions yet. Use Submit solution to record an attempt.</p>'}`;
  }

  function attemptText(item) {
    return `${item.runs} sample ${item.runs === 1 ? 'run' : 'runs'} / ${item.submits} ${item.submits === 1 ? 'submission' : 'submissions'}${item.legacy ? ' / ' + item.legacy + ' legacy runs' : ''}`;
  }

  function report(result, exercise, mode) {
    if (result.error) return result.error;
    const passed = result.rows.filter(row => row.pass).length;
    const title = mode === 'run' ? 'Sample run' : 'Submission';
    return `${title} | ${passed}/${result.rows.length} cases passed

` + result.rows.map((row, index) =>
      `${index + 1}. ${row.pass ? 'PASS' : 'FAIL'}  ${callText(exercise.fn, row.args)}
   Expected: ${valueText(row.expected)}   Returned: ${row.actual ?? '(no return)'}${row.detail ? '\n   ' + row.detail : ''}`).join('\n\n');
  }

  async function assess(exercise, item, mode) {
    if (pending.has(exercise.id)) return;
    const code = editor.state.doc.toString();
    const originatingState = state;
    const request = runTests(code, exercise, mode);
    pending.set(exercise.id, request);
    $('#run').disabled = $('#submit').disabled = true;
    $('.output').textContent = 'Running tests...';
    const result = await request;
    if (pending.get(exercise.id) !== request) return;
    pending.delete(exercise.id);
    if (state !== originatingState) return;
    recordAttempt(item, mode, code, report(result, exercise, mode), !!result.rows?.every(row => row.pass));
    save();
    if (section === 'Coding lab' && days[currentDay].exercises[currentProblem].id === exercise.id) {
      $('#run').disabled = $('#submit').disabled = false;
      $('.output').textContent = item.result;
      $('#attempts').textContent = attemptText(item);
      if (mode === 'submit') {
        $('#submission-history').innerHTML = historyContent(item.history);
        $('#ai-sources [value="latest"]').disabled = false;
        $('#ai-latest-label').textContent = 'Use the last code you submitted.';
        $('#ai-review-latest').hidden = false;
      }
      $('#problem-status').textContent = item.solved ? 'Solved' : 'Unsolved';
      $('#problem-status').dataset.solved = item.solved;
      $('#problem-picker').selectedOptions[0].textContent =
        `${currentProblem + 1}. ${exercise.name}${item.solved ? ' (solved)' : ''}`;
    }
    dashboard();
  }

  function learn(day, saved) {
    $('#view').innerHTML = day.lessons.map((lesson, index) =>
      `<article><h3>${esc(lesson.name)}</h3><p>${esc(lesson.body)}</p><pre>${esc(lesson.code)}</pre>
      <p>${esc(lesson.task)}</p><label><input type="checkbox" data-lesson="${index}" ${saved.lessons[index] ? 'checked' : ''}> Reviewed</label></article>`).join('')
      + (currentDay === 0 ? '<article><h3>Trace a linear search</h3><p id="trace" aria-live="polite"></p><div class="actions"><button id="prev">Previous</button><button id="next">Next step</button><button id="restart">Restart</button></div></article>' : '')
      + '<h3>Optional resources</h3>' + links(day.resources);
    document.querySelectorAll('[data-lesson]').forEach(box => {
      box.onchange = () => { saved.lessons[Number(box.dataset.lesson)] = box.checked; save(); };
    });
    if ($('#trace')) {
      const draw = () => {
        const values = [8, 3, 6, 2];
        $('#trace').textContent = `[${values.join(', ')}] / Index ${step}: ${values[step]} ${step === 2 ? 'matches 6. Return 2.' : 'does not match 6.'}`;
        $('#prev').disabled = step === 0;
        $('#next').disabled = step === 2;
      };
      $('#prev').onclick = () => { step--; draw(); };
      $('#next').onclick = () => { step++; draw(); };
      $('#restart').onclick = () => { step = 0; draw(); };
      draw();
    }
  }

  function quiz(day, saved) {
    const latest = saved.last.length === day.quiz.length;
    const grade = answers => day.quiz.filter((q, i) => answers[i] === q[2]).length;
    $('#view').innerHTML = `<h3>Daily quiz</h3><p>Pass with ${day.quizPass}/${day.quiz.length}. Best: ${Math.min(saved.best, day.quiz.length)}/${day.quiz.length}.
      Attempts: ${saved.attempts}.${latest ? ' Latest: ' + grade(saved.last) + '/' + day.quiz.length + '.' : ''}</p>`
      + day.quiz.map(([question, options, answer, explanation], index) =>
        `<fieldset><legend>${esc(question)}</legend>${options.map((option, choice) =>
          `<label class="option"><input type="radio" name="q${index}" data-question="${index}" value="${choice}" ${saved.answers[index] === choice ? 'checked' : ''}> ${esc(option)}</label>`).join('')}
          ${latest ? `<p>${saved.last[index] === answer ? 'Correct' : 'Review'}. ${esc(explanation)}</p>` : ''}</fieldset>`).join('')
      + '<div class="actions"><button id="quiz-submit" class="primary">Submit quiz</button><button id="quiz-retry">Start fresh attempt</button></div><p id="quiz-message" role="status"></p>';
    document.querySelectorAll('[data-question]').forEach(input => {
      input.onchange = () => { saved.answers[Number(input.dataset.question)] = Number(input.value); save(); };
    });
    $('#quiz-submit').onclick = () => {
      if (day.quiz.some((q, index) => !Number.isInteger(saved.answers[index]) || saved.answers[index] >= q[1].length)) {
        $('#quiz-message').textContent = 'Answer every question before submitting.';
        return;
      }
      saved.last = saved.answers.slice(0, day.quiz.length);
      saved.best = Math.max(saved.best, grade(saved.last)); saved.attempts++;
      save(); render('#quiz-submit');
    };
    $('#quiz-retry').onclick = () => { saved.answers = []; save(); render('#quiz-retry'); };
  }

  function review(day) {
    const saved = dayState(state, day.id);
    const misses = saved.last.length ? day.quiz.filter((q, index) => saved.last[index] !== q[2]) : [];
    $('#view').innerHTML = `<h3>Daily review</h3><p>Best quiz: ${Math.min(saved.best, day.quiz.length)}/${day.quiz.length}. Complete the day by passing the quiz and solving all five exercises.</p>
      <ul>${day.exercises.map((exercise, index) => {
        const item = problem(state, exercise.id);
        const flags = [item.solved ? 'Solved' : 'Open', item.bookmark && 'Bookmarked', item.revision && 'Revise',
          item.history[0]?.passed === false && 'Latest submission failed',
          item.hints && `${Math.min(item.hints, exercise.hints.length)} hints revealed`, item.revealed && 'Solution viewed'];
        return `<li><button class="review-exercise" data-review-exercise="${index}">${esc(exercise.name)}</button> <span>${flags.filter(Boolean).join(', ')}</span></li>`;
      }).join('')}</ul><h3>Quiz topics to revisit</h3>
      ${misses.length ? '<ul>' + misses.map(q => `<li>${esc(q[0])} ${esc(q[3])}</li>`).join('') + '</ul>' :
        `<p>${saved.last.length ? 'All answers correct on the latest quiz.' : 'Submit the quiz to identify topics to revisit.'}</p>`}
      <button id="continue">${currentDay + 1 < days.length ? 'Go to next day' : 'Export progress for review'}</button>`;
    document.querySelectorAll('[data-review-exercise]').forEach(button => {
      button.onclick = () => {
        currentProblem = Number(button.dataset.reviewExercise);
        section = 'Coding lab';
        render('#problem-picker');
      };
    });
    $('#continue').onclick = () => {
      if (currentDay + 1 < days.length) selectDay(currentDay + 1);
      else exportBackup();
    };
  }

  function selectDay(index) {
    currentDay = index; currentProblem = 0; section = 'Coding lab'; step = 0;
    render();
  }
  function exportBackup() {
    const url = URL.createObjectURL(new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' }));
    const anchor = document.createElement('a');
    anchor.href = url; anchor.download = 'dsa-academy-progress.json'; anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  $('#days').replaceChildren(...days.map((_, index) => {
    const button = document.createElement('button');
    button.onclick = () => selectDay(index);
    return button;
  }));
  $('#export').onclick = exportBackup;
  $('#import').onclick = () => $('#backup').click();
  $('#backup').onchange = async event => {
    try {
      const file = event.target.files[0];
      if (!file) return;
      if (file.size > MAX_IMPORT) throw new Error('Backup exceeds 32 MB.');
      const imported = importProgress(await file.text());
      if (!confirm('Replace current progress with this backup? Export your current progress first if needed.')) return;
      pending.clear(); state = imported; writable = true; save(); render();
    } catch (error) {
      $('#storage').dataset.error = 'true';
      $('#storage').textContent = 'Could not import backup. ' + error.message;
    } finally { event.target.value = ''; }
  };
  $('#reset').onclick = () => {
    if (!confirm('Reset all progress? Export a backup first if needed.')) return;
    pending.clear(); state = fresh(); writable = true; save(); selectDay(0);
  };
  save();
  render();
}
