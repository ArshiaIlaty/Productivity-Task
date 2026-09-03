// Productivity rules: classify the current URL as productive / unproductive.
//
// The domain blocklist and productivity hours are stored in chrome.storage.sync
// (seeded by background.js and editable from the popup). We keep an in-memory
// copy so isUnproductive() can stay synchronous, and refresh it whenever storage
// changes. The DEFAULT_* values are the fallback used before storage loads and
// when running outside the extension (e.g. unit tests / Node).

const DEFAULT_UNPRODUCTIVE_SITES = [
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

// Domain-scoped URL patterns. Each entry only applies to the listed hosts, so a
// generic path like "/p/" can't false-positive on unrelated websites. `hosts: null`
// means the pattern applies everywhere (used sparingly for unambiguous paths).
const UNPRODUCTIVE_PATTERNS = [
  { pattern: /\/watch\?v=/i, hosts: ["youtube.com", "youtube-nocookie.com"], label: "YouTube video" },
  { pattern: /\/shorts\//i, hosts: ["youtube.com"], label: "YouTube Shorts" },
  { pattern: /\/reels?\//i, hosts: ["instagram.com", "facebook.com"], label: "Reels" },
  { pattern: /\/p\//i, hosts: ["instagram.com"], label: "Instagram post" },
  { pattern: /\/tv\//i, hosts: ["instagram.com"], label: "Instagram TV" },
  { pattern: /\/r\//i, hosts: ["reddit.com"], label: "Subreddit" },
  { pattern: /\/comments\//i, hosts: ["reddit.com"], label: "Reddit thread" },
  { pattern: /\/status\//i, hosts: ["twitter.com", "x.com"], label: "Tweet" }
];

const DEFAULT_PRODUCTIVITY_HOURS = { start: 9, end: 17 };

// Domains that are only flagged *outside* productivity hours. Keep these OUT of
// the always-block list above, otherwise the time window can never change the
// outcome.
const DEFAULT_TIME_SENSITIVE_SITES = ["hulu.com", "primevideo.com", "disneyplus.com"];

// --- Live config, refreshed from storage -------------------------------------

let unproductiveSites = DEFAULT_UNPRODUCTIVE_SITES.slice();
let productivityHours = { ...DEFAULT_PRODUCTIVITY_HOURS };
let timeSensitiveSites = DEFAULT_TIME_SENSITIVE_SITES.slice();

function normalizeSites(list) {
  return list.map(s => String(s).trim().toLowerCase()).filter(Boolean);
}

function applyConfig(config = {}) {
  if (Array.isArray(config.unproductiveSites)) {
    unproductiveSites = normalizeSites(config.unproductiveSites);
  }
  if (Array.isArray(config.timeSensitiveSites)) {
    timeSensitiveSites = normalizeSites(config.timeSensitiveSites);
  }
  if (config.productivityHours && typeof config.productivityHours.start === "number") {
    productivityHours = config.productivityHours;
  }
}

// Load config from chrome.storage (if available) and keep it in sync.
if (typeof chrome !== "undefined" && chrome.storage && chrome.storage.sync) {
  chrome.storage.sync.get(["unproductiveSites", "productivityHours", "timeSensitiveSites"], (config) => {
    if (!chrome.runtime.lastError) applyConfig(config);
  });
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "sync") return;
    const next = {};
    if (changes.unproductiveSites) next.unproductiveSites = changes.unproductiveSites.newValue;
    if (changes.timeSensitiveSites) next.timeSensitiveSites = changes.timeSensitiveSites.newValue;
    if (changes.productivityHours) next.productivityHours = changes.productivityHours.newValue;
    applyConfig(next);
  });
}

// --- Classification ----------------------------------------------------------

function matchedDomain(hostname) {
  return unproductiveSites.find(domain => hostname === domain || hostname.endsWith("." + domain));
}

function isUnproductive(url) {
  try {
    const urlObj = new URL(url);
    const hostname = urlObj.hostname.toLowerCase();

    if (matchedDomain(hostname)) return true;

    const patternHit = UNPRODUCTIVE_PATTERNS.some(({ pattern, hosts }) => {
      if (hosts && !hosts.some(h => hostname === h || hostname.endsWith("." + h))) return false;
      return pattern.test(url);
    });
    if (patternHit) return true;

    // Time-based rule: only for time-sensitive sites, outside productivity hours.
    const currentHour = new Date().getHours();
    const outsideHours = currentHour < productivityHours.start || currentHour >= productivityHours.end;
    const isTimeSensitive = timeSensitiveSites.some(h => hostname === h || hostname.endsWith("." + h));
    if (isTimeSensitive && outsideHours) return true;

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

    const domain = matchedDomain(hostname);
    if (domain) return `Unproductive domain: ${domain}`;

    const hit = UNPRODUCTIVE_PATTERNS.find(({ pattern, hosts }) => {
      if (hosts && !hosts.some(h => hostname === h || hostname.endsWith("." + h))) return false;
      return pattern.test(url);
    });
    if (hit) return hit.label;

    const isTimeSensitive = timeSensitiveSites.some(h => hostname === h || hostname.endsWith("." + h));
    if (isTimeSensitive) return "Outside productivity hours";

    return "Unknown unproductive content";
  } catch (error) {
    return "Error analyzing URL";
  }
}

// Export functions for use in content script (browser) or tests (Node).
if (typeof module !== "undefined" && module.exports) {
  module.exports = {
    isUnproductive,
    getUnproductiveReason,
    applyConfig, // lets tests inject a known config
    DEFAULT_UNPRODUCTIVE_SITES,
    DEFAULT_PRODUCTIVITY_HOURS,
    DEFAULT_TIME_SENSITIVE_SITES
  };
} else {
  window.ProductivityRules = {
    isUnproductive,
    getUnproductiveReason,
    DEFAULT_UNPRODUCTIVE_SITES,
    DEFAULT_PRODUCTIVITY_HOURS,
    DEFAULT_TIME_SENSITIVE_SITES
  };
}
