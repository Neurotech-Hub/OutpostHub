# Hublink Outpost — Cloud connector test specification

**Date:** 2026-12-14  
**Status:** Test planning / implementation handoff  
**Scope:** Outpost Gateway and Outpost Hub; Google Drive, Dropbox, GitHub

This specification defines the behaviors to test, not a mandate to rewrite the existing cloud package. `SPEC.md` remains the product authority. The current implementation record and live Drive results take precedence over older feasibility proposals. Reconcile any conflicts before modifying code. Inspect both repositories before choosing test filenames, interfaces, or dependencies.

## 1. Agreed product conventions

| Item | Convention |
|---|---|
| Hardware ecosystem | Hublink |
| Gateway application | Outpost |
| Remote viewer | Outpost Hub |
| Viewer repository | `OutpostHub` |
| Current viewer deployment | `https://neurotech-hub.github.io/OutpostHub/` |
| Intended viewer domain | `outposthub.io` (not assumed deployed) |
| Provider application display name | Hublink Outpost, across all three providers |
| Gateway image | `neurotechhub/hublink-outpost`, `linux/arm64` |
| Gateway cloud package | `outpost/cloud/` |
| Local cloud state and credentials | `{LOCAL_STORAGE_PATH}/cloud/` |
| Gateway page | Cloud (`/cloud`) |
| Monitoring publication | `dashboard.json` |
| User-facing capabilities | Remote Viewer, Data Archive, Experiment Packages |

Display names do not determine OAuth client types, client IDs, or app slugs. Use actual registered credentials and identifiers supplied by the owner; do not derive them from the display name. Google may retain multiple technically distinct OAuth clients in the same project. No new Viewer OAuth application is required for anonymous monitoring.

### Capabilities and state

| Capability | Google Drive | Dropbox | GitHub |
|---|---|---|---|
| Data Archive | Intended | Intended | Not supported |
| Experiment Packages (cloud ZIP) | Intended | Intended | Not supported |
| Remote Viewer | Anonymous synthetic test passed | Pending anonymous browser feasibility | Public repository feasibility pending |
| Gateway authorization | Existing device flow | OAuth authorization code + PKCE | GitHub App Device Flow |
| Viewer authorization | None | Target: none | None for public repository |

- Cloud disabled by default; no cloud request or credential/state creation during a normal offline startup.
- Exactly one enabled provider and one active destination namespace per Gateway. Multiple physical gateways are supported, including gateways authorized against the same provider account. Do not implement concurrent providers within one Gateway.
- Remote Viewer and Data Archive can be enabled independently when the selected provider supports both. Experiment Packages have a separate global schedule and on-demand action when supported.
- GitHub is monitoring-only **by product policy**. Do not publish raw CSVs or ZIPs to GitHub.
- Explicit opt-in to link-shared or public monitoring. Drive/Dropbox archives and ZIPs remain private by default. GitHub public content is discoverable and retained in Git history; it is not a secret link.
- Disconnect stops local publication. It does not delete uploaded files or automatically revoke an existing viewer link. Stop Sharing is a separate action where supported. Do not imply GitHub can revoke historical public copies.
- Box, authenticated private viewing, encrypted publications, automated dashboard forks, Workers, rclone adoption, remote management, and multi-gateway aggregation UI are out of this sprint. Do not widen the Drive scope. Do not redesign the existing working Drive authorization.
- The Gateway remains an offline collector: one Flask process, one local port, no CDN assets, no inbound cloud calls, no settings pull, no Hublink research-data relay. Cloud work never executes on the collection loop or blocks a local page.

## 2. Namespaces and multiple gateways

Use gateway name as the human-readable namespace. The proposed paths below are logical paths; provider adapters translate these into folder IDs, paths, or repository references.

```text
Outpost/
  <gateway-name>/
    dashboard.json
    data/<existing-upload-path>/...
    experiments/<experiment-name-or-id>.zip
```

For GitHub, use one explicitly selected public monitoring repository per Gateway for initial integration tests. A name-based repository convention such as `outpost-<gateway-slug>` is suggested, not a requirement to automate repository creation. Only a bounded dashboard and optional README belong there.

