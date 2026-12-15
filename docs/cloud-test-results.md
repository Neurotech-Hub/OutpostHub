# Cloud connector test results

Date: 2026-12-14. Tokens, client secrets, and authorization headers are omitted.

Shared fixture: [`../fixtures/cloud/dashboard.json`](../fixtures/cloud/dashboard.json). Gateway copy: `Hublink-Gateway-Outpost/fixtures/cloud/dashboard.json`. Mapping: [`cloud-test-map.md`](cloud-test-map.md).

## Commands

```text
# Gateway offline cloud suite
cd Hublink-Gateway-Outpost
PYTHONPATH=. .venv/bin/python -m pytest tests/test_cloud.py tests/cloud -q

# Gateway regressions
PYTHONPATH=. .venv/bin/python -m pytest tests -q --ignore=tests/live

# Hub unit tests
cd Outpost-Hub
node --test tests

# Live Gateway gates
cd Hublink-Gateway-Outpost
OUTPOST_LIVE=1 PYTHONPATH=. .venv/bin/python -m pytest tests/live -q -rs

# Hub preview
python3 -m http.server 4173
```

Browser checks used the Cursor browser and earlier fresh Chrome `--incognito --headless=new` Drive dumps. curl was not treated as a browser pass.

## Offline results

| Suite | Result |
| --- | --- |
| Gateway cloud unit tests | 62 passed, 38 skipped |
| Hub `node:test` | 20 passed, 1 skipped |
| Full Gateway pytest excluding live | 494 passed, 35 failed, 38 skipped |

The 35 Gateway regression failures are outside the cloud package. They match the current fixture media, which already contains `Wheel pilot` and plot types, and the Mac host folder, which is not a mounted USB drive. Examples: `test_popover_without_experiments`, `test_used_plot_type_cannot_be_deleted`, `test_loop_iteration_collects_and_records`. Cloud tests themselves passed.

The skipped Hub unit case remains the live Dropbox CORS/share go/no-go. That case was later run in the browser and is recorded below.

## Gateway IDs

Passed now: G01, G03, G04, G05, G06, G07, G09, G11, G12, G13, G14, G21, G28, G32, G39, G40, G41 inspection.

G02: missing, corrupt, and unreadable state fail closed and leave local pages up. An unsupported `version` value is still read as the current schema.

G26: Dropbox share is an explicit Cloud-page action. Drive share remains pending.

Pending, skipped with reason: G08, G10, G15, G16, G17, G18, G19, G20, G22, G23, G24, G25, G26 Drive share, G27, G29 live namespace, G30 collision refusal, G31, G33-G38, Z01-Z11.

## Drive adapter IDs

Passed: D01, D02, D03 request construction, D08.

Pending: D04 raw/ZIP archive, D05 persistent `dashboard.json`, D06 sharing, D07 Gateway publisher URL capture.

## Dropbox IDs

Passed offline: B01-B10 request construction, PKCE, App Folder paths, overwrite, link reuse/revoke, rate-limit error, anonymous reference validation. Authorization and token exchange omit `redirect_uri`. The Cloud page asks for a pasted authorization code.

Live Dropbox:

- Cloud-page authorization completed with paste-code PKCE. No callback, client secret, registered gateway address, or Worker was used.
- The first finish attempt returned Dropbox HTTP 429. A later paste succeeded. Refresh token was stored locally. Tokens were not recorded.
- Publish wrote `/Outpost/dashboard.json`. Share created a public file link and reused that same link on a later share.
- `/cloud` now keeps the shared Hub URL after Share and after reload.

Pending: Dropbox refresh after process restart, parent/sibling isolation, stop-sharing, and in-place link stability after a later overwrite.

## GitHub IDs

Passed offline: H01-H10 Device Flow states, refresh rejection, public-repo check, create/update/skip, raw URL, archive rejection, rate limit, missing repo.

Live GitHub:

