/**
 * Shared, three-free letter data for the balloon playground.
 *
 * Palette and gradient stop positions mirror `components/Logo.tsx` exactly.
 * Keep this module free of `three` imports so the initial home bundle only
 * ships the tiny dock metadata; the WebGL geometry module is loaded lazily.
 */

export interface BalloonLetterDefinition {
  char: string;
  /** CSS gradient from the site logo (top → mid → bottom). */
  gradient: string;
  top: string;
  mid: string;
  /** Mid-stop position as a percentage (exactly matches Logo.tsx). */
  midStop: number;
  bottom: string;
  shadow: string;
  /** Intrinsic glyph width in design units (height is always 3). */
  width: number;
  /** Resting tilt in radians and small baseline offset. */
  restTilt: number;
  restLift: number;
  /** Idle-float phase offset. */
  phase: number;
  /** Dock button ink chosen for WCAG contrast on the letter colour. */
  dockInk: string;
}

export const BALLOON_LETTERS: readonly BalloonLetterDefinition[] = [
  {
    char: 'P',
    gradient: 'linear-gradient(180deg, #ff777b 0%, #ff646b 52%, #f0444f 100%)',
    top: '#ff777b',
    mid: '#ff646b',
    midStop: 52,
    bottom: '#f0444f',
    shadow: '#8d2e32',
    width: 2.15,
    restTilt: -0.05,
    restLift: 0.12,
    phase: 0,
    dockInk: '#18090a',
  },
  {
    char: 'I',
    gradient: 'linear-gradient(180deg, #ffc66e 0%, #f6a94e 50%, #ed6262 100%)',
    top: '#ffc66e',
    mid: '#f6a94e',
    midStop: 50,
    bottom: '#ed6262',
    shadow: '#884b36',
    width: 0.86,
    restTilt: 0.04,
    restLift: -0.08,
    phase: 1.7,
    dockInk: '#1b0e04',
  },
  {
    char: 'X',
    gradient: 'linear-gradient(180deg, #f6ff68 0%, #efff5c 48%, #d9ee52 100%)',
    top: '#f6ff68',
    mid: '#efff5c',
    midStop: 48,
    bottom: '#d9ee52',
    shadow: '#687a2c',
    width: 2.15,
    restTilt: -0.03,
    restLift: 0.06,
    phase: 3.1,
    dockInk: '#161a04',
  },
  {
    char: 'E',
    gradient: 'linear-gradient(180deg, #d7ff4c 0%, #5bfa67 48%, #32dc62 100%)',
    top: '#d7ff4c',
    mid: '#5bfa67',
    midStop: 48,
    bottom: '#32dc62',
    shadow: '#226d45',
    width: 1.95,
    restTilt: 0.05,
    restLift: -0.1,
    phase: 4.4,
    dockInk: '#06180c',
  },
  {
    char: 'L',
    gradient: 'linear-gradient(180deg, #42f6ef 0%, #40e8f1 42%, #465ce9 100%)',
    top: '#42f6ef',
    mid: '#40e8f1',
    midStop: 42,
    bottom: '#465ce9',
    shadow: '#263a8b',
    width: 1.85,
    restTilt: -0.04,
    restLift: 0.1,
    phase: 0.8,
    dockInk: '#04161a',
  },
  {
    char: 'I',
    gradient: 'linear-gradient(180deg, #52f4ee 0%, #42dfe9 45%, #4b5ced 100%)',
    top: '#52f4ee',
    mid: '#42dfe9',
    midStop: 45,
    bottom: '#4b5ced',
    shadow: '#293982',
    width: 0.86,
    restTilt: 0.03,
    restLift: -0.05,
    phase: 2.5,
    dockInk: '#04151a',
  },
  {
    char: 'F',
    gradient: 'linear-gradient(180deg, #b84aff 0%, #8749ee 42%, #4355e7 100%)',
    top: '#b84aff',
    mid: '#8749ee',
    midStop: 42,
    bottom: '#4355e7',
    shadow: '#382d83',
    width: 1.9,
    restTilt: -0.05,
    restLift: 0.08,
    phase: 5.2,
    dockInk: '#ffffff',
  },
  {
    char: 'Y',
    gradient: 'linear-gradient(180deg, #ef43ad 0%, #e945a5 45%, #ed4b54 100%)',
    top: '#ef43ad',
    mid: '#e945a5',
    midStop: 45,
    bottom: '#ed4b54',
    shadow: '#813044',
    width: 2.15,
    restTilt: 0.04,
    restLift: -0.1,
    phase: 3.8,
    dockInk: '#1c0714',
  },
] as const;
