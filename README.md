# Outpost Hub

Outpost Hub is the page you open to look at an experiment from an Outpost Gateway. The Gateway can publish a dashboard to your lab's Google Drive, Dropbox, or GitHub. You open the Hub link from the Gateway and see its status, active experiments, devices, recent files, and plots.

You do not create an Outpost Hub account. The Hub reads the published dashboard in your browser and does not connect back to the Gateway.

Live at [outposthub.org](https://outposthub.org/).

## Open a dashboard

1. On the Gateway, open **Cloud** and publish.
2. Copy the Hub link, or open it from the QR code.
3. Open that link, or paste it on [outposthub.org](https://outposthub.org/).

The home page also has a sample dashboard, so you can look around before a Gateway is connected.

## What you can see

- Gateway status, disk use, and when the dashboard was last updated
- Active experiments, the people on them, and their devices
- Device battery and recent connections
- Recent files and experiment plots

The Hub checks the published file again every minute. If a later check fails, the last good dashboard stays on screen with a note that it may be out of date.

## Privacy

Outpost Hub does not host your research files. The dashboard stays in the cloud account the lab chose. The [privacy policy](https://outposthub.org/privacy/) describes what the site and the optional cloud connection handle.

## Who builds it

Outpost Hub is built and maintained by the [Neurotech Hub](https://neurotechhub.wustl.edu) at WashU Medicine. The Hub source is on [GitHub](https://github.com/Neurotech-Hub/OutpostHub). Install the Gateway that publishes a dashboard with [Hublink-Outpost-Setup](https://github.com/Neurotech-Hub/Hublink-Outpost-Setup).

Hub source is MIT licensed. See [`LICENSE`](LICENSE). Hublink, Outpost, and OutpostHub names and logos, brand illustrations, institutional logos, and team portraits are not covered by that MIT grant. Gateway software is proprietary; license and third-party notices are at [outposthub.org/notices/](https://outposthub.org/notices/).

## For developers

The published file format is in [`docs/dashboard-schema.md`](docs/dashboard-schema.md). Earlier Hub versions are summarized in [`docs/history.md`](docs/history.md).

Styles and Plotly are copied into `gateway/` by [`scripts/sync-styles.sh`](scripts/sync-styles.sh). Do not edit files under `gateway/`. Hub-only layout lives in [`css/hub.css`](css/hub.css).

`config.js` holds the public Drive browser key. Restrict that key to the Drive API and the Hub origins. Do not put Gateway OAuth secrets in this repository.

### Local preview

```bash
python3 -m http.server 4173
```

Open `http://127.0.0.1:4173/`. On localhost a Local preview bar can show the landing page, the sample, a stale dashboard, an unavailable dashboard, and clear remembered gateways. The privacy page is at `http://127.0.0.1:4173/privacy/`.

### Tests

```bash
node --test tests/
```

### Deploy

[`.github/workflows/pages.yml`](.github/workflows/pages.yml) publishes this repository to GitHub Pages on every push to `main`. The custom domain is `outposthub.org`.
