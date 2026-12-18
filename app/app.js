import { analyzeImageOnDevice, rankVarieties, NeuralVisionEngine } from './matcher.js';

let catalog = [];
let currentImageAnalysis = null;
let currentImageSrc = null;
let currentQueryEmbedding = null;
let neuralEngine = new NeuralVisionEngine();

const selectedTraits = {
  skinColor: null,
  pulpColor: null,
  hasStripes: null,
  ostioleEye: null,
  leafLobes: null
};

const el = {
  tabIdentify: document.getElementById('tab-identify'),
  tabBrowse: document.getElementById('tab-browse'),
  viewIdentify: document.getElementById('view-identify'),
  viewBrowse: document.getElementById('view-browse'),
  cameraInput: document.getElementById('camera-input'),
  galleryInput: document.getElementById('gallery-input'),
  btnCamera: document.getElementById('btn-camera'),
  btnGallery: document.getElementById('btn-gallery'),
  btnClearPhoto: document.getElementById('btn-clear-photo'),
  btnResetAll: document.getElementById('btn-reset-all'),
  previewBox: document.getElementById('preview-box'),
  previewImg: document.getElementById('preview-img'),
  analysisText: document.getElementById('analysis-text'),
  swatchOuter: document.getElementById('swatch-outer'),
  swatchCenter: document.getElementById('swatch-center'),
  resultsContainer: document.getElementById('results-container'),
  browseContainer: document.getElementById('browse-container'),
  browseSearch: document.getElementById('browse-search'),
  btnLoadNeural: document.getElementById('btn-load-neural'),
  neuralStatusText: document.getElementById('neural-status-text')
};

