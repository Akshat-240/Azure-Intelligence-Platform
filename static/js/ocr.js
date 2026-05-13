/**
 * ocr.js — OCR Document Scanner module
 * Azure AI Enterprise Intelligence Platform
 */
'use strict';

const MAX_SIZE = 4 * 1024 * 1024;
const ALLOWED  = ['image/jpeg','image/png','image/bmp','image/tiff','image/webp'];

// DOM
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
const ocrOutput     = document.getElementById('ocrOutput');
const statLines     = document.getElementById('statLines');
const statWords     = document.getElementById('statWords');
const statChars     = document.getElementById('statChars');
const invoiceGrid   = document.getElementById('invoiceGrid');
const invoiceFields = document.getElementById('invoiceFields');
const btnCopyText   = document.getElementById('btnCopyText');
const btnDownload   = document.getElementById('btnDownload');
const historyTbody  = document.getElementById('historyTbody');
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
  const file = e.dataTransfer.files[0];
  if (file) handleFile(file);
});
uploadZone.addEventListener('click', () => fileInput.click());
fileInput.addEventListener('change', () => { if (fileInput.files[0]) handleFile(fileInput.files[0]); });

function handleFile(file) {
  if (!ALLOWED.includes(file.type)) { showError('Unsupported file type. Use JPEG, PNG, BMP, TIFF, or WebP.'); return; }
  if (file.size > MAX_SIZE)         { showError('File exceeds 4 MB limit.'); return; }

  hideError();
  currentFile = file;

  fileInfoName.textContent = file.name;
  fileInfoSize.textContent = formatBytes(file.size);
  fileInfoBar.classList.add('show');

  // Image preview
  const reader = new FileReader();
  reader.onload = e => { previewImg.src = e.target.result; previewSec.classList.add('show'); };
  reader.readAsDataURL(file);

  resultsSec.classList.remove('visible');
}

btnClearFile.addEventListener('click', () => {
  currentFile = null;
  fileInput.value = '';
  fileInfoBar.classList.remove('show');
  previewSec.classList.remove('show');
  resultsSec.classList.remove('visible');
  hideError();
});

// ── Analyze ───────────────────────────────────────────────────
btnProcess.addEventListener('click', runOCR);

async function runOCR() {
  if (!currentFile) { showError('Please upload an image first.'); return; }

  hideError(); setLoading(true);

  const formData = new FormData();
  formData.append('image', currentFile);

  try {
    const resp = await fetch('/api/ocr', { method: 'POST', body: formData });
    const data = await resp.json();

    if (!resp.ok || data.error) throw new Error(data.message || 'OCR failed.');

    renderResults(data);
    addToHistory(data);

  } catch (err) {
    showError(`OCR Error: ${err.message}`);
  } finally {
    setLoading(false);
  }
}

function renderResults(data) {
  // Stats
  statLines.textContent = data.line_count;
  statWords.textContent = data.word_count;
  statChars.textContent = data.char_count;

  // Full extracted text
  ocrOutput.textContent = data.full_text || '(No text detected in this image)';

  // Invoice fields
  const fields = data.invoice_fields || {};
  const fieldMap = {
    invoice_number: { label: 'Invoice Number', icon: '🧾' },
    amount:         { label: 'Amount / Total',  icon: '💰' },
    date:           { label: 'Date',             icon: '📅' },
  };

  invoiceFields.innerHTML = '';
  let found = false;

  for (const [key, meta] of Object.entries(fieldMap)) {
    if (fields[key]) {
      found = true;
      invoiceFields.innerHTML += `
        <div class="invoice-field">
          <div class="invoice-field-label">${meta.icon} ${meta.label}</div>
          <div class="invoice-field-value">${escHtml(fields[key])}</div>
        </div>`;
    }
  }

  invoiceGrid.style.display = found ? 'block' : 'none';
  resultsSec.classList.add('visible');
  resultsSec.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

// ── Copy & Download ───────────────────────────────────────────
btnCopyText.addEventListener('click', () => {
  const text = ocrOutput.textContent;
  if (!text) return;
  navigator.clipboard.writeText(text).then(() => showToast('Text copied to clipboard!'));
});

btnDownload.addEventListener('click', () => {
  const text = ocrOutput.textContent;
  if (!text) return;
  const blob = new Blob([text], { type: 'text/plain' });
  const url  = URL.createObjectURL(blob);
  const a    = Object.assign(document.createElement('a'), { href: url, download: 'ocr_result.txt' });
  a.click(); URL.revokeObjectURL(url);
  showToast('Downloaded as ocr_result.txt');
});

// ── History ───────────────────────────────────────────────────
function addToHistory(data) {
  historyStore.unshift({
    preview:   (data.full_text || '').substring(0, 60) + '…',
    lines:     data.line_count,
    words:     data.word_count,
    timestamp: new Date().toLocaleTimeString(),
  });
  if (historyStore.length > 8) historyStore.pop();
  renderHistory();
}

function renderHistory() {
  historyTbody.innerHTML = '';
  if (historyStore.length === 0) { noHistory.style.display = 'flex'; return; }
  noHistory.style.display = 'none';

  historyStore.forEach((e, i) => {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td style="color:var(--text-muted);font-family:'JetBrains Mono',monospace;font-size:12px">#${i+1}</td>
      <td class="cell-truncate" title="${escHtml(e.preview)}">${escHtml(e.preview)}</td>
      <td style="color:var(--neon-blue);font-family:'JetBrains Mono',monospace">${e.lines}</td>
      <td style="font-family:'JetBrains Mono',monospace">${e.words}</td>
      <td style="color:var(--text-muted);font-size:12px">${e.timestamp}</td>`;
    historyTbody.appendChild(tr);
  });
}

btnClearHist.addEventListener('click', () => { historyStore.length = 0; renderHistory(); });

// ── Helpers ───────────────────────────────────────────────────
function setLoading(on) {
  btnProcess.disabled      = on;
  loaderRing.style.display = on ? 'block' : 'none';
  btnIcon.style.display    = on ? 'none'  : 'inline';
  btnText.textContent      = on ? 'Scanning...' : 'Extract Text';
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
