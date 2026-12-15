# History

A short trace of the viewer trials that came before the current Hub. The current behavior is in the [README](../README.md) and the file format in [`dashboard-schema.md`](dashboard-schema.md). The full original notes are in git history before this file was added. The Gateway keeps its own trace in `Hublink-Gateway-Outpost/docs/cloud-history.md`.

## 2026-12-13: signed-in Drive viewer

The first Hub was a signed-in Google Drive viewer. It loaded Google Identity Services, asked for `drive.file`, and read the Gateway's four-file sample (`manifest.json` and `snapshots/sample-1/`) from the **Outpost sample** folder.

- The account that owned the folder could read it by folder id.
- An invited account could open the folder in Drive, but under `drive.file` the API listed no children. Picker could grant the files, in two passes because the sample spanned two folders.
- A synthetic check (`investigate.html`) showed that one shared file, read by id, keeps working after an in-place update, a new token, and a later session.

Conclusion: one persistent file is far simpler than a folder of files. The scope stayed `drive.file`.

## 2026-12-14: anonymous reads

The Hub then dropped sign-in and read one shared file anonymously.

- Drive: `files.get?alt=media` with a public API key and `credentials: "omit"`. The key first returned 403 until it was authorized for the Drive API. After that, a Restricted file returned 404 and an Anyone-with-the-link file returned 200 JSON, with CORS allowed for the local and Pages origins. The parent folder, a private sibling, and an unshared folder returned 404. An in-place update kept the file id and the Hub showed the new content. After the file was set back to Restricted, a fresh load showed unavailable and an open page went stale.
- Dropbox: the `www.dropbox.com` shared link redirects without a CORS header, so the Hub reads `dl.dropboxusercontent.com` and keeps `rlkey`.
- GitHub: `raw.githubusercontent.com` allows anonymous GET with `Access-Control-Allow-Origin: *` and caches for 5 minutes. The repository must be public.

All three rendered a synthetic `dashboard.json` (schema 1, kind `anonymous-dashboard`) on the local and Pages origins with no sign-in. The default page became **Open a gateway** over a blurred sample, with gateways remembered in the browser and a local-only preview bar. Plotly then came from a CDN, and the Hub kept its own copy of the design tokens.

## 2026-12-14: test plan and schema proposal

A cross-repository test plan listed Gateway, adapter, and Hub cases for the three providers. Offline cases passed. Live connect, publish, and share passed for each provider, with one transient failure each on first try (Dropbox HTTP 429, GitHub HTTP 502, and an expired Drive Testing-mode refresh token that needed a reconnect).

The plan also proposed Data Archive, Experiment Packages, pausing when the USB drive identity changes, and a new namespace on rename. None of those were built. The published folder stays fixed after a rename.

A schema 2 proposal mapped the Gateway's existing status, device, experiment, series, and file data into one document and left five decisions open. They were settled as:

| Decision | Outcome |
| --- | --- |
| Gateway id | Random UUID in the Gateway's local storage |
| Which experiments | Active only, no selection UI |
| Size | 200 points per column; over 1 MB is an error, not a cut |
| Units on columns | Not added |
| Per-device transfer totals | Not added |

## Replaced by the current Hub

Schema 1, the signed-in viewer, Picker, the investigation page, the sample fixtures, and the Hub's own token copy were removed. The Hub now reads only schema 2, takes its styles and Plotly from the Gateway through `scripts/sync-styles.sh`, and loads nothing from another origin.
