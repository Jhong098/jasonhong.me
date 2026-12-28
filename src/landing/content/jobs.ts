// Work history, newest first. Facts match src/pages/about.astro: change both together.

export interface Job {
  id: string;
  company: string;
  role: string;
  years: string;
  /** Key words are coloured automatically; see highlight.ts */
  summary: string;
}

export const JOBS: readonly Job[] = [
  {
    id: 'amazon',
    company: 'Amazon',
    role: 'SDE',
    years: '2021 to now',
    summary:
      'Building finance systems for Amazon FP&A. Previously built LLM-powered microservices for Amazon Connect at AWS.'
  },
  {
    id: 'aws',
    company: 'AWS',
    role: 'SDE Intern',
    years: '2020',
    summary:
      'Built a scalable fault-tolerant backend monitoring system in Node.js and TypeScript for Amazon Connect Contact Lens.'
  },
  {
    id: 'canoo',
    company: 'Canoo',
    role: 'Software Tools Intern',
    years: '2019',
    summary:
      'Built a software release management tool in React, TypeScript, Python, and Flask for 10+ vehicle components.'
  },
  {
    id: 'htn',
    company: 'Hack the North',
    role: 'Organizer',
    years: '2019',
    summary:
      "Built web experiences with React and TypeScript for one of the world's largest hackathons. 30k visitors, 3M requests a month."
  },
  {
    id: 'stackadapt',
    company: 'StackAdapt',
    role: 'SWE Intern',
    years: '2019',
    summary:
      'Implemented customization features on an ad platform managing 3000+ campaigns with Ruby on Rails, React, and Redux.'
  },
  {
    id: 'monogram',
    company: 'Monogram',
    role: 'Software Developer Intern',
    years: '2018',
    summary:
      'Optimized performance and size for a Qt application in C++ and photo-editing software plugins.'
  }
];
