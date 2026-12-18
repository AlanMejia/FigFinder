# FigFinder

An accessible, on-device **fig (*Ficus carica*) variety identifier** built as a Web App / PWA.
Users run matching directly in their browser with **$0 server AI inference cost**, and curators manage varieties cleanly without automated scraping.

## Project Structure

- `app/` — Mobile- & desktop-friendly PWA (`index.html`, `styles.css`, `app.js`, `matcher.js`, `sw.js`, `manifest.json`)
  - Instant on-device canvas color & pattern matcher (0 KB download, works offline)
  - Optional in-browser neural vision loader (`Transformers.js` / ONNX) ready for curated photo embeddings
  - Large typography, high contrast, and simple tap-friendly helper filters designed for older growers
- `data/varieties.json` — Curated seed catalog (12 classic fig varieties with synonyms, traits, and visual signatures)
- `schema/variety.schema.json` — JSON Schema defining standardized fig traits and photo metadata
- `curation/` — Manual curation tools (no scraping):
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
