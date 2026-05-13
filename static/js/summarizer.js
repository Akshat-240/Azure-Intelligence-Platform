/**
 * summarizer.js — Text Summarizer module
 * Azure AI Enterprise Intelligence Platform
 */
'use strict';

const inputText = document.getElementById('inputText');
const summaryLength = document.getElementById('summaryLength');
const btnSummarize = document.getElementById('btnSummarize');
const btnClear = document.getElementById('btnClear');
const alertError = document.getElementById('alertError');
const alertMsg = document.getElementById('alertMsg');
const outputSection = document.getElementById('outputSection');
const outputText = document.getElementById('outputText');
const btnCopy = document.getElementById('btnCopy');
const origWordCount = document.getElementById('origWordCount');
const sumWordCount = document.getElementById('sumWordCount');
const loaderRing = document.getElementById('loaderRing');
const btnIcon = document.getElementById('btnIcon');
const btnText = document.getElementById('btnText');
const toast = document.getElementById('toast');

btnSummarize.addEventListener('click', runSummarization);
btnClear.addEventListener('click', () => {
  inputText.value = '';
  outputSection.style.display = 'none';
  hideError();
});

btnCopy.addEventListener('click', () => {
  const text = outputText.textContent;
  if (!text) return;
  navigator.clipboard.writeText(text).then(() => {
    toast.querySelector('.toast-msg').textContent = 'Summary copied!';
    toast.classList.add('show');
    setTimeout(() => toast.classList.remove('show'), 3000);
  });
});

async function runSummarization() {
  const text = inputText.value.trim();
  if (!text) {
    showError("Please enter some text to summarize.");
    return;
  }
  
  if (text.length < 50) {
    showError("Please enter at least 50 characters of text to summarize.");
    return;
  }

  hideError();
  setLoading(true);

  try {
    const response = await fetch('/api/summarizer', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, length: summaryLength.value })
    });

    const data = await response.json();
    if (!response.ok || data.error) {
      throw new Error(data.message || "Summarization failed.");
    }

    renderResults(data);
  } catch (err) {
    showError(`Error: ${err.message}`);
  } finally {
    setLoading(false);
  }
}

function renderResults(data) {
  outputText.textContent = data.summary;
  origWordCount.textContent = `${data.original_word_count} words`;
  sumWordCount.textContent = `${data.word_count} words`;
  outputSection.style.display = 'block';
  outputSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function setLoading(on) {
  btnSummarize.disabled = on;
  loaderRing.style.display = on ? 'block' : 'none';
  btnIcon.style.display = on ? 'none' : 'inline';
  btnText.textContent = on ? 'Summarizing (may take 10s)...' : 'Summarize Text';
}

function showError(msg) {
  alertMsg.textContent = msg;
  alertError.classList.add('show');
}
function hideError() {
  alertError.classList.remove('show');
}
