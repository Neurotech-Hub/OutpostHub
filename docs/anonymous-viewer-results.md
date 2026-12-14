# Anonymous viewer results

This file records the Outpost Hub anonymous dashboard feasibility check. The Gateway publisher was not changed. The viewer `drive.file` scope was not widened. Live Drive files used synthetic data only. Tokens, client secrets, and API key values are omitted.

## Current state

- Date: 2026-12-14
- Local viewer: `http://127.0.0.1:4173/`
- Pages viewer: `https://neurotech-hub.github.io/OutpostHub/`
- Synthetic file: `dashboard.json`
- File id: `1ALl0Uq7J9t8ucHogXdgC7qzt5KIJK0sw`
- Parent: My Drive root `0AKjQ8okyaQteUk9PVA`
- Anonymous URL shape: `?provider=drive&id=FILE_ID`
- Drive API key: not present in `config.js` or the local saved config
- Production recommendation: none. The Drive API anonymous read did not pass.

## Endpoint

The experimental viewer requests:

```
GET https://www.googleapis.com/drive/v3/files/{id}?alt=media&key=DRIVE_API_KEY
```

The request uses `credentials: "omit"` and no `Authorization` header. If a resource key is present, the viewer sends `X-Goog-Drive-Resource-Keys: FILE_ID/RESOURCE_KEY`.

That Drive API endpoint is the only path the anonymous viewer uses. It does not load Google Identity Services, Connect, Picker, or an OAuth token. A failed anonymous read stays failed.

A separate unauthenticated download host can return the link-shared JSON to a non-browser client:

```
https://drive.usercontent.google.com/download?id=FILE_ID&export=download
```

Browser JavaScript on the local Hub origin could not fetch that download host or `https://drive.google.com/uc`. Those requests failed with `TypeError: Failed to fetch`. The Hub page therefore cannot use that download host as a substitute for the Drive API.

## Key restrictions

| Key | Drive `files.get` `alt=media` | Result |
| --- | --- | --- |
| No API key | Local browser JavaScript | `403`. `The request is missing a valid API key.` CORS allowed `http://127.0.0.1:4173`. Body was JSON, not a login page. |
| Existing Picker API key | Local browser JavaScript | `403` `PERMISSION_DENIED`. `Requests to this API drive method google.apps.drive.v3.DriveFiles.Get are blocked.` The Picker key is not a Drive API key. |
| Drive API key | Not run | No Drive-API-capable key was available. Google Cloud Console credentials required a passkey that this browser session could not complete. |

`config.js` keeps `driveApiKey` empty. The Picker key was not written into `driveApiKey`.

CORS preflight for the Drive API accepted `X-Goog-Drive-Resource-Keys` from both `http://127.0.0.1:4173` and `https://neurotech-hub.github.io`.

## Resource key

Owner metadata for this file did not include a resource key. The anonymous Drive API probes did not send `X-Goog-Drive-Resource-Keys`. A resource key was not required for the recorded failures. A successful Drive API read was not available to confirm whether a later public copy would require one.

## Local results

### Test 1. Private upload

The synthetic dashboard was uploaded as `application/json` through the signed-in Drive UI. The Hub `drive.file` publisher path did not return an access token in this browser, so the upload used Drive File upload. The file id is `1ALl0Uq7J9t8ucHogXdgC7qzt5KIJK0sw`. The file started Private to the owner. The parent folder was not shared.

### Test 2. Link-share read

While the file was private:

- Drive API with no key returned `403` and a missing-key JSON error.
- Drive API with the Picker key returned `403` and `API_KEY_SERVICE_BLOCKED` / DriveFiles.Get blocked.
- Unauthenticated download redirected to a Google sign-in page.

The file was then set to Anyone with the link, Viewer, with link discovery off. Owner permission listing showed `anyone` / `reader` on that file only. The parent folder stayed owner-only.

After that share:

- A non-browser download of the file returned the dashboard JSON, generation `anon-1`, with no Google sign-in.
- Drive API from local browser JavaScript still failed. No key: missing API key. Picker key: DriveFiles.Get blocked.
- The local anonymous URL hid Connect, Picker, folder open, and Disconnect. Status was Anonymous. Scope was none. Google Identity Services was not loaded. The page showed that the publication was unavailable and asked for a Drive API key. It did not start Connect.

A successful Drive API JSON render on the local Hub URL did not happen.

### Test 3. Local URL

`http://127.0.0.1:4173/?provider=drive&id=1ALl0Uq7J9t8ucHogXdgC7qzt5KIJK0sw` loaded the anonymous path. Connect stayed hidden. GIS scripts were absent. The dashboard values did not render because the Drive API read failed.

The authenticated URL `http://127.0.0.1:4173/` still showed Connect, loaded GIS, and rendered the bundled sample.

### Test 4. In-place update and polling

The same file id was replaced in place. Generation became `anon-2`. BEAM001 battery became `81`. The last BEAM001 series value became `21.9`. The unauthenticated download returned that updated JSON while the file remained link-shared. The Hub URL did not change.

Without a Drive API key, the anonymous page made no Drive request. With the Picker key typed only into the form, each refresh made one Drive request and the request count rose from 0 to 1 to 2. The URL stayed the same. Those reads failed because the Picker key cannot call DriveFiles.Get.

A 60-second wait kept the same URL, kept GIS unloaded, and kept the publication unavailable. Last-good retention and the stale-data indicator were not live-checked, because no first successful Drive API read occurred.

### Test 5. Revocation and isolation

The file was returned to Restricted. Owner permission listing showed only the owner. Unauthenticated download then redirected to Google sign-in HTML. The local anonymous URL still said the publication was unavailable, did not load GIS, and did not start Connect.

While the dashboard was link-shared:

- Unauthenticated parent-folder access redirected to Google sign-in.
- A private sibling file, `outpost-hub-isolation.json`, redirected to Google sign-in. That temporary private file was later moved to Drive trash.
- Drive API requests for the parent folder, the private sibling, and a parent listing failed without a usable Drive API key.

Sharing only `dashboard.json` did not make the parent folder anonymously readable. Already downloaded copies cannot be revoked.

## Deployed results

The live Pages build is still the earlier authenticated viewer. `https://neurotech-hub.github.io/OutpostHub/js/anonymous.js` returned `404`. The live `config.js` has no `driveApiKey`. Opening `https://neurotech-hub.github.io/OutpostHub/?provider=drive&id=1ALl0Uq7J9t8ucHogXdgC7qzt5KIJK0sw` still showed Connect, the bundled sample, and no anonymous Drive API key form.

Drive CORS preflight from the Pages origin succeeded. Pages referrer restriction for a Drive API key was not checked, because no Drive API key was deployed. Test 6 remains open until the experimental path and a restricted Drive API key are published.

## Account and policy limits

- Anyone with the link, Viewer, was allowed on this Workspace account for the synthetic file.
- Google Cloud Console credentials for this account required a passkey confirmation. That blocked creating or inspecting a Drive API key in this session.
- GIS popup sign-in in this browser did not return a Hub access token. Same-tab redirect returned `redirect_uri_mismatch` for `http://127.0.0.1:4173/`.
- Organization or API-key referrer policy for a Drive API key was not observed.

## Recommendation

Do not treat anonymous Drive viewing as production-ready. The experimental Hub path is in place and stays off GIS, Connect, Picker, and OAuth. Link sharing made the synthetic JSON downloadable to a non-browser client, and restoring Restricted stopped that download. The specified browser Drive API read still needs a Drive API key that is allowed to call DriveFiles.Get, then a Pages deploy and a repeat of the successful checks on `https://neurotech-hub.github.io/OutpostHub/`. Gateway integration should wait for that pass.