Keep the current `.hublink-drive-id` binding. A gateway name is a namespace/display label, not proof of identity or authorization. Use existing stable identity if available; otherwise propose a minimal Pi-local publisher identifier before introducing a new identity system. Never use MAC addresses or credentials in public URLs or snapshots. Use provider-aware name normalization; reject empty, invalid, ambiguous or traversal-like names. Preserve original display names in metadata. Detect collisions rather than silently merge two gateways' archives or publications. A gateway must not overwrite another gateway's data merely because their names match. Test with two independently configured gateway instances sharing an account.

**Rename behavior:** a changed gateway name is intended to start a new cloud namespace, not migrate or delete old data. For Drive/Dropbox, resolve/create the new namespace safely, preserve the old namespace, and update local destination/file IDs only after successful binding. For GitHub, do not silently create or rename a repository; request explicit selection of a new name-associated repository before resuming publication. A newly created dashboard must not inherit public sharing silently: the operator must confirm sharing of that new resource. A rename may produce a new Hub URL; do not imply old bookmarks follow it. The old publication remains at its original URL and becomes stale unless separately unshared. These safety details are proposed defaults to confirm if they conflict with existing UI behavior.

**Drive replacement:** if the mounted USB drive identity differs from the configured binding, pause publication rather than mix unrelated archives. Require an explicit Manage action to rebind. Collection continues locally.

**Future aggregation:** a user may eventually paste multiple Gateway Hub URLs into Outpost Hub and see experiments across gateways. Do not implement that UI, a cloud account registry, a multi-gateway backend, or automatic discovery now. The current schema should carry enough gateway/experiment identity and publication time to permit aggregation later. No uniqueness assumption about experiment names across gateways.

## 3. Scheduling and packages

The adopted periodic publication default is **60 minutes for Remote Viewer** and **60 minutes for Data Archive**. Tests should use an injected clock/configuration rather than depend on these particular values or sleep for real intervals. The Gateway worker stays idle until a publication loop is built. That loop must use this default.

- No work when cloud is disabled. Initial publication may be triggered explicitly after configuration; no unsolicited network checks.
- A scheduling cycle should coalesce work. Drive, Dropbox, and GitHub skip a write when the remote bytes already match. An unchanged snapshot keeps its previous `published_at` and generation. Freshness is the time of the last content change. Do not rewrite a timestamp only to show that a cycle ran.
- Use one background worker or the existing equivalent. Do not run overlapping publication/packaging jobs. Retry transient failures with bounded backoff; no catch-up storm after reboot or extended outage. Give collection priority and bound CPU, memory and temporary disk use.
- Archive reads only landed files, not hidden temporary files. A landed CSV may still grow. New or changed versions are copied to their existing cloud path; local deletion does not delete cloud copies. Do not shrink a remote archive accidentally or mark a changed file as fully published if the local source changed during transfer. Detect files skipped or lost before publication when observable; no claim of complete backup when retention has already deleted files.
- **Experiment Packages:** one global automatic schedule: Never (default), Daily, Weekly; optional on-demand package generation/publication for an individual experiment. No per-experiment schedule settings. Keep current rolling ZIP for each eligible experiment, replacing in place rather than accumulating versions intentionally. Local ZIP download is provider-independent, including offline and GitHub configurations.
- Proposed package semantics: include complete source files and `experiment.json` with experiment identity, devices, time window, plot configuration, snapshot timestamp and missing-file information. Do not silently truncate CSVs to the experiment time window. Completed experiments can receive one final package when automatic packaging is enabled; avoid recomputing unchanged completed experiments. Do not require an expiry date or introduce an experiment lifecycle redesign to implement this. Test the global schedule and eligibility logic only once product behavior is implemented. Exact daily/weekly wall-clock timing, handling of indefinitely active experiments, dashboard history limits and package size limits remain to be settled; packaging is a later feature, not a blocker to connector feasibility.
- ZIP jobs must account for temporary space, exclude unrelated data, report incomplete archives, and remove temporary artifacts after success, failure or cancellation as appropriate. Do not remove source files. Do not upload a partial ZIP as a completed package.

## 4. Publication contract

