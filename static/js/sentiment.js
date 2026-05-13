/**
 * sentiment.js — Azure AI Enterprise Intelligence Platform
 * Frontend logic for Sentiment Analysis dashboard
 */

'use strict';

// ── State ─────────────────────────────────────────────────────
const MAX_CHARS    = 5120;
const historyStore = [];   // In-memory session history

// ── DOM References ────────────────────────────────────────────
const reviewText      = document.getElementById('reviewText');
const charCounter     = document.getElementById('charCounter');
const btnAnalyze      = document.getElementById('btnAnalyze');
const btnClear        = document.getElementById('btnClear');
const btnCopy         = document.getElementById('btnCopy');
const btnClearHistory = document.getElementById('btnClearHistory');
const alertError      = document.getElementById('alertError');
const alertMsg        = document.getElementById('alertMsg');
const resultsSection  = document.getElementById('resultsSection');
const loaderRing      = document.getElementById('loaderRing');
const btnIcon         = document.getElementById('btnIcon');
const toast           = document.getElementById('toast');

// Result display elements
const sentimentEmoji  = document.getElementById('sentimentEmoji');
const sentimentBadge  = document.getElementById('sentimentBadge');
const resultWordCount = document.getElementById('resultWordCount');
const resultCharCount = document.getElementById('resultCharCount');
const posValue        = document.getElementById('posValue');
const negValue        = document.getElementById('negValue');
const neuValue        = document.getElementById('neuValue');
const posBar          = document.getElementById('posBar');
const negBar          = document.getElementById('negBar');
const neuBar          = document.getElementById('neuBar');
const sentenceList    = document.getElementById('sentenceList');
const historyTbody    = document.getElementById('historyTbody');
const noHistory       = document.getElementById('noHistory');

// ── Character Counter ─────────────────────────────────────────
reviewText.addEventListener('input', () => {
  const len = reviewText.value.length;
  charCounter.textContent = `${len.toLocaleString()} / ${MAX_CHARS.toLocaleString()} chars`;

  charCounter.classList.remove('warn', 'error');
  if (len > MAX_CHARS * 0.9) charCounter.classList.add('warn');
  if (len >= MAX_CHARS)      charCounter.classList.add('error');
});

// ── Clear Button ──────────────────────────────────────────────
btnClear.addEventListener('click', () => {
  reviewText.value = '';
  charCounter.textContent = `0 / ${MAX_CHARS.toLocaleString()} chars`;
  charCounter.classList.remove('warn', 'error');
  hideError();
  reviewText.focus();
});

// ── Copy Result Button ────────────────────────────────────────
btnCopy.addEventListener('click', () => {
  const badge = sentimentBadge.textContent.trim();
  const pos   = posValue.textContent;
  const neg   = negValue.textContent;
  const neu   = neuValue.textContent;
  const text  = reviewText.value.trim().substring(0, 120);

  const output = [
    '── Azure AI Sentiment Analysis ──',
    `Sentiment : ${badge}`,
    `Positive  : ${pos}`,
    `Negative  : ${neg}`,
    `Neutral   : ${neu}`,
    `Preview   : "${text}${text.length >= 120 ? '...' : ''}"`,
    `Analysed  : ${new Date().toLocaleString()}`
  ].join('\n');

  navigator.clipboard.writeText(output).then(() => showToast('✓ Result copied to clipboard'));
});

// ── Clear History ─────────────────────────────────────────────
btnClearHistory.addEventListener('click', () => {
  historyStore.length = 0;
  renderHistory();
});

// ── Analyze Button ────────────────────────────────────────────
btnAnalyze.addEventListener('click', runAnalysis);

reviewText.addEventListener('keydown', (e) => {
  if (e.ctrlKey && e.key === 'Enter') runAnalysis();
});

