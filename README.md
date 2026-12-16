# Outpost Hub

A static page that shows one Outpost Gateway from the `dashboard.json` it publishes to Google Drive, Dropbox, or GitHub. A person opens the Hub link from the Gateway's Cloud page and sees the Gateway's status, its active experiments, their devices, recent files, and plots. Nobody signs in, and the Hub never contacts the Gateway.

Live at [outposthub.org](https://outposthub.org/). The publisher is in [Hublink-Gateway-Outpost](https://github.com/Neurotech-Hub/Hublink-Gateway-Outpost), documented in its `docs/cloud.md`. The file format is in [`docs/dashboard-schema.md`](docs/dashboard-schema.md). Earlier trials are summarized in [`docs/history.md`](docs/history.md).

## Pages

- **Landing page** (no link): the Outpost Hub wordmark, a GitHub link, the hero line and three checked points, Open a gateway (paste a Hub link), View sample (expands the bundled sample dashboard in place on a wide screen, and opens `?sample` on a narrow one), a proof band with the 250,000+ files count and grayscale institution logos, and Your gateways (only once this browser has opened one): one card per gateway, newest first, keyed by `gateway.id`, with its active experiments, devices, and update time from the last read. The preview sits in a dark browser window and loads `?sample&embed` in a same-origin iframe drawn at the dashboard's desktop width and scaled to the frame, so the wide layout stays intact. While the preview is collapsed, the window continues behind a curved horizon on the proof band; expanding the sample clears that horizon and shows the full frame. That mode shows the sample, keeps experiment and device navigation, and leaves out gateway connection controls. `?sample` still opens the full sample page. On a narrow screen the embedded preview is hidden, so View sample goes straight to that page. The proof band reads `img/landing-proof.webp` when that photograph is added; until then a dark gradient stands in. The institution marks are `img/logo-washu-medicine.png`, `img/logo-michigan.png`, `img/logo-columbia.png`, and `img/logo-uab-medicine.svg`.
- `#home`: Devices, Files, and Active experiments counts at publish time, the device connections table with battery meters, and recent files.
- `#experiments`: active experiments with their experimenters, window, plot type, devices, and last data.
- `#experiments/<id>`: the experiment's experimenters, plots, and devices.
- `#experimenters/<name>`: that person's active experiments, as cards. The sidebar lists each person with how many active experiments they are on. The name is matched ignoring case.

The sidebar lists Home, Experiments, the active experiments, the experimenters, and a Gateway card with the gateway name, the cloud provider and its mark, when the file was last updated, and the Gateway's health and disk use at that time. Home itself starts at the counts. Refresh sits in that Gateway card. The footer shows the generation and Outpost version.

The Hub reads the file again every 60 seconds and on Refresh, and redraws only when the generation or publish time changes. If a later read fails with a network error, 429, or 5xx, the last good read stays with a stale banner. A 401, 403, 404, HTML response, or a file that is not schema 2 shows Dashboard unavailable.

Plots use the experiment's plot type: one panel per time plot, a mean line over a min to max band for each device, a dashed line for the second column on a panel, and a right axis where the plot type asks for one. Click a device in the key to hide it, double-click to show only that device. Times are shown in the viewer's own time zone. Histogram plots are not published. Time plots with a bin setting are drawn as lines over the published series.

## Links

| Provider | Query | Read from |
| --- | --- | --- |
| Google Drive | `?provider=drive&id=<file id>[&resourcekey=<key>]` | `www.googleapis.com/drive/v3/files/<id>?alt=media&key=<driveApiKey>` |
| Dropbox | `?provider=dropbox&link=<shared link>` | `dl.dropboxusercontent.com`, keeping `rlkey` |
| GitHub | `?provider=github&owner=&repo=&branch=&path=Outpost/<folder>/dashboard.json` | `raw.githubusercontent.com` |

Requests omit credentials and bypass the browser cache. Links that do not match these shapes are refused before any request.

`config.js` holds `driveApiKey`, a **public** browser key. That is the right place for it on a static site: restrict the key to the Drive API and the Hub's origins (`https://outposthub.org`, `http://127.0.0.1:4173`, `http://localhost:4173`). A Drive file is readable only while it is shared Anyone with the link. Do **not** put Gateway OAuth client ids or secrets (`OUTPOST_DRIVE_CLIENT_SECRET`, and so on) in Hub or in GitHub Actions env for Pages; the Gateway's `build.sh` writes those into the Gateway image. Dropbox and GitHub Hub links need no Hub-side key. A GitHub link reads the lab's own public repository, the one chosen on the Gateway's `/cloud` page.

## Styles

The Gateway owns the design system. [`scripts/sync-styles.sh`](scripts/sync-styles.sh) copies its tokens, base, components, and pages CSS, `chart_theme.js`, `shell.js`, Plotly, fonts, and decorative images from `../Hublink-Gateway-Outpost/outpost/web/static` into [`gateway/`](gateway/), and records the Gateway commit in `gateway/SOURCE`. Do not edit files under `gateway/`. Change the Gateway, then run the script again. Favicons live in [`img/`](img/) as Hub artwork (`favicon.svg`, `favicon.ico`, sized PNGs, and `apple-touch-icon.png`). They are not synced from the Gateway.

The Hub's markup follows the Gateway's `ui.html` macros (card, facts, banner, status, meter, table, KPI grid, plot key). [`css/hub.css`](css/hub.css) holds Hub-only layout (landing page, local preview bar) and a Hub accent: the Gateway orange rotated by `--hub-hue` (198). Plot series and status colors stay on the Gateway tokens so a Hub plot matches a Gateway snapshot.

Everything loads from this site. There is no CDN or third-party script. Plotly loads the first time an experiment page opens.

## Code

| File | Role |
| --- | --- |
| `js/references.js` | Parse and validate a Hub link |
| `js/source.js` | Fetch a provider file and track loading, current, stale, and unavailable |
| `js/publication.js` | Read schema 2 into the view model |
| `js/view.js` | Render Home, Experiments, and an experiment |
| `js/plots.js` | Plotly traces and layout |
| `js/ui.js` | DOM versions of the Gateway macros |
| `js/open.js` | Landing page form and remembered gateway cards (`localStorage` key `outpost-hub.remembered`, up to 12) |
| `js/preview.js` | Sample dashboard, landing preview, and local preview bar |
| `js/app.js` | Start-up |

## Local preview

```bash
python3 -m http.server 4173
```

Open `http://127.0.0.1:4173/`. On `localhost` and `127.0.0.1` a dashed Local preview bar offers Landing, Sample, Stale, Unavailable, and Clear remembered, using [`fixtures/dashboard.json`](fixtures/dashboard.json). No provider is contacted. The bar does not appear on any other host.

To view a Gateway's file locally, open its Hub link with the host replaced by `http://127.0.0.1:4173/`.

## Tests

```bash
node --test tests/
```

The tests read only this repository. They cover the schema 2 reader, links, the provider reader, remembered gateways, plot traces, and the page's assets.

[`scripts/make-fixture.sh`](scripts/make-fixture.sh) rebuilds `fixtures/dashboard.json` from the Gateway's dev media with the Gateway's own snapshot code. Run it after the schema changes.

## Deploy

[`.github/workflows/pages.yml`](.github/workflows/pages.yml) publishes the repository root to GitHub Pages on every push to `main`. The custom domain is `outposthub.org` ([`CNAME`](CNAME)). The Gateway's Hub links and QR codes point at `https://outposthub.org/`.
