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
├── popup.html/js  (action popup)    toggles + 7-day stats dashboard
└── style.css      (content style)   overlay, banner, and walking-human animations
```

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

## Build a distributable zip

```bash
cd productive-overlay
npm install      # installs rimraf (dev dependency)
npm run build    # copies files to dist/ and zips productive-overlay-extension.zip
```
Requires the system `zip` command on your PATH.

## Configuration

- **Toggle the extension / notifications** from the popup.
- The starting domain list lives in `productive-overlay/rules.js` (`unproductiveSites`) and the URL
  patterns in `unproductivePatterns`. Edit those and reload the extension to customize.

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

## Known limitations

See [Suggested improvements](#suggested-improvements) below — notably the popup settings don't yet
feed back into `rules.js`, and some URL patterns are broad enough to cause false positives.

## Suggested improvements

- **Wire settings into detection.** `background.js` seeds `unproductiveSites`/`productivityHours`
  into storage, but `rules.js` uses its own hard-coded lists and never reads storage — so editing
  the list from settings has no effect. Have `rules.js` load the list from `chrome.storage`.
- **Tighten URL patterns.** Regexes like `/\/p\//`, `/\/r\//`, `/\/tv\//`, `/\/live\//`,
  `/\/status\//` are matched against *every* site and will false-positive on unrelated pages
  (e.g. any URL containing `/p/`). Scope patterns to their domains.
- **Dead time-based rule.** The `productivityHours` check only targets `youtube/netflix/twitch`,
  which are already always-flagged by the domain list, so it never actually changes the outcome.
- **`chrome.action.onClicked` never fires.** Because `default_popup` is set in the manifest, the
  toolbar click opens the popup and the `onClicked` toggle handler in `background.js` is dead code.
- **Notification icon.** `chrome.notifications` is unreliable with SVG `data:` URIs; use one of the
  bundled PNG icons for `iconUrl` instead.
- **Drop unused `web_accessible_resources`.** `style.css` is already injected via `content_scripts`,
  so it doesn't need to be web-accessible.
- **Fill in `package.json` metadata** — `author` and `repository` still say "Your Name" /
  "yourusername".
- **Consider Manifest v-sync** — `manifest.json` says `1.0`, `package.json` says `1.0.0`.
- **Nice-to-haves:** an allow-list (never flag work domains), per-day badge counts, a real
  options page, and basic tests/linting (both npm scripts are currently placeholders).

## License

MIT