Use the same provider-independent `dashboard.json` everywhere. Reuse the existing `series()` shape from the Gateway SQLite summaries and the existing sample publication; do not build a CSV aggregation engine in Outpost Hub. Establish one synthetic, versioned fixture for both repositories and all three providers. Agree the exact schema by inspecting existing models and viewer readers before changing them.

Minimum semantic content:

- Schema version, generation identifier, publication timestamp and gateway identity/name.
- Device status and battery information suitable for monitoring.
- Experiment definitions and plot layouts/series (including existing supported series types, time-zone and timestamp semantics).
- Optional safe file/package index or links where the selected provider supports them; no embedded raw data or credentials. Private archive links remain governed by native provider permissions, never automatically made public.
- Explicit allowlist of exported fields. No wholesale `hublink.json`, OAuth tokens, client secrets, local paths containing personal information, MAC addresses, or unrelated settings. Avoid exposing arbitrary experiment notes or identifiers without deciding they belong in the public monitoring allowlist.

Update one persistent dashboard resource in place: preserve Drive file ID and sharing permission, Dropbox path/shared link as validated, and GitHub repository/branch/path. The viewer fetches a complete generation, not a mixture of partially published snapshots. Validate schema and bounded response size before rendering. Define and test publication size/history limits before production; no arbitrary unlimited snapshots.

Viewer URL contract:

```text
https://neurotech-hub.github.io/OutpostHub/?provider=drive&id=<file-id>[&resourcekey=<resource-key>]
https://neurotech-hub.github.io/OutpostHub/?provider=dropbox&<validated-reference>
https://neurotech-hub.github.io/OutpostHub/?provider=github&<validated-reference>
```

Drive syntax is verified for a synthetic file without a resource key. Dropbox and GitHub exact URL parameters are pending feasibility; use structured/validated references rather than accepting arbitrary URLs to fetch. No OAuth credentials in URLs. A public Drive API key is an application identifier/quota credential, not a viewer identity or access-control boundary. Preserve its website/API restrictions.

## 5. Test approach

Three distinct suites; do not confuse mocked tests with real provider validation.

1. **Unit tests (required first):** offline, deterministic, synthetic fixtures, mock transport and clock, temporary filesystem/database, no actual credentials or live requests. Fail tests on unexpected outbound network access. Test adapter request construction and response handling as well as orchestration; avoid testing mocked return values alone.
2. **Live integration tests (opt-in):** dedicated test account/destination, synthetic data, human completes initial OAuth as needed, real token refresh and sharing tests. Require explicit opt-in and supplied configuration. Skip with clear reason when credentials or interactive action are missing; never silently pass.
3. **End-to-end browser tests (opt-in):** actual local and deployed Hub origins, fresh unauthenticated browser profiles, real public synthetic dashboard. Test anonymous reads, caching, updates, isolation and revocation. A unit test cannot establish CORS, institutional sharing rules, provider approval, or unattended refresh behavior.

Use existing project test tooling, e.g. Python pytest in Gateway and the existing JavaScript test runner in Hub; do not introduce a heavy test framework solely for these cases. Browser automation can be used for end-to-end checks. Mock external dependencies at their transport boundary; exercise real schema validation and rendering. Use fake tokens in unit tests; sanitize recorded HTTP responses. Avoid printing secrets, real data, or authorization headers in logs and fixtures.

## 6. Gateway unit test matrix (required)

Each ID is a behavior/acceptance test, not a mandate to create one source file per ID. Parameterize across adapters where possible. Reuse existing regression tests; if functionality is not yet implemented, mark the case explicitly pending rather than weakening assertions.

