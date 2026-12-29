# Setup & publishing

Everything is generated from this repository: the card sources live in `profile/`, the card output in `profile/cards/`, and `README.md` at the root is the profile README itself. There is no hand-edited README.

**Status:** live at [github.com/sanjitkc339-rgb](https://github.com/sanjitkc339-rgb) (repo: [sanjitkc339-rgb/sanjitkc339-rgb](https://github.com/sanjitkc339-rgb/sanjitkc339-rgb)). The publishing steps below were done once and are kept for reference.

## Publish the profile repo (one time)

1. On GitHub create a **public** repository named exactly **`sanjitkc339-rgb`** (same as the username) under the `sanjitkc339-rgb` account. Do not add a README, `.gitignore` or license when creating it.
2. Push this repository's `main` branch:

   ```bash
   git remote add origin https://github.com/sanjitkc339-rgb/sanjitkc339-rgb.git
   git push -u origin main
   ```

3. In the repo open **Settings → Actions → General → Workflow permissions** and select **Read and write permissions**, then save. The workflow uses the built-in `GITHUB_TOKEN` (`permissions: contents: write`) to refresh the cards and commit them.

No personal access token or repository secret is needed.

## Daily refresh

`.github/workflows/profile-cards.yml` runs:

- every day at **03:23 UTC** (09:08 Nepal time),
- on **Actions → Update profile cards → Run workflow**,
- on pushes that change `profile/**`, except generated `profile/cards/**` and `profile/preview.html` (so bot commits do not loop).

The job runs `npm ci`, `npm run fetch` (GitHub GraphQL API using `GITHUB_TOKEN`), `npm run render`, `npm run check`, and commits `README.md`, `profile/cards/` and `profile/preview.html` only when they changed.

## Local commands

Node.js 22 or newer is required.

```bash
npm ci
npm run snapshot   # real public GitHub data without a token (REST + contributions page)
npm run render     # writes README.md, profile/cards/*.svg and profile/preview.html
npm run check      # validates SVGs, README, preview and that numbers match the data file
npm run preview    # http://localhost:4173/profile/preview.html
```

- `npm run fetch` uses `GITHUB_TOKEN` (GraphQL, includes private contributions and all repos). Without a token it prints a note and exits 0.
- `npm run snapshot` is the local token-free alternative. It stores its result in `profile/data/github.json` with `source: "public-snapshot"`; the workflow overwrites that file with GraphQL data when it runs.
- If `profile/data/github.json` is missing locally, `npm run render` falls back to deterministic sample data and labels the Stats, Languages and Streak cards with **SAMPLE DATA**. Inside GitHub Actions a missing or sample data file makes the render fail instead.

## Editing content

- Personal details, the plain README intro, about commits, stack, projects and links live in `profile/config.json`.
- Palette and typography live in `profile/lib/theme.mjs` (GitHub-inspired green + black light/dark themes) and `profile/lib/svg.mjs`.
- Card layouts live in `profile/lib/cards/`. The README opens with a plain centered intro from `intro` in `profile/config.json`; the cards follow.

After editing, run `npm run render && npm run check` and refresh the preview.
