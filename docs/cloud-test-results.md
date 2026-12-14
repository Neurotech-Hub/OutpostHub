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

Browser checks used a fresh Chrome profile with `--incognito --headless=new` and the Cursor browser. curl was not treated as a browser pass.

## Offline results

| Suite | Result |
| --- | --- |
| Gateway cloud unit tests | 62 passed, 38 skipped |
| Hub `node:test` | 20 passed, 1 skipped |
| Full Gateway pytest excluding live | 494 passed, 35 failed, 38 skipped |

The 35 Gateway regression failures are outside the cloud package. They match the current fixture media, which already contains `Wheel pilot` and plot types, and the Mac host folder, which is not a mounted USB drive. Examples: `test_popover_without_experiments`, `test_used_plot_type_cannot_be_deleted`, `test_loop_iteration_collects_and_records`. Cloud tests themselves passed.

## Gateway IDs

Passed now: G01, G03, G04, G05, G06, G07, G09, G11, G12, G13, G14, G21, G28, G32, G39, G40, G41 inspection.

G02: missing, corrupt, and unreadable state fail closed and leave local pages up. An unsupported `version` value is still read as the current schema.

Pending, skipped with reason: G08, G10, G15, G16, G17, G18, G19, G20, G22, G23, G24, G25, G26 Drive share, G27, G29 live namespace, G30 collision refusal, G31, G33-G38, Z01-Z11.

## Drive adapter IDs

Passed: D01, D02, D03 request construction, D08.

Pending: D04 raw/ZIP archive, D05 persistent `dashboard.json`, D06 sharing, D07 Gateway publisher URL capture.

## Dropbox IDs

Passed offline: B01-B10 request construction, PKCE, App Folder paths, overwrite, link reuse/revoke, rate-limit error, anonymous reference validation. Authorization and token exchange omit `redirect_uri`. The Cloud page asks for a pasted authorization code.

Live Dropbox go/no-go was not run. The live Gateway currently has no stored cloud credentials, so Connect Dropbox is available. Dropbox accepted the no-redirect authorize URL and showed the Hublink Outpost login page. No authorization code was pasted, and no refresh token was stored. The local Hub Dropbox route hid Connect and did not load GIS. A placeholder shared link could not be reached, so CORS and sharing remain unproven. Dropbox viewer capability stays unvalidated.

## GitHub IDs

Passed offline: H01-H10 Device Flow states, refresh rejection, public-repo check, create/update/skip, raw URL, archive rejection, rate limit, missing repo.

Live GitHub Device Flow was not completed. `mattgaidica/outpost-monitor-test` is public. `dashboard.json` is absent (`404`). Local Hub GitHub route rendered Anonymous, scope `none`, hid Connect, showed the public-history warning, and reported the publication unavailable. Cache delay and history growth were not measured.

## Hub IDs

Passed: V02, V03, V06, V07, V08, V09, V10, V11, V12, V13, V14, V15, V16 viewport/meta.

V01 remains a recorded conflict: `http://127.0.0.1:4173/` still shows Connect, loads GIS, and renders the bundled `sample-1` publication.

V04/V05 unit parsers are locked. Live Dropbox CORS and live GitHub public read stay pending.

## Live and browser evidence

Drive Gateway:

- Stored credentials exist for the current Mac development account. Service `drive`.
- The first refresh attempt returned HTTP 400 `invalid_grant`: token expired or revoked. After the operator disconnected and reconnected on `/cloud`, refresh returned HTTP 200 with a new access token. Tokens were not recorded.
- After reconnect, live Gateway checks passed: restart refresh, unrelated-folder denial, and collection pages while Drive transport was mocked unreachable.
- Reconnect left Destination as `None`. A later sample publish created a new Outpost sample folder `11rjf-UOiRHkvTAEy3zEgCuWOHVzN2ixM`.
- `/cloud` in the browser showed Connected, Google Drive, credentials stored, worker on, Upload sample, Disconnect. No tokens were present in the page.

Drive Hub regression, required because Hub routing changed:

- The earlier file `1ALl0Uq7J9t8ucHogXdgC7qzt5KIJK0sw` remained Restricted and returned `notFound`.
- A new Gateway-created `dashboard.json` was uploaded as `1cCa-PaJffnBmfda61MVjnWbZJI7fLt2p` and shared Anyone with the link, Viewer, discovery off. The parent folder was not shared.
- Local and Pages anonymous URLs for that new file rendered generation `cloud-1`, Sample Gateway, and battery values. Connect stayed hidden. GIS was not loaded. Scope was none. Fresh Chrome `--incognito` dumps matched that result.
- Default `/` on local and Pages still uses the authenticated sample path.

Dropbox:

- Live authorize/publish/share/CORS: skipped. No Dropbox credentials and no completed `/cloud` authorization.
- Local Hub placeholder route: Anonymous, Connect hidden, GIS not loaded, publication unreachable.

GitHub:

- Live Device Flow, publish, restart refresh, cache delay, and history growth: skipped or blocked. No GitHub credentials. Repo is public. Dashboard file missing.
- Local Hub GitHub route: Anonymous, Connect hidden, GIS not loaded, no ZIP/archive UI, publication unavailable.

Two-gateway live checks: skipped. Live two-gateway runs are deferred.

## What this does not prove

Mocks do not prove Dropbox CORS, GitHub cache delay, unattended refresh, or two-gateway isolation. Drive Gateway reconnect restored refresh, and a newly published shared `dashboard.json` rendered on the local and Pages Hub origins. Dropbox and GitHub connectors are not ready for production viewer use until the live gates pass. Outpost was restarted with the Dropbox and GitHub client IDs in the process environment.
