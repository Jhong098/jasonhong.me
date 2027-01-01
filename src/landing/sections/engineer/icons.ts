import { element } from './typing';

/** Each job's and each project's file has the next of these colours. */
export const FILE_COLOURS = [
  ['#FFB340', '#FF8A00'],
  ['#5AC8FA', '#0A84FF'],
  ['#63E6BE', '#12A57C'],
  ['#FF8FA3', '#FF375F'],
  ['#C9A7FF', '#7D5CFF']
];
export const PAPER = ['#fff', '#d5dbea'];

export function fileIcon([from, to]: string[]) {
  const icon = element('i', 'file');
  icon.style.setProperty('--from', from);
  icon.style.setProperty('--to', to);
  return icon;
}
