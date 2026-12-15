# Outpost Hub

Static remote viewer for a published Gateway dashboard. The default page asks for an Outpost Hub link. Google Drive, Dropbox, and GitHub reads stay anonymous. Outpost Hub does not call the Gateway and does not ask the viewer to sign in.

The Gateway publisher stays in [Hublink-Gateway-Outpost](https://github.com/Neurotech-Hub/Hublink-Gateway-Outpost). Cloud handoff for that app is `docs/cloud.md` in that repository.

## What it shows

Opening this site stays local. The default page shows **Open a gateway** in front of a blurred, inert preview of the monitoring layout. That preview renders the bundled `fixtures/cloud/dashboard.json` and contacts no provider. An opened dashboard link replaces the preview with the same layout. The layout follows the schema 1 fixture and is provisional until the production `dashboard.json` contract is settled.

A sidebar holds **Home** and **Experiments**, with **Open another gateway** at its foot. At 48 rem and narrower the sidebar becomes a tab row under the brand. The view lives in the URL hash, so the dashboard query stays intact:

- `#home`: gateway status, devices with a neutral battery meter, a short experiment list, the file list, and connection details.
- `#experiments`: one card per experiment.
- `#experiments/<id>`: the experiment's plot and its devices. Back returns to the list.

The experiment plot is drawn with Plotly, loaded from `cdn.plot.ly` the first time an experiment opens. Hub expects the viewer's browser to have internet access. If Plotly cannot load, the plot area says so. Schema 1 publishes one value per device, so each device is one trace. Plot layout, column names, and units arrive with the next publication format.

Hub keeps its own copy of the Gateway design tokens in [`css/tokens.css`](css/tokens.css). It does not import Gateway CSS.

The older sample files remain in the repository:

```
fixtures/sample/
  manifest.json
  snapshots/sample-1/status.json
  snapshots/sample-1/experiments.json
  snapshots/sample-1/file-index.json
```

That copy is test data. It is not a Drive read.

Connect Google Drive starts browser sign-in. After a folder or the published JSON files are selected, the viewer reads:

- generation, publish time, gateway name, collection, drive, last file
- experiments
- file-index paths and byte counts

The sample index names `BEAM001/reading.csv` and `BEAM002/reading.csv`. Those CSV bytes were not uploaded, so this viewer lists them and does not plot them.

## Local preview

GIS origins require an HTTP origin. From this directory:

```bash
python3 -m http.server 4173
```

Open `http://127.0.0.1:4173/` or `http://localhost:4173/`. The page should ask for an Outpost Hub link and make no provider request until that link is opened.

On `localhost` or `127.0.0.1`, a dashed **Local preview** bar appears on the default page. It switches between sample states without contacting a provider: Show sample (dialog over the preview), Open sample, Stale, Missing, and Clear remembered. The bar does not appear on any other host, including GitHub Pages.

The viewer web client id, Picker API key, and Cloud project number are in [`config.js`](config.js). The downloaded client secret is not stored in this repository. After sign-in, an account that can list the published folder can open it by id.

Use Chrome for Google sign-in. Cursor’s browser can block the Google popup. Outpost Hub then continues sign-in in the same tab. That return needs the page URL registered as an authorized redirect URI.

## Google Cloud setup

Use a viewer web client. Do not reuse Gateway credentials, and do not copy `credentials.json` into this repository.

1. Create or open a Google Cloud project and enable the Drive API and the Google Picker API.
2. Configure the OAuth consent screen. Add test users while the app is in Testing.
3. Create an OAuth client of type **Web application**.
4. Add authorized JavaScript origins. The current viewer client already lists `http://localhost:8080` and `https://neurotech-hub.github.io`. Local preview also needs:
   - `http://127.0.0.1:4173`
   - `http://localhost:4173`
5. Add authorized redirect URIs for same-tab sign-in:
   - `http://127.0.0.1:4173/`
   - `http://localhost:4173/`
   - the later GitHub Pages URL, including the trailing path
6. Create an API key restricted to the Picker API and those HTTP referrers. The local viewer already has that key in [`config.js`](config.js).
7. Put the public client id, optional Picker API key, and Cloud project number in [`config.js`](config.js), or paste them on the local page:

```js
window.OutpostHubConfig = {
  driveClientId: "YOUR_WEB_CLIENT_ID.apps.googleusercontent.com",
  pickerApiKey: "YOUR_PICKER_API_KEY",
  pickerAppId: "YOUR_CLOUD_PROJECT_NUMBER",
};
```

The client id, API key, and project number are public identifiers. Restrict the API key by referrer. Never commit a client secret, refresh token, or access token.

The requested scope is `https://www.googleapis.com/auth/drive.file`. The access token stays in memory for the page session.

## Drive read path

1. Connect Google Drive.
2. Select the **Outpost sample** folder, or open folder id `1zsNmgVlfwlsbzMEPLJgpjs35-Ddr0-I5`.
3. The viewer lists `manifest.json` and follows the snapshot paths.

The first signed-in account read the published sample after Connect, Open folder, and Refresh. An external tester account opened the same folder and Drive returned no children under `drive.file`. That tester then selected the published JSON files with Picker. Picker multi-select stays inside one folder, so the snapshot JSON files and `manifest.json` from **Outpost sample** were chosen in two passes. The viewer then read the selected Drive files. Results are in [`docs/drive-results.md`](docs/drive-results.md). Do not widen the scope without a product decision.

A separate synthetic check for a simpler grant is at [`investigate.html`](investigate.html). The recorded findings are in [`docs/authorization-investigation.md`](docs/authorization-investigation.md). The production publisher is unchanged.

## Handoff

This repository is local only. `main` has no commits and no remote. GitHub Pages is not published.

Current viewer behavior:

- The first signed-in account can read the published sample by folder id.
- An invited tester could not list that folder under `drive.file`. The working fallback was two Picker passes: the three snapshot JSON files, then `manifest.json`.
- The synthetic investigation showed that a shared Hub-created file can be read by id after Connect, including after an in-place update, a new access token, and a later browser session.

Do not edit `Hublink-Gateway-Outpost` or `Hublink-Outpost-Setup` from this work. Do not widen the Drive scope. Do not change the production publisher until a single persistent dashboard file is chosen.

Next decisions:

1. Whether the publisher should write one persistent `dashboard.json` and a Hub URL that names its file id.
2. First commit, GitHub remote, and Pages publish.
3. Repeat the tester grant on the Pages origin.

The development Gateway destination folder id is recorded on that Gateway as a non-secret Drive id. This viewer bookmarks a selected folder id in `localStorage`. Possession of a folder id is not authorization.

## GitHub Pages

This repository is a static site. After it exists on GitHub under Neurotech-Hub:

1. Push `main`.
2. In the repository settings, set Pages to GitHub Actions.
3. The workflow in [`.github/workflows/pages.yml`](.github/workflows/pages.yml) publishes the repository root.
4. Register the Pages origin on the web OAuth client and API key.

A project Pages URL such as `https://neurotech-hub.github.io/Outpost-Hub/` uses relative asset paths.

GitHub CLI is not required to develop the site locally. Create the remote only when GitHub access is available.

## Boundaries

- No Gateway login, local Outpost pages, or inbound connection to a Pi.
- Plotly is the one external script, loaded only for experiment plots. Fonts, styles, and every other script stay in this repository.
- No Cloudflare Worker and no hosted token exchange.
- No Dropbox or Box adapter yet.
- Collection, Data, Experiments, and the local UI remain the source of truth on the Gateway.
