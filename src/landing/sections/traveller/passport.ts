// The passport: one spread per stop, photos left and stamp right. Built from the list of stops in
// the page, which stays there for its headings and links.
import './passport.css';

/** Pages are 34% of the screen wide on phones and 17% on wide screens. */
const PHOTO_SIZES = '(max-aspect-ratio: 1/1) 34vw, 17vw';
/** Milliseconds a turning page stays on top. */
const TURNING = 640;

const make = (name: string, ...inside: (Node | string)[]) => {
  const made = document.createElement('div');
  made.className = name;
  made.append(...inside);
  return made;
};

function photosOf(item: HTMLElement) {
  const photos = [...item.querySelectorAll('picture')].map((picture) => {
    const copy = picture.cloneNode(true) as HTMLPictureElement;
    for (const source of copy.querySelectorAll('source, img')) source.setAttribute('sizes', PHOTO_SIZES);
    const frame = document.createElement('figure');
    frame.append(copy);
    return frame;
  });
  const album = make('album', ...photos);
  album.dataset.photos = String(Math.min(photos.length, 3));
  return album;
}

export function createPassport(section: HTMLElement, items: HTMLElement[], name: string) {
  const cover = make('page front cover');
  const title = document.createElement('span');
  title.textContent = 'Passport';
  const owner = document.createElement('small');
  owner.textContent = name;
  cover.append(title, document.createElement('i'), owner);

  const stampPage = (item: HTMLElement, i: number) => {
    const number = document.createElement('b');
    number.textContent = String(i + 1);
    return make('page front', number, item.querySelector('.stamp')!.cloneNode(true));
  };
  const albums = items.map(photosOf);
  // Leaf 0 has the cover in front. Each leaf's back holds the photos for the next one's stamp.
  const fronts = [cover, ...items.map(stampPage)];
  const backs = [...items.map(() => make('page back')), make('page back cover')];
  const leaves = fronts.map((front, i) => make('leaf', front, backs[i]));
  const book = make('book', ...leaves);
  section.prepend(book);
  section.classList.add('has-passport');

  /** Photos load when their page is next, not all at once. */
  const fill = (index: number) => {
    if (index >= 0 && index < items.length && !albums[index].parentElement) backs[index].append(albums[index]);
  };

  let open: number | null = null;
  const place = (leaf: HTMLElement, i: number) => {
    leaf.style.zIndex = String(leaf.classList.contains('turned') ? i : leaves.length - i);
  };

  return {
    book,
    /** The spread on show; -1 is the closed cover. */
    show(index: number, snap: boolean) {
      if (index === open) return;
      const before = open;
      open = index;
      for (const near of [index - 1, index, index + 1]) fill(near);
      book.classList.toggle('snap', snap);
      section.classList.toggle('shut', index < 0);
      leaves.forEach((leaf, i) => {
        const turned = i <= index;
        const moves = !snap && (before === null || i <= before !== turned);
        leaf.classList.toggle('turned', turned);
        leaf.classList.toggle('open', index >= 0 && i === index + 1);
        fronts[i].ariaHidden = String(i !== index + 1);
        backs[i].ariaHidden = String(i !== index);
        place(leaf, i);
        if (!moves) return;
        leaf.style.zIndex = String(3 * leaves.length + (turned ? i : -i));
        setTimeout(() => place(leaf, i), TURNING);
      });
    },
    dispose() {
      book.remove();
      section.classList.remove('has-passport', 'shut');
    }
  };
}
