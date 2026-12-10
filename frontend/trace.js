const algorithms = {
  sumArray: {
    setup: 'Start the total at zero.',
    start: 0,
    label: 'Total',
    visit: (total, value) => [total + value, 'Add the current value to the total.'],
  },
  largest: {
    setup: 'Use the first value as the initial largest value.',
    start: values => values[0],
    label: 'Largest so far',
    visit: (largest, value) => value > largest
      ? [value, 'This value is larger. Update the largest value.']
      : [largest, 'Keep the largest value seen so far.'],
  },
  countOccurrences: {
    setup: 'Start with zero matches.',
    start: 0,
    label: 'Matches',
    visit: (count, value, { target }) => value === target
      ? [count + 1, 'The value matches the target. Add one to the count.']
      : [count, 'The value does not match the target. Keep the count.'],
  },
  linearSearch: {
    setup: 'Start from the first index. A result of -1 means no match.',
    start: -1,
    label: 'First matching index',
    visit: (_, value, { target, index }) => value === target
      ? [index, 'This is the first match. Stop scanning.', true]
      : [-1, 'This value does not match. Continue to the next index.'],
  },
  reverseArray: {
    setup: 'Start at the right end with an empty result.',
    start: [],
    label: 'Reversed array',
    backwards: true,
    visit: (result, value) => [[...result, value], 'Append this value to the result, then move left.'],
  },
  runningSum: {
    setup: 'Start with an empty result and a total of zero.',
    start: [],
    label: 'Running sums',
    visit: (result, value) => [[...result, (result.at(-1) ?? 0) + value],
      'Add the value to the previous total and append the new total.'],
  },
  isSorted: {
    setup: 'Compare each value to its predecessor, starting at index 1.',
    start: true,
    label: 'Sorted so far',
    offset: 1,
    visit: (_, value, { previous }) => value < previous
      ? [false, 'This value is smaller than its predecessor. Stop: the array is not sorted.', true]
      : [true, 'This pair is in order. Equal neighbors are allowed.'],
  },
  secondLargest: {
    setup: 'Start without a largest or second-largest value.',
    start: [null, null],
    label: 'Largest, runner-up',
    visit: ([largest, second], value) => {
      if (largest === null || value > largest) return [[value, largest], 'The new maximum moves the previous maximum into second place.'];
      if (value < largest && (second === null || value > second)) return [[largest, value], 'This value is distinct from the maximum and becomes the runner-up.'];
      return [[largest, second], 'The two largest distinct values stay the same.'];
    },
    finish: state => state[1],
  },
  moveZeroes: {
    setup: 'Scan left to right with the next write index at zero.',
    start: values => ({ array: [...values], write: 0 }),
    label: 'Array',
    visit: ({ array, write }, value) => {
      if (value === 0) return [{ array, write }, 'Skip the zero during the scan.'];
      const next = [...array];
      next[write] = value;
      return [{ array: next, write: write + 1 }, 'Write this nonzero value into the next free slot.'];
    },
    show: state => state.array,
    finish: state => state.array.map((value, index) => index < state.write ? value : 0),
    finishNote: 'Fill the remaining slots with zeroes, then return the same array.',
  },
  uniqueSorted: {
    setup: 'Start with an empty result. Equal values are adjacent.',
    start: [],
    label: 'Distinct values',
    visit: (result, value, { index, previous }) => index === 0 || value !== previous
      ? [[...result, value], 'This is the first value of a group. Append it.']
      : [result, 'This value repeats its predecessor. Skip it.'],
  },
  sumEvenIndices: {
    setup: 'Start at index 0. Visit every other index.',
    start: 0,
    stride: 2,
    label: 'Total',
    visit: (total, value) => [total + value, 'Add the value at this even index, then skip the next index.'],
  },
  keepPositive: {
    setup: 'Start with an empty result.',
    start: [],
    label: 'Kept values',
    visit: (result, value) => value > 0
      ? [[...result, value], 'The value is greater than zero. Append it.']
      : [result, 'Zero and negative values are skipped.'],
  },
  firstAdjacentRepeat: {
    setup: 'Start at index 1 so the current value has a predecessor.',
    start: -1,
    offset: 1,
    label: 'First repeat index',
    visit: (_, value, { index, previous }) => value === previous
      ? [index, 'The current value equals its predecessor. Return this index.', true]
      : [-1, 'This pair differs. Move to the next pair.'],
  },
  arraysMatch: {
    setup: 'Check the lengths first. If they match, compare corresponding values.',
    start: (values, other) => values.length === other.length,
    shouldScan: state => state,
    label: 'Arrays match so far',
    targetLabel: 'Second array',
    visit: (_, value, { index, target }) => value === target[index]
      ? [true, 'The values at this index match.']
      : [false, 'The values at this index differ. Stop checking.', true],
  },
  longestEqualRun: {
    setup: 'Start with a current run and best run of zero.',
    start: [0, 0],
    label: 'Current run, best run',
    visit: ([current, best], value, { index, previous }) => {
      const same = index > 0 && value === previous;
      const next = same ? current + 1 : 1;
      return [[next, Math.max(best, next)], same ? 'Extend the current run.' : 'Start a run of length 1.'];
    },
    finish: state => state[1],
  },
  countAsciiVowels: {
    setup: 'Start at zero. Check a, e, i, o, and u regardless of case.',
    start: 0,
    label: 'Vowels',
    visit: (count, value) => 'aeiou'.includes(value.toLowerCase())
      ? [count + 1, 'This character is a vowel. Add one.']
      : [count, 'This character is skipped.'],
  },
  firstAsciiCharacter: {
    setup: 'Start at index 0 and compare characters exactly.',
    start: -1,
    label: 'First matching index',
    visit: (_, value, { target, index }) => value === target
      ? [index, 'The character matches. Return this index.', true]
      : [-1, 'The character differs. Keep looking.'],
  },
  reverseAscii: {
    setup: 'Start at the last character.',
    start: '',
    backwards: true,
    label: 'Reversed text',
    visit: (text, value) => [text + value, 'Append this character and move one index left.'],
  },
  isExactPalindrome: {
    setup: 'Build the reverse string, then compare it with the original.',
    start: '',
    backwards: true,
    label: 'Reversed text',
    visit: (text, value) => [text + value, 'Append this character to the reversed text.'],
    finish: (reversed, input) => reversed === input,
    finishNote: 'Compare the full reversed text with the original and return the match result.',
  },
  countSpaceSeparatedWords: {
    setup: 'Start at zero. Count only the beginning of each group of non-space characters.',
    start: 0,
    label: 'Words',
    visit: (count, value, { index, previous }) => value !== ' ' && (index === 0 || previous === ' ')
      ? [count + 1, 'A non-space character starts a new word here.']
      : [count, value === ' ' ? 'Skip the space.' : 'This character continues the current word.'],
  },
};

