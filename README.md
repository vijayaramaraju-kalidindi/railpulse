# RailPulse — Live Indian Railways Radar & 3D Explorer

An interactive, map-first Indian Railways live radar and 3D explorer inspired by [trainradar.co.in](https://trainradar.co.in/) and aviation tracking experiences, built with **Next.js 16 (App Router + Turbopack)**, **TypeScript**, **Tailwind CSS v4**, **MapLibre GL JS**, **Three.js**, and **Motion**.

Engineered using frontend architecture, design-system, motion, performance, and deployment practices selected from [`affaan-m/everything-claude-code`](https://github.com/affaan-m/everything-claude-code).

## Highlights

- **GPU-Accelerated WebGL Radar Map** — 1,188 Indian Railways services (including 40 curated Vande Bharat corridors, Rajdhani, Shatabdi, Express, Passenger, Suburban, and Special trains) and 1,804 stations gliding along real CC0 track corridors via MapLibre GL GeoJSON layers.
- **Full Light / Dark / System Themes** — Frosted-glass HUD powered by OpenFreeMap Liberty & Dark vector styles, optional AWS Terrarium terrain hillshade, delay glow halos, and 3D building extrusions.
- **Time-Travel IST Clock** — Live `Asia/Kolkata` clock with scrubbing (`00:00–23:59`), previous/next day switching, and `1× / 10× / 60× / 300×` simulation playback.
- **Search & "Ask the Map"** — Instant train/station lookup plus natural-language queries (e.g., *"Fastest train in Goa right now"*, *"Vande Bharat trains in Maharashtra"*, *"How many trains are near Bengaluru?"*).
- **Trains Between Stations** — Origin/destination finder across full intermediate stop chains with swap and duration/departure sorting.
- **Train Detail View** — Highlighted travelled/remaining route geometry, **Stops** timeline, **Coach Formation** diagram, **Speed Profile** chart, and 7-day simulated punctuality breakdown.
- **Station Detail & Departure Board** — Authentic bilingual yellow-and-black Indian Railways station nameboard plus live 4-hour **All / Dep / Arr / Pass** board.
- **Nearby Radar ("What just passed?")** — On-device geolocation, click-to-pin map mode, 5 major presets, adjustable radius ring (`15–150 km`), and approaching/passing list.
- **Ride 3D (Three.js)** — Fullscreen animated locomotive/Vande Bharat rake with OHE catenary masts, procedural Western Ghats/foliage scenery, **Day / Sunset / Night** lighting (with glowing headlight & windows), and **7 camera presets** (`Chase`, `Front`, `Window`, `Side`, `Orbit`, `Aerial`, `Map`).
- **Mystery Station & Rail Passport** — Interactive aerial-yard guessing puzzle plus local-only digital journey ticket log.

## ECC Skills Applied

From `affaan-m/everything-claude-code`:
- `frontend-design-direction` & `design-system` (`DESIGN.md`, `design-tokens.json`, zero AI-slop)
- `make-interfaces-feel-better` & `motion-patterns` (`tabular-nums`, concentric radii, explicit `transition-property`, `AnimatePresence`, `layoutId`)
- `frontend-patterns`, `react-performance`, & `nextjs-turbopack` (code-split WebGL bundles, zero waterfalls, parallel fetches)
- `deployment-patterns` (CI workflow, clean Vercel + GitHub continuous sync)

## Data Sources & Attribution

- Track corridors, stations & timetables: [DataMeet Railways](https://github.com/datameet/railways) (**CC0 Public Domain**) + curated Vande Bharat corridor metadata.
- Vector basemaps: [OpenFreeMap](https://openfreemap.org/) / OpenStreetMap.
- Terrain elevation: Mapzen / AWS Open Data Terrarium DEM.

> Note: Train positions, speeds, and delays are modeled continuously from published corridor schedules and distances for visualization purposes rather than live NTES GPS feeds.

## Local Development

```bash
npm install
npm run dev      # http://localhost:3000 (Turbopack)
npx vitest run   # Unit tests for rail-engine
npx tsc --noEmit # TypeScript strict check
npm run lint     # ESLint
npm run build    # Production build
```

To rebuild the compact public JSON assets from raw DataMeet CC0 files:
```bash
node scripts/build-rail-data.mjs
```

## License

MIT — see [LICENSE](./LICENSE).
