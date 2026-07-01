// ===== Garage Check — script.js =====
// Real-life problem: enthusiasts want a quick way to check a build's
// power-to-weight ratio (kg/hp) and get a tuning recommendation, without
// doing the math themselves — while the shop keeps a log of every check.

// Replace this with your deployed Google Apps Script Web App URL
const WEB_APP_URL = 'https://script.google.com/macros/s/AKfycbxn4W-czImREJUyWSgi6PPQuboSib_LHbVRz8MnxFiVx7jEva0d_CsfKzOayLUEzDhdBA/exec';

// Category styling: gauge needle angle (deg) and color per rating
const CATEGORY_STYLE = {
  'Track Weapon':     { color: '#2ecc71', angle: -60 },
  'Quick Build':       { color: '#f1c40f', angle: -20 },
  'Daily Spirited':    { color: '#e67e22', angle: 25 },
  'Needs More Boost':  { color: '#e74c3c', angle: 70 }
};

const submissionHistory = [];

const form = document.getElementById('dynoForm');
const needle = document.getElementById('needle');
const readoutEmpty = document.getElementById('readoutEmpty');
const readoutResult = document.getElementById('readoutResult');
const resultRatio = document.getElementById('resultRatio');
const resultCategory = document.getElementById('resultCategory');
const resultCar = document.getElementById('resultCar');
const resultMessage = document.getElementById('resultMessage');
const readoutPanel = document.getElementById('readoutPanel');
const historyList = document.getElementById('historyList');

// ---- THEME TOGGLE (headlight switch: dark = lights on, light = daytime) ----
const themeToggle = document.getElementById('themeToggle');
const toggleLabel = document.getElementById('toggleLabel');
const htmlEl = document.documentElement;

function applyTheme(theme) {
  htmlEl.setAttribute('data-theme', theme);
  toggleLabel.textContent = theme === 'dark' ? 'LIGHTS ON' : 'DAYTIME';
  localStorage.setItem('garageCheckTheme', theme);
}

// Respect a saved preference, otherwise fall back to system preference
const savedTheme = localStorage.getItem('garageCheckTheme');
if (savedTheme) {
  applyTheme(savedTheme);
} else {
  const prefersLight = window.matchMedia('(prefers-color-scheme: light)').matches;
  applyTheme(prefersLight ? 'light' : 'dark');
}

themeToggle.addEventListener('click', function () {
  const current = htmlEl.getAttribute('data-theme');
  applyTheme(current === 'dark' ? 'light' : 'dark');
});

form.addEventListener('submit', function (e) {
  e.preventDefault();

  const ownerField = document.getElementById('owner');
  const carField = document.getElementById('car');
  const weightField = document.getElementById('weight');
  const hpField = document.getElementById('hp');

  const fields = [ownerField, carField, weightField, hpField];

  // ---- ITERATION #1 (for loop): validate every required field in one pass ----
  let firstInvalidField = null;
  for (let i = 0; i < fields.length; i++) {
    if (fields[i].value.trim() === '') {
      firstInvalidField = fields[i];
      break;
    }
  }

  const owner = ownerField.value.trim();
  const car = carField.value.trim();
  const weight = parseFloat(weightField.value);
  const hp = parseFloat(hpField.value);

  // ---- CONDITIONAL #1 (if / else-if chain): validate input before processing ----
  if (firstInvalidField) {
    alert('Please fill out all fields before submitting.');
    firstInvalidField.focus();
    return;
  } else if (isNaN(weight) || weight <= 0) {
    alert('Please enter a valid curb weight greater than 0.');
    weightField.focus();
    return;
  } else if (isNaN(hp) || hp <= 0) {
    alert('Please enter a valid horsepower figure greater than 0.');
    hpField.focus();
    return;
  }

  // All checks passed — compute power-to-weight ratio (kg per hp, lower = faster)
  const ratio = +(weight / hp).toFixed(2);

  let category, message;

  // ---- CONDITIONAL #2 (switch-case): map the ratio to a build rating ----
  switch (true) {
    case ratio < 7:
      category = 'Track Weapon';
      message = 'Supercar-territory power-to-weight. Make sure your brakes and chassis can match the pace.';
      break;
    case ratio < 10:
      category = 'Quick Build';
      message = 'Genuinely quick. A weight-reduction pass or a bit more boost would sharpen it further.';
      break;
    case ratio < 13:
      category = 'Daily Spirited';
      message = 'Solid daily-driven pace. Consider a bolt-on power upgrade or shedding some curb weight.';
      break;
    default:
      category = 'Needs More Boost';
      message = 'Plenty of room to grow. Look at intake, exhaust, and tuning before chasing bigger mods.';
  }

  // ---- ITERATION #2 (while loop): scan garage log for this owner's best ratio so far ----
  let ownerBestRatio = Infinity;
  let i = 0;
  while (i < submissionHistory.length) {
    if (submissionHistory[i].owner === owner && submissionHistory[i].ratio < ownerBestRatio) {
      ownerBestRatio = submissionHistory[i].ratio;
    }
    i++;
  }

  // ---- CONDITIONAL #3 (if-else): flag a new personal best for this owner ----
  let isNewPR = false;
  if (ratio < ownerBestRatio) {
    isNewPR = true;
    message += ' New personal best for this build!';
  } else {
    isNewPR = false;
  }

  const style = CATEGORY_STYLE[category];
  showResult(car, ratio, category, message, style.color, isNewPR);
  setNeedle(style.angle);

  const record = { owner, car, weight, hp, ratio, category };
  addToHistory(record, style.color);
  recordSubmission(record);

  form.reset();
});

// Fills the readout panel and swaps it in for the empty state
function showResult(car, ratio, category, message, color, isNewPR) {
  resultRatio.textContent = ratio;
  resultCategory.textContent = category.toUpperCase() + (isNewPR ? ' — NEW PR' : '');
  resultCar.textContent = car;
  resultMessage.textContent = message;

  readoutPanel.style.setProperty('--cat-color', color);
  readoutEmpty.classList.add('hidden');
  readoutResult.classList.remove('hidden');
}

// Sweeps the tachometer-style needle to the angle for this category
function setNeedle(angleDeg) {
  needle.style.transform = `rotate(${angleDeg}deg)`;
}

function addToHistory(record, color) {
  submissionHistory.unshift({ ...record, color, time: new Date().toLocaleTimeString() });
  renderHistory();
}

// ---- ITERATION #3 (forEach): render the garage log from the session array ----
function renderHistory() {
  historyList.innerHTML = '';

  if (submissionHistory.length === 0) {
    historyList.innerHTML = '<p class="log-empty">No builds checked yet this session.</p>';
    return;
  }

  submissionHistory.forEach(function (entry) {
    const row = document.createElement('div');
    row.className = 'log-row';
    row.innerHTML = `
      <span class="log-time">${entry.time}</span>
      <span>${entry.car} — ${entry.ratio} kg/hp</span>
      <span class="log-tag" style="background:${entry.color}">${entry.category}</span>
    `;
    historyList.appendChild(row);
  });
}

// Sends the submission to the Google Apps Script Web App (Google Sheet backend)
function recordSubmission(record) {
  fetch(WEB_APP_URL, {
    method: 'POST',
    body: JSON.stringify(record)
  }).catch(function (err) {
    console.error('Could not record submission:', err);
  });
}

renderHistory();