| ID | Case | Expected behavior |
|---|---|---|
| G01 | Import cloud package; cold boot with no config | No I/O at import, no network calls, no cloud directory created, worker off |
| G02 | Missing/corrupt/unreadable/unsupported-version state | Fail closed, preserve state for diagnosis, local pages operational, no secret leakage |
| G03 | Disabled connection, previously stored credentials | No token refresh, upload, or provider health probe |
| G04 | Provider selection | Only implemented/validated capabilities exposed; unsupported provider/capability rejected server-side |
| G05 | Attempt simultaneous connections | Reject second active provider; no second worker/token use |
| G06 | Switch/disconnect | Stop old work safely; no subsequent old-provider writes; leave remote data/sharing unchanged; clear or invalidate credentials according to approved disconnect semantics |
| G07 | Cloud worker start/stop/restart | Idempotent start, bounded shutdown, no duplicate worker |
| G08 | Slow/unreachable provider | Collection and local pages remain responsive; worker reports failure/backoff |
| G09 | LAN View/Manage restrictions | Connect, destination change, disconnect, sharing, publication and remote packaging actions require Manage under existing access matrix; enforce server-side |
| G10 | Local security/default open mode | Honor existing View/Manage rules; explicitly surface public sharing warning; no silent permission escalation; do not pretend optional password over HTTP provides transport security |
| G11 | Local credentials | Under LOCAL_STORAGE_PATH/cloud only; atomic writes; file mode 0600, directory restrictive where supported; no USB/image/settings/publication exposure |
| G12 | Credential status/errors | Redact tokens, secrets, OAuth codes, auth headers in status, errors, logs and diagnostics |
| G13 | Token expiry, refresh success | Refresh once; use current token and atomically persist rotated credentials; no human interaction in steady state |
| G14 | Refresh rejected/expired/revoked | Report reconnect required, stop repeated failing work, continue local operation |
| G15 | Rate limits/timeout/5xx | Bounded retry with jitter/backoff and Retry-After when applicable; no busy loop |
| G16 | Permanent permission/validation error | Visible actionable error; no infinite transient retries |
| G17 | Schedule | Work only when due or explicitly requested; no wall-clock sleeps in tests |
| G18 | Reboot/long outage/clock changes | Reconstruct schedule safely; coalesce overdue jobs; no duplicate jobs or catch-up storm |
| G19 | Feature toggle combinations | Archive-only, viewer-only, both and both-off behave correctly on supported providers; no automatic sharing when archive enabled |
| G20 | Partial capability failure | Successful archive + failed viewer and vice versa report independent status; no false healthy overall state |
| G21 | Dashboard serialization | Valid fixture/schema, correct series and timestamp/time-zone, export allowlist enforced |
| G22 | Empty/multiple/completed experiments | Correct rendering payload and eligibility; no crash; no unbounded fixture growth; defer unapproved history policies |
| G23 | Oversized dashboard or source file | Respect configured/adapter limit; report skip/failure; do not mark published; keep last valid publication |
| G24 | Persistent publication | First creation yields resource reference; later updates use same reference and preserve sharing intent |
| G25 | Publication interruption | Keep previous complete remote generation where transport permits; never mark partial publication successful |
| G26 | Share opt-in | Default private for Drive/Dropbox; explicit action required for link-sharing/public GitHub publication |
| G27 | Stop Sharing | Provider-specific revocation invoked for the dashboard only where supported; no raw archive deletion; distinguish unsupported GitHub revocation |
| G28 | URL generation | Canonical provider/ref, correct encoding, no tokens/secrets; use configured Hub base URL |
| G29 | Two gateways, same account | Distinct names/destinations and file references; no cross-overwrite or mixed experiment lists |
| G30 | Same normalized name collision | Refuse unsafe binding or require explicit unique destination; no implicit merge |
| G31 | Gateway rename | Old namespace untouched; new destination binding follows policy in §2; viewer URL changes when resource changes; no stale ID reused |
| G32 | Unsafe names/paths | Reject traversal and ambiguous/invalid paths; no escaping configured destination; use provider-specific escaping |
| G33 | USB drive missing/swapped | Pause upload on absent/mismatched drive identity; resume only after correct drive or approved rebinding |
| G34 | New/unchanged/growing files | Copy new/changed landed files; skip unchanged; stable archive path; growing source not treated as immutable |
| G35 | Source changes during read/upload | Retry or leave pending with accurate state; do not mark newer contents copied when only older bytes were sent |
| G36 | Local file deletion/retention | No remote delete; observable unpublished loss/skip reported; collection retention unaffected |
| G37 | Hidden temp files and invalid entries | Ignore unfinished temp writes; prevent traversal/symlink escape; no upload of unrelated files |
| G38 | Restart after upload before local state commit | Idempotent recovery or safe reconciliation; no duplicate folder/file creation when avoidable |
| G39 | Status endpoint/page | Cached local status only, provider/namespace/last successful times/error indicators; page render never calls provider |
| G40 | GitHub archive/package denial | Unsupported options hidden/disabled and rejected at backend; no raw/ZIP HTTP requests even with crafted input |
| G41 | ARM64 packaging regression | Production image still builds for linux/arm64; assets bundled; no new required network services; mocked/inspection test plus separate image smoke run |