function renderFigIllustration(variety) {
  const v = variety.visual_signature;
  const hasRealPhoto = variety.photos && variety.photos.length > 0;

  const stripePattern = variety.traits.has_stripes
    ? `<defs>
        <pattern id="stripes-${variety.id}" width="12" height="12" patternUnits="userSpaceOnUse">
          <rect width="6" height="12" fill="${v.skin_hex}" />
          <rect x="6" width="6" height="12" fill="${v.skin_secondary_hex || v.stripe_hex || '#E5CF4B'}" />
        </pattern>
      </defs>`
    : '';

  const outerFill = variety.traits.has_stripes
    ? `url(#stripes-${variety.id})`
    : v.skin_hex;

  const fallbackSvg = `
    <svg width="140" height="130" viewBox="0 0 140 130" role="img" aria-label="Color guide for ${variety.name}">
      ${stripePattern}
      <!-- Whole fig exterior -->
      <path d="M44 26 C44 16, 52 14, 54 24 C63 34, 72 48, 72 68 C72 88, 58 102, 42 102 C26 102, 12 88, 12 68 C12 48, 28 36, 44 26 Z"
            fill="${outerFill}" stroke="#2A2421" stroke-width="2"/>
      <!-- Halved fig interior -->
      <path d="M98 28 C98 20, 104 20, 106 28 C115 38, 128 50, 128 70 C128 89, 114 102, 98 102 C82 102, 68 89, 68 70 C68 50, 82 38, 98 28 Z"
            fill="${v.skin_secondary_hex || v.skin_hex}" stroke="#2A2421" stroke-width="2"/>
      <ellipse cx="98" cy="72" rx="22" ry="24" fill="${v.pulp_hex}" />
      <circle cx="93" cy="68" r="1.5" fill="#FDE68A" opacity="0.85"/>
      <circle cx="102" cy="75" r="1.5" fill="#FDE68A" opacity="0.85"/>
      <circle cx="97" cy="82" r="1.5" fill="#FDE68A" opacity="0.85"/>
      <text x="42" y="122" text-anchor="middle" font-size="11" fill="#57534E" font-weight="600">Skin</text>
      <text x="98" y="122" text-anchor="middle" font-size="11" fill="#57534E" font-weight="600">Inside</text>
    </svg>
  `;

  if (hasRealPhoto) {
    const first = variety.photos[0];
    const extraThumbs = variety.photos.slice(1, 3).map((p) => `
      <img src="../${p.path}" alt="${variety.name} (${p.angle})"
           style="width:66px;height:66px;object-fit:cover;border-radius:8px;border:1px solid #D6CFC7;"
           onerror="this.style.display='none';" />
    `).join('');

    return `
      <img src="../${first.path}" alt="${variety.name} reference photo"
           style="width:140px;height:140px;object-fit:cover;border-radius:12px;border:2px solid #D6CFC7;"
           onerror="this.style.display='none'; this.nextElementSibling.style.display='block';" />
      <div style="display:none;">${fallbackSvg}</div>
      ${extraThumbs ? `<div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:center;">${extraThumbs}</div>` : ''}
    `;
  }

  return fallbackSvg;
}

function formatTraitLabel(val) {
  return String(val).replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

function renderResults() {
  if (!catalog.length) return;

  const hasInput = Boolean(
    currentImageAnalysis ||
    Object.values(selectedTraits).some((v) => v !== null)
  );

  if (!hasInput) {
    el.resultsContainer.innerHTML = `
      <p class="helper-text">
        Add a photo above or tap any helper button in Step 2 to see your top matching fig varieties.
      </p>
    `;
    return;
  }

  const ranked = rankVarieties(
    catalog,
    currentImageAnalysis,
    selectedTraits,
    currentQueryEmbedding,
    neuralEngine.referenceEmbeddings
  ).slice(0, 5);

  el.resultsContainer.innerHTML = ranked
    .map(({ variety, confidence, reasons }, idx) => `
      <article class="match-card">
        <div class="fig-graphic">
          ${renderFigIllustration(variety)}
        </div>
        <div>
          <div class="match-title-row">
            <h3>#${idx + 1}: ${variety.name}</h3>
            <span class="confidence-pill">${confidence}% Match</span>
          </div>
          <p class="aliases">
            <strong>Also called:</strong> ${variety.aliases.length ? variety.aliases.join(', ') : 'None listed'}
          </p>
          <p>${variety.description}</p>
          <p><strong>How to confirm:</strong> ${variety.identifying_tips}</p>
          <ul class="reason-list">
            ${reasons.map((r) => `<li>${r}</li>`).join('')}
          </ul>
          <div class="trait-chips">
            <span class="trait-chip">Skin: ${variety.traits.skin_colors.map(formatTraitLabel).join(' / ')}</span>
            <span class="trait-chip">Inside: ${variety.traits.pulp_colors.map(formatTraitLabel).join(' / ')}</span>
            <span class="trait-chip">Eye: ${formatTraitLabel(variety.traits.ostiole_eye)}</span>
            <span class="trait-chip">Size: ${formatTraitLabel(variety.traits.fruit_size)}</span>
            <span class="trait-chip">Zones: ${variety.cold_hardiness_zone || '7b-10'}</span>
          </div>
        </div>
      </article>
    `)
    .join('');
}

function renderBrowseList(filterText = '') {
  const q = filterText.trim().toLowerCase();
  const filtered = catalog.filter((v) => {
    if (!q) return true;
    const haystack = [
      v.name,
      ...(v.aliases || []),
      v.description,
      v.flavor_group,
      ...(v.traits.skin_colors || []),
      ...(v.traits.pulp_colors || [])
    ].join(' ').toLowerCase();
    return haystack.includes(q);
  });

  if (!filtered.length) {
    el.browseContainer.innerHTML = `<p class="helper-text">No varieties matched "${filterText}".</p>`;
    return;
  }

  el.browseContainer.innerHTML = filtered
    .map((variety) => `
      <article class="match-card">
        <div class="fig-graphic">${renderFigIllustration(variety)}</div>
        <div>
          <div class="match-title-row">
            <h3>${variety.name}</h3>
            <span class="trait-chip">${formatTraitLabel(variety.flavor_group)} Type</span>
          </div>
          <p class="aliases"><strong>Also called:</strong> ${variety.aliases.join(', ')}</p>
          <p>${variety.description}</p>
          <p><strong>Identifying tips:</strong> ${variety.identifying_tips}</p>
          <div class="trait-chips">
            <span class="trait-chip">Skin: ${variety.traits.skin_colors.map(formatTraitLabel).join(' / ')}</span>
            <span class="trait-chip">Inside: ${variety.traits.pulp_colors.map(formatTraitLabel).join(' / ')}</span>
            <span class="trait-chip">Eye: ${formatTraitLabel(variety.traits.ostiole_eye)}</span>
            <span class="trait-chip">Ripens: ${formatTraitLabel(variety.traits.ripening_season || 'mid')}</span>
          </div>
        </div>
      </article>
    `)
    .join('');
}

function handleLoadedImage(src, labelText) {
  currentImageSrc = src;
  currentQueryEmbedding = null;
  el.previewImg.onload = async () => {
    currentImageAnalysis = analyzeImageOnDevice(el.previewImg);
    el.swatchOuter.style.background = currentImageAnalysis.outerHex;
    el.swatchCenter.style.background = currentImageAnalysis.centerHex;
    el.analysisText.textContent = labelText || (
      currentImageAnalysis.likelyCutInterior
        ? 'Detected cut interior + outer rim tones on your device.'
        : 'Analyzed dominant fig colors on your device.'
    );
    el.previewBox.classList.remove('hidden');
    renderResults();

    if (neuralEngine.status === 'ready') {
      el.analysisText.textContent = 'Running on-device neural vision comparison...';
      currentQueryEmbedding = await neuralEngine.embedImage(src);
      el.analysisText.textContent = labelText || 'Analyzed with on-device neural model + color matching.';
      renderResults();
    }
  };
  el.previewImg.src = src;
}

function handleFileSelection(file) {
  if (!file) return;
  const reader = new FileReader();
  reader.onload = (e) => handleLoadedImage(e.target.result);
  reader.readAsDataURL(file);
}

function createSampleFigDataUrl(type) {
  const c = document.createElement('canvas');
  c.width = 220;
  c.height = 220;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#F7F4EF';
  ctx.fillRect(0, 0, 220, 220);

  if (type === 'dark-berry') {
    ctx.fillStyle = '#2A152E';
    ctx.beginPath();
    ctx.ellipse(110, 118, 65, 76, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (type === 'green-red') {
    ctx.fillStyle = '#7D9B45';
    ctx.beginPath();
    ctx.ellipse(110, 115, 72, 78, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#B52B39';
    ctx.beginPath();
    ctx.ellipse(110, 118, 52, 58, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (type === 'striped') {
    for (let x = 45; x < 175; x += 14) {
      ctx.fillStyle = ((x / 14) % 2 === 0) ? '#E3CF4B' : '#4E7831';
      ctx.fillRect(x, 45, 14, 135);
    }
    ctx.globalCompositeOperation = 'destination-in';
    ctx.beginPath();
    ctx.ellipse(110, 115, 65, 74, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
  }

  return c.toDataURL('image/png');
}

function bindEvents() {
  el.tabIdentify.addEventListener('click', () => {
    el.tabIdentify.classList.add('active');
    el.tabBrowse.classList.remove('active');
    el.viewIdentify.classList.remove('hidden');
    el.viewBrowse.classList.add('hidden');
  });

  el.tabBrowse.addEventListener('click', () => {
    el.tabBrowse.classList.add('active');
    el.tabIdentify.classList.remove('active');
    el.viewBrowse.classList.remove('hidden');
    el.viewIdentify.classList.add('hidden');
    renderBrowseList(el.browseSearch.value);
  });

  el.btnCamera.addEventListener('click', () => el.cameraInput.click());
  el.btnGallery.addEventListener('click', () => el.galleryInput.click());
  el.cameraInput.addEventListener('change', (e) => handleFileSelection(e.target.files[0]));
  el.galleryInput.addEventListener('change', (e) => handleFileSelection(e.target.files[0]));

  document.querySelectorAll('.sample-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const sampleType = btn.dataset.sample;
      const url = createSampleFigDataUrl(sampleType);
      handleLoadedImage(url, `Sample image loaded (${btn.textContent}).`);
    });
  });

  el.btnClearPhoto.addEventListener('click', () => {
    currentImageAnalysis = null;
    currentImageSrc = null;
    currentQueryEmbedding = null;
    el.cameraInput.value = '';
    el.galleryInput.value = '';
    el.previewBox.classList.add('hidden');
    renderResults();
  });

  document.querySelectorAll('.pill-btn[data-trait]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const trait = btn.dataset.trait;
      const rawVal = btn.dataset.value;
      const value = rawVal === 'true' ? true : rawVal === 'false' ? false : rawVal;

      const isAlreadySelected = selectedTraits[trait] === value;
      // Clear siblings in this trait group
      document.querySelectorAll(`.pill-btn[data-trait="${trait}"]`).forEach((b) => {
        b.setAttribute('aria-pressed', 'false');
      });

      if (isAlreadySelected) {
        selectedTraits[trait] = null;
      } else {
        selectedTraits[trait] = value;
        btn.setAttribute('aria-pressed', 'true');
      }
      renderResults();
    });
  });

  el.btnResetAll.addEventListener('click', () => {
    currentImageAnalysis = null;
    currentImageSrc = null;
    currentQueryEmbedding = null;
    el.previewBox.classList.add('hidden');
    Object.keys(selectedTraits).forEach((k) => {
      selectedTraits[k] = null;
    });
    document.querySelectorAll('.pill-btn[data-trait]').forEach((b) => {
      b.setAttribute('aria-pressed', 'false');
    });
    renderResults();
  });

  el.browseSearch.addEventListener('input', (e) => {
    renderBrowseList(e.target.value);
  });

  el.btnLoadNeural.addEventListener('click', async () => {
    el.btnLoadNeural.disabled = true;
    el.neuralStatusText.textContent = 'Downloading compact DINOv2 vision model to your browser cache...';
    const ok = await neuralEngine.init((pct) => {
      el.neuralStatusText.textContent = `Loading on-device neural model (${pct}%)...`;
    });
    if (ok) {
      el.neuralStatusText.textContent = 'Indexing reference fig photos in browser...';
      const count = await neuralEngine.indexReferencePhotos(catalog, (done, total) => {
        el.neuralStatusText.textContent = `Indexing reference photo ${done} of ${total} on your device...`;
      });
      if (currentImageSrc) {
        currentQueryEmbedding = await neuralEngine.embedImage(currentImageSrc);
        renderResults();
      }
      el.neuralStatusText.textContent = `On-device neural vision ready (${count} reference photos indexed & cached).`;
      el.btnLoadNeural.textContent = 'Neural Model Ready';
    } else {
      el.neuralStatusText.textContent = 'Could not load optional CDN model (offline or blocked). Fast on-device color & trait matching remains active.';
      el.btnLoadNeural.disabled = false;
    }
  });
}

async function init() {
  bindEvents();
  try {
    const res = await fetch('../data/varieties.json');
    const data = await res.json();
    catalog = data.varieties || [];
  } catch (err) {
    console.error('Failed to load varieties.json:', err);
    el.resultsContainer.innerHTML = `<p class="helper-text">Could not load <code>data/varieties.json</code>. Serve this folder over HTTP (see README or run <code>serve.ps1</code>).</p>`;
  }

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
}

init();