export function buildTrace(exercise) {
  const rule = algorithms[exercise.id];
  if (!rule) return null;
  const [[input, target]] = exercise.samples[0];
  let state = typeof rule.start === 'function' ? rule.start(input, target) : rule.start;
  const makeFrame = (message, index = -1, done = false) => ({
    index, message, done,
    value: done && rule.finish ? rule.finish(state, input) : rule.show ? rule.show(state) : state,
  });
  const frames = [makeFrame(rule.setup)];
  const length = rule.shouldScan && !rule.shouldScan(state) ? 0 : input.length;
  for (let position = rule.offset ?? 0; position < length; position += rule.stride ?? 1) {
    const index = rule.backwards ? input.length - 1 - position : position;
    const [updated, message, stop] = rule.visit(state, input[index], { index, previous: input[index - 1], target });
    state = updated;
    frames.push(makeFrame(message, index));
    if (stop) break;
  }
  frames.push(makeFrame(rule.finishNote ?? 'Return the result.', -1, true));
  return { input, target, targetLabel: rule.targetLabel ?? 'Target', label: rule.label, frames };
}

function showValue(value) {
  return Array.isArray(value) ? '[' + value.map(showValue).join(', ') + ']' : JSON.stringify(value);
}

export function mountTrace(panel, exercise) {
  const trace = buildTrace(exercise);
  if (!trace) return () => {};
  panel.innerHTML = `<summary>Walk through the example</summary>
    <div class="trace-body">
      <p class="trace-target"></p>
      <ol class="trace-array" aria-label="Original input"></ol>
      <div class="trace-caption" aria-live="polite">
        <p class="trace-count"></p>
        <p class="trace-message"></p>
        <p class="trace-value"></p>
      </div>
      <label class="trace-position">Jump to step <input type="range" min="0" max="${trace.frames.length - 1}" value="0"></label>
      <div class="actions trace-actions">
        <button type="button" class="trace-prev">Back</button>
        <button type="button" class="trace-next">Next step</button>
        <button type="button" class="trace-play">Play walkthrough</button>
        <button type="button" class="trace-reset">Restart walkthrough</button>
      </div>
    </div>`;
  const find = selector => panel.querySelector(selector);
  const list = find('.trace-array');
  Array.from(trace.input).forEach((value, index) => {
    const tile = document.createElement('li');
    const label = document.createElement('small');
    label.textContent = 'Index ' + index;
    const number = document.createElement('code');
    number.textContent = showValue(value);
    tile.append(label, number);
    list.append(tile);
  });
  const target = find('.trace-target');
  target.hidden = trace.target === undefined;
  if (!target.hidden) target.textContent = trace.targetLabel + ': ' + showValue(trace.target);

  let step = 0;
  let timer;
  const last = trace.frames.length - 1;
  const slider = find('input');
  const play = find('.trace-play');
  const stop = () => {
    clearInterval(timer);
    timer = undefined;
    play.textContent = 'Play walkthrough';
  };
  function draw() {
    const frame = trace.frames[step];
    slider.value = String(step);
    slider.setAttribute('aria-valuetext', `Step ${step + 1} of ${trace.frames.length}`);
    [...list.children].forEach((tile, index) => {
      if (index === frame.index) tile.setAttribute('aria-current', 'step');
      else tile.removeAttribute('aria-current');
    });
    find('.trace-count').textContent = `Step ${step + 1} of ${trace.frames.length}`;
    find('.trace-message').textContent = frame.message;
    find('.trace-value').textContent = (frame.done ? 'Return' : trace.label) + ': ' + showValue(frame.value);
    find('.trace-prev').disabled = step === 0;
    find('.trace-next').disabled = step === last;
  }
  function go(next) {
    stop();
    step = next;
    draw();
  }
  slider.oninput = () => go(Number(slider.value));
  find('.trace-prev').onclick = () => go(step - 1);
  find('.trace-next').onclick = () => go(step + 1);
  find('.trace-reset').onclick = () => go(0);
  play.onclick = () => {
    if (timer) { stop(); return; }
    if (step === last) go(0);
    play.textContent = 'Pause walkthrough';
    timer = setInterval(() => {
      step++;
      draw();
      if (step === last) stop();
    }, 1000);
  };
  panel.ontoggle = () => { if (!panel.open) stop(); };
  draw();
  return stop;
}
