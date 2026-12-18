/**
 * On-Device Fig Matcher
 *
 * Tier 1 (Always Available, 0 KB download, 100% offline):
 *   Samples uploaded photo colors (outer/overall & center region) on an HTML5 canvas
 *   and combines visual color/stripe similarity with optional user trait selections.
 *
 * Tier 2 (Progressive Upgrade for Curated Photo Libraries):
 *   Optional Transformers.js / ONNX WebGPU-WASM vision encoder that computes neural
 *   image embeddings in-browser once real curated reference embeddings are bundled.
 */

function hexToRgb(hex) {
  const clean = (hex || '#777777').replace('#', '');
  const num = parseInt(clean, 16);
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255
  };
}

function rgbToHex(r, g, b) {
  const toHex = (v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

function rgbToHsl(r, g, b) {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === rn) h = (gn - bn) / d + (gn < bn ? 6 : 0);
    else if (max === gn) h = (bn - rn) / d + 2;
    else h = (rn - gn) / d + 4;
    h *= 60;
  }
  return { h, s, l };
}

function colorDistance(c1, c2) {
  const dr = c1.r - c2.r;
  const dg = c1.g - c2.g;
  const db = c1.b - c2.b;
  // Weighted Euclidean distance (0 to ~441)
  return Math.sqrt(2 * dr * dr + 4 * dg * dg + 3 * db * db) / 3;
}

function classifyColorBucket(rgb) {
  const { h, s, l } = rgbToHsl(rgb.r, rgb.g, rgb.b);
  if (l < 0.22) return 'black_or_dark_purple';
  if (h >= 330 || h < 20) {
    if (s > 0.35 && l > 0.25 && l < 0.65) return 'red_or_pink';
    return 'brown_or_purple_brown';
  }
  if (h >= 20 && h < 45) {
    return l > 0.55 ? 'amber_gold' : 'brown_or_purple_brown';
  }
  if (h >= 45 && h < 72) return 'yellow';
  if (h >= 72 && h < 165) return 'green';
  if (h >= 245 && h < 330) return 'dark_purple';
  return 'neutral';
}

/**
 * Analyze an HTMLImageElement purely on-device using an offscreen canvas.
 */
export function analyzeImageOnDevice(imgElement) {
  const size = 96;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(imgElement, 0, 0, size, size);

  const { data } = ctx.getImageData(0, 0, size, size);

  let outerR = 0, outerG = 0, outerB = 0, outerCount = 0;
  let centerR = 0, centerG = 0, centerB = 0, centerCount = 0;
  const colMeans = new Array(size).fill(0);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const r = data[idx];
      const g = data[idx + 1];
      const b = data[idx + 2];
      const a = data[idx + 3];
      if (a < 128) continue;

      const { l, s } = rgbToHsl(r, g, b);
      // Skip near-white or near-black background margins when sampling fruit center
      const isNearWhite = l > 0.92 && s < 0.15;
      const dx = (x - size / 2) / (size / 2);
      const dy = (y - size / 2) / (size / 2);
      const dist = Math.sqrt(dx * dx + dy * dy);

      colMeans[x] += (r + g + b) / (3 * size);

      if (dist < 0.38 && !isNearWhite) {
        centerR += r;
        centerG += g;
        centerB += b;
        centerCount++;
      } else if (dist >= 0.38 && dist < 0.85 && !isNearWhite) {
        outerR += r;
        outerG += g;
        outerB += b;
        outerCount++;
      }
    }
  }

  // Fallback if image was mostly white/uniform
  if (centerCount === 0) {
    centerR = outerR || 120;
    centerG = outerG || 90;
    centerB = outerB || 100;
    centerCount = outerCount || 1;
  }
  if (outerCount === 0) {
    outerR = centerR;
    outerG = centerG;
    outerB = centerB;
    outerCount = centerCount;
  }

  const centerRgb = {
    r: centerR / centerCount,
    g: centerG / centerCount,
    b: centerB / centerCount
  };
  const outerRgb = {
    r: outerR / outerCount,
    g: outerG / outerCount,
    b: outerB / outerCount
  };

  // Detect strong horizontal alternating light/dark stripes across center columns
  let stripeTransitions = 0;
  for (let x = 21; x < 75; x++) {
    if (Math.abs(colMeans[x] - colMeans[x - 1]) > 7) {
      stripeTransitions++;
    }
  }

  const centerBucket = classifyColorBucket(centerRgb);
  const outerBucket = classifyColorBucket(outerRgb);

  return {
    centerRgb,
    outerRgb,
    centerHex: rgbToHex(centerRgb.r, centerRgb.g, centerRgb.b),
    outerHex: rgbToHex(outerRgb.r, outerRgb.g, outerRgb.b),
    centerBucket,
    outerBucket,
    likelyCutInterior: centerBucket === 'red_or_pink' && outerBucket !== 'red_or_pink',
    stripeSignal: stripeTransitions > 14
  };
}

