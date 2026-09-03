// Productivity Overlay — options page logic.
// Reads/writes the same chrome.storage.sync keys that rules.js consumes, so any
// change here takes effect on open tabs immediately (rules.js listens for changes).

const DEFAULTS = {
  enabled: true,
  showNotifications: true,
  unproductiveSites: window.ProductivityRules.DEFAULT_UNPRODUCTIVE_SITES,
  timeSensitiveSites: window.ProductivityRules.DEFAULT_TIME_SENSITIVE_SITES,
  productivityHours: window.ProductivityRules.DEFAULT_PRODUCTIVITY_HOURS
};

const els = {
  enabled: document.getElementById('enabled'),
  showNotifications: document.getElementById('showNotifications'),
  unproductiveSites: document.getElementById('unproductiveSites'),
  timeSensitiveSites: document.getElementById('timeSensitiveSites'),
  hoursStart: document.getElementById('hoursStart'),
  hoursEnd: document.getElementById('hoursEnd'),
  save: document.getElementById('save'),
  reset: document.getElementById('reset'),
  status: document.getElementById('status')
};

let statusTimer = null;

function showStatus(message, kind = 'ok') {
  els.status.textContent = message;
  els.status.className = `status show ${kind}`;
  if (statusTimer) clearTimeout(statusTimer);
  statusTimer = setTimeout(() => { els.status.className = 'status'; }, 2500);
}

function textToList(value) {
  const list = value
    .split('\n')
    .map(s => s.trim().toLowerCase())
    .filter(Boolean);
  return [...new Set(list)];
}

// Populate the form from a settings object
function fillForm(settings) {
  els.enabled.checked = settings.enabled !== false;
  els.showNotifications.checked = settings.showNotifications !== false;
  els.unproductiveSites.value = (settings.unproductiveSites || []).join('\n');
  els.timeSensitiveSites.value = (settings.timeSensitiveSites || []).join('\n');
  const hours = settings.productivityHours || DEFAULTS.productivityHours;
  els.hoursStart.value = hours.start;
  els.hoursEnd.value = hours.end;
}

async function loadSettings() {
  try {
    const stored = await chrome.storage.sync.get(Object.keys(DEFAULTS));
    fillForm({ ...DEFAULTS, ...stored });
  } catch (error) {
    console.error('Error loading settings:', error);
    showStatus('Failed to load settings', 'err');
  }
}

// Read the form, validate, and persist
async function saveSettings() {
  try {
    const start = clampHour(els.hoursStart.value, 9);
    const end = clampHour(els.hoursEnd.value, 17);

    if (end <= start) {
      showStatus('End hour must be after start hour', 'err');
      return;
    }

    await chrome.storage.sync.set({
      enabled: els.enabled.checked,
      showNotifications: els.showNotifications.checked,
      unproductiveSites: textToList(els.unproductiveSites.value),
      timeSensitiveSites: textToList(els.timeSensitiveSites.value),
      productivityHours: { start, end }
    });

    await loadSettings(); // reflect the normalized/de-duplicated values
    showStatus('Settings saved');
  } catch (error) {
    console.error('Error saving settings:', error);
    showStatus('Failed to save settings', 'err');
  }
}

function clampHour(value, fallback) {
  const n = parseInt(value, 10);
  if (Number.isNaN(n)) return fallback;
  return Math.min(24, Math.max(0, n));
}

async function resetDefaults() {
  if (!confirm('Reset all settings to their defaults?')) return;
  try {
    await chrome.storage.sync.set(DEFAULTS);
    await loadSettings();
    showStatus('Reset to defaults');
  } catch (error) {
    console.error('Error resetting settings:', error);
    showStatus('Failed to reset', 'err');
  }
}

els.save.addEventListener('click', saveSettings);
els.reset.addEventListener('click', resetDefaults);

loadSettings();
