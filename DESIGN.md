# RailPulse Design System

Built using principles from `affaan-m/everything-claude-code` (`frontend-design-direction`, `design-system`, `make-interfaces-feel-better`, `motion-patterns`, `react-performance`, `nextjs-turbopack`).

## 1. Design Direction & Evidence Contract

- **Product Surface**: Map-first, full-viewport real-time Indian Railways explorer, live simulator, station board, and 3D ride viewer.
- **Primary User Job**: Immediately see what trains are running across India, tap any train or station to inspect live speed/route/board, find what just passed nearby, ask natural-language questions about the network, or ride a train in 3D.
- **Tone**: Utilitarian precision meets warm cartographic polish — inspired by modern aviation radars and Apple Maps' translucent frosted HUD.
- **Memorable Details**:
  1. Authentic **yellow-and-black Indian Railways station nameboards** (bilingual Devanagari + English) in Station Detail views.
  2. Color-coded heading-rotated live train markers gliding smoothly across real track geometries at 60 FPS with GPU-driven GeoJSON updates.
  3. **Ride 3D** WebGL scene with articulated WAP-7 / Vande Bharat consist, OHE catenary masts, dynamic Day/Sunset/Night lighting, and 7 camera angles.
- **Target Viewports**: Desktop (`1280×800`, `1440×900`) with a floating `392px` left glass explorer; Mobile (`390×844`) with a draggable bottom sheet.

## 2. Anti-AI-Slop Guardrails

- Zero marketing hero sections blocking the map; the live tool **is** the first viewport.
- No purple-to-blue decorative blobs or nested cards-inside-cards.
- Every color token serves a clear semantic purpose (train category, live status, delay severity, or surface elevation).
- Strict `tabular-nums` on every train number, clock, speed, ETA, and live count so updating values never jitter horizontally.
- Concentric border radii (`outer = inner + padding`) across panels (`20px`), inner cards (`14px`), and icon controls (`10px`).
- Explicit `transition-property` (never `transition: all`) and full `prefers-reduced-motion` support.

## 3. Content State Matrix

| State | Behavior |
| --- | --- |
| Loading | Full-bleed base map shell + subtle live loading indicator pill; instant hydration from static JSON. |
| Empty | Clear guidance + one-click action (e.g., reset filters, try a preset location, add first Rail Passport journey). |
| Error | Graceful fallback (e.g., WebGL notice or geolocation permission hint) with clickable preset alternatives. |
| Partial | Clearly distinguish simulated schedule-based telemetry (`≈ km/h`, estimated IST times) from direct GPS feeds. |
| Success | Instant route focus, toast confirmation for Share / Save / Passport actions. |
| Permission | Geolocation stays 100% on-device; users can always pick a map pin or station preset without granting location. |

## 4. Train Category Palette

| Category | Light Hex | Dark Hex | Meaning |
| --- | --- | --- | --- |
| Vande Bharat | `#0066ff` | `#3b82f6` | Semi-high-speed EMU trainsets |
| Rajdhani | `#e11d48` | `#fb7185` | Premier capital connectors |
| Shatabdi | `#7c3aed` | `#a78bfa` | Day intercity fast trains |
| Express | `#ea580c` | `#fb923c` | Superfast, Mail, Express, Duronto |
| Passenger | `#16a34a` | `#4ade80` | Slow/stopping passenger services |
| Suburban | `#0d9488` | `#2dd4bf` | EMU/MMTS/MEMU commuter networks |
| Special | `#db2777` | `#f472b6` | Festival & holiday specials |
| Parcel | `#92400e` | `#d97706` | Freight/parcel express services |
