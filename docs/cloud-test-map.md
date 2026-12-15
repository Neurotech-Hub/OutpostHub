# Cloud test map

This file maps [`outpost-cloud-test-spec.md`](outpost-cloud-test-spec.md) to the current Gateway and Hub code. `SPEC.md` remains the product authority. Existing Drive results in [`drive-results.md`](drive-results.md), [`anonymous-viewer-results.md`](anonymous-viewer-results.md), and Gateway [`docs/cloud.md`](../../Hublink-Gateway-Outpost/docs/cloud.md) take precedence over older feasibility notes.

Shared fixture: [`../fixtures/cloud/dashboard.json`](../fixtures/cloud/dashboard.json). Gateway copy: `Hublink-Gateway-Outpost/fixtures/cloud/dashboard.json`. Hub tests do not read the Gateway tree.

## Conflicts recorded, not silently changed

| Conflict | Current code | Spec |
| --- | --- | --- |
| Publication format | Gateway sample is four files under `outpost/cloud/sample/`. `SPEC.md` §3.8 and `docs/cloud.md` describe that sample. | One provider-independent `dashboard.json`. |
| Provider registry | `registry.py` lists Drive, Dropbox, Box. GitHub is absent. | GitHub is a monitoring-only provider. Box is out of this sprint. |
| Scheduler | Cloud worker stays idle. Adopted default is 60 minutes. Drive and Dropbox skip unchanged bytes. GitHub already skips an unchanged dashboard. | Tests inject clock/config. The publication loop is not built. |
| Hub default path | `/` shows Open a gateway over a blurred sample preview and remembers opened gateways in this browser. Local-only preview controls switch sample states. | V01 anonymous MVP. No GIS, Picker, or Connect on the default page. No provider call from the preview. |
| Hub views | Sidebar Home and Experiments. `#home`, `#experiments`, and `#experiments/<id>` switch views and keep the dashboard query. Experiment plots load Plotly from `cdn.plot.ly` on first open. | Unit route checks in `tests/preview.test.js`. Plotly is not in `index.html`. |
| Hub polling | Anonymous path polls every 60 seconds. | Feasibility interval, not a production default. |
| Drive scope | Gateway uses `drive.file` device flow. | Do not widen scope or replace the working flow. |

## Gateway matrix

| ID | Current file | Existing test | Status |
| --- | --- | --- | --- |
| G01 | `outpost/cloud/__init__.py`, `store.py` | `test_default_status_is_off_and_writes_nothing`, `test_g01_import_does_not_open_network_or_create_state` | Covered |
| G02 | `store.read_state` | `test_unreadable_state_stays_off`, `test_g02_corrupt_and_unsupported_state_fail_closed` | Covered for missing/corrupt/unreadable. Unsupported version still reads as current schema |
| G03 | `start_cloud`, idle worker | `test_g03_disabled_credentials_do_not_refresh` | Covered |
| G04 | `registry.py`, `write_state` | `test_g04_unknown_and_unready_services_are_rejected` | Covered. Box remains not ready |
| G05 | `store.write_state` | `test_g05_second_provider_is_rejected` | Covered |
| G06 | `connect.disconnect` | `test_g06_disconnect_clears_credentials_and_keeps_destination` | Covered for local disconnect. Remote files stay |
| G07 | `worker.py` | `test_g07_worker_start_is_idempotent` | Covered |
| G08 | idle worker | none | Pending publication worker |
| G09 | `cloud_routes.can_connect` | LAN connect refusal, `test_g09_lan_cannot_publish_or_disconnect` | Covered |
| G10 | access matrix | `tests/test_access.py` | Reuse. Drive share warning still pending |
| G11 | `store._atomic_write` | `test_g11_credentials_stay_private` | Covered |
| G12 | Cloud page/API | connect/publish tests omit tokens | Covered for Drive, Dropbox, GitHub |
| G13 | `publish_sample` refresh | `test_g13_refresh_persists_rotated_token` | Covered for Drive sample path |
| G14 | Drive refresh errors | `test_g14_rejected_refresh_stops_publication` | Covered for sample publish |
| G15 | Drive adapter | none | Pending bounded retry |
| G16 | Drive adapter | none | Pending permanent-error retry policy |
| G17 | no scheduler | none | Pending |
| G18 | no scheduler | none | Pending |
| G19 | no feature toggles | none | Pending |
| G20 | no split capability status | none | Pending |
| G21 | `dashboard.py` allowlist | `test_g21_dashboard_fixture_allowlist` | Covered for fixture serialization |
| G22 | sample experiments | sample publication test | Pending production publisher |
| G23 | no size limits | none | Pending production bounds |
| G24 | sample replace by name | `test_publish_sample_replaces_an_existing_file` | Dashboard persistent ID pending Gateway publisher |
| G25 | sample replace | replace test | Partial publication pending scheduler |
| G26 | Dropbox share flag | `test_dashboard_publish_dropbox_and_github` | Dropbox share is explicit. Drive share pending |
| G27 | no stop-sharing | none | Pending |
| G28 | `urls.py` | `test_g28_drive_url_has_no_secrets` | Covered for Drive builder |
| G29 | no namespace | none | Live two-gateway deferred |
| G30 | name regex only | `test_g30_and_g32_reject_unsafe_names` | Unsafe names rejected. Collision refusal pending |
| G31 | no rename policy | none | Pending |
| G32 | Drive query escaping, dashboard names | `test_g30_and_g32_reject_unsafe_names` | Covered for current name rules |
| G33 | `drive_id` stored on sample publish | none | Pending publisher |
| G34 | no archive copy | none | Pending |
| G35 | no archive copy | none | Pending |
| G36 | no archive copy | none | Pending |
| G37 | sample walk only | none | Pending archive scanner |
| G38 | sample replace | replace test | Restart reconciliation pending publisher |
| G39 | `/cloud` uses `status()` | `test_g39_cloud_page_does_not_call_provider` | Covered |
| G40 | GitHub archive route | `test_g40_github_archive_route_is_rejected` | Covered |
| G41 | Dockerfile inspection | `test_g41_dockerfile_stays_local_and_arm_capable` | Inspection covered. Image smoke separate |