## 7. Provider adapter unit tests

### Google Drive — regression baseline

Preserve existing successful device-flow and scope behavior. Do not replace or broaden it just to align with another provider. The approved target is a native Drive adapter with stable dashboard file ID; rclone remains optional and not needed for this sprint.

| ID | Case | Expected behavior |
|---|---|---|
| D01 | Device authorization start/poll | Existing limited-input client, `drive.file` only; handle authorization_pending, slow_down, expiry and denial; no startup request |
| D02 | Exchange/refresh | Existing client configuration and token contract; preserve or rotate refresh token appropriately; local secure storage |
| D03 | Destination | Resolve/create private gateway folder by provider ID; detect ambiguity; retain drive binding |
| D04 | Raw/ZIP upload | Correct MIME/path metadata; in-place file updates; resumable/bounded handling appropriate for size if implemented |
| D05 | Dashboard create/update | Upload `application/json`; update existing file ID; do not recreate every cycle |
| D06 | Sharing | File-level `anyone` / `reader`, discovery off when explicitly enabled; never share parent or raw/ZIP folders; revoke only the intended dashboard grant |
| D07 | Public read reference | File ID and optional resource key correctly captured and encoded; no OAuth data in Hub URL |
| D08 | Provider errors | Missing file, expired/revoked token, insufficient permission, quota and policy rejection handled without scope escalation |

### Dropbox — new adapter

Use the registered Hublink Outpost app configuration. Initial candidate is App Folder access, with public shared link for one dashboard. If the actual registration differs, record that before adapting tests; no automatic Full Dropbox escalation. App Folder shared-link ability must be proven live. Use documented authorization-code PKCE flow with offline access and no distributed confidential secret. No viewer OAuth app.

| ID | Case | Expected behavior |
|---|---|---|
| B01 | Start authorization | Secure random verifier, S256 challenge, code flow, offline token request; valid state/correlation where applicable; no app secret in public-client flow |
| B02 | Complete authorization | One-time matching code/verifier; handle mismatch, expiry, cancellation and rejection; no secret logging |
| B03 | Refresh | Use authorized refresh token; maintain/rotate stored credentials as returned; recover from expiry, reject invalid grant |
| B04 | Destination namespace | App-folder-relative paths, correctly encoded names; reject unsupported path escape/collision |
| B05 | Raw files/ZIPs | Correct upload/update semantics; handle upload-session behavior for large files if implemented; no unbounded staging |
| B06 | Dashboard update | Overwrite/update same intended file rather than auto-renaming; preserve validated shared reference or surface changed URL |
| B07 | Link creation/reuse | Explicit opt-in; request appropriate file-level link visibility, reuse existing applicable link; inspect effective access; no parent-folder share |
| B08 | Link revocation | Revoke specific dashboard link where allowed; report policy denial or already-revoked state; archive remains private |
| B09 | Errors | Correct handling of path conflicts, revoked authorization, sharing restrictions, quota and rate limits |
| B10 | Anonymous reference | Parse/validate the approved shared-link form; preserve necessary link parameters; no arbitrary-origin fetch; do not claim success from mock CORS behavior |

Use official Dropbox references when implementing exact HTTP endpoints and scopes: https://developers.dropbox.com/oauth-guide ; https://www.dropbox.com/developers/documentation/http/documentation ; https://help.dropbox.com/share/force-download . Exact SDK/transport implementation is the agent's decision; don't introduce dependencies without demonstrated need.

### GitHub — new monitoring-only adapter

Use the registered Hublink Outpost GitHub App, actual client ID/slug, and a manually created/initialized public test repository. Device Flow yields user access credentials, not app installation JWTs. Do not ship app private keys, personal access tokens or confidential secrets. Install the app on the selected test repo. No automated repo provisioning, forks, GitHub Actions, or customer GitHub Pages deployment in this sprint.

