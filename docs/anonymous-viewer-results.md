# Anonymous viewer results

This file records the Outpost Hub anonymous dashboard feasibility check. The Gateway publisher was not changed. The viewer `drive.file` scope was not widened. Live Drive files used synthetic data only. Tokens and client secrets are omitted. The public API key value is already in [`config.js`](../config.js).

## Current state

- Date: 2026-12-14
- Local viewer: `http://127.0.0.1:4173/`
- Pages viewer: `https://neurotech-hub.github.io/OutpostHub/`
- Synthetic file: `dashboard.json`
- File id: `1ALl0Uq7J9t8ucHogXdgC7qzt5KIJK0sw`
- Parent: My Drive root `0AKjQ8okyaQteUk9PVA`
- Anonymous URL shape: `?provider=drive&id=FILE_ID`
- Drive API key: the existing public Picker key, now authorized for the Drive API as well
- Deployed commit: `1112848`
- Production recommendation: anonymous viewing of a link-shared `dashboard.json` passed this check. Gateway integration can proceed as a later publisher change. The current Gateway publisher stays unchanged until that work is requested.

## Endpoint

The experimental viewer requests:

```
GET https://www.googleapis.com/drive/v3/files/{id}?alt=media&key=DRIVE_API_KEY
```

The request uses `credentials: "omit"` and no `Authorization` header. If a resource key is present, the viewer sends `X-Goog-Drive-Resource-Keys: FILE_ID/RESOURCE_KEY`.

That Drive API endpoint is the only path the anonymous viewer uses. It does not load Google Identity Services, Connect, Picker, or an OAuth token. A failed anonymous read stays failed. No proxy, Worker, extra OAuth client, or alternate download host is used.

## Key restrictions

The earlier block was an API-key restriction, not a demonstrated limit of anonymous Drive access. Before Drive API authorization, the same key returned `403` and `DriveFiles.Get` blocked. After the key was authorized for the Drive API, the same key completed `files.get` `alt=media`.

| Check | Result |
| --- | --- |
| No API key | `403`. `The request is missing a valid API key.` |
| Key before Drive API authorization | `403` `PERMISSION_DENIED`. DriveFiles.Get blocked. |
| Key after Drive API authorization, file Restricted | `404` `notFound`. The key was accepted. The private file was not readable. |
| Key after Drive API authorization, Anyone with the link | `200` `application/json`. CORS allowed the local and Pages origins. |
| Pages referrer | The Pages origin received `200` JSON. No referrer block was observed. |

`config.js` now sets `driveApiKey` to the same public key as `pickerApiKey`.

CORS preflight accepted `X-Goog-Drive-Resource-Keys` from both `http://127.0.0.1:4173` and `https://neurotech-hub.github.io`.

## Resource key

Owner metadata for this file did not include a resource key. Successful reads did not send `X-Goog-Drive-Resource-Keys`. A resource key was not required for this Anyone-with-the-link file.

## Local results

### Test 1. Private upload

The synthetic dashboard was uploaded as `application/json`. The file id is `1ALl0Uq7J9t8ucHogXdgC7qzt5KIJK0sw`. The file started Private. The parent folder was not shared.

### Test 2. Link-share read

While the file was private, anonymous Drive API reads failed. After Anyone with the link, Viewer, with discovery off:

- `files.get` `alt=media` with the reused key returned `200` and the dashboard JSON.
- The body was JSON, not HTML or a login page.
- CORS allowed `http://127.0.0.1:4173`.

### Test 3. Local URL and incognito render

`http://127.0.0.1:4173/?provider=drive&id=1ALl0Uq7J9t8ucHogXdgC7qzt5KIJK0sw` rendered generation `anon-2`, Sample Gateway, battery values, and series text. Connect stayed hidden. GIS was not loaded. Scope was none.

A fresh headless Chrome profile with `--incognito` rendered the same dashboard and the success banner. It did not load GIS.

The authenticated URL `http://127.0.0.1:4173/` still showed Connect, loaded GIS, and rendered the bundled sample.

### Test 4. In-place update and polling

The same file id was replaced in place to generation `anon-3`, BEAM001 battery `79`, last series value `22.1`. Reloading the original URL showed those values. The URL did not change. Each refresh made one Drive request.

A temporary fetch failure kept the last good publication, showed the stale banner, and a later successful refresh returned to Current.

A 60-second poll kept the same URL, kept GIS unloaded, and issued another Drive request.

### Test 5. Revocation and isolation

Anonymous Drive API reads of the parent folder and of other unshared items returned `404` `notFound`. Sharing only `dashboard.json` did not make the parent folder anonymously readable.

The file was later returned to Restricted. Already downloaded copies cannot be revoked.

## Deployed results

The experimental path is live at `https://neurotech-hub.github.io/OutpostHub/`.

- Pages `files.get` `alt=media` from the Pages origin returned `200` JSON.
- The Pages anonymous URL rendered generation `anon-3` without Connect or GIS.
- Fresh incognito Chrome on the Pages URL rendered the dashboard.
- In-place update kept file id `1ALl0Uq7J9t8ucHogXdgC7qzt5KIJK0sw` and the Pages URL then showed generation `anon-4`, battery `77`, last series value `22.4`.
- Refresh made one Drive request. A temporary network failure kept the last publication and showed stale. A later refresh returned to Current.
- A 60-second poll issued another Drive request and left the URL unchanged.
- Isolation probes from the Pages origin read the shared dashboard and received `404` for the parent folder, a private sibling file, and another unshared folder.
- After Restricted, a fresh Pages load and a fresh incognito load both showed that the publication is unavailable. GIS stayed unloaded. Connect stayed hidden. The browser `fetch` failed, and a non-browser request received Google `403` HTML. An already open page that polled after revocation changed from Current to Stale and kept the last downloaded copy until reload.

The authenticated Pages URL still shows Connect when the anonymous query is absent.

## Account and policy limits

- Anyone with the link, Viewer, was allowed on this Workspace account for the synthetic file.
- The public API key must remain authorized for both Picker and the Drive API, and it must allow the local and Pages origins.
- A viewer with the file id and this public key can read the dashboard while the file is Anyone with the link.
- Organization policy did not block this link share or these anonymous Drive API reads.

## Recommendation

Anonymous viewing of a persistent, link-shared `dashboard.json` passed the local and Pages checks with no Google account, OAuth, GIS, or Picker. The experimental viewer can stay on the Drive API `files.get` path. Gateway publishing of that one file can be considered next. Until that publisher change, keep the current Gateway publication unchanged. Production use still needs the file shared only as Anyone with the link, Viewer, the parent folder left private, and the public key restricted to Picker, Drive API, and the Hub origins.