- Cloud-page Device Flow completed. The first connect attempt returned HTTP 502; a later connect and poll authorized. Refresh token was stored locally. Tokens were not recorded.
- Publish wrote `dashboard.json` to `mattgaidica/outpost-monitor-test` on `main`. The file is schema 1, kind `anonymous-dashboard`, generation `cloud-1`.
- The repository blob page and `https://raw.githubusercontent.com/mattgaidica/outpost-monitor-test/main/dashboard.json` both returned the published file. Raw response: HTTP 200, `text/plain`, `Access-Control-Allow-Origin: *`, `Cache-Control: max-age=300`.
- `/cloud` shows the GitHub Hub URL after publish.

Pending: GitHub refresh after process restart, measured cache delay after an update, and repository history growth.

## Hub IDs

Passed: V02, V03, V06, V07, V08, V09, V10, V11, V12, V13, V14, V15, V16 viewport/meta.

V01 local: `http://127.0.0.1:4173/` now asks for an Outpost Hub link, shows no Connect control, and loads no GIS. Opened Drive, Dropbox, and GitHub links are remembered in this browser. Pages still serves the previous default page until this Hub change is deployed.

Monitoring preview, local browser pass on 2026-12-14:

- `/` shows Open a gateway over the blurred, inert sample layout. The sample comes from the bundled fixture, and no provider is contacted.
- The local preview bar's Show sample, Open sample, Stale, Missing, and Clear remembered controls each produced the expected state.
- At 390 px wide there is no sideways scroll, with the dialog open or with the sample open.
- The GitHub, Dropbox, and Drive anonymous links each rendered generation `cloud-1` in the new layout, with 2 devices and 2 series plots, and no dialog or preview bar.
- The preview bar is limited to `localhost` and `127.0.0.1`. A unit test confirms it stays hidden on a GitHub Pages hostname. Pages itself has not been redeployed.

Sidebar and experiment views, local browser pass on 2026-12-14:

- Two layout faults were found and fixed: the sidebar grid was overridden by an older flex rule, and on narrow screens the sidebar kept a full-viewport minimum height that pushed content below the fold.
- Desktop: Home shows the gateway cards beside the sidebar. Experiments shows one Bench card. Opening the card sets `#experiments/sample-bench`, loads Plotly once, and draws 2 traces of 3 points. Back returns to the list, then Home.
- `#experiments/nope` shows Experiment not found. The skip link's `#main` keeps the current view.
- Stale and Missing preview states still work. Show sample restores the dialog over the inert shell.
- At 390 px the sidebar becomes a tab row, there is no sideways scroll, and the experiment plot fits the width.
- The Dropbox and Drive links opened `#experiments/sample-bench` directly and drew the live publication. The GitHub link rendered Home and switched to the Experiments list. None showed the dialog or the preview bar.

V04: unit parser locked. Live Dropbox anonymous browser read passed on the local and Pages origins after the viewer fetched `dl.dropboxusercontent.com`.

V05: unit reader locked. Live GitHub public read passed on the local and Pages origins.

## Live and browser evidence

Current Gateway state after the GitHub publish: Connected, service GitHub, credentials stored, destination `mattgaidica/outpost-monitor-test`. Dropbox credentials were replaced when GitHub was connected. The earlier Dropbox shared file remains published.

Drive Gateway:

- Stored credentials existed for the current Mac development account. Service `drive`.
- The first refresh attempt returned HTTP 400 `invalid_grant`: token expired or revoked. After the operator disconnected and reconnected on `/cloud`, refresh returned HTTP 200 with a new access token. Tokens were not recorded.
- After reconnect, live Gateway checks passed: restart refresh, unrelated-folder denial, and collection pages while Drive transport was mocked unreachable.
- Reconnect left Destination as `None`. A later sample publish created a new Outpost sample folder `11rjf-UOiRHkvTAEy3zEgCuWOHVzN2ixM`.
- `/cloud` in the browser showed Connected, Google Drive, credentials stored, worker on, Upload sample, Disconnect. No tokens were present in the page.

