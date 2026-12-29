/**
 * Colour tokens for the GitHub-inspired green + black themes:
 *   light — white cards, GitHub light canvas greys, green accent, GitHub's light contribution ramp
 *   dark  — near-black cards, GitHub dark canvas greys, bright green accent, GitHub's dark contribution ramp
 * Each README card carries both variants and swaps automatically with prefers-color-scheme.
 */
export const THEMES = {
  light: {
    mode: 'light',
    card: '#FFFFFF',
    border: '#D0D7DE',
    text: '#1F2328',
    secondary: '#656D76',
    faint: '#8C959F',
    accent: '#1A7F37',
    accentDeep: '#0F5323',
    accentSoft: '#40C463',
    accentPale: '#9BE9A8',
    onAccent: '#FFFFFF',
    iconTile: '#0D1117',
    iconTileText: '#FFFFFF',
    surface: '#F6F8FA',
    surfaceRaised: '#FFFFFF',
    // GitHub's light contribution calendar: empty, then levels 1-4.
    squares: ['#EBEDF0', '#9BE9A8', '#40C463', '#30A14E', '#216E39'],
    // Six distinguishable language tones inside the green family; the last is neutral "Other".
    languages: ['#1A7F37', '#40C463', '#0F5323', '#9BE9A8', '#2DA44E', '#6E7781'],
    line: '#D0D7DE',
    shadow: '#1F2328',
    logo: '#1F2328',
  },
  dark: {
    mode: 'dark',
    card: '#0D1117',
    border: '#30363D',
    text: '#E6EDF3',
    secondary: '#8B949E',
    faint: '#6E7681',
    accent: '#39D353',
    accentDeep: '#196C2E',
    accentSoft: '#56D364',
    accentPale: '#AFF5B4',
    onAccent: '#0D1117',
    iconTile: '#000000',
    iconTileText: '#E6EDF3',
    surface: '#161B22',
    surfaceRaised: '#21262D',
    // GitHub's dark contribution calendar: empty, then levels 1-4.
    squares: ['#161B22', '#0E4429', '#006D32', '#26A641', '#39D353'],
    languages: ['#39D353', '#7EE787', '#2EA043', '#AFF5B4', '#1F883D', '#8B949E'],
    line: '#30363D',
    shadow: '#000000',
    logo: '#E6EDF3',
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

/** GitHub Linguist language dot colours for project cards. */
export const LANGUAGE_COLORS = {
  Java: '#B07219',
  JavaScript: '#F1E05A',
  TypeScript: '#3178C6',
  CSS: '#663399',
  HTML: '#E34C26',
  default: '#2DA44E',
};
