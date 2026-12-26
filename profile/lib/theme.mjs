/**
 * Colour tokens. The core palette follows the brief:
 *   light  — card #FBF3EC, border #EAD3CC, text #1E0B0C, secondary #7A5E5A
 *   dark   — card #140A0B, border #2E1A1C, text #FBF3EC, secondary #A98F8B
 * Extra surface tones are derived from those colours so every card stays in the same family.
 */
export const THEMES = {
  light: {
    mode: 'light',
    card: '#FBF3EC',
    border: '#EAD3CC',
    text: '#1E0B0C',
    secondary: '#7A5E5A',
    faint: '#B7A09A',
    accent: '#E1141A',
    accentDeep: '#9A0B10',
    accentSoft: '#F08A80',
    accentPale: '#F7C6BF',
    onAccent: '#FBF3EC',
    iconTile: '#1E0B0C',
    iconTileText: '#FBF3EC',
    surface: '#F7ECE6',
    surfaceRaised: '#FDF8F3',
    squares: ['#F1E2DD', '#F7C6BF', '#F08A80', '#E1141A', '#9A0B10'],
    // Seven accent shades from deep shadow to bright highlight, used by the 40×40 hacker mosaic.
    mosaic: ['#9A0B10', '#AE0D13', '#C30F16', '#DB1218', '#E1141A', '#EC4B4D', '#F58D8B'],
    // Six distinguishable language tones inside the crimson family.
    languages: ['#E1141A', '#F0666A', '#9A0B10', '#F3A39D', '#B51219', '#CDB7B0'],
    line: '#EAD3CC',
    shadow: '#3B1114',
    logo: '#1E0B0C',
  },
  dark: {
    mode: 'dark',
    card: '#140A0B',
    border: '#2E1A1C',
    text: '#FBF3EC',
    secondary: '#A98F8B',
    faint: '#6E504D',
    accent: '#FF5A5E',
    accentDeep: '#C2141B',
    accentSoft: '#E1141A',
    accentPale: '#FF9A9C',
    onAccent: '#140A0B',
    iconTile: '#0A0506',
    iconTileText: '#FBF3EC',
    surface: '#1C0E10',
    surfaceRaised: '#231214',
    squares: ['#24100F', '#5A0D12', '#9A1218', '#E1141A', '#FF5A5E'],
    // Seven accent shades for the 40×40 hacker mosaic. Level 1 stays clearly above the empty
    // square (#24100F) so the hood and shoulders read in dark mode; level 7 is the coral highlight.
    mosaic: ['#6A0E14', '#861018', '#A2131A', '#BF171D', '#DC1E24', '#F7474C', '#FF9A94'],
    languages: ['#FF5A5E', '#FF8D80', '#C2141B', '#F2A49E', '#9A1218', '#7D625E'],
    line: '#2E1A1C',
    shadow: '#000000',
    logo: '#FBF3EC',
  },
};

/** Stack-tool icon map: simple-icons export name, brand colour, optional dark-mode colour, or a custom line icon. */
export const TOOL_ICONS = {
  JavaScript: { si: 'siJavascript', color: '#F7DF1E' },
  TypeScript: { si: 'siTypescript', color: '#5B9BFF' },
  React: { si: 'siReact', color: '#61DAFB' },
  'Next.js': { si: 'siNextdotjs', color: '#FFFFFF' },
  'Tailwind CSS': { si: 'siTailwindcss', color: '#38BDF8' },
  HTML5: { si: 'siHtml5', color: '#FF6B45' },
  CSS3: { si: 'siCss', color: '#B18CFF' },
  'Node.js': { si: 'siNodedotjs', color: '#7BC96F' },
  Express: { si: 'siExpress', color: '#FFFFFF' },
  Java: { custom: 'java', color: '#FF9B57' },
  'Spring Boot': { si: 'siSpringboot', color: '#7BD957' },
  PostgreSQL: { si: 'siPostgresql', color: '#6EA8FF' },
  Prisma: { si: 'siPrisma', color: '#C7D2FE' },
  Git: { si: 'siGit', color: '#FF6B4A' },
  GitHub: { si: 'siGithub', color: '#FFFFFF' },
  Vite: { si: 'siVite', color: '#A78BFA' },
  Netlify: { si: 'siNetlify', color: '#2DD4BF' },
  Vercel: { si: 'siVercel', color: '#FFFFFF' },
  Stripe: { si: 'siStripe', color: '#9B96FF' },
  H2: { custom: 'database', color: '#8AB4F8' },
  'REST API': { custom: 'api', color: '#FF8A8D' },
};

/** Language dot colours for project cards. */
export const LANGUAGE_COLORS = {
  Java: '#E76F51',
  JavaScript: '#F2D14B',
  TypeScript: '#5B9BFF',
  CSS: '#B18CFF',
  HTML: '#FF6B45',
  default: '#F08A80',
};
