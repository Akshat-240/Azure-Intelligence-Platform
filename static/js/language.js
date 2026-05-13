/**
 * language.js — Language Analysis module
 * Azure AI Enterprise Intelligence Platform
 */
'use strict';

const inputText = document.getElementById('inputText');
const btnAnalyze = document.getElementById('btnAnalyze');
const btnClear = document.getElementById('btnClear');
const alertError = document.getElementById('alertError');
const alertMsg = document.getElementById('alertMsg');
const resultsSection = document.getElementById('resultsSection');
const loaderRing = document.getElementById('loaderRing');
const btnIcon = document.getElementById('btnIcon');
const btnText = document.getElementById('btnText');

// Results elements
const langValue = document.getElementById('langValue');
const langConf = document.getElementById('langConf');
const charCount = document.getElementById('charCount');
const wordCount = document.getElementById('wordCount');
const entityList = document.getElementById('entityList');
const phraseList = document.getElementById('phraseList');

btnAnalyze.addEventListener('click', runAnalysis);
btnClear.addEventListener('click', () => {
  inputText.value = '';
  resultsSection.style.display = 'none';
  hideError();
});

async function runAnalysis() {
  const text = inputText.value.trim();
  if (!text) {
    showError("Please enter some text to analyze.");
    return;
  }

  hideError();
  setLoading(true);

  try {
    const response = await fetch('/api/language-analysis', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text })
    });

    const data = await response.json();
    if (!response.ok || data.error) {
      throw new Error(data.message || "Analysis failed.");
    }

    renderResults(data);
  } catch (err) {
    showError(`Error: ${err.message}`);
  } finally {
    setLoading(false);
  }
}

function renderResults(data) {
  langValue.textContent = `${data.language} (${data.language_code})`;
  langConf.textContent = `Confidence: ${data.language_confidence}%`;
  charCount.textContent = `${data.char_count} chars`;
  wordCount.textContent = `${data.word_count} words`;

  // Entities
  entityList.innerHTML = '';
  if (data.entities && data.entities.length > 0) {
    data.entities.forEach(ent => {
      const el = document.createElement('div');
      el.className = 'entity-badge';
      let catText = ent.category;
      if (ent.subcategory) catText += ` - ${ent.subcategory}`;
      el.innerHTML = `
        <span class="entity-text">${escHtml(ent.text)}</span>
        <span class="entity-cat">${escHtml(catText)} (${ent.confidence}%)</span>
      `;
      entityList.appendChild(el);
    });
  } else {
    entityList.innerHTML = '<span style="color:var(--text-muted);font-size:13px">No named entities detected.</span>';
  }

  // Key Phrases
  phraseList.innerHTML = '';
  if (data.key_phrases && data.key_phrases.length > 0) {
    data.key_phrases.forEach(phrase => {
      const span = document.createElement('span');
      span.className = 'phrase-chip';
      span.textContent = phrase;
      phraseList.appendChild(span);
    });
  } else {
    phraseList.innerHTML = '<span style="color:var(--text-muted);font-size:13px">No key phrases detected.</span>';
  }

  resultsSection.style.display = 'block';
}

function setLoading(on) {
  btnAnalyze.disabled = on;
  loaderRing.style.display = on ? 'block' : 'none';
  btnIcon.style.display = on ? 'none' : 'inline';
  btnText.textContent = on ? 'Analyzing...' : 'Analyze Text';
}

function showError(msg) {
  alertMsg.textContent = msg;
  alertError.classList.add('show');
}
function hideError() {
  alertError.classList.remove('show');
}

function escHtml(s) {
  return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}
