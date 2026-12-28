// The small row at the top and the closing links.

export interface Link {
  label: string;
  href: string;
  /** Opens in a new tab */
  external?: boolean;
}

export const RESUME: Link = { label: 'Resume', href: '/resume.pdf', external: true };

/** Under the finished work log. */
export const WORK_LINKS: readonly Link[] = [
  { label: 'open projects', href: '/projects' },
  { ...RESUME, label: 'open résumé.pdf' }
];

export const NAV_LINKS: readonly Link[] = [
  { label: 'Blog', href: '/blog' },
  { label: 'Projects', href: '/projects' },
  { label: 'About', href: '/about' },
  RESUME
];

export const CONTACT_LINKS: readonly Link[] = [
  { label: 'Email', href: 'mailto:jhong098@gmail.com' },
  { label: 'GitHub', href: 'https://github.com/Jhong098', external: true },
  { label: 'LinkedIn', href: 'https://linkedin.com/in/jasonhong098', external: true },
  RESUME
];
