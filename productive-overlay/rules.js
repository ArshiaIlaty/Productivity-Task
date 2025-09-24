// Unproductive domains and patterns
const unproductiveSites = [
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
];

// Additional patterns that might indicate unproductive content
const unproductivePatterns = [
  /\/watch\?v=/i,  // YouTube video URLs
  /\/shorts\//i,   // YouTube Shorts
  /\/reels\//i,    // Instagram Reels
  /\/tiktok/i,     // TikTok content
  /\/r\//i,        // Reddit posts
  /\/comments\//i, // Reddit comments
  /\/status\//i,   // Twitter/X posts
  /\/p\//i,        // Instagram posts
  /\/tv\//i,       // Instagram TV
  /\/live\//i,     // Live streams
  /\/gaming/i,     // Gaming content
  /\/entertainment/i, // Entertainment content
  /\/funny/i,      // Funny content
  /\/meme/i,       // Meme content
  /\/viral/i       // Viral content
];

// Time-based rules (optional)
const productivityHours = {
  start: 9,  // 9 AM
  end: 17    // 5 PM
};

function isUnproductive(url) {
  try {
    const urlObj = new URL(url);
    const hostname = urlObj.hostname.toLowerCase();
    const pathname = urlObj.pathname.toLowerCase();
    
    // Check against unproductive domains
    const isUnproductiveDomain = unproductiveSites.some(domain => 
      hostname.includes(domain.toLowerCase())
    );
    
    if (isUnproductiveDomain) {
      return true;
    }
    
    // Check against unproductive URL patterns
    const isUnproductivePattern = unproductivePatterns.some(pattern => 
      pattern.test(url)
    );
    
    if (isUnproductivePattern) {
      return true;
    }
    
    // Check if it's outside productivity hours (optional)
    const now = new Date();
    const currentHour = now.getHours();
    const isOutsideProductivityHours = currentHour < productivityHours.start || 
                                     currentHour > productivityHours.end;
    
    // Only apply time-based rules to certain domains
    const timeSensitiveDomains = ["youtube.com", "netflix.com", "twitch.tv"];
    const isTimeSensitive = timeSensitiveDomains.some(domain => 
      hostname.includes(domain)
    );
    
    if (isTimeSensitive && isOutsideProductivityHours) {
      return true;
    }
    
    return false;
  } catch (error) {
    console.error("Error checking if URL is unproductive:", error);
    return false;
  }
}

function getUnproductiveReason(url) {
  try {
    const urlObj = new URL(url);
    const hostname = urlObj.hostname.toLowerCase();
    
    // Check against unproductive domains
    const unproductiveDomain = unproductiveSites.find(domain => 
      hostname.includes(domain.toLowerCase())
    );
    
    if (unproductiveDomain) {
      return `Unproductive domain: ${unproductiveDomain}`;
    }
    
    // Check against unproductive URL patterns
    const unproductivePattern = unproductivePatterns.find(pattern => 
      pattern.test(url)
    );
    
    if (unproductivePattern) {
      return `Unproductive content pattern detected`;
    }
    
    return "Unknown unproductive content";
  } catch (error) {
    return "Error analyzing URL";
  }
}

// Export functions for use in content script
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { isUnproductive, getUnproductiveReason };
} else {
  window.ProductivityRules = { isUnproductive, getUnproductiveReason };
}
