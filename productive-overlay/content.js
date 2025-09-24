// Productivity Overlay Content Script
(function() {
  'use strict';
  
  let overlay = null;
  let isOverlayVisible = false;
  let walkingHuman = null;
  let isWalkingVisible = false;
  let currentUrl = window.location.href;
  
  // Rules are now loaded directly via manifest
  function loadRules() {
    return Promise.resolve(window.ProductivityRules);
  }
  
  // Create the red line overlay
  function createOverlay() {
    if (overlay) return overlay;
    
    overlay = document.createElement('div');
    overlay.id = 'productivity-overlay';
    overlay.innerHTML = `
      <div class="overlay-line"></div>
      <div class="overlay-message">
        <span class="warning-icon">⚠️</span>
        <span class="warning-text">Unproductive Site Detected</span>
        <button class="dismiss-btn" onclick="this.parentElement.parentElement.style.display='none'">×</button>
      </div>
    `;
    
    // Make sure it's added to the body
    if (document.body) {
      document.body.appendChild(overlay);
    } else {
      // Wait for body to be available
      const observer = new MutationObserver((mutations) => {
        if (document.body) {
          document.body.appendChild(overlay);
          observer.disconnect();
        }
      });
      observer.observe(document.documentElement, { childList: true });
    }
    
    return overlay;
  }
  
  // Show the overlay
  function showOverlay(reason = '') {
    if (isOverlayVisible) return;
    
    createOverlay();
    overlay.style.display = 'block';
    isOverlayVisible = true;
    
    // Update the warning text with reason if provided
    const warningText = overlay.querySelector('.warning-text');
    if (warningText && reason) {
      warningText.textContent = `Unproductive Site: ${reason}`;
    }
    
    // Log the unproductive activity
    console.log('🚨 Unproductive site detected:', currentUrl, reason);
    
    // Send message to background script for tracking
    chrome.runtime.sendMessage({
      type: 'UNPRODUCTIVE_DETECTED',
      url: currentUrl,
      reason: reason,
      timestamp: Date.now()
    });
  }
  
  // Hide the overlay
  function hideOverlay() {
    if (overlay && isOverlayVisible) {
      overlay.style.display = 'none';
      isOverlayVisible = false;
    }
  }
  
  // Create the walking human animation
  function createWalkingHuman() {
    if (walkingHuman) return walkingHuman;
    
    const container = document.createElement('div');
    container.className = 'walking-human-container';
    container.innerHTML = `
      <div class="walking-human"></div>
      <div class="productivity-message"> Time is walking away...</div>
      <div class="time-wasted-bar"></div>
    `;
    
    // Make sure it's added to the body
    if (document.body) {
      document.body.appendChild(container);
    } else {
      // Wait for body to be available
      const observer = new MutationObserver((mutations) => {
        if (document.body) {
          document.body.appendChild(container);
          observer.disconnect();
        }
      });
      observer.observe(document.documentElement, { childList: true });
    }
    
    walkingHuman = container;
    return walkingHuman;
  }
  
  // Show the walking human animation
  function showWalkingHuman() {
    if (isWalkingVisible) return;
    
    createWalkingHuman();
    walkingHuman.style.display = 'block';
    isWalkingVisible = true;
    
    console.log('🚶 Walking human animation started - 5 minutes of productivity lost');
    
    // Send message to background script for tracking
    chrome.runtime.sendMessage({
      type: 'WALKING_ANIMATION_STARTED',
      url: currentUrl,
      timestamp: Date.now(),
      duration: 300000 // 5 minutes in milliseconds
    });
    
    // Hide the walking human after 5 minutes
    setTimeout(() => {
      hideWalkingHuman();
    }, 300000); // 5 minutes
  }
  
  // Hide the walking human animation
  function hideWalkingHuman() {
    if (walkingHuman && isWalkingVisible) {
      walkingHuman.style.display = 'none';
      isWalkingVisible = false;
      console.log('🚶 Walking human animation completed');
    }
  }
  
  // Check if current URL is unproductive
  async function checkProductivity() {
    try {
      console.log('🔍 Checking productivity for URL:', currentUrl);
      
      const rules = await loadRules();
      console.log('📋 Rules loaded:', rules);
      
      if (rules && rules.isUnproductive) {
        const isUnproductive = rules.isUnproductive(currentUrl);
        const reason = rules.getUnproductiveReason ? rules.getUnproductiveReason(currentUrl) : '';
        
        console.log('🎯 Is unproductive:', isUnproductive, 'Reason:', reason);
        
        if (isUnproductive) {
          console.log('🚨 Showing overlay for unproductive site');
          showOverlay(reason);
          
          // Start the walking human animation after a short delay
          setTimeout(() => {
            console.log('🚶 Starting walking human animation');
            showWalkingHuman();
          }, 2000); // 2 second delay after overlay appears
        } else {
          console.log('✅ Site is productive, hiding overlay');
          hideOverlay();
          hideWalkingHuman();
        }
      } else {
        console.error('❌ Rules not loaded properly');
      }
    } catch (error) {
      console.error('Error checking productivity:', error);
    }
  }
  
  // Handle URL changes (for SPAs)
  function handleUrlChange() {
    const newUrl = window.location.href;
    if (newUrl !== currentUrl) {
      currentUrl = newUrl;
      checkProductivity();
    }
  }
  
  // Monitor for URL changes in SPAs
  let lastUrl = window.location.href;
  setInterval(() => {
    if (window.location.href !== lastUrl) {
      lastUrl = window.location.href;
      currentUrl = lastUrl;
      checkProductivity();
    }
  }, 1000);
  
  // Listen for popstate events (back/forward navigation)
  window.addEventListener('popstate', handleUrlChange);
  
  // Listen for pushstate/replacestate (programmatic navigation)
  const originalPushState = history.pushState;
  const originalReplaceState = history.replaceState;
  
  history.pushState = function() {
    originalPushState.apply(history, arguments);
    setTimeout(handleUrlChange, 100);
  };
  
  history.replaceState = function() {
    originalReplaceState.apply(history, arguments);
    setTimeout(handleUrlChange, 100);
  };
  
  // Listen for messages from popup or background script
  chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.type === 'CHECK_PRODUCTIVITY') {
      checkProductivity();
      sendResponse({ success: true });
    } else if (request.type === 'TOGGLE_OVERLAY') {
      if (request.show) {
        showOverlay('Manually triggered');
      } else {
        hideOverlay();
      }
      sendResponse({ success: true });
    }
  });
  
  // Initial check when script loads
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', checkProductivity);
  } else {
    checkProductivity();
  }
  
  // Also check after a short delay to ensure everything is loaded
  setTimeout(checkProductivity, 1000);
  
  // Add a test function to manually trigger overlay (for debugging)
  window.testProductivityOverlay = function() {
    console.log('🧪 Manual test triggered');
    showOverlay('Manual test');
  };
  
  // Add a test function to manually trigger walking human (for debugging)
  window.testWalkingHuman = function() {
    console.log('🧪 Manual walking human test triggered');
    showWalkingHuman();
  };
  
  // Add a test function to check if rules are loaded
  window.testProductivityRules = function() {
    console.log('🧪 Testing rules:', window.ProductivityRules);
    if (window.ProductivityRules && window.ProductivityRules.isUnproductive) {
      const testUrl = 'https://youtube.com';
      const result = window.ProductivityRules.isUnproductive(testUrl);
      console.log('🧪 Test result for youtube.com:', result);
    } else {
      console.log('❌ Rules not available');
    }
  };
  
})();
