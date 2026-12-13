# Authorization investigation

This note records the `drive.file` simplification check. The production Gateway publisher was not changed. Live Drive writes and grants used synthetic files from [`investigate.html`](../investigate.html). Tokens are omitted.

## Current constraint

The two-account viewer test showed that private viewing is possible under `drive.file`. The current collaborator fallback is two Picker passes because the published Gateway files live in two folders.

## Documented behavior

- `DocsView.setFileIds()` limits the Picker view to the named file IDs. Google describes this as a way to pre-navigate to those files and ask the user to grant the app access. A file the user cannot open is left out of the view.
- `drive.file` access is per file and per app. A later access token for the same app can read a file the user already granted, as long as Google still holds that grant.
- The current Gateway publisher already replaces a same-name file in place with `files.update`. That keeps the Drive file ID when a later sample upload runs. This investigation did not change that publisher.

## Local dashboard evaluation

The current viewer reads four files:

- `manifest.json` in **Outpost sample**
- `snapshots/sample-1/status.json`
- `snapshots/sample-1/experiments.json`
- `snapshots/sample-1/file-index.json`

[`fixtures/investigation/dashboard.json`](../fixtures/investigation/dashboard.json) holds the same viewer fields in one file: generation, publish time, gateway name, collection, drive, last file, experiments, and the file index.

One persistent `dashboard.json` reduces the collaborator grant to one file ID. Publishing that file remains a later publisher change.

## Share URL

The investigation page treats this URL as the collaborator entry:

```
investigate.html?dashboard=FILE_ID&files=ID1,ID2,ID3,ID4
```

The dashboard id is enough for the one-file read. The `files` parameter is only for the four-file Picker check. Drive sharing still has to give the invited account access to those files. The URL is not itself authorization.

The invited-account read succeeded only after the investigation folder was shared with that account. Before that share, Read dashboard by id was refused.

## Live synthetic checks

Recorded from local Chrome sessions on 2026-12-13.

| Check | Result |
| --- | --- |
| Investigation page opens without contacting Google | Pass. |
| Share URL fills the dashboard file id | Pass. |
| Create synthetic files | Pass. The publisher account created the investigation files. Dashboard id `10H0SUFvb5AtTOYSrKId8mRoN2H5XB1fV`. The four synthetic publication file ids were not copied into this note. |
| Picker `setFileIds` for the four synthetic publication ids | Pass. Picker returned 4 files from the known ids. |
| Picker `setFileIds` for one dashboard id | Not recorded as a separate quoted Picker result. After the folder share, the invited account read `dashboard.json` by id without opening Picker in that read step. |
| In-place dashboard update keeps the same file id | Pass. `dashboard.json` kept file id `10H0SUFvb5AtTOYSrKId8mRoN2H5XB1fV` and then read generation `synth-2`. A later update kept the same id. |
| Invited account reads an in-place update without repeating Picker | Pass. After that update, the account read `dashboard.json` by id without opening Picker. |
| New access token reads a previously granted dashboard | Pass. The invited account issued a new access token and read the previously granted dashboard. |
| Grant survives a later browser session | Pass. In a separate browser, Connect and Read dashboard by id succeeded without opening Picker. A page refresh still clears the in-memory token, so Connect again. |
| Invited account opens the share URL and reads the named file | Pass after the investigation folder was shared. |

## How to rerun

Use Chrome at `http://127.0.0.1:4173/investigate.html`.

1. As the publisher account, Connect, then Create synthetic files. Copy the dashboard id, four-file ids, and share URL.
2. Update dashboard in place and confirm the same dashboard id still reads.
3. Share the **Outpost Hub investigation** folder with the invited account.
4. Open the share URL as that account and Connect.
5. Read dashboard by id. If Drive refuses, share the folder and try again.
6. After a later in-place update, Refresh granted dashboard without opening Picker.
7. Issue a new access token and read the dashboard again.
8. Open the share URL in a separate browser, Connect, and Read dashboard by id.

A page refresh is not a new browser session. It only clears the in-memory token.

## Recommended path

Keep `drive.file`. Do not widen the scope.

The simpler collaborator path, once the publisher writes one persistent file, is:

1. Share that file, or its folder, with the invited account.
2. Send a Hub URL that names the file id.
3. The invited account connects and reads the file by id.
4. Later updates keep the same file id, so the invited account can refresh without another grant.
5. A new access token or a later browser session can read the same file after Connect.

`DocsView.setFileIds()` remains available if a first grant still needs Picker. The current two-pass folder navigation is the fallback for the existing four-file Gateway publication.

Do not change the production publisher until that dashboard publication is an explicit product decision.
