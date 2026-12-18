# FigFinder Manual Curation & Taxonomy Guide

This project intentionally avoids automated scraping. Clean, verified, well-attributed photos from trusted growers and communities beat huge noisy datasets every time.

## 1. Folder Layout for Curated Photos

Place your verified photos inside `data/photos/<variety-id>/` using consistent filenames:

```text
data/
  varieties.json
  photos/
    black-madeira/
      exterior_ripe_01.jpg
      interior_cut_01.jpg
      leaf_01.jpg
      sources.txt
    chicago-hardy/
      exterior_ripe_01.jpg
      interior_cut_01.jpg
      sources.txt
```

### Recommended Photo Angles (Per Variety)
Try to curate **at least 3 photos** per variety:
1. `exterior_ripe_*.jpg` — Ripe whole fig in natural daylight (no heavy flash), ideally showing skin color, neck, and ostiole (eye).
2. `interior_cut_*.jpg` — Freshly halved fig showing pulp color, hollow vs. dense center, and seed texture.
3. `leaf_*.jpg` — Mature sun-grown leaf laid flat against a neutral background.

Always keep a short `sources.txt` in each variety folder noting who took the photo, permission/source thread, and whether the tree was confirmed true-to-type.

---

## 2. How to Organize Synonyms & Lookalikes

Many fig varieties circulate under multiple regional or nursery names:
- Put the **most widely accepted cultivar name** in `name` (e.g., `Black Madeira`).
- Put **all known synonyms and spelling variants** in `aliases` (e.g., `["Figo Preto", "Madeira Black", "Black Madeira UCD"]`).
- When two cultivars have debated synonymy (for example, *Mt. Etna* types like *Chicago Hardy* vs. *Sal's Gene* vs. *Marseilles Black VS*), keep separate entries only if trusted growers document consistent differences, and mention lookalikes in `identifying_tips`.

---

## 3. Standardized Trait Vocabulary

Use the exact values below (or use `curation/curate.html`, which enforces them automatically):

- **Skin Colors (`skin_colors`):** `black`, `dark_purple`, `purple_brown`, `brown`, `amber_gold`, `yellow`, `green`, `striped`
- **Pulp Colors (`pulp_colors`):** `dark_red`, `strawberry_red`, `pink`, `amber`, `honey_yellow`, `clear_white`
- **Flavor Groups (`flavor_group`):**
  - `berry` — Rich dark berry/jammy flavor (e.g., Black Madeira, Violette de Bordeaux)
  - `adriatic` — Bright, sweet-tart strawberry/cherry jam with green/yellow skin (e.g., Adriatic JH, Green Ischia)
  - `honey` — Golden/amber honeyed sweetness (e.g., Kadota, Marseille, Desert King)
  - `sugar` — Classic caramel/brown-sugar sweetness (e.g., Celeste, Brown Turkey)
- **Ostiole / Eye (`ostiole_eye`):** `closed`, `small`, `medium`, `open`
- **Neck Length (`neck_length`):** `none`, `short`, `medium`, `long`
- **Fruit Size (`fruit_size`):** `small`, `medium`, `large`
- **Leaf Lobes (`leaf_lobes`):** Array of lobe counts typically seen on the tree, e.g. `[3, 5]`

---

## 4. Quality Checklist Before Marking a Variety `verified`
- [ ] At least 1 ripe exterior photo and 1 cut interior photo
- [ ] Fruit is genuinely ripe (not underripe green or overripe mush)
- [ ] Photo provenance/credit is recorded in `sources.txt`
- [ ] Skin color, pulp color, eye size, and aliases are filled in
- [ ] `identifying_tips` notes how to tell it apart from common lookalikes
