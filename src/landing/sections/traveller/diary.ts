// The blog post of a trip as a full page that opens out of the passport. The post is fetched as
// ready HTML, made by src/landing/diary while building.
import './diary.css';

const HASH = /^#diary(?:-(.+))?$/;
const OPENS = { duration: 560, easing: 'cubic-bezier(.3,.8,.2,1)' };
const CLOSES = { ...OPENS, duration: 380 };
const FULL = 'inset(0 0 0 0 round 0px)';
/** Height of the row of buttons, and the least room above a photo, in pixels. */
const TOP_BAR = 56;
const ABOVE_PHOTO = 70;
/** Further than this many screens, jump instead of gliding. */
const GLIDES = 2.5;

export interface DiaryStop {
  id: string;
  city: string;
  day?: number;
  /** Address of the post, for when the diary cannot be fetched */
  href: string;
  /** Address of the diary made from it */
  diary: string;
}
export interface Opening {
  /** Missing for the start of the post */
  stop?: DiaryStop;
  /** Address of the diary, when there is no stop */
  diary: string;
  href: string;
  /** File name of the photo to open at, without its ending */
  photo?: string;
  /** Title of a part that is not a stop */
  place?: string;
  /** Where on the page it opens from */
  from?: Element | null;
}

const slug = (text: string) => text.toLowerCase().replace(/\s+/g, '-');

