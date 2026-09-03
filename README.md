# Productivity Overlay

A lightweight Chrome/Brave (Manifest V3) browser extension that warns you when you land on a
time-sink website. When an "unproductive" site is detected it drops a pulsing **red line** across
the top of the page, shows a warning banner, and — after a couple of seconds — sends a little
**"time is walking away"** figure strolling across the bottom of the screen to remind you that the
clock is running. All activity is tracked locally so you can review your habits from the popup.

> Personal project, no data ever leaves your browser (see [Privacy](#privacy)).

## Features

- 🚨 **Red-line overlay + banner** on flagged sites, dismissible per page.
- 🚶 **"Time walking away" animation** with a 5-minute progress bar to visualize wasted time.
- 🔔 **Desktop notifications** when a flagged site is opened (toggleable).
- 📊 **Stats popup** — detections over the last 7 days, your top time-sink domains, and last-seen time.
- 🔢 **Per-day badge** — the toolbar badge shows how many flagged sites you've hit *today*, and resets each day.
- ⚙️ **Options page** — edit the blocklist, time-sensitive sites, productivity hours, and toggles from a
  full settings page; changes apply to open tabs immediately.
- 🧭 **SPA-aware** — re-checks the URL on `pushState`/`replaceState`/`popstate` and on a 1s poll,
  so single-page apps (YouTube, Reddit, etc.) are caught on in-app navigation.
- ♿ **Accessible styling** — respects `prefers-reduced-motion`, `prefers-color-scheme`, and
  `prefers-contrast`.

## How it works

```
manifest.json ── declares MV3 service worker + content scripts + popup
│
├── rules.js       (content script)  classifies the current URL as productive / unproductive
├── content.js     (content script)  builds & shows the overlay + walking animation, watches URL changes
├── background.js  (service worker)  stores detections/stats, fires notifications, updates the badge
├── popup.html/js  (action popup)    toggles, quick blocklist edit + 7-day stats
├── options.html/js(options page)    full settings: blocklist, hours, time-sensitive sites
└── style.css      (content style)   overlay, banner, and walking-human animations
```

Settings (blocklist, time-sensitive sites, productivity hours, toggles) live in `chrome.storage.sync`;
`rules.js` reads them and re-reads on change, so edits in the popup or options page take effect on
open tabs without a reload. `test/rules.test.js` holds the unit tests for the classifier.

Detection lives in `rules.js` via two mechanisms:

1. **Domain list** — `hostname` is matched against a hard-coded list (`youtube.com`, `tiktok.com`,
   `reddit.com`, `x.com`, `instagram.com`, `netflix.com`, `twitch.tv`, …).
2. **URL patterns** — regexes for things like `/watch?v=`, `/shorts/`, `/reels/`, `/status/`.

When `isUnproductive(url)` returns true, `content.js` renders the overlay and messages the
background worker, which appends the event to `chrome.storage.local` and (optionally) notifies you.

## Install (unpacked / development)

1. Clone the repo:
   ```bash
   git clone https://github.com/ArshiaIlaty/Productivity-Task.git
   ```
2. Open `chrome://extensions` (or `brave://extensions`).
3. Enable **Developer mode** (top-right).
4. Click **Load unpacked** and select the `productive-overlay/` folder.
5. The 🚨 icon appears in your toolbar. Click it to open the popup and toggle settings.

### Try it

Open `https://www.youtube.com` — you should see the red line, the warning banner, and after ~2s the
walking figure. From the page console you can also run `testProductivityOverlay()`,
`testWalkingHuman()`, or `testProductivityRules()` to trigger things manually.

## Tests

The URL classifier has a dependency-free test suite (Node's built-in `assert`, no framework):

```bash
cd productive-overlay
npm test
```

## Build a distributable zip

```bash
cd productive-overlay
npm install      # installs rimraf (dev dependency)
npm run build    # copies files to dist/ and zips productive-overlay-extension.zip
```
Requires the system `zip` command on your PATH.

## Configuration

- **Popup** — toggle the extension/notifications and quickly edit the blocked-sites list.
- **Options page** (popup → "All Settings…", or the extension's Options entry) — edit the full
  blocklist, time-sensitive sites, productivity-hours window, and toggles, plus reset to defaults.
- The in-code default lists live in `productive-overlay/rules.js` (`DEFAULT_UNPRODUCTIVE_SITES`,
  `DEFAULT_TIME_SENSITIVE_SITES`) and the URL patterns in `UNPRODUCTIVE_PATTERNS`.

## Privacy

Everything runs and stays **on your machine**. Detections and stats are written to
`chrome.storage` (local + sync); nothing is sent to any server. The broad `<all_urls>` host
permission is only used to check the current tab's URL against the rules and inject the overlay.

## Permissions

| Permission | Why |
|---|---|
| `tabs` | Read the active tab's URL to classify it |
| `scripting` | Content-script injection support |
| `storage` | Persist settings, detections, and stats |
| `notifications` | Desktop alerts on flagged sites |
| `<all_urls>` (host) | Run the checker/overlay on any site you visit |

## Ideas for later

- **Allow-list** — an explicit "never flag these" list that overrides the blocklist for work domains.
- **Richer stats** — a daily/weekly chart of detections rather than just counts.
- **Linting** — add ESLint (the `lint` npm script was removed; there's currently no linter configured).
- **Configurable walking-timer duration** — the "time walking away" animation is hard-coded to 5 minutes.

## License

MIT
