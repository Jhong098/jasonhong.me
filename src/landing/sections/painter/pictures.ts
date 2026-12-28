// The pictures as the plain page lists them: Painter.astro writes them there.
export interface Picture {
  src: string;
  name: string;
  alt: string;
  line: string;
  wall: string;
  /** Width by height */
  aspect: number;
}

export const readPictures = (section: HTMLElement): Picture[] =>
  [...section.querySelectorAll<HTMLElement>('.pictures > li')].map((item) => {
    const image = item.querySelector('img')!;
    return {
      src: item.dataset.full!,
      name: item.dataset.name!,
      alt: image.alt,
      line: item.querySelector('figcaption')!.textContent!.trim(),
      wall: item.dataset.wall!,
      aspect: Number(image.getAttribute('width')) / Number(image.getAttribute('height'))
    };
  });
