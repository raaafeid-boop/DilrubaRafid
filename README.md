# Our Journey to Forever — Rafid ♥ Dilruba

Interactive 3D papercraft wedding invitation built with React, TypeScript, Tailwind CSS, and Vite.

## Deploy to GitHub Pages

### Option 1: Automatic / 1-Click via GitHub Actions (Recommended)
1. Push this project to a GitHub repository (`main` or `master` branch).
2. In your GitHub repository, open **Settings → Pages**.
3. Under **Build and deployment → Source**, choose **GitHub Actions** (do **not** choose *Deploy from a branch* on `/ (root)`, because Vite needs to build `dist/` first).
4. Push a commit or click **Actions → Deploy to GitHub Pages → Run workflow**.

> Note: `.github/workflows/deploy.yml` includes `enablement: true` so GitHub Actions automatically configures Pages when repo permissions allow it.

### Option 2: 1-Command CLI Deploy (`gh-pages` branch)
```bash
npm install
npm run deploy
```
Then set **Settings → Pages → Source** to **Deploy from a branch** (`gh-pages` / `/ (root)`).

## Local Development

```bash
npm install
npm run dev
```