const SKIN_LABELS = {
  black: 'Black',
  dark_purple: 'Dark purple',
  purple_brown: 'Purple-brown',
  brown: 'Brown',
  amber_gold: 'Amber / gold',
  yellow: 'Yellow',
  green: 'Green',
  striped: 'Striped'
};

const PULP_LABELS = {
  dark_red: 'Dark red',
  strawberry_red: 'Strawberry red',
  pink: 'Pink',
  amber: 'Amber',
  honey_yellow: 'Honey yellow',
  clear_white: 'Pale / white'
};

export function cosineSimilarity(a, b) {
  if (!a || !b || a.length !== b.length) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom > 0 ? dot / denom : 0;
}

/**
 * Score all varieties using on-device photo analysis, optional neural embeddings,
 * and optional trait filters.
 */
export function rankVarieties(
  varieties,
  imageAnalysis,
  userTraits = {},
  neuralQueryEmbedding = null,
  referenceEmbeddings = null
) {
  const hasNeural = Boolean(
    neuralQueryEmbedding &&
    referenceEmbeddings &&
    referenceEmbeddings.size > 0
  );

  const results = varieties.map((variety) => {
    let score = 0;
    let maxPossible = 0;
    const reasons = [];
    const { traits, visual_signature: vis } = variety;

    // 1. User-selected traits (high signal, clear & trustworthy)
    if (userTraits.skinColor) {
      maxPossible += 35;
      if (traits.skin_colors.includes(userTraits.skinColor)) {
        score += 35;
        reasons.push(`Matches ${SKIN_LABELS[userTraits.skinColor] || userTraits.skinColor} skin`);
      }
    }

    if (userTraits.pulpColor) {
      maxPossible += 35;
      if (traits.pulp_colors.includes(userTraits.pulpColor)) {
        score += 35;
        reasons.push(`Matches ${PULP_LABELS[userTraits.pulpColor] || userTraits.pulpColor} interior`);
      }
    }

    if (userTraits.hasStripes !== null && userTraits.hasStripes !== undefined) {
      maxPossible += 20;
      if (traits.has_stripes === userTraits.hasStripes) {
        score += 20;
        reasons.push(traits.has_stripes ? 'Has striped skin pattern' : 'Solid (non-striped) skin');
      }
    }

    if (userTraits.ostioleEye) {
      maxPossible += 15;
      if (traits.ostiole_eye === userTraits.ostioleEye) {
        score += 15;
        reasons.push(`Matches ${traits.ostiole_eye} eye (ostiole)`);
      }
    }

    if (userTraits.leafLobes) {
      maxPossible += 10;
      if ((traits.leaf_lobes || []).includes(Number(userTraits.leafLobes))) {
        score += 10;
        reasons.push(`Often shows ${userTraits.leafLobes}-lobed leaves`);
      }
    }

    // 2. Neural vision embedding similarity (when loaded and reference photos exist)
    let bestNeural = null;
    if (hasNeural) {
      maxPossible += 75;
      const refs = referenceEmbeddings.get(variety.id) || [];
      for (const ref of refs) {
        const sim = cosineSimilarity(neuralQueryEmbedding, ref.vector);
        if (!bestNeural || sim > bestNeural.sim) {
          bestNeural = { sim, path: ref.path, angle: ref.angle };
        }
      }
      if (bestNeural) {
        // DINOv2 cosine similarity on real fig photos typically spans ~0.45–0.92
        const normalized = Math.max(0, Math.min(1, (bestNeural.sim - 0.45) / 0.47));
        score += normalized * 75;
        const pct = Math.round(Math.max(0, Math.min(100, bestNeural.sim * 100)));
        const fileName = bestNeural.path.split('/').pop();
        reasons.push(`Neural model similarity: ${pct}% (closest ref: ${fileName})`);
      }
    }

    // 3. On-device canvas color signature matching
    if (imageAnalysis) {
      const colorWeight = hasNeural ? 20 : 45;
      maxPossible += colorWeight;
      const skinRgb = hexToRgb(vis.skin_hex);
      const skinSecRgb = hexToRgb(vis.skin_secondary_hex || vis.skin_hex);
      const pulpRgb = hexToRgb(vis.pulp_hex);

      const outerSkinDist = Math.min(
        colorDistance(imageAnalysis.outerRgb, skinRgb),
        colorDistance(imageAnalysis.outerRgb, skinSecRgb)
      );
      const centerSkinDist = Math.min(
        colorDistance(imageAnalysis.centerRgb, skinRgb),
        colorDistance(imageAnalysis.centerRgb, skinSecRgb)
      );
      const centerPulpDist = colorDistance(imageAnalysis.centerRgb, pulpRgb);

      // If photo appears to be a cut cross-section, compare center to pulp & rim to skin
      const bestVisualDist = imageAnalysis.likelyCutInterior
        ? (centerPulpDist * 0.65 + outerSkinDist * 0.35)
        : Math.min(centerSkinDist, outerSkinDist);

      const visualPoints = Math.max(0, (colorWeight - 5) * (1 - bestVisualDist / 160));
      score += visualPoints;

      if (visualPoints >= (colorWeight - 5) * 0.6) {
        reasons.push(
          imageAnalysis.likelyCutInterior
            ? 'Photo rim & interior colors align closely'
            : 'Photo skin tones align closely'
        );
      }

      if (imageAnalysis.stripeSignal && traits.has_stripes) {
        score += 5;
        reasons.push('Detected vertical striping in photo');
      }
    }

    // Normalize to friendly percentage (capped at 96% to communicate honest uncertainty)
    const confidence = maxPossible > 0
      ? Math.min(96, Math.max(8, Math.round((score / maxPossible) * 96)))
      : 50;

    if (reasons.length === 0) {
      reasons.push('Partial visual/trait overlap — compare reference photos below');
    }

    return {
      variety,
      confidence,
      neuralSim: bestNeural ? bestNeural.sim : null,
      reasons
    };
  });

  return results.sort((a, b) => b.confidence - a.confidence);
}

