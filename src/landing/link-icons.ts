// Icons for the contact links, by where they go. Each is one path in a 24 by 24 box, drawn on the
// luggage tags and on the stamps in the passport.
export interface LinkIcon {
  path: string;
  /** Width of its lines. Without it the shape is filled */
  line?: number;
}

const MAIL: LinkIcon = {
  path: 'M3.5 4.5h17a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2h-17a2 2 0 0 1-2-2v-11a2 2 0 0 1 2-2ZM2.5 6 12 13.2 21.5 6',
  line: 2
};
const GITHUB: LinkIcon = {
  path: 'M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12'
};
const LINKEDIN: LinkIcon = {
  path: 'M4 1h16a3 3 0 0 1 3 3v16a3 3 0 0 1-3 3H4a3 3 0 0 1-3-3V4a3 3 0 0 1 3-3ZM4.6 9.2V19h3V9.2ZM6.1 4.2a1.8 1.8 0 1 0 0 3.6 1.8 1.8 0 0 0 0-3.6ZM9.8 9.2V19h2.9v-5c0-3 3.7-3 3.7 0v5h3v-5.8c0-4.6-4.9-5-6.7-2.6V9.2Z'
};
const PAPER: LinkIcon = { path: 'M4 1.5h10.5L20 7v15.5H4ZM14 2v5.5h5.5M8 12.5h8M8 17h8', line: 2 };
const GLOBE: LinkIcon = {
  path: 'M12 1.5a10.5 10.5 0 1 0 0 21 10.5 10.5 0 0 0 0-21ZM1.5 12h21M12 1.5c-6 6-6 15 0 21M12 1.5c6 6 6 15 0 21',
  line: 2
};

const KNOWN: [RegExp, LinkIcon][] = [
  [/^mailto:/, MAIL],
  [/^https:\/\/(www\.)?github\.com\//, GITHUB],
  [/^https:\/\/(www\.)?linkedin\.com\//, LINKEDIN],
  [/\.pdf$/, PAPER]
];

/** `href` as it is written in page.yaml. Links it does not know get a globe. */
export const iconFor = (href: string) => KNOWN.find(([where]) => where.test(href))?.[1] ?? GLOBE;