| ID | Case | Expected behavior |
|---|---|---|
| H01 | Device flow | Correct client ID, request/poll behavior including pending/slow_down/denied/expired responses; no secret |
| H02 | Token renewal | Use documented device-flow refresh contract; atomic persistence; revoked user/installation produces reconnect/error |
| H03 | Repository binding | Validate installed/accessible target, selected branch and public visibility before opt-in publication; reject private repo in anonymous MVP |
| H04 | Create dashboard | Initialized test repo, bounded JSON, expected fixed path/branch; no raw files |
| H05 | Update dashboard | Use current file version/SHA when required; handle conflict/re-read boundedly; skip unchanged payload where appropriate |
| H06 | Public URL | Valid owner/repo/branch/path; canonical raw/API read reference after feasibility; do not include token |
| H07 | Public disclosure | Explicit warning that repository and history are public; no claim of private/secret link or erasure via deletion |
| H08 | Archive/package rejection | No raw CSV, ZIP, or bulk archive upload paths, regardless of crafted input |
| H09 | History/rate guard | Mock size/frequency limits and rate-limit/backoff responses; do not commit on every BLE landing; real repo growth measured separately |
| H10 | Permission errors and visibility changes | Missing installation, lost user access, branch conflicts, repository rename/visibility change fail safely; do not silently publish to another repository |

Official references: https://docs.github.com/en/apps/creating-github-apps/authenticating-with-a-github-app/generating-a-user-access-token-for-a-github-app ; https://docs.github.com/en/apps/creating-github-apps/authenticating-with-a-github-app/refreshing-user-access-tokens ; https://docs.github.com/en/rest/repos/contents ; https://docs.github.com/en/repositories/creating-and-managing-repositories/repository-limits . Confirm exact permissions and API behavior against the registered app; do not expand privileges simply to simplify tests.

## 8. Outpost Hub unit test matrix

Keep one static viewer and one presentation pipeline. Provider adapters retrieve the publication; they do not implement provider-specific plotting. The default MVP path is anonymous; remove legacy authenticated Drive UI from the active production path only after preserving its tested state in version control and confirming anonymous regression tests. Do not remove Gateway OAuth support. The public API key may continue to permit Picker until a deliberate cleanup decision; do not change Drive Cloud settings as part of this sprint.

| ID | Case | Expected behavior |
|---|---|---|
| V01 | Open base URL without publication | Render local sample or neutral setup; no provider request without source selection; no GIS/Picker/OAuth on anonymous MVP |
| V02 | Provider/reference routing | Correct adapter; unsupported/malformed reference produces explicit error; no uncontrolled arbitrary URL requests |
| V03 | Drive read | `GET https://www.googleapis.com/drive/v3/files/{id}?alt=media&key=...`, credentials omitted, no Authorization header; optional `X-Goog-Drive-Resource-Keys: FILE_ID/RESOURCE_KEY` |
| V04 | Dropbox read | Approved anonymous link form only; no bearer token or proxy; pending until actual browser feasibility confirms path |
| V05 | GitHub read | Approved public raw/API reference; no auth header; handle caching according to tested provider behavior |
| V06 | Common fixture | Identical experiments/plots/battery render from each mocked provider; provider metadata does not affect chart semantics |
| V07 | Bad response/schema | HTML/login page, invalid JSON, unsupported schema, malformed series, oversized content rejected safely; no script injection |
| V08 | Data refresh | Single request per refresh; no overlap, correct generation/time, existing URL unchanged |
| V09 | Polling | Timer honors configured interval, coalesces requests, pauses/cleans up on navigation; no tight retry loop; use fake timers |
| V10 | Temporary failure | Last successful publication remains visible with explicit Stale state and last successful time; recovery returns Current |
| V11 | First fetch failure/revocation | Clear unavailable message; no fake sample shown as live; no automatic authentication fallback; previously downloaded copies may persist only as documented |
| V12 | Sharing/private links | Only publication fetched automatically; raw data/ZIP links use native access and don't transmit credentials; no attempt to bypass private permissions |
| V13 | Malicious metadata | Escape all untrusted labels, notes, paths and links; reject unsafe URL schemes; no execution of remote markup |
| V14 | Provider feature difference | GitHub does not display cloud archive/ZIP capability; appropriate missing/unsupported states for other providers |
| V15 | Identity | Display gateway name and stable identity if supplied; experiment IDs need not be globally unique; no aggregation UI required |
| V16 | Responsive/empty data | Existing viewer layout remains usable at narrow viewport, with no experiments or incomplete device data |

