/**
 * vision.js — Image Intelligence module
 * Azure AI Enterprise Intelligence Platform
 */
'use strict';

const MAX_SIZE = 4 * 1024 * 1024;
const ALLOWED  = ['image/jpeg','image/png','image/bmp','image/tiff','image/webp'];
const OBJ_ICONS = ['🔷','🔶','🟣','🟢','🔴','🟡','⬛','🔵'];

const uploadZone   = document.getElementById('uploadZone');
const fileInput    = document.getElementById('fileInput');
const fileInfoBar  = document.getElementById('fileInfoBar');
const fileInfoName = document.getElementById('fileInfoName');
const fileInfoSize = document.getElementById('fileInfoSize');
const btnProcess   = document.getElementById('btnProcess');
const btnClearFile = document.getElementById('btnClearFile');
const previewSec   = document.getElementById('previewSection');
const previewImg   = document.getElementById('previewImg');
const alertError   = document.getElementById('alertError');
const alertMsg     = document.getElementById('alertMsg');
const resultsSec   = document.getElementById('resultsSection');
const captionText  = document.getElementById('captionText');
const captionConf  = document.getElementById('captionConf');
const objectList   = document.getElementById('objectList');
const objectCount  = document.getElementById('objectCount');
const tagsGrid     = document.getElementById('tagsGrid');
const tagCount     = document.getElementById('tagCount');
const imgMeta      = document.getElementById('imgMeta');
const loaderRing   = document.getElementById('loaderRing');
const btnIcon      = document.getElementById('btnIcon');
const btnText      = document.getElementById('btnText');
const toast        = document.getElementById('toast');

let currentFile = null;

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
  if (!ALLOWED.includes(file.type)) { showError('Unsupported file type. Use JPEG, PNG, BMP, TIFF, or WebP.'); return; }
  if (file.size > MAX_SIZE) { showError('File exceeds 4 MB limit.'); return; }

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

// ── Analyze ───────────────────────────────────────────────────
btnProcess.addEventListener('click', runVision);

async function runVision() {
  if (!currentFile) { showError('Please upload an image first.'); return; }
  hideError(); setLoading(true);

  const fd = new FormData();
  fd.append('image', currentFile);

  try {
    const resp = await fetch('/api/vision', { method: 'POST', body: fd });
    const data = await resp.json();
    if (!resp.ok || data.error) throw new Error(data.message || 'Vision analysis failed.');
    renderResults(data);
  } catch (err) {
    showError(`Vision Error: ${err.message}`);
  } finally {
    setLoading(false);
  }
}

function renderResults(data) {
  // Caption
  captionText.textContent = data.caption || 'No caption generated.';
  captionConf.textContent = `Confidence: ${data.caption_conf}%`;

  // Image meta
  if (data.image_width && data.image_height) {
    imgMeta.textContent = `${data.image_width} × ${data.image_height} px`;
  }

  // Objects
  objectCount.textContent = data.object_count || 0;
  objectList.innerHTML = '';
  if (data.objects && data.objects.length > 0) {
    data.objects.forEach((obj, i) => {
      const div = document.createElement('div');
      div.className = 'object-item';
      div.innerHTML = `
        <span class="object-icon">${OBJ_ICONS[i % OBJ_ICONS.length]}</span>
        <div class="object-info">
          <div class="object-name">${escHtml(obj.name)}</div>
          <div class="conf-bar-track">
            <div class="conf-bar-fill" data-width="${obj.confidence}"></div>
          </div>
        </div>
        <span class="object-conf-label">${obj.confidence}%</span>`;
      objectList.appendChild(div);
    });
  } else {
    objectList.innerHTML = '<p style="color:var(--text-muted);font-size:13px;padding:8px 0">No objects detected.</p>';
  }

  // Tags
  tagCount.textContent = data.tag_count || 0;
  tagsGrid.innerHTML   = '';
  if (data.tags && data.tags.length > 0) {
    data.tags.forEach(tag => {
      const span = document.createElement('span');
      span.className = 'tag-chip';
      span.innerHTML = `🏷️ ${escHtml(tag.name)} <span class="tag-conf">${tag.confidence}%</span>`;
      tagsGrid.appendChild(span);
    });
  } else {
    tagsGrid.innerHTML = '<p style="color:var(--text-muted);font-size:13px">No tags detected.</p>';
  }

  resultsSec.classList.add('visible');
  resultsSec.scrollIntoView({ behavior: 'smooth', block: 'start' });

  // Animate confidence bars
  requestAnimationFrame(() => setTimeout(() => {
    document.querySelectorAll('.conf-bar-fill[data-width]').forEach(bar => {
      bar.style.width = bar.dataset.width + '%';
    });
  }, 80));
}

// ── Helpers ───────────────────────────────────────────────────
function setLoading(on) {
  btnProcess.disabled      = on;
  loaderRing.style.display = on ? 'block' : 'none';
  btnIcon.style.display    = on ? 'none'  : 'inline';
  btnText.textContent      = on ? 'Analyzing...' : 'Analyze Image';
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
