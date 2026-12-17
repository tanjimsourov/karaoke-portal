# Karaoke Portal — frontend demo

Angular 21 frontend based on the supplied KaraokePortal codebase. The guided guest flow supports MP3 and music video demos, category search, theme and song selection, paired screen selection, optional recording consent, and playback controls.

This is a browser demo. Login accepts any nonempty code, and booking, media, recording, screen routing, and signage restoration are simulated. Do not enter real staff credentials or use this for a live room.

## Deploy on Render

This repository includes `render.yaml`. In Render, select **New → Blueprint**, connect this repository, and apply the blueprint. It creates a static site with:

- Build command: `npm ci && npm run build`
- Publish directory: `dist/karaokePortal/browser`

Alternatively, create a Render **Static Site** and enter those two settings manually. Use the repository's `main` branch. The app uses hash routing, so no URL rewrite is required.

## Run locally

Use Node 22.12 or newer.

```sh
npm ci
npm start
```

Open `http://localhost:4201/` and enter `demo` as the code.

## Verify

```sh
npm test
npm run build
python tests/browser_e2e.py --target angular --url http://localhost:4201
```

Start the local server before the browser test. The last verified run passed 29 unit tests, the production build, and 26 Chromium acceptance checks across four viewport sizes and five simulated booking scenarios.
