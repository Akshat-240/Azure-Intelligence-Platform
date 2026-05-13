/**
 * translator.js — Azure AI Enterprise Intelligence Platform
 * Frontend logic for the Translation dashboard
 */

'use strict';

// ── Constants ─────────────────────────────────────────────────
const MAX_CHARS = 10000;

const LANGUAGE_FLAGS = {
  'auto': '🌐', 'en': '🇬🇧', 'hi': '🇮🇳',
  'fr': '🇫🇷', 'ja': '🇯🇵', 'de': '🇩🇪',
  'es': '🇪🇸', 'zh-Hans': '🇨🇳'
};

const LANGUAGE_NAMES = {
  'auto': 'Auto-Detect', 'en': 'English', 'hi': 'Hindi',
  'fr': 'French', 'ja': 'Japanese', 'de': 'German',
  'es': 'Spanish', 'zh-Hans': 'Chinese'
};

// ── State ─────────────────────────────────────────────────────
const historyStore = [];

// ── DOM References ─────────────────────────────────────────────
const sourceText      = document.getElementById('sourceText');
const outputText      = document.getElementById('outputText');
const sourceLang      = document.getElementById('sourceLang');
const targetLang      = document.getElementById('targetLang');
const charCounter     = document.getElementById('charCounter');
const outputCharCount = document.getElementById('outputCharCount');
const btnTranslate    = document.getElementById('btnTranslate');
const btnSwap         = document.getElementById('btnSwap');
const btnClearSource  = document.getElementById('btnClearSource');
const btnCopyOutput   = document.getElementById('btnCopyOutput');
const btnClearHistory = document.getElementById('btnClearHistory');
const loaderRing      = document.getElementById('loaderRing');
const btnIcon         = document.getElementById('btnIcon');
const btnText         = document.getElementById('btnText');
const alertError      = document.getElementById('alertError');
const alertMsg        = document.getElementById('alertMsg');
const detectionStrip  = document.getElementById('detectionStrip');
const detectedLang    = document.getElementById('detectedLang');
const detectedScore   = document.getElementById('detectedScore');
const historyTbody    = document.getElementById('historyTbody');
const noHistory       = document.getElementById('noHistory');
const toast           = document.getElementById('toast');

// ── Character Counter ──────────────────────────────────────────
sourceText.addEventListener('input', () => {
  const len = sourceText.value.length;
  charCounter.textContent = `${len.toLocaleString()} / ${MAX_CHARS.toLocaleString()} chars`;
  charCounter.classList.remove('warn', 'error');
  if (len > MAX_CHARS * 0.9) charCounter.classList.add('warn');
  if (len >= MAX_CHARS)      charCounter.classList.add('error');
});

// ── Clear Source ───────────────────────────────────────────────
btnClearSource.addEventListener('click', () => {
  sourceText.value = '';
  outputText.value = '';
  charCounter.textContent = `0 / ${MAX_CHARS.toLocaleString()} chars`;
  outputCharCount.textContent = '0 chars';
  charCounter.classList.remove('warn', 'error');
  detectionStrip.classList.remove('show');
  hideError();
  sourceText.focus();
});

// ── Copy Output ────────────────────────────────────────────────
btnCopyOutput.addEventListener('click', () => {
  const text = outputText.value.trim();
  if (!text) { showToast('Nothing to copy yet.'); return; }
  navigator.clipboard.writeText(text).then(() => showToast('Translated text copied!'));
});

// ── Swap Languages ─────────────────────────────────────────────
btnSwap.addEventListener('click', () => {
  // Don't swap if source is auto-detect
  const srcVal = sourceLang.value;
  const tgtVal = targetLang.value;

  if (srcVal === 'auto') {
    showToast('Set a specific source language to swap.');
    return;
  }

  // Swap dropdown values
  sourceLang.value = tgtVal;
  targetLang.value = srcVal;

  // Also swap textarea content if output exists
  const srcContent = sourceText.value;
  const outContent = outputText.value;
  if (outContent.trim()) {
    sourceText.value = outContent;
    outputText.value = srcContent;
    const len = sourceText.value.length;
    charCounter.textContent = `${len.toLocaleString()} / ${MAX_CHARS.toLocaleString()} chars`;
    outputCharCount.textContent = `${srcContent.length.toLocaleString()} chars`;
  }

  detectionStrip.classList.remove('show');
});

// ── Translate on Enter (Ctrl+Enter) ────────────────────────────
sourceText.addEventListener('keydown', (e) => {
  if (e.ctrlKey && e.key === 'Enter') runTranslation();
});

btnTranslate.addEventListener('click', runTranslation);

