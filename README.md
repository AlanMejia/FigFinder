# FigFinder

An accessible, offline-ready **fig (*Ficus carica*) variety guide and rule-based identifier** built as a Web App / PWA.
All photo color sampling and botanical trait matching runs deterministically in the user's browser with **no AI/ML models** and no server backend.

## Project Structure

- `app/` — Mobile- & desktop-friendly PWA (`index.html`, `styles.css`, `app.js`, `matcher.js`, `sw.js`, `manifest.json`)
  - Deterministic on-device HTML5 canvas color & stripe pattern matcher paired with botanical trait filters (0 KB external dependencies, works offline)
  - Large typography, high contrast, and tap-friendly helper filters designed for older growers
- `data/varieties.json` — Curated catalog of fig varieties with synonyms, traits, and visual color signatures
- `schema/variety.schema.json` — JSON Schema defining standardized fig traits and photo metadata
- `curation/` — Manual curation tools:
  - `curation/TAXONOMY_GUIDE.md` — How to organize photos, aliases, traits, and credits
  - `curation/curate.html` — Browser form to add validated varieties and download an updated `varieties.json`
- `serve.ps1` — Zero-dependency Windows PowerShell static server

## Running Locally (Zero Dependencies)

From PowerShell in this repository root:

```powershell
powershell -ExecutionPolicy Bypass -File .\serve.ps1 -Port 8080
```

Then open in your browser:
- **FigFinder App:** `http://localhost:8080/app/`
- **Manual Curation Tool:** `http://localhost:8080/curation/curate.html`

> Or use any static server (`npx serve`, `python -m http.server`, Cloudflare Pages, Vercel, GitHub Pages).

## License

Licensed under the [Apache License, Version 2.0](LICENSE). Individual reference photos under `data/photos/` remain subject to the licenses and attributions noted in each folder's `sources.txt`.