Viewer polling is independent of Gateway publication. The already-tested 60-second interval is a feasibility setting, not a production default. Align polling with conservative quota and freshness targets; choose production interval explicitly after measuring. Manual refresh remains useful. Keep no browser credential storage for anonymous viewers.

## 9. Experiment package unit tests (later feature; do not block connector feasibility)

| ID | Case | Expected behavior |
|---|---|---|
| Z01 | Global schedule Never/Daily/Weekly | Default Never; one global setting, no per-experiment timers; due calculations tested with fake clock |
| Z02 | On-demand active/completed experiment | Generate snapshot without ending experiment; independent of global schedule |
| Z03 | Package contents | `experiment.json` and relevant complete source files, correct logical paths and recorded time window; no unrelated files or credentials |
| Z04 | Missing/deleted sources | Report incompleteness explicitly; do not claim full archive; preserve source metadata |
| Z05 | Growing file/snapshot | Consistent bounded snapshot behavior; no partial ZIP presented as complete |
| Z06 | Rolling replacement | Replace same cloud package reference; no intentional dated duplicates; skip unchanged work where safe |
| Z07 | Completion/long-running experiments | No unnecessary repeated packaging for unchanged completed experiments; test approved eligibility rules when decided |
| Z08 | Temporary space/failure/cancel | Check available space, clean temporary output, preserve previous valid cloud package and local raw data |
| Z09 | Job contention | No overlapping package builds; collection remains independent; on-demand request is queued or clearly rejected, not blockingly executed on web request |
| Z10 | Local vs cloud | Local download works offline; cloud upload only on capable selected provider; GitHub cloud ZIP prohibited |
| Z11 | Name collisions/rename | Distinct experiment IDs prevent overwrites, safe ZIP entry paths, no old-namespace deletion |

## 10. Live integration and browser validation (separate from unit tests)

Use synthetic data only. Do not use production Drive files or real experiments. Confirm the test account/provider policy allows publishing and link sharing before proceeding. Never automatically create public data from an existing USB archive.

| Test | Drive | Dropbox | GitHub |
|---|---|---|---|
| Headless Gateway authorization from local UI, no separate desktop tool | Initial test passed; regressions | Required | Required |
| Access-token refresh after actual expiry + process restart | Confirm from current Gateway results; otherwise run | Required | Required |
| Two physical/simulated gateway instances same account, distinct namespaces | Required | Required | Required (distinct test repos) |
| Publish/update synthetic dashboard, same reference | Synthetic pass; real Gateway path pending | Required | Required |
| Upload growing synthetic CSV and synthetic ZIP | Archive/ZIP smoke tests as implemented | Required as implemented | Must not upload |
| Anonymous browser fetch at local and actual Pages origins | Passed for synthetic file; regression | **Go/no-go CORS and sharing test** | Required; assess CORS/cache |
| Fresh incognito viewer, no account, no OAuth/GIS/Picker | Passed synthetic | Required for viewer | Required |
| Updated values visible with original URL, polling + stale/recovery | Passed synthetic | Required | Required; measure cache delay |
| Private parent/sibling/archive isolation | Passed synthetic | Required | Not applicable to public repository; verify no raw files committed |
| Stop Sharing, fresh browser denied, already downloaded copies caveat | Passed synthetic | Required | Not guaranteed; public Git history remains |
| Link survives in-place updates | Passed synthetic | Required | Required |
| Realistic snapshot size/history growth | Measure if necessary | Measure if necessary | Required before production |

### Provider-specific feasibility gates

**Drive:** current anonymous synthetic results are established, including local and Pages origins, stable ID, update, polling, stale state, isolation and revocation. Do not repeat them from scratch unnecessarily; retain as regression reference. Production Gateway publishing of the persistent dashboard is not yet proven by that test. Confirm actual Gateway-created file, sharing, refresh and restart.

