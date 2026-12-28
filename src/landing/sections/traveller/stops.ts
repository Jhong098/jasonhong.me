// The stops as the page lists them.

export const stopItems = () => [...document.querySelectorAll<HTMLElement>('.stops > li')];
export const stopIds = () => stopItems().map(({ dataset }) => dataset.stop!);
