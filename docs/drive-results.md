# Drive viewer results

This file records the Outpost Hub application-authorization check. Gateway publishing results stay in the Gateway repository. Tokens, refresh tokens, and client secrets are omitted.

## Current state

- Date: 2026-12-13
- Viewer: Outpost Hub static site at `http://127.0.0.1:4173/`
- Scope: `https://www.googleapis.com/auth/drive.file`
- Viewer client: web client in Google Cloud project `hublink-outpost`
- Gateway publisher: unchanged
- First signed-in viewer: folder read passed
- External tester account: folder opened, children not listed
- External tester account: selected JSON files read the publication
- Picker API key: configured for the local viewer
- Synthetic authorization investigation: recorded in [`authorization-investigation.md`](authorization-investigation.md)
- Repository: local `main` with no commits and no remote yet
- GitHub Pages: not published

Opening the local preview renders the bundled sample. When the viewer client id is present, the page loads Google Identity Services, which contacts Google. Authentication and Drive API requests wait until Connect. The access token stays in memory for the page session. A refresh or a new browser starts signed out. Connect again. A later Connect can reuse a previous `drive.file` file grant.

## Live viewer checks

Recorded from the local Chrome sessions on 2026-12-13.

| Check | Result |
| --- | --- |
| First account, Connect Google Drive | Pass. The viewer read the published Drive sample. |
| First account, Open folder | Pass. Folder id `1zsNmgVlfwlsbzMEPLJgpjs35-Ddr0-I5` read the published Drive sample. |
| First account, Refresh publication | Pass. The viewer read the published Drive sample again. |
| First account, Disconnect | Pass. |
| External tester, folder list | Fail under `drive.file`. Drive returned no children for the selected folder. The folder grant did not list Gateway-created files. |
| Select Drive folder | Not recorded after the Picker API key was added. The earlier result was that Picker was not configured. |
| Select published files | Pass. Picker multi-select stayed inside one folder, so the tester chose the three snapshot JSON files, then `manifest.json` in a second pass. The viewer then read the selected Drive files. |

The first signed-in account could list and download the Gateway-published JSON by folder id. The external tester listed as a consent-screen tester could not. That tester could still grant the published JSON files through Picker, in two passes because the snapshot files and `manifest.json` live in different folders. Native Drive sharing already let other Google accounts open those files in Drive. That share is separate from this viewer grant.

The later synthetic investigation showed a simpler collaborator path for Hub-created files: share the investigation folder, open a Hub URL that names the file id, Connect, and read by id. Details are in [`authorization-investigation.md`](authorization-investigation.md). That investigation used synthetic files. It did not change the production Gateway publication.

## Earlier local checks

| Check | Result |
| --- | --- |
| Local sample render | Pass. Generation `sample-1`, gateway Sample Gateway, experiment Bench, `BEAM001/reading.csv` and `BEAM002/reading.csv`. |
| Page open contacts Google | Pass. GIS loads after the viewer client id is present, which contacts Google. Connect starts sign-in. Drive API requests wait until a folder or files are opened. |
| Connect without viewer config | Pass. Connect stays disabled until a viewer client id is set. |
| Narrow viewport | Pass. At 390px the connection facts stack and the top bar wraps. |

## Remaining work

1. Decide whether the publisher should write one persistent `dashboard.json` and a Hub URL that names its file id.
2. Create the first commit and a GitHub remote when that handoff is requested.
3. Publish the static site and repeat the tester file grant on the GitHub Pages origin.
4. Do not widen the Drive scope without a product decision. The Gateway publisher stays unchanged until the dashboard publication is chosen.