/** `closed` gets the stop that was being read, if any. */
export function createDiary(
  stops: DiaryStop[],
  calm: boolean,
  signal: AbortSignal,
  closed: (stop: DiaryStop | undefined) => void
) {
  const dialog = document.createElement('dialog');
  dialog.className = 'diary';
  dialog.setAttribute('aria-labelledby', 'diary-title');
  dialog.innerHTML = `
    <div class="diary-bar"><nav aria-label="Places"></nav><button class="close">Close</button></div>
    <article></article>`;
  document.body.append(dialog);
  const nav = dialog.querySelector('nav')!;
  const article = dialog.querySelector('article')!;

  const posts = new Map<string, Promise<DocumentFragment>>();
  /** The post on show. Each post is fetched once and its nodes are kept. */
  let shown = '';
  const fetchPost = (address: string) => {
    let post = posts.get(address);
    if (!post) {
      post = fetch(address, { signal }).then(async (response) => {
        if (!response.ok) throw new Error(`${address}: ${response.status}`);
        return document.createRange().createContextualFragment(await response.text());
      });
      post.catch(() => posts.delete(address));
      posts.set(address, post);
    }
    return post;
  };
  const parts = () => [...article.querySelectorAll<HTMLElement>('.part[data-place]')];

  async function show(address: string) {
    if (address === shown) return;
    const post = await fetchPost(address);
    article.replaceChildren(post.cloneNode(true));
    shown = address;
    const places = new Set(parts().map(({ dataset }) => dataset.place!));
    nav.replaceChildren(
      ...[...places].map((place) => {
        const button = document.createElement('button');
        button.textContent = place;
        button.addEventListener('click', () => go(placeOf(place), !calm));
        return button;
      })
    );
  }

  const placeOf = (place?: string) =>
    parts().find(({ dataset }) => dataset.place === place || slug(dataset.place!) === place);
  /** A stop's own day, or the first one in its city. */
  const partOf = (stop?: DiaryStop) =>
    stop && (parts().find(({ dataset }) => Number(dataset.day) === stop.day) ?? placeOf(stop.city));
  const photoOf = (part: Element | undefined, photo?: string) => {
    if (!photo) return undefined;
    const find = (root: ParentNode) =>
      [...root.querySelectorAll<HTMLImageElement>('img[data-photo]')].find(({ dataset }) => dataset.photo === photo);
    return (part && find(part)) ?? find(article);
  };
  const loadNow = (root?: Element | null) => {
    for (const image of root?.querySelectorAll('img') ?? []) image.loading = 'eager';
  };

  function go(target: Element | undefined, smooth: boolean) {
    if (!target) return;
    const part = target.closest('.part');
    loadNow(part);
    const box = target.getBoundingClientRect();
    const above =
      target instanceof HTMLImageElement ? Math.max(ABOVE_PHOTO, (innerHeight - box.height) / 2) : TOP_BAR;
    const top = dialog.scrollTop + box.top - above;
    const near = Math.abs(top - dialog.scrollTop) < innerHeight * GLIDES;
    dialog.scrollTo({ top, behavior: smooth && near ? 'smooth' : 'instant' });
    part?.querySelector('h2')?.focus({ preventScroll: true });
  }

  let reading: HTMLElement | undefined;
  /** Marks the button of the part on show. */
  function follow() {
    reading = parts().findLast((part) => part.getBoundingClientRect().top <= innerHeight * 0.45);
    for (const button of nav.querySelectorAll('button')) {
      const here = button.textContent === reading?.dataset.place;
      if (here === (button.ariaCurrent === 'true')) continue;
      button.ariaCurrent = String(here);
      if (here && nav.scrollWidth > nav.clientWidth) nav.scrollTo({ left: button.offsetLeft - 20 });
    }
  }
  dialog.addEventListener('scroll', follow, { passive: true });

  let busy = false;
  let openedFrom = '';
  let focused: HTMLElement | null = null;
  /** The clip that leaves only the clicked element, or a small patch in the middle. */
  const clipTo = (box?: DOMRect) => {
    if (!box) return 'inset(45% 45% 45% 45% round 10px)';
    const sides = [box.top, innerWidth - box.right, innerHeight - box.bottom, box.left];
    return `inset(${sides.map((side) => `${Math.max(0, side)}px`).join(' ')} round 10px)`;
  };
  const clip = (from: string, to: string, timing: KeyframeAnimationOptions) =>
    calm ? null : dialog.animate([{ clipPath: from }, { clipPath: to }], timing).finished.catch(() => {});

  async function open({ stop, diary, href, photo, place, from }: Opening) {
    if (dialog.open || busy) return;
    busy = true;
    focused = document.activeElement as HTMLElement | null;
    openedFrom = clipTo(from?.getBoundingClientRect());
    try {
      await show(diary);
    } catch {
      if (!signal.aborted) location.href = href;
      return;
    } finally {
      busy = false;
    }
    dialog.showModal();
    dialog.scrollTop = 0;
    const part = partOf(stop) ?? placeOf(place);
    if (part) go(photoOf(part, photo) ?? part, false);
    else article.querySelector('h1')?.focus({ preventScroll: true });
    follow();
    history.scrollRestoration = 'manual';
    history.pushState({ diary: true }, '', `#diary${stop ? `-${stop.id}` : place ? `-${slug(place)}` : ''}`);
    loadNow(article.querySelector('.diary-top'));
    await clip(openedFrom, FULL, OPENS);
    dialog.classList.toggle('full', dialog.open);
  }

  async function shut() {
    if (!dialog.open || busy) return;
    busy = true;
    dialog.classList.remove('full');
    closed(stops.find(({ diary, city }) => diary === shown && city === reading?.dataset.place));
    await clip(FULL, openedFrom, CLOSES);
    dialog.close();
    busy = false;
    focused?.focus({ preventScroll: true });
    requestAnimationFrame(() => (history.scrollRestoration = 'auto'));
  }
  /** Closing is going back, so the browser's Back button does the same. */
  const leave = () => (history.state?.diary ? history.back() : shut());
  addEventListener('popstate', shut, { signal });
  dialog.addEventListener('cancel', (event) => {
    event.preventDefault();
    leave();
  });
  dialog.addEventListener('close', () => {
    if (history.state?.diary) history.back(); // the browser closed it by itself
  });
  dialog.querySelector('.close')!.addEventListener('click', leave);
  article.addEventListener('click', (event) => {
    const link = (event.target as Element).closest<HTMLAnchorElement>('a[href^="#"]');
    if (!link) return;
    event.preventDefault();
    go(article.querySelector(`[id="${CSS.escape(link.hash.slice(1))}"]`) ?? undefined, !calm);
  });

  const [first] = stops;
  const [, wanted] = HASH.exec(location.hash) ?? [];
  if (first && HASH.test(location.hash)) {
    history.replaceState(null, '', location.pathname + location.search);
    const stop = stops.find(({ id }) => id === wanted);
    open({ stop, diary: (stop ?? first).diary, href: (stop ?? first).href, place: stop ? undefined : wanted });
  }

  return {
    open,
    /** Fetches a stop's post before it is asked for, without its pictures. */
    async warm(stop: DiaryStop) {
      if (dialog.open) return;
      try {
        await show(stop.diary);
      } catch {
        // The link still works, and opening tries again
      }
    },
    /** Loads a stop's pictures too. They are large, so only once it looks like it will be opened. */
    async warmPictures(stop: DiaryStop) {
      await this.warm(stop);
      if (!dialog.open && shown === stop.diary) loadNow(partOf(stop));
    },
    /** Covers the whole page, so nothing behind it needs drawing. */
    get covers() {
      return dialog.classList.contains('full');
    },
    dispose: () => dialog.remove()
  };
}