async function runAnalysis() {
  const text = reviewText.value.trim();

  // Validate
  if (!text) {
    showError('⚠️  Please enter some text before analyzing.');
    reviewText.focus();
    return;
  }

  if (text.length > MAX_CHARS) {
    showError(`⚠️  Text exceeds ${MAX_CHARS.toLocaleString()} characters. Please shorten your input.`);
    return;
  }

  hideError();
  setLoading(true);

  try {
    const response = await fetch('/api/sentiment', {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({ text })
    });

    const data = await response.json();

    if (!response.ok || data.error) {
      throw new Error(data.message || 'An unexpected error occurred.');
    }

    renderResults(data, text);
    addToHistory(data, text);

  } catch (err) {
    showError(`❌  ${err.message}`);
  } finally {
    setLoading(false);
  }
}

// ── Render Results ────────────────────────────────────────────
function renderResults(data, originalText) {
  const { sentiment, positive_score, negative_score, neutral_score, sentences, word_count, char_count } = data;
  const key = sentiment.toLowerCase();

  // Emoji map
  const emojiMap = { positive: '😊', negative: '😞', neutral: '😐', mixed: '🤔' };

  // Update hero
  sentimentEmoji.textContent = emojiMap[key] || '🤖';
  sentimentBadge.textContent = sentiment;
  sentimentBadge.className   = `sentiment-badge ${key}`;
  resultWordCount.textContent = `${word_count} words`;
  resultCharCount.textContent = `${char_count} chars`;

  // Update score cards (defer bar animation)
  posValue.textContent = `${positive_score}%`;
  negValue.textContent = `${negative_score}%`;
  neuValue.textContent = `${neutral_score}%`;

  // Animate bars with rAF
  requestAnimationFrame(() => {
    setTimeout(() => {
      posBar.style.width = `${positive_score}%`;
      negBar.style.width = `${negative_score}%`;
      neuBar.style.width = `${neutral_score}%`;
    }, 80);
  });

  // Sentence breakdown
  sentenceList.innerHTML = '';
  if (sentences && sentences.length > 0) {
    sentences.forEach((s, i) => {
      const sKey = s.sentiment.toLowerCase();
      const div  = document.createElement('div');
      div.className = `sentence-item ${sKey}`;
      div.innerHTML = `
        <div class="sentence-text">${escHtml(s.text)}</div>
        <div class="sentence-scores">
          <span class="mini-score pos">😊 ${s.scores.positive}%</span>
          <span class="mini-score neg">😞 ${s.scores.negative}%</span>
          <span class="mini-score neu">😐 ${s.scores.neutral}%</span>
        </div>`;
      sentenceList.appendChild(div);
    });
  } else {
    sentenceList.innerHTML = '<p style="color:var(--text-muted);font-size:13px;padding:8px 0">No sentence-level data available.</p>';
  }

  // Show results
  resultsSection.classList.add('visible');
  resultsSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

// ── History ───────────────────────────────────────────────────
function addToHistory(data, text) {
  historyStore.unshift({
    preview:   text.substring(0, 60) + (text.length > 60 ? '…' : ''),
    sentiment: data.sentiment,
    positive:  data.positive_score,
    negative:  data.negative_score,
    neutral:   data.neutral_score,
    timestamp: new Date().toLocaleTimeString()
  });

  // Keep last 10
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
    const key = entry.sentiment.toLowerCase();
    const tr  = document.createElement('tr');
    tr.innerHTML = `
      <td><span style="color:var(--text-muted);font-family:'JetBrains Mono',monospace;font-size:12px">#${i + 1}</span></td>
      <td class="history-text" title="${escHtml(entry.preview)}">${escHtml(entry.preview)}</td>
      <td><span class="pill ${key}">${entry.sentiment}</span></td>
      <td style="color:var(--neon-green);font-family:'JetBrains Mono',monospace">${entry.positive}%</td>
      <td style="color:var(--neon-red);font-family:'JetBrains Mono',monospace">${entry.negative}%</td>
      <td style="color:var(--text-muted);font-size:12px">${entry.timestamp}</td>
    `;
    historyTbody.appendChild(tr);
  });
}

// ── Helpers ───────────────────────────────────────────────────
function setLoading(on) {
  btnAnalyze.disabled       = on;
  loaderRing.style.display  = on ? 'block' : 'none';
  btnIcon.style.display     = on ? 'none'  : 'block';
  btnAnalyze.querySelector('.btn-text').textContent = on ? 'Analyzing...' : 'Analyze Sentiment';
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