// ── Main Translation Function ──────────────────────────────────
async function runTranslation() {
  const text  = sourceText.value.trim();
  const tgt   = targetLang.value;
  const src   = sourceLang.value;

  // Validate
  if (!text) {
    showError('Please enter some text to translate.');
    sourceText.focus();
    return;
  }

  if (text.length > MAX_CHARS) {
    showError(`Text exceeds ${MAX_CHARS.toLocaleString()} characters.`);
    return;
  }

  if (src !== 'auto' && src === tgt) {
    showError('Source and target languages are the same. Please choose different languages.');
    return;
  }

  hideError();
  detectionStrip.classList.remove('show');
  setLoading(true);
  outputText.value = '';
  outputCharCount.textContent = '—';

  try {
    const response = await fetch('/api/translate', {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({ text, target_lang: tgt, source_lang: src })
    });

    const data = await response.json();

    if (!response.ok || data.error) {
      throw new Error(data.message || 'Translation failed.');
    }

    renderResult(data, text);

  } catch (err) {
    showError(`Translation error: ${err.message}`);
  } finally {
    setLoading(false);
  }
}

// ── Render Result ──────────────────────────────────────────────
function renderResult(data, originalText) {
  // Fill output textarea with animation effect
  typewriterEffect(outputText, data.translated_text, 18);
  outputCharCount.textContent = `${data.result_char_count.toLocaleString()} chars`;

  // Show detection strip if auto-detect was used
  if (sourceLang.value === 'auto' && data.source_lang_name) {
    const flag = LANGUAGE_FLAGS[data.source_lang_code] || '🌐';
    detectedLang.textContent  = `${flag} ${data.source_lang_name}`;
    detectedScore.textContent = `Confidence: ${data.detection_score}%`;
    detectionStrip.classList.add('show');
  }

  // Add to history
  addToHistory(data, originalText);
}

// ── Typewriter effect for output ───────────────────────────────
function typewriterEffect(el, text, charsPerFrame) {
  el.value = '';
  let i = 0;
  const interval = setInterval(() => {
    el.value += text.slice(i, i + charsPerFrame);
    i += charsPerFrame;
    if (i >= text.length) {
      el.value = text;   // Ensure exact final text
      clearInterval(interval);
    }
  }, 16);
}

// ── History ────────────────────────────────────────────────────
function addToHistory(data, sourceInput) {
  historyStore.unshift({
    source:    sourceInput.substring(0, 55) + (sourceInput.length > 55 ? '…' : ''),
    output:    data.translated_text.substring(0, 55) + (data.translated_text.length > 55 ? '…' : ''),
    from:      data.source_lang_name,
    fromCode:  data.source_lang_code,
    to:        data.target_lang_name,
    toCode:    data.target_lang_code,
    timestamp: new Date().toLocaleTimeString()
  });

  if (historyStore.length > 10) historyStore.pop();
  renderHistory();
}

function renderHistory() {
  historyTbody.innerHTML = '';

  if (historyStore.length === 0) {
    noHistory.style.display = 'flex';
    return;
  }

  noHistory.style.display = 'none';

  historyStore.forEach((entry, i) => {
    const fromFlag = LANGUAGE_FLAGS[entry.fromCode] || '🌐';
    const toFlag   = LANGUAGE_FLAGS[entry.toCode]   || '🌐';
    const tr       = document.createElement('tr');
    tr.innerHTML = `
      <td><span style="color:var(--text-muted);font-family:'JetBrains Mono',monospace;font-size:12px">#${i + 1}</span></td>
      <td class="cell-truncate" title="${escHtml(entry.source)}">${escHtml(entry.source)}</td>
      <td class="cell-truncate" title="${escHtml(entry.output)}" style="color:var(--neon-cyan)">${escHtml(entry.output)}</td>
      <td><span class="lang-tag">${fromFlag} ${entry.from}</span></td>
      <td><span class="lang-tag">${toFlag} ${entry.to}</span></td>
      <td style="color:var(--text-muted);font-size:12px">${entry.timestamp}</td>
    `;
    historyTbody.appendChild(tr);
  });
}

btnClearHistory.addEventListener('click', () => {
  historyStore.length = 0;
  renderHistory();
});

// ── Helpers ────────────────────────────────────────────────────
function setLoading(on) {
  btnTranslate.disabled      = on;
  loaderRing.style.display   = on ? 'block' : 'none';
  btnIcon.style.display      = on ? 'none'  : 'inline';
  btnText.textContent        = on ? 'Translating...' : 'Translate';
}

function showError(msg) {
  alertMsg.textContent = msg;
  alertError.classList.add('show');
}

function hideError() {
  alertError.classList.remove('show');
}

function showToast(msg) {
  toast.querySelector('.toast-msg').textContent = msg;
  toast.classList.add('show');
  setTimeout(() => toast.classList.remove('show'), 3000);
}

function escHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
