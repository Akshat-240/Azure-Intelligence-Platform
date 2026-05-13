/**
 * classifier.js — Custom Image Classifier module
 * Azure AI Enterprise Intelligence Platform
 */
'use strict';

const MAX_SIZE = 4 * 1024 * 1024;
const ALLOWED  = ['image/jpeg','image/png','image/bmp','image/gif','image/webp'];

const CAT_ICONS = {
  'Plastic':      '🧴', 'Paper':   '📄', 'Glass':        '🍶',
  'Metal':        '🔧', 'Organic Waste': '🌿', 'Other': '📦',
};

const BAR_COLORS = ['green','','purple','orange','red',''];

const uploadZone    = document.getElementById('uploadZone');
const fileInput     = document.getElementById('fileInput');
const fileInfoBar   = document.getElementById('fileInfoBar');
const fileInfoName  = document.getElementById('fileInfoName');
const fileInfoSize  = document.getElementById('fileInfoSize');
const btnProcess    = document.getElementById('btnProcess');
const btnClearFile  = document.getElementById('btnClearFile');
const previewSec    = document.getElementById('previewSection');
const previewImg    = document.getElementById('previewImg');
const alertError    = document.getElementById('alertError');
const alertMsg      = document.getElementById('alertMsg');
const resultsSec    = document.getElementById('resultsSection');
const topClassIcon  = document.getElementById('topClassIcon');
const topClassBadge = document.getElementById('topClassBadge');
const topClassConf  = document.getElementById('topClassConf');
const predList      = document.getElementById('predictionList');
const historyCards  = document.getElementById('historyCards');
const noHistory     = document.getElementById('noHistory');
const btnClearHist  = document.getElementById('btnClearHistory');
const loaderRing    = document.getElementById('loaderRing');
const btnIcon       = document.getElementById('btnIcon');
const btnText       = document.getElementById('btnText');
const toast         = document.getElementById('toast');

let currentFile = null;
const historyStore = [];

// ── Drag & Drop ───────────────────────────────────────────────
uploadZone.addEventListener('dragover', e => { e.preventDefault(); uploadZone.classList.add('dragover'); });
uploadZone.addEventListener('dragleave', () => uploadZone.classList.remove('dragover'));
uploadZone.addEventListener('drop', e => {
  e.preventDefault(); uploadZone.classList.remove('dragover');
  if (e.dataTransfer.files[0]) handleFile(e.dataTransfer.files[0]);
});
uploadZone.addEventListener('click', () => fileInput.click());
fileInput.addEventListener('change', () => { if (fileInput.files[0]) handleFile(fileInput.files[0]); });

function handleFile(file) {
  if (!ALLOWED.includes(file.type)) { showError('Unsupported type. Use JPEG, PNG, BMP, GIF, or WebP.'); return; }
  if (file.size > MAX_SIZE) { showError('File exceeds 4 MB.'); return; }

  hideError(); currentFile = file;
  fileInfoName.textContent = file.name;
  fileInfoSize.textContent = formatBytes(file.size);
  fileInfoBar.classList.add('show');

  const reader = new FileReader();
  reader.onload = e => { previewImg.src = e.target.result; previewSec.classList.add('show'); };
  reader.readAsDataURL(file);
  resultsSec.classList.remove('visible');
}

btnClearFile.addEventListener('click', () => {
  currentFile = null; fileInput.value = '';
  fileInfoBar.classList.remove('show'); previewSec.classList.remove('show');
  resultsSec.classList.remove('visible'); hideError();
});

// ── Classify ──────────────────────────────────────────────────
btnProcess.addEventListener('click', runClassifier);

async function runClassifier() {
  if (!currentFile) { showError('Please upload an image first.'); return; }
  hideError(); setLoading(true);

  const fd = new FormData();
  fd.append('image', currentFile);

  try {
    const resp = await fetch('/api/classify', { method: 'POST', body: fd });
    const data = await resp.json();
    if (!resp.ok || data.error) throw new Error(data.message || 'Classification failed.');
    renderResults(data);
  } catch (err) {
    showError(`Classifier Error: ${err.message}`);
  } finally {
    setLoading(false);
  }
}

function renderResults(data) {
  const icon = CAT_ICONS[data.top_class] || '📦';

  topClassIcon.textContent  = icon;
  topClassBadge.textContent = `${icon} ${data.top_class}`;
  topClassConf.textContent  = `Confidence: ${data.top_conf}%`;

  // Prediction bars
  predList.innerHTML = '';
  data.predictions.forEach((p, i) => {
    const catIcon  = CAT_ICONS[p.tag] || '📦';
    const barColor = BAR_COLORS[i] || '';
    const div = document.createElement('div');
    div.className = 'prediction-item';
    div.innerHTML = `
      <div class="prediction-header">
        <span class="prediction-label"><span class="cat-icon">${catIcon}</span>${escHtml(p.tag)}</span>
        <span class="prediction-score">${p.confidence}%</span>
      </div>
      <div class="conf-bar-track">
        <div class="conf-bar-fill ${barColor}" data-width="${p.confidence}"></div>
      </div>`;
    predList.appendChild(div);
  });

  resultsSec.classList.add('visible');
  resultsSec.scrollIntoView({ behavior: 'smooth', block: 'start' });

  // Animate bars
  requestAnimationFrame(() => setTimeout(() => {
    document.querySelectorAll('.conf-bar-fill[data-width]').forEach(b => { b.style.width = b.dataset.width + '%'; });
  }, 80));

  // Add to history
  addToHistory(data, icon);
}

// ── History Cards ─────────────────────────────────────────────
function addToHistory(data, icon) {
  const imgSrc = previewImg.src;
  historyStore.unshift({ imgSrc, label: data.top_class, conf: data.top_conf, icon, time: new Date().toLocaleTimeString() });
  if (historyStore.length > 8) historyStore.pop();
  renderHistory();
}

function renderHistory() {
  historyCards.innerHTML = '';
  if (historyStore.length === 0) { noHistory.style.display = 'flex'; return; }
  noHistory.style.display = 'none';

  historyStore.forEach(e => {
    const card = document.createElement('div');
    card.className = 'history-img-card';
    card.innerHTML = `
      <img src="${escHtml(e.imgSrc)}" alt="Classified image" loading="lazy" />
      <div class="history-card-info">
        <div class="history-card-tag">${e.icon} ${escHtml(e.label)}</div>
        <div class="history-card-conf">${e.conf}% · ${e.time}</div>
      </div>`;
    historyCards.appendChild(card);
  });
}

btnClearHist.addEventListener('click', () => { historyStore.length = 0; renderHistory(); });

// ── Helpers ───────────────────────────────────────────────────
function setLoading(on) {
  btnProcess.disabled      = on;
  loaderRing.style.display = on ? 'block' : 'none';
  btnIcon.style.display    = on ? 'none'  : 'inline';
  btnText.textContent      = on ? 'Classifying...' : 'Classify Image';
}

function showError(msg) { alertMsg.textContent = msg; alertError.classList.add('show'); }
function hideError()    { alertError.classList.remove('show'); }

function showToast(msg) {
  toast.querySelector('.toast-msg').textContent = msg;
  toast.classList.add('show');
  setTimeout(() => toast.classList.remove('show'), 3000);
}

function formatBytes(b) {
  if (b < 1024) return b + ' B';
  if (b < 1024*1024) return (b/1024).toFixed(1) + ' KB';
  return (b/1024/1024).toFixed(2) + ' MB';
}

function escHtml(s) {
  return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}