**Dropbox:** first test a single synthetic JSON file in the actual registered app's folder. Create a native link, then test direct anonymous browser fetch from both origins (including redirects and CORS); validate effective access, stable link after overwrite, and revocation. A successful curl download is not proof of browser access. Do not introduce OAuth viewer, broad access, proxy, Worker, or alternative architecture to make a failing test pass. If anonymous viewing fails, archive-only Dropbox support is a **TBD product decision**, not an approved fallback.

**GitHub:** use public initialized repository with synthetic dashboard only. Verify the GitHub App can update it, refresh credentials after expiry, and the static Hub can retrieve it without user identity. Measure how long updates take to become visible from the chosen raw/API endpoint. Measure realistic repeated publication history (not just current file size), and review applicable GitHub usage/hosting policies before enabling production. Define an appropriate bounded publication cadence/size; do not silently rewrite history or use force pushes as routine cleanup. GitHub is intentionally public; no individual viewer revocation and no guarantee of removing existing public copies.

If a provider fails a gate, report the precise reason and stop that capability's production work. Do not change the working Drive path to accommodate it.

## 11. Configuration supplied by owner (live tests only)

The app names are now Hublink Outpost. Use the actual credentials and identifiers from the owner's developer consoles. Unit tests require none. The environment names below are suggestions; reconcile with current code. Keep real credentials in local ignored configuration or environment, not committed fixtures.

| Provider | Inputs |
|---|---|
| Drive | Existing Gateway limited-input client ID and secret as required by its flow; existing Hub public Drive-capable API key; synthetic destination/account |
| Dropbox | App key/client ID; actual app access type and scopes; test account. PKCE public client flow should not require app secret |
| GitHub | Client ID, actual app slug/installation on selected repo, `owner/repo`, branch; no app private key or PAT |
| Hub | Local origin, deployed origin, current public base URL, synthetic publication fixture |

Do not ask for additional registrations unless a documented provider constraint requires them. Human interaction may be needed for initial OAuth, passkeys, provider installation or app approval. Never store actual OAuth access/refresh tokens in test outputs.

## 12. Agent deliverables and order of work

1. Inspect existing Gateway and Hub code and tests; return a short mapping of current files/interfaces to the IDs above, including existing passing tests, gaps, and conflicts with SPEC.md. Do not move working Drive code just to implement a proposed abstraction.
2. Establish shared synthetic fixture and offline test harness. Test cloud boundaries, single provider, namespace, scheduling, schema and status. Run existing collection/Data/Experiments/access regression suites. Keep new tests small and parameterized.
3. Build minimum Dropbox/GitHub auth and publication feasibility paths, with provider unit tests; complete opt-in live gates before declaring either connector ready. Use manually provisioned test destinations and supplied app identifiers.
4. Validate one reader per provider against the same fixture and actual static Hub origins. Only promote a provider capability to ready after its real applicable gates pass. Preserve verified Drive anonymous behavior.
5. Add real persistent Gateway dashboard publication and raw archival on supported providers in the appropriate implementation sprint; packaging and multi-gateway aggregation UI remain separate follow-up work.
6. Provide exact test commands, results by test ID, skipped/pending reasons, fixture paths and sanitized live evidence. Report known gaps, e.g. actual token expiry not observed, CORS blocked, provider approval required, or repository growth not measured. Do not claim that mocks prove live provider behavior.

**Release criterion:** existing offline Gateway regression tests pass; all applicable implemented unit tests pass; the live gates pass for each capability exposed as ready; unsupported or pending features remain clearly unavailable. No new hosted infrastructure, broad permissions, data relay, or parallel providers without explicit product approval.

## Decisions intentionally left open

- Hub polling cadence. Gateway publication defaults are adopted: 60 minutes for Remote Viewer and Data Archive, and no write when the remote bytes are unchanged.
- The Gateway publication loop itself. The worker stays idle until that loop is built.
- Exact dashboard schema/size bounds and retention of older experiments.
- Exact safe name collision handling/rename UI and GitHub repository mapping (proposed conservative rules above).
- Dropbox archive-only fallback if anonymous browser retrieval fails.
- Package timing/eligibility/size limits and implementation sprint; global schedule already agreed.
- Final production Hub domain and removal timing of old authenticated viewer code.

These do not block offline unit-test design. They do block claiming the corresponding behavior is a final product decision. Keep the implementation minimal until resolved.
