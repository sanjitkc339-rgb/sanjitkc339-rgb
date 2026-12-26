import { Card } from '../svg.mjs';
import { LANGUAGE_COLORS } from '../theme.mjs';
import { fitLines, fitPathStart, n } from '../util.mjs';

const W = 630;
const H = 228;
const MARGIN = 28;
const HEADING_W = 1280;
const HEADING_H = 88;

/** Small heading card that introduces the project grid (itself animated on the shared 12 s clock). */
export function buildProjectsHeading(config, view, theme) {
  const t = theme;
  const count = (config.projects ?? []).length;
  const card = new Card({
    width: HEADING_W,
    height: HEADING_H,
    theme: t,
    title: `${config.fullName} — projects`,
    desc: `Projects section heading: ${count} featured repositories. Each project card below links to its GitHub repository.`,
  });

  const pop = card.addBuild('projectsHeadingMark', 1, {
    start: 0.32,
    ripple: 0,
    pop: 0.42,
    clearStart: 10.05,
    clearDur: 0.45,
    fromScale: 0.2,
    peakScale: 1.18,
    clearScale: 0.3,
  });
  const fade = card.addFade('projectsHeadingFade', 3, {
    start: 0.4,
    ripple: 0.28,
    fadeDur: 0.4,
    rise: 7,
    clearStart: 10.05,
    clearDur: 0.42,
  });

  const label = 'projects';
  const labelX = 49;
  const labelSize = 20;
  const labelW = label.length * labelSize * 0.6;
  const command = 'ls ~/projects';
  const commandX = labelX + labelW + 14;
  const rightText = `${count} featured ${count === 1 ? 'repository' : 'repositories'} · click a card to open GitHub`;

  card.add(`<rect class="${pop(0)}" x="32" y="30" width="9" height="9" rx="1.5" fill="${t.accent}"/>`);
  card.add(`<g class="${fade(0)}">${card.text(labelX, 40, label, { size: labelSize, weight: 700, fill: t.text })}</g>`);
  card.add(`<g class="${fade(0.5)}">${card.text(commandX, 40, command, { size: 14, weight: 500, fill: t.secondary })}</g>`);
  card.add(
    `<g class="${fade(1)}">${card.text(HEADING_W - 32, 40, rightText, {
      size: 13,
      weight: 500,
      fill: t.secondary,
      anchor: 'end',
    })}</g>`,
  );
  return card;
}

