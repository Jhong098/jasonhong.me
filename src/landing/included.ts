/**
 * Whether this build has the landing page in it: every build but the one for the site itself,
 * until the page goes live. Then delete this file and whatever asks for it.
 */
export const INCLUDED = process.env.VERCEL_ENV !== 'production';
