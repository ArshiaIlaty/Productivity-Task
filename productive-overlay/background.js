// Productivity Overlay Background Script
chrome.runtime.onInstalled.addListener(() => {
  console.log('Productivity Overlay extension installed');
  
  // Initialize storage with default settings. `unproductiveSites` here is the
  // starting blocklist the popup lets you edit; rules.js keeps the same list as
  // an in-code fallback. Only seed values that aren't already set so we don't
  // clobber a user's edits on extension update.
  const defaults = {
    enabled: true,
    unproductiveSites: [
      "youtube.com",
      "youtube-nocookie.com",
      "youtu.be",
      "tiktok.com",
      "reddit.com",
      "twitter.com",
      "x.com",
      "instagram.com",
      "facebook.com",
      "netflix.com",
      "twitch.tv",
      "discord.com",
      "discordapp.com",
      "9gag.com",
      "buzzfeed.com",
      "dailymail.co.uk",
      "thesun.co.uk",
      "tmz.com",
      "entertainment.com"
    ],
    showNotifications: true,
    productivityHours: {
      start: 9,
      end: 17
    },
    timeSensitiveSites: [
      "hulu.com",
      "primevideo.com",
      "disneyplus.com"
    ]
  };

  chrome.storage.sync.get(Object.keys(defaults), (existing) => {
    const toSet = {};
    for (const [key, value] of Object.entries(defaults)) {
      if (existing[key] === undefined) toSet[key] = value;
    }
    if (Object.keys(toSet).length) chrome.storage.sync.set(toSet);
  });

  refreshBadge();
});

// Reset the badge to today's count when the browser (re)starts
chrome.runtime.onStartup.addListener(refreshBadge);

// Handle messages from content scripts and popup
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  switch (request.type) {
    case 'UNPRODUCTIVE_DETECTED':
      handleUnproductiveDetection(request, sender);
      break;
      
    case 'WALKING_ANIMATION_STARTED':
      handleWalkingAnimationStarted(request, sender);
      break;
      
    case 'GET_STATS':
      getProductivityStats().then(sendResponse);
      return true; // Keep message channel open for async response
      
    case 'UPDATE_SETTINGS':
      updateSettings(request.settings).then(sendResponse);
      return true;
      
    case 'TOGGLE_EXTENSION':
      toggleExtension(request.enabled).then(sendResponse);
      return true;

    case 'REFRESH_BADGE':
      refreshBadge().then(() => sendResponse({ success: true }));
      return true;
  }
});

// Handle walking animation started
async function handleWalkingAnimationStarted(request, sender) {
  try {
    // Store the walking animation for statistics
    const stats = await chrome.storage.local.get(['walkingAnimations']);
    const walkingAnimations = stats.walkingAnimations || [];
    
    walkingAnimations.push({
      url: request.url,
      timestamp: request.timestamp,
      duration: request.duration,
      tabId: sender.tab?.id
    });
    
    // Keep only last 100 walking animations to prevent storage bloat
    if (walkingAnimations.length > 100) {
      walkingAnimations.splice(0, walkingAnimations.length - 100);
    }
    
    await chrome.storage.local.set({ walkingAnimations });
    
    // Show notification about time being wasted
    chrome.notifications.create({
      type: 'basic',
      iconUrl: chrome.runtime.getURL('icon-48.png'),
      title: '⏰ Time Walking Away',
      message: '5 minutes of productivity are being wasted...',
      priority: 2
    });
    
  } catch (error) {
    console.error('Error handling walking animation:', error);
  }
}

// Handle unproductive site detection
async function handleUnproductiveDetection(request, sender) {
  try {
    // Get current settings
    const settings = await chrome.storage.sync.get(['enabled', 'showNotifications']);
    
    if (!settings.enabled) return;
    
    // Store the detection for statistics
    const stats = await chrome.storage.local.get(['detections']);
    const detections = stats.detections || [];
    
    detections.push({
      url: request.url,
      reason: request.reason,
      timestamp: request.timestamp,
      tabId: sender.tab?.id
    });
    
    // Keep only last 1000 detections to prevent storage bloat
    if (detections.length > 1000) {
      detections.splice(0, detections.length - 1000);
    }
    
    await chrome.storage.local.set({ detections });

    // Show notification if enabled
    if (settings.showNotifications) {
      showNotification(request.reason);
    }

    // Update badge with today's count
    updateBadge(countToday(detections));

  } catch (error) {
    console.error('Error handling unproductive detection:', error);
  }
}

