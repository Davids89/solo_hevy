# Solo Hevy

Personal gym logbook, installable PWA for one iPhone. No backend: data lives in IndexedDB on the device. See `docs/product.md`.

## Run
    npm install
    npm run dev        # http://localhost:5173/solo_hevy/
    npm test           # node --test (pure logic in src/logic.ts)
    npm run build      # type-check + production build into dist/
    npm run icons      # regenerate placeholder icons in public/

Dev only: in the browser console run `seed(600)` to insert 600 fake workouts (not included in the build).

## Deploy (GitHub Pages)
1. Push to a public repo whose name matches `REPO` in `vite.config.ts` (default `solo_hevy`). If the repo has another name, change that one constant (it drives Vite `base` and the manifest `scope`/`start_url`).
2. Repo Settings, Pages, Source: "GitHub Actions". `.github/workflows/deploy.yml` builds and deploys on every push to `main`.
3. On the iPhone open `https://davids89.github.io/solo_hevy/` in Safari, Share, Add to Home Screen, and open it from the icon.

**Warning: the URL must never change after you install the app** (repo name, user name, custom domain). Data is tied to the origin; a new URL means an empty app. Export a backup from Settings regularly.