## Drive adapter

| ID | Current file | Existing test | Status |
| --- | --- | --- | --- |
| D01 | `drive.request_device_code`, `poll_device_token` | scope body test, `test_d01_device_poll_pending_slow_denied_expired` | Covered |
| D02 | `refresh_access_token` | `test_d02_refresh_body_uses_refresh_grant` | Covered |
| D03 | `create_folder`, `list_named` | sample publish, `test_d03_list_named_escapes_quotes` | Covered for current sample destination |
| D04 | `upload_bytes`, `update_bytes` | sample replace | Raw/ZIP archive pending |
| D05 | sample files, not `dashboard.json` | sample replace | Persistent dashboard pending Gateway publisher |
| D06 | no share API in Gateway | none | Pending explicit share |
| D07 | Hub URL uses file id | Hub anonymous path, `urls.drive_url` | Covered for URL shape. Gateway publisher still pending |
| D08 | HTTP errors become `ValueError` | `test_d08_http_error_does_not_change_scope` | Covered |

## Dropbox and GitHub

B01-B10 and H01-H10 now have minimum adapters and unit tests in `tests/cloud/`. Live Dropbox anonymous browser fetch remains a go/no-go and was not completed because Cloud-page authorization is unfinished. GitHub archive/ZIP paths are rejected. The public test repo exists; `dashboard.json` is not published yet.

## Hub matrix

| ID | Current file | Status |
| --- | --- | --- |
| V01 | `js/app.js` default path | Conflict recorded. `/` still loads GIS and the authenticated sample |
| V02 | `js/references.js` | Covered for Drive, Dropbox, GitHub, and rejected hosts |
| V03 | `anonymousFetch` | Covered |
| V04 | `js/public.js` parser/reader | Unit parser covered. Live Dropbox CORS/share still pending |
| V05 | `js/public.js` GitHub raw URL | Unit reader covered. Live public read pending until `dashboard.json` is published |
| V06 | `parseDashboard` | Covered against the shared fixture for mocked providers |
| V07 | `parseDashboard`, HTML rejection | Covered |
| V08 | one request per refresh | Covered |
| V09 | 60s poll | Fake-timer unit test; interval is not a product default |
| V10 | last-good stale path | Covered for Drive |
| V11 | first-fetch failure | Covered; no OAuth fallback |
| V12 | file index is text | Raw links are not auto-fetched |
| V13 | text rendering | Labels assigned as text |
| V14 | GitHub anonymous help text | Archive/ZIP UI absent |
| V15 | gateway name in status | Identity display only |
| V16 | existing layout | Viewport meta covered. Narrow viewport remains a browser check |

## Live gates

Drive Hub anonymous checks already passed for the synthetic file. Remaining Drive Gateway checks use the current Mac account. Live two-gateway checks are deferred. Dropbox and GitHub live gates require human OAuth on `/cloud`.