// Timestamp for the start of the current local day
function startOfToday() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

// Count detections that happened today
function countToday(detections) {
  const start = startOfToday();
  return detections.filter(d => d.timestamp >= start).length;
}

// Recompute the badge from stored detections (used on startup / install)
async function refreshBadge() {
  try {
    const { detections = [] } = await chrome.storage.local.get(['detections']);
    updateBadge(countToday(detections));
  } catch (error) {
    console.error('Error refreshing badge:', error);
  }
}

// Show browser notification
function showNotification(reason) {
  chrome.notifications.create({
    type: 'basic',
    iconUrl: chrome.runtime.getURL('icon-48.png'),
    title: 'Productivity Alert',
    message: `Unproductive site detected: ${reason}`,
    priority: 1
  });
}

// Update extension badge
function updateBadge(count) {
  chrome.action.setBadgeText({
    text: count > 0 ? count.toString() : ''
  });
  
  chrome.action.setBadgeBackgroundColor({
    color: count > 0 ? '#ff0000' : '#00ff00'
  });
}

// Get productivity statistics
async function getProductivityStats() {
  try {
    const data = await chrome.storage.local.get(['detections']);
    const detections = data.detections || [];
    
    // Calculate stats for last 7 days
    const sevenDaysAgo = Date.now() - (7 * 24 * 60 * 60 * 1000);
    const recentDetections = detections.filter(d => d.timestamp > sevenDaysAgo);
    
    // Group by domain
    const domainStats = {};
    recentDetections.forEach(detection => {
      try {
        const domain = new URL(detection.url).hostname;
        domainStats[domain] = (domainStats[domain] || 0) + 1;
      } catch (e) {
        // Invalid URL, skip
      }
    });
    
    // Get top unproductive domains
    const topDomains = Object.entries(domainStats)
      .sort(([,a], [,b]) => b - a)
      .slice(0, 10)
      .map(([domain, count]) => ({ domain, count }));
    
    return {
      totalDetections: recentDetections.length,
      topDomains,
      lastDetection: detections.length > 0 ? detections[detections.length - 1] : null
    };
  } catch (error) {
    console.error('Error getting productivity stats:', error);
    return { totalDetections: 0, topDomains: [], lastDetection: null };
  }
}

// Update extension settings
async function updateSettings(newSettings) {
  try {
    await chrome.storage.sync.set(newSettings);
    return { success: true };
  } catch (error) {
    console.error('Error updating settings:', error);
    return { success: false, error: error.message };
  }
}

// Toggle extension on/off
async function toggleExtension(enabled) {
  try {
    await chrome.storage.sync.set({ enabled });
    
    // Update all tabs
    const tabs = await chrome.tabs.query({});
    for (const tab of tabs) {
      try {
        await chrome.tabs.sendMessage(tab.id, {
          type: 'CHECK_PRODUCTIVITY'
        });
      } catch (e) {
        // Tab might not have content script loaded, ignore
      }
    }
    
    return { success: true };
  } catch (error) {
    console.error('Error toggling extension:', error);
    return { success: false, error: error.message };
  }
}

// Handle tab updates
chrome.tabs.onUpdated.addListener(async (tabId, changeInfo, tab) => {
  if (changeInfo.status === 'complete' && tab.url) {
    try {
      const settings = await chrome.storage.sync.get(['enabled']);
      if (settings.enabled) {
        // Send message to content script to check productivity
        chrome.tabs.sendMessage(tabId, {
          type: 'CHECK_PRODUCTIVITY'
        });
      }
    } catch (e) {
      // Content script might not be loaded yet, ignore
    }
  }
});
