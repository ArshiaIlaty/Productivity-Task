// Productivity Overlay Popup Script
document.addEventListener('DOMContentLoaded', async () => {
  const statsContainer = document.getElementById('stats');
  const toggleEnabled = document.getElementById('toggleEnabled');
  const toggleNotifications = document.getElementById('toggleNotifications');
  const refreshStatsBtn = document.getElementById('refreshStats');
  const clearDataBtn = document.getElementById('clearData');
  const sitesList = document.getElementById('sitesList');
  const saveSitesBtn = document.getElementById('saveSites');
  const openOptionsBtn = document.getElementById('openOptions');

  let currentSettings = {};

  // Load initial data
  await loadSettings();
  await loadSites();
  await loadStats();

  // Set up event listeners
  toggleEnabled.addEventListener('click', () => toggleSetting('enabled'));
  toggleNotifications.addEventListener('click', () => toggleSetting('showNotifications'));
  refreshStatsBtn.addEventListener('click', loadStats);
  clearDataBtn.addEventListener('click', clearData);
  saveSitesBtn.addEventListener('click', saveSites);
  openOptionsBtn.addEventListener('click', () => chrome.runtime.openOptionsPage());

  // Load the editable blocklist into the textarea
  async function loadSites() {
    try {
      const { unproductiveSites = [] } = await chrome.storage.sync.get(['unproductiveSites']);
      sitesList.value = unproductiveSites.join('\n');
    } catch (error) {
      console.error('Error loading sites:', error);
    }
  }

  // Save the edited blocklist back to storage
  async function saveSites() {
    try {
      const sites = sitesList.value
        .split('\n')
        .map(s => s.trim().toLowerCase())
        .filter(Boolean);
      // De-duplicate while preserving order
      const unique = [...new Set(sites)];
      await chrome.storage.sync.set({ unproductiveSites: unique });
      sitesList.value = unique.join('\n');
      showSuccess('Blocked sites saved');
    } catch (error) {
      console.error('Error saving sites:', error);
      showError('Failed to save sites');
    }
  }
  
  // Load settings from storage
  async function loadSettings() {
    try {
      currentSettings = await chrome.storage.sync.get(['enabled', 'showNotifications']);
      
      // Update toggle states
      toggleEnabled.classList.toggle('active', currentSettings.enabled);
      toggleNotifications.classList.toggle('active', currentSettings.showNotifications);
      
    } catch (error) {
      console.error('Error loading settings:', error);
      showError('Failed to load settings');
    }
  }
  
  // Load productivity statistics
  async function loadStats() {
    try {
      statsContainer.innerHTML = '<div class="loading">Loading statistics...</div>';
      
      const response = await chrome.runtime.sendMessage({ type: 'GET_STATS' });
      
      if (response) {
        displayStats(response);
      } else {
        showError('Failed to load statistics');
      }
      
    } catch (error) {
      console.error('Error loading stats:', error);
      showError('Failed to load statistics');
    }
  }
  
  // Display statistics
  function displayStats(stats) {
    const { totalDetections, topDomains, lastDetection } = stats;
    
    let html = `
      <div class="stat-item">
        <span class="stat-label">Detections (7 days)</span>
        <span class="stat-value">${totalDetections}</span>
      </div>
    `;
    
    if (lastDetection) {
      const timeAgo = getTimeAgo(lastDetection.timestamp);
      html += `
        <div class="stat-item">
          <span class="stat-label">Last Detection</span>
          <span class="stat-value">${timeAgo}</span>
        </div>
      `;
    }
    
    if (topDomains.length > 0) {
      html += `
        <div class="top-domains">
          <div style="font-size: 13px; font-weight: 600; margin-bottom: 10px; opacity: 0.9;">
            Top Unproductive Sites:
          </div>
      `;
      
      topDomains.slice(0, 5).forEach(domain => {
        html += `
          <div class="domain-item">
            <span class="domain-name">${domain.domain}</span>
            <span class="domain-count">${domain.count}</span>
          </div>
        `;
      });
      
      html += '</div>';
    }
    
    statsContainer.innerHTML = html;
  }
  
  // Toggle a setting
  async function toggleSetting(settingName) {
    try {
      const newValue = !currentSettings[settingName];
      currentSettings[settingName] = newValue;
      
      // Update UI immediately
      const toggle = document.getElementById(`toggle${settingName.charAt(0).toUpperCase() + settingName.slice(1)}`);
      toggle.classList.toggle('active', newValue);
      
      // Save to storage
      await chrome.storage.sync.set({ [settingName]: newValue });
      
      // Send message to background script
      await chrome.runtime.sendMessage({
        type: 'UPDATE_SETTINGS',
        settings: { [settingName]: newValue }
      });
      
      // If toggling main extension, refresh all tabs
      if (settingName === 'enabled') {
        await chrome.runtime.sendMessage({
          type: 'TOGGLE_EXTENSION',
          enabled: newValue
        });
      }
      
    } catch (error) {
      console.error(`Error toggling ${settingName}:`, error);
      showError(`Failed to update ${settingName}`);
    }
  }
  
  // Clear all data
  async function clearData() {
    if (confirm('Are you sure you want to clear all productivity data? This cannot be undone.')) {
      try {
        await chrome.storage.local.clear();
        await chrome.runtime.sendMessage({ type: 'REFRESH_BADGE' });
        await loadStats();
        showSuccess('Data cleared successfully');
      } catch (error) {
        console.error('Error clearing data:', error);
        showError('Failed to clear data');
      }
    }
  }
  
  // Show error message
  function showError(message) {
    statsContainer.innerHTML = `
      <div class="error">${message}</div>
    `;
  }
  
  // Show success message
  function showSuccess(message) {
    const successDiv = document.createElement('div');
    successDiv.style.cssText = `
      background: rgba(76, 175, 80, 0.2);
      border: 1px solid rgba(76, 175, 80, 0.3);
      border-radius: 6px;
      padding: 10px;
      margin: 10px 0;
      font-size: 13px;
      color: #4CAF50;
    `;
    successDiv.textContent = message;
    
    statsContainer.appendChild(successDiv);
    
    setTimeout(() => {
      successDiv.remove();
    }, 3000);
  }
  
  // Get time ago string
  function getTimeAgo(timestamp) {
    const now = Date.now();
    const diff = now - timestamp;
    
    const minutes = Math.floor(diff / (1000 * 60));
    const hours = Math.floor(diff / (1000 * 60 * 60));
    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    
    if (minutes < 1) return 'Just now';
    if (minutes < 60) return `${minutes}m ago`;
    if (hours < 24) return `${hours}h ago`;
    return `${days}d ago`;
  }
});
