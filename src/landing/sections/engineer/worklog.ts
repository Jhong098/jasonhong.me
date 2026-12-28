// The work log on the laptop: each job types itself as the page scrolls, and letters fly up from
// the keys to the caret. It reuses the job list already in the page.
import { WORK_LOG } from '../../config/timeline';
import { ease } from '../../math';
import type { Page } from '../../page';
import type { Frame } from '../../types';
import { jobStarts } from './job-starts';
import { createFlyingLetters, randomGlyph } from './letters';
import './worklog.css';

const SHOWS = { from: 1.75, to: 5.25 };
const LETTERS_PER_SECOND = 62;
/** Letters that are still random at the end of the typed text. */
const UNSETTLED = 5;
const ALL = 9999;
/** Share of its normal size a long summary may shrink to. */
const SMALLEST = 0.5;

const element = <K extends keyof HTMLElementTagNameMap>(tag: K, name = '', text = '') => {
  const made = document.createElement(tag);
  made.className = name;
  made.textContent = text;
  return made;
};

/** One coloured word: settled letters, random letters, and letters still to come. */
interface Word {
  text: string;
  settled: HTMLElement;
  random: HTMLElement;
  waiting: HTMLElement;
  shown: string;
}

function splitIntoWords(summary: HTMLElement) {
  return [...summary.childNodes].map((node): Word => {
    const text = node.textContent!;
    const word = element('span', node instanceof HTMLElement ? node.className : 'plain');
    const [settled, random, waiting] = [element('b'), element('i'), element('u', '', text)];
    word.append(settled, random, waiting);
    node.replaceWith(word);
    return { text, settled, random, waiting, shown: '' };
  });
}

export function createWorkLog(section: HTMLElement, page: Page, calm: boolean) {
  const log = section.querySelector<HTMLElement>('.log')!;
  const list = log.querySelector<HTMLElement>('.jobs')!;
  const original = list.innerHTML;
  const tabs = element('div', 'tabs');
  const links = element('div', 'links');
  const caret = element('span', 'caret');
  caret.setAttribute('aria-hidden', 'true');
  const items = [...list.children] as HTMLElement[];
  const starts = jobStarts(items.length);

  const jobs = items.map((item, i) => {
    const company = item.querySelector('h3')!.firstChild!.textContent!.trim();
    const tab = element('button', '', `${item.dataset.job}.ts`);
    tab.setAttribute('aria-label', `Go to ${company}`);
    tab.addEventListener('click', () => page.jump(starts[i] + 0.12, !calm));
    tabs.append(tab);
    const summary = item.querySelector<HTMLElement>('p:last-child')!;
    const words = splitIntoWords(summary);
    return { item, tab, summary, words, length: summary.textContent!.length, typed: 0 };
  });
  type Job = (typeof jobs)[number];
  links.append(section.querySelector<HTMLTemplateElement>('.work-links')!.content.cloneNode(true));
  log.prepend(tabs);
  log.querySelector('.win')!.append(links);
  log.style.setProperty('--jobs', String(items.length));
  section.classList.add('has-log');
  log.classList.toggle('calm', calm);

  function show(job: Job, typed: number, live = false) {
    let left = typed;
    let unsettled = live ? UNSETTLED : 0;
    for (const word of job.words) {
      const { length } = word.text;
      const settled = Math.max(0, Math.min(length, left));
      const random = left < length ? Math.min(unsettled, length - settled) : 0;
      const now = `${settled}:${random ? Math.random() : 0}`;
      if (word.shown !== now) {
        word.shown = now;
        word.settled.textContent = word.text.slice(0, settled);
        word.random.textContent = [...word.text.slice(settled, settled + random)]
          .map((letter) => (letter === ' ' ? ' ' : randomGlyph()))
          .join('');
        word.waiting.textContent = word.text.slice(settled + random);
      }
      if (live && left >= 0 && left <= length) word.settled.after(caret);
      left -= length;
      if (left < 0) unsettled -= random;
    }
    job.typed = typed;
  }
  jobs.forEach((job) => show(job, calm ? ALL : 0));

  /** Makes a long summary smaller until its job fits the screen. */
  function fit({ item, summary }: Job) {
    const { paddingTop, paddingBottom } = getComputedStyle(item);
    const room = item.clientHeight - parseFloat(paddingTop) - parseFloat(paddingBottom);
    const top = (item.firstElementChild as HTMLElement).offsetTop;
    summary.style.removeProperty('--fit');
    for (let size = 1; size > SMALLEST; size -= 0.05) {
      if (summary.offsetTop + summary.offsetHeight - top <= room) return;
      summary.style.setProperty('--fit', size.toFixed(2));
    }
  }

  const letters = createFlyingLetters();
  let fitted = false;
  let current: number | undefined;
  let listed: boolean | undefined;
  let sinceLetter = 0;

  return {
    element: log,
    /** True while a job is being typed. */
    typing: false,
    /** `keys`: where on the screen the keyboard is */
    update({ dt, time, snap }: Frame, keys: { x: number; y: number; width: number }) {
      this.typing = false;
      if (calm) return;
      const index = starts.findLastIndex((start) => time >= start);
      const all = time >= WORK_LOG.list;
      const job: Job | undefined = jobs[index];
      for (const done of all ? jobs : jobs.slice(0, Math.max(0, index))) {
        if (done.typed !== ALL) show(done, ALL);
      }
      const visible = time > SHOWS.from && time < SHOWS.to;
      if (job && !all && visible && job.typed < job.length) {
        if (snap) show(job, ALL);
        else {
          const before = Math.floor(job.typed);
          show(job, job.typed + dt * LETTERS_PER_SECOND, true);
          this.typing = true;
          sinceLetter += Math.floor(job.typed) - before;
          if (sinceLetter >= 2) {
            sinceLetter = 0;
            const { left, top, height } = caret.getBoundingClientRect();
            if (height) letters.add(keys, { x: left, y: top + height / 2 });
          }
          if (job.typed >= job.length) show(job, ALL);
        }
      }
      if (index !== current || all !== listed) {
        current = index;
        listed = all;
        log.classList.toggle('list', all);
        jobs.forEach(({ item, tab }, i) => {
          item.classList.toggle('now', i === index && !all);
          item.classList.toggle('next', i > index && !all);
          tab.setAttribute('aria-current', String(i === index && !all));
        });
        if (!all && !fitted) {
          jobs.forEach(fit);
          fitted = true;
        }
        list.style.transform = all || index < 1 ? '' : `translateY(${-job!.item.offsetTop}px)`;
        if (job && !all) job.summary.append(caret);
      }
      log.classList.toggle('busy', this.typing);
      letters.update(dt);
    },
    /** The open file's tab, in the log's own pixels. */
    openTab() {
      const tab = tabs.querySelector<HTMLElement>('[aria-current=true]');
      return tab
        ? { x: tab.offsetLeft, y: tab.offsetTop, width: tab.offsetWidth, height: tab.offsetHeight }
        : null;
    },
    /** The lines have moved, so find the current job again. */
    resize() {
      current = undefined;
      fitted = false;
    },
    letters,
    dispose() {
      letters.dispose();
      list.innerHTML = original;
      list.style.transform = '';
      tabs.remove();
      links.remove();
      section.classList.remove('has-log');
      log.className = 'log';
    }
  };
}

/** The text fades out as he shuts the lid. */
export const logOpacity = (time: number, calm: boolean) => (calm ? 1 : 1 - ease(time, 5.03, 5.09));
