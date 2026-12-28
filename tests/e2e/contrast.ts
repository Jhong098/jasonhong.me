import type { Locator, Page } from '@playwright/test';

/**
 * The lowest contrast of any text in `texts` with the pixels right behind it: 1 to 21. Takes a
 * picture without the letters, so whatever is there counts: 3D, glass, drawings.
 */
export async function lowestContrast(page: Page, texts: Locator) {
  const lines = (
    await texts.evaluateAll((elements) =>
      elements.map((element) => {
        const range = document.createRange();
        range.selectNodeContents(element);
        const { color } = getComputedStyle(element);
        return [...range.getClientRects()].map(({ x, y, width, height }) => ({ x, y, width, height, color }));
      })
    )
  ).flat();
  const { width, height } = page.viewportSize()!;
  const seen = lines.filter(
    (line) =>
      line.width > 2 && line.x >= 0 && line.y >= 0 && line.x + line.width <= width && line.y + line.height <= height
  );
  if (!seen.length) throw new Error('No text to look at');
  const noLetters = await page.addStyleTag({
    content: '* { color: transparent !important; transition: none !important; } .caret { visibility: hidden; }'
  });
  const picture = (await page.screenshot()).toString('base64');
  await noLetters.evaluate((style) => (style as Element).remove());
  return page.evaluate(
    async ([data, boxes]) => {
      const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob());
      const context = new OffscreenCanvas(image.width, image.height).getContext('2d')!;
      context.drawImage(image, 0, 0);
      const linear = (v: number) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4);
      const light = (r: number, g: number, b: number) =>
        0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b) + 0.05;
      return Math.min(
        ...boxes.map(({ x, y, width, height, color }) => {
          const [r, g, b] = color.match(/[\d.]+/g)!.map(Number);
          const text = light(r, g, b);
          const { data: pixels } = context.getImageData(x, y, width, height);
          let lowest = 21;
          for (let i = 0; i < pixels.length; i += 4) {
            const behind = light(pixels[i], pixels[i + 1], pixels[i + 2]);
            lowest = Math.min(lowest, Math.max(text, behind) / Math.min(text, behind));
          }
          return lowest;
        })
      );
    },
    [picture, seen] as const
  );
}