Drive Hub regression, required because Hub routing changed:

- The earlier file `1ALl0Uq7J9t8ucHogXdgC7qzt5KIJK0sw` remained Restricted and returned `notFound`.
- A new Gateway-created `dashboard.json` was uploaded as `1cCa-PaJffnBmfda61MVjnWbZJI7fLt2p` and shared Anyone with the link, Viewer, discovery off. The parent folder was not shared.
- Local and Pages anonymous URLs for that new file rendered generation `cloud-1`, Sample Gateway, and battery values. Connect stayed hidden. GIS was not loaded. Scope was none. Fresh Chrome `--incognito` dumps matched that result.
- Local `/` now opens the pasted-link page. Pages `/` still uses the previous authenticated sample path until this change is deployed.

Dropbox:

- Live authorize, publish, and share completed on `/cloud`.
- Shared file: `https://www.dropbox.com/scl/fi/8ilu9fl5ee8nf0qak9w09/dashboard.json?rlkey=15vhvsm9bxwffu58f3y3duq7l&dl=0`. Visibility public.
- Local Hub URL: `http://127.0.0.1:4173/?provider=dropbox&link=https%3A%2F%2Fwww.dropbox.com%2Fscl%2Ffi%2F8ilu9fl5ee8nf0qak9w09%2Fdashboard.json%3Frlkey%3D15vhvsm9bxwffu58f3y3duq7l%26dl%3D0`
- Pages Hub URL: `https://neurotech-hub.github.io/OutpostHub/?provider=dropbox&link=https%3A%2F%2Fwww.dropbox.com%2Fscl%2Ffi%2F8ilu9fl5ee8nf0qak9w09%2Fdashboard.json%3Frlkey%3D15vhvsm9bxwffu58f3y3duq7l%26dl%3D0`
- Both origins rendered Anonymous, scope `none`, generation `cloud-1`, Sample Gateway, batteries, and series. Connect stayed hidden. GIS was not loaded. Refresh issued a second successful read.
- The first local browser fetch of `www.dropbox.com` with `dl=1` failed CORS because the Dropbox `302` had no `Access-Control-Allow-Origin`. The viewer now rewrites the approved shared link to `dl.dropboxusercontent.com` and keeps `rlkey`.
- Hub commit `8705761` deployed to Pages before the Pages Dropbox and GitHub browser checks.

GitHub:

- Live Device Flow and publish completed on `/cloud`.
- Local Hub URL: `http://127.0.0.1:4173/?provider=github&owner=mattgaidica&repo=outpost-monitor-test&branch=main&path=dashboard.json`
- Pages Hub URL: `https://neurotech-hub.github.io/OutpostHub/?provider=github&owner=mattgaidica&repo=outpost-monitor-test&branch=main&path=dashboard.json`
- Both origins rendered Anonymous, scope `none`, generation `cloud-1`, Sample Gateway, batteries, and series. Connect stayed hidden. GIS was not loaded. The public-history warning was shown. Refresh issued a second successful read.
- The GitHub blob URL is the repository file, not the Hub viewer.

Two-gateway live checks: skipped. Live two-gateway runs are deferred.

## Adopted publication rule

Remote Viewer and Data Archive use a 60-minute default interval. Drive, Dropbox, and GitHub leave a file unchanged when its remote bytes already match. An unchanged publication keeps its previous timestamp. The Gateway worker is still idle, so this rule is not a running publication loop.

## What this does not prove

Mocks do not prove unattended refresh, Dropbox or GitHub restart refresh, GitHub cache delay after an update, Dropbox parent isolation, stop-sharing, or two-gateway isolation. Drive Gateway reconnect restored refresh, and a newly published shared Drive `dashboard.json` rendered on the local and Pages Hub origins. Live Dropbox and GitHub anonymous Hub reads also passed on those origins. Production readiness still depends on the pending restart, cache, isolation, and two-gateway checks. Outpost was restarted with the Dropbox and GitHub client IDs in the process environment.