const REF_CACHE_KEY = 'figfinder-dinov2-ref-cache-v1';

/**
 * Optional Phase 2 Neural Embedding Loader (Progressive Enhancement).
 * Loads Transformers.js in-browser only when explicitly requested by the user.
 */
export class NeuralVisionEngine {
  constructor() {
    this.extractor = null;
    this.status = 'idle'; // idle | loading | ready | error
    this.referenceEmbeddings = new Map();
  }

  async init(onProgress) {
    if (this.extractor) return true;
    this.status = 'loading';
    try {
      const transformers = await import(
        'https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.1.2'
      );
      const { pipeline } = transformers;
      this.extractor = await pipeline(
        'image-feature-extraction',
        'Xenova/dinov2-small',
        {
          progress_callback: (info) => {
            if (onProgress && info.progress !== undefined) {
              onProgress(Math.round(info.progress));
            }
          }
        }
      );
      this.status = 'ready';
      return true;
    } catch (err) {
      console.warn('Neural Vision Engine unavailable (offline or blocked):', err);
      this.status = 'error';
      return false;
    }
  }

  async embedImage(imageUrlOrDataUrl) {
    if (!this.extractor || !imageUrlOrDataUrl) return null;
    const output = await this.extractor(imageUrlOrDataUrl, { pooling: 'mean', normalize: true });
    return Array.from(output.data);
  }

  async indexReferencePhotos(varieties, onProgress) {
    if (!this.extractor) return 0;

    let savedCache = {};
    try {
      savedCache = JSON.parse(localStorage.getItem(REF_CACHE_KEY) || '{}');
    } catch {
      savedCache = {};
    }

    const tasks = [];
    for (const v of varieties) {
      for (const p of (v.photos || [])) {
        tasks.push({ varietyId: v.id, photo: p });
      }
    }

    this.referenceEmbeddings.clear();
    let done = 0;

    for (const { varietyId, photo } of tasks) {
      let vec = savedCache[photo.path];
      if (!vec) {
        try {
          const resolvedUrl = new URL('../' + photo.path, window.location.href).href;
          const rawVec = await this.embedImage(resolvedUrl);
          if (rawVec) {
            vec = rawVec.map((n) => Math.round(n * 10000) / 10000);
            savedCache[photo.path] = vec;
          }
        } catch (err) {
          console.warn(`Could not embed reference photo ${photo.path}:`, err);
        }
      }

      if (vec) {
        if (!this.referenceEmbeddings.has(varietyId)) {
          this.referenceEmbeddings.set(varietyId, []);
        }
        this.referenceEmbeddings.get(varietyId).push({
          path: photo.path,
          angle: photo.angle,
          vector: vec
        });
      }

      done++;
      if (onProgress) onProgress(done, tasks.length);
    }

    try {
      localStorage.setItem(REF_CACHE_KEY, JSON.stringify(savedCache));
    } catch {
      // Ignore storage quota errors
    }

    return done;
  }
}