/** Half-width project card: name, repository path, description, language dot and tags. */
export function buildProject(project, index, config, theme) {
  const t = theme;
  const name = String(project.name || project.repo || 'project');
  const repoPath = `${config.username}/${project.repo || name}`;
  const description = String(project.description || '');
  const language = String(project.language || '');
  const tags = (project.tags ?? []).map(String).filter(Boolean).slice(0, 4);

  const descSize = 15.5;
  const descLineH = 25.5;
  const descLines = description ? fitLines(description, descSize, W - MARGIN * 2, 3) : [];

  const card = new Card({
    width: W,
    height: H,
    theme: t,
    title: `${name} — project card`,
    desc: `Project card for ${name} (${repoPath}). ${description}${language ? ` Main language: ${language}.` : ''}${
      tags.length ? ` Tags: ${tags.join(', ')}.` : ''
    } Opens ${project.url} in a new GitHub tab.`,
  });

  // Header row: accent mark, project name, repository path.
  const nameSize = 22;
  const repoSize = 12.5;
  const nameCharW = nameSize * 0.6;
  const repoCharW = repoSize * 0.6;
  const repoRight = W - MARGIN;
  const maxHeader = repoRight - (MARGIN + 18) - 16;
  let nameText = name;
  let repoText = repoPath;
  if (nameText.length * nameCharW + repoText.length * repoCharW > maxHeader) {
    const repoChars = Math.floor((maxHeader - nameText.length * nameCharW) / repoCharW);
    if (repoChars >= 10) {
      repoText = fitPathStart(repoText, repoChars);
    } else {
      nameText = `${nameText.slice(0, Math.max(4, Math.floor((maxHeader * 0.55) / nameCharW))).trimEnd()}…`;
      repoText = fitPathStart(repoText, Math.max(6, Math.floor((maxHeader - nameText.length * nameCharW) / repoCharW)));
    }
  }

  const markPop = card.addBuild('projectMark', 1, {
    start: 0.36,
    ripple: 0,
    pop: 0.42,
    clearStart: 10.05,
    clearDur: 0.45,
    fromScale: 0.2,
    peakScale: 1.18,
    clearScale: 0.3,
  });
  const headFade = card.addFade('projectHead', 2, {
    start: 0.46,
    ripple: 0.2,
    fadeDur: 0.4,
    rise: 6,
    clearStart: 10.05,
    clearDur: 0.42,
  });
  card.add(`<rect class="${markPop(0)}" x="${MARGIN}" y="30" width="10" height="10" rx="2" fill="${t.accent}"/>`);
  card.add(
    `<g class="${headFade(0)}">${card.text(MARGIN + 18, 42, nameText, { size: nameSize, weight: 700, fill: t.text })}</g>`,
  );
  card.add(
    `<g class="${headFade(1)}">${card.text(repoRight, 41, repoText, {
      size: repoSize,
      weight: 500,
      fill: t.secondary,
      anchor: 'end',
    })}</g>`,
  );

  // Description: up to three wrapped lines, each fading in in order.
  const descFade = card.addFade('projectDesc', Math.max(1, descLines.length), {
    start: 0.74,
    ripple: 0.34,
    fadeDur: 0.42,
    rise: 8,
    clearStart: 10.05,
    clearDur: 0.42,
  });
  if (descLines.length) {
    card.add(
      descLines
        .map(
          (line, i) =>
            `<g class="${descFade(descLines.length === 1 ? 0 : i / (descLines.length - 1))}">${card.text(
              MARGIN,
              88 + i * descLineH,
              line,
              { size: descSize, weight: 500, fill: t.text },
            )}</g>`,
        )
        .join('\n'),
    );
  }

  // Footer row: language dot + name on the left, tag pills right-aligned.
  const langFade = card.addFade('projectLang', 1, {
    start: 1.2,
    ripple: 0,
    fadeDur: 0.42,
    rise: 6,
    clearStart: 10.05,
    clearDur: 0.42,
  });
  const languageColor = LANGUAGE_COLORS[language] ?? LANGUAGE_COLORS.default;
  if (language) {
    card.add(
      `<g class="${langFade(0)}">` +
        `<circle cx="${MARGIN + 5}" cy="196.5" r="5" fill="${languageColor}"/>` +
        card.text(MARGIN + 18, 201.5, language, { size: 15, weight: 600, fill: t.secondary }) +
        `</g>`,
    );
  }

  if (tags.length) {
    const tagSize = 13;
    const tagH = 30;
    const tagY = 182;
    const tagGap = 8;
    const widths = tags.map((tag) => Math.round((tag.length * tagSize * 0.6 + 24) * 10) / 10);
    const totalTagW = widths.reduce((sum, width) => sum + width, 0) + tagGap * (tags.length - 1);
    let tx = repoRight - totalTagW;
    const tagPop = card.addBuild('projectTag', tags.length, {
      start: 1.34,
      ripple: 0.36,
      pop: 0.36,
      clearStart: 10.05,
      clearDur: 0.45,
      fromScale: 0.3,
      peakScale: 1.08,
      clearScale: 0.45,
    });
    tags.forEach((tag, i) => {
      const width = widths[i];
      const x = tx;
      tx += width + tagGap;
      const cls = tagPop(tags.length === 1 ? 0 : i / (tags.length - 1));
      card.add(
        `<g class="${cls}">` +
          `<rect x="${n(x)}" y="${tagY}" width="${n(width)}" height="${tagH}" rx="10" fill="${t.surface}" stroke="${t.border}" stroke-width="1.4"/>` +
          card.text(x + width / 2, tagY + 19.5, tag, {
            size: tagSize,
            weight: 600,
            fill: t.secondary,
            anchor: 'middle',
          }) +
          `</g>`,
      );
    });
  }

  return card;
}

export const PROJECT_CARD_SIZE = { width: W, height: H };
