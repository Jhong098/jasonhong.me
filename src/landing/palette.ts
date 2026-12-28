// The only place landing page colours are written down. CSS variables and
// three.js materials both derive from it, because three.js cannot read CSS variables.
export const PALETTE = {
  paper: '#F2ECE0',
  paperRaised: '#FBF8F2',
  ink: '#1C1A17',
  white: '#FFFFFF',
  blue: '#1E3CAA',
  green: '#17694A',
  yellow: '#FFCB3D',
  pink: '#FF4F5E',
  // Darker inks for the avatar's shadows inside the liquid
  blueShadow: '#142C86',
  greenShadow: '#0D4631'
} as const;

export type Colour = (typeof PALETTE)[keyof typeof PALETTE];
