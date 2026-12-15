# dashboard.json schema 2 proposal

Status: draft for review. Nothing here is implemented. Schema 1 (`kind: anonymous-dashboard`, `fixtures/cloud/dashboard.json`) stays in use for connector reliability tests and for the Hub preview until this is decided.

This document is written so it can be reviewed without access to either repository. Field names, limits, and file paths below were read from the code on 2026-12-14. Where a fact depends on code, the source path is named so it can be re-checked.

## 1. Background

Three pieces are involved.

- **Outpost Gateway.** A Raspberry Pi appliance. It collects CSV files from Hublink devices over Bluetooth and writes them into `data/` on a USB drive. It runs a Flask web UI and JSON API on the local network. It works fully offline. Its product authority is `Hublink-Gateway-Outpost/SPEC.md`.
- **Cloud publication.** An optional, outbound-only Gateway feature (`outpost/cloud/`). It copies files to Google Drive, Dropbox, or GitHub. SPEC §3.8 says the provider, publication format, and remote viewer are still open, and that the default product makes no cloud connection. The adopted publication rule: default interval 60 minutes, a write only when the bytes differ from the remote copy, so `published_at` marks the last content change, not a heartbeat. There is no publication loop yet.
- **Outpost Hub.** A static site (`Outpost-Hub/`) that reads one published `dashboard.json` anonymously from Drive, Dropbox, or GitHub. It never calls the Gateway. Hub code that parses the publication is `js/publication.js`; its renderer is `js/view.js`.

The exposure rule that governs everything below: **anyone who has the dashboard link can read everything in `dashboard.json`**, and for a public GitHub repository, anyone who finds the repository can read it, including its history. GitHub history is retained after a file changes.

## 2. What schema 1 is today

Schema 1 is not a snapshot of the Gateway. `outpost/cloud/dashboard_publish.py` calls `dashboard.serialize(dashboard.load_fixture())`. The Gateway publishes the hand-written fixture in `Hublink-Gateway-Outpost/fixtures/cloud/dashboard.json`, which is identical to `Outpost-Hub/fixtures/cloud/dashboard.json`. `outpost/cloud/dashboard.py` checks `schema == 1`, `kind == "anonymous-dashboard"`, keeps an allowlist of top-level keys, trims nested fields, and enforces a 1,000,000-byte limit. Hub's `parseDashboard` applies the same schema and kind check.

### 2.1 The schema 1 document

```json
{
  "schema": 1,
  "kind": "anonymous-dashboard",
  "workspace": "synthetic",
  "generation": "cloud-1",
  "published_at": "2026-12-14T14:00:00Z",
  "service": "drive",
  "gateway_id": "gw-sample-1",
  "status": { "gateway_name": "Sample Gateway", "collection": "idle", "drive": "present", "last_file": "BEAM001/reading.csv" },
  "devices": [ { "id": "BEAM001", "battery": 86 } ],
  "experiments": { "experiments": [ { "id": "sample-bench", "name": "Bench", "status": "active", "devices": ["BEAM001", "BEAM002"] } ] },
  "series": [ { "experiment": "Bench", "device": "BEAM001", "x": ["2026-12-14T13:00:00Z"], "y": [21.4] } ],
  "files": { "files": [ { "path": "BEAM001/reading.csv", "bytes": 1280 } ] }
}
```

### 2.2 Where each schema 1 idea lives on the Gateway

| Schema 1 | What the Gateway actually has |
| --- | --- |
| `status.collection: "idle"` | `/api/status` returns `collection` as an object (see §3.1) |
| `status.drive: "present"` | `/api/status` `media_available`, `media_mounted`, and `disk` |
| `status.last_file` | No API exposes it. It would come from the `landings` table or the newest `/api/files?sort=latest` record |
| `devices[].{id, battery}` | `/api/dashboard` `nodes[]` (see §3.2) |
| `experiments.experiments[].{id, name, status, devices}` | `/api/experiments` rows from `experiments.json`, with derived `status` (see §3.3) |
| `series[].{experiment (name), device, x, y}` | `/api/experiments/<id>/series`: per device and per column, buckets of `{x, mean, min, max, n}` (see §3.4) |
| `files.files[].{path, bytes}` | `/api/files` records use `size`, not `bytes`, and add `name`, `device`, `mtime`, `mtime_iso`, `kind` (see §3.5) |
| `workspace`, `gateway_id`, `generation` | No Gateway source |

## 3. Existing Gateway data contracts

These are the responses a snapshot would copy from. All are read-only `GET` routes. Times from SQLite and status are epoch seconds unless noted.

### 3.1 Status

`GET /api/status` (`outpost/api/status_routes.py`, built by `outpost/status.py` `snapshot()`):

```
{"status": "ok", "environment", "media_available", "media_mounted",
 "paths": {media, data, config_file, local, scans, database},
 "disk": {total, used, free, percent_used, mounted} | null,
 "collection": {...}, "timezone": {name, source}, "clock_sync": {state, source},
 "version": {app, image}, "time", "time_iso"}
```

- `percent_used` is a 0..1 fraction. `disk` is `null` when the drive is missing (`outpost/files/storage.py`).
- `collection` (`outpost/ble/loop.py`) has `enabled, phase, state (ok|idle|warn|error), label, detail, last_scan, last_connection, last_error, iterations, updated_at`.
  - `last_scan`: `{at, devices_seen, matching}`.
  - `last_connection`: `{at, address, name, upload_path, device_id, battery_level, files_listed, files_requested, files_received, complete}`. `address` is a Bluetooth MAC address.
  - `last_error`: `{message, time}` or `null`.
- `paths` contains absolute filesystem paths and should not be published.

### 3.2 Devices and history

`GET /api/dashboard?hours=&days=` (`outpost/api/dashboard_routes.py`, built by `outpost/db/history.py`):

```
{"updated_at", "error",
 "summary":  {hours, nodes_connected, files_collected, transfers, bytes_received, experiments_refreshed},
 "previous": {hours, nodes_connected, files_collected, transfers, bytes_received},
 "uploads":  {days, total, bytes, series: [{date, count, bytes}]},
 "nodes":    [{device, mac, device_id, battery_level, last_connected, battery_history: [{t, level}]}]}
```

- A device is identified by its upload folder under `data/` (`device`, the same value as `connections.upload_path`). Folders can be nested, for example `BEAM3/999`. `device_id` is the latest id the device reported and is used as its display label.
- `nodes()` keeps the latest connection per device, newest first, at most 100 devices.
- `battery_level` is the last reported integer. Connections with no reading keep `null`.
- `battery_history` is the last reading in each local hour for 7 days (`BATTERY_DAYS`).
- `summary` totals cover all devices together over the `hours` window. There are no per-device totals.

History lives in SQLite at `{LOCAL_STORAGE_PATH}/outpost.db`, on the Pi's own storage, not on the USB drive (SPEC §3.2). Two tables matter here (`outpost/db/core.py`):

```
landings     (id, path, device, size, landed_at)    one row each time collection wrote a file into data/
connections  (id, address, name, upload_path, device_id, battery_level, alert,
              files_listed, files_requested, files_received, complete, connected_at)   one row per device session
```

Both tables are pruned after 90 days (`HISTORY_DAYS` in `outpost/db/history.py`). A re-downloaded file adds another `landings` row, so counting rows counts writes, not distinct files. Existing code already queries these tables, but not grouped per device for publishing: `history.summary()` counts and sums `landings` across the whole gateway, and the Data page looks up recent `landed_at` values per path.

### 3.3 Experiments and plot types

`GET /api/experiments` returns `{"experiments": [...with status], "invalid": [...], "parse_error", "exists", "media_available", "known_devices": [{device, label, on_drive, last_seen}]}`.

Experiments live in `experiments.json` on the USB drive (SPEC §3.5). Stored fields and rules (`outpost/experiments/validation.py`):

| Field | Rule |
| --- | --- |
| `id` | 12 lowercase hex characters, unique |
| `name` | 1–64 characters, unique ignoring case |
| `experimenter` | Up to 8 names |
| `notes` | Up to 500 characters |
| `start`, `expiry` | `null` or ISO 8601 with a UTC offset |
| `devices` | Upload folders, at most 200 |
| `devices_excluded`, `auto_add`, `archived`, `rev`, `created_at`, `updated_at` | Housekeeping fields |
| `plot_type` | Id of one entry in `hublink.json` `plot_types` |

Status is derived, never stored: `archived`, `upcoming`, `ended`, or `active`. Unknown keys are preserved in the file. No field marks an experiment as public or remotely visible.

Plot layout is not part of the experiment. It comes from the referenced plot type in `hublink.json` (SPEC §3.3 and §5.4; `outpost/settings/validation.py`):

```
{"id", "name",
 "columns": [{"id", "key", "type": float|int|string|datetime}],
 "plots":   [{"id", "title", "width": full|half, "kind": time|hist, "bin": off|1|4|12|24,
              "series": [{"column_id", "draw": line|bar|hist, "axis": left|right}]}]}
```

- `plot_layout()` resolves this to `[{id, title, width, kind, bin, series: [{key, type, plot, axis}]}]`.
- The single `datetime` column is the X axis.
- **No column or plot has a unit field.**
- There is **no experiment ZIP or package export** anywhere in the Gateway.
- `known_devices[].last_seen` is the later of the newest file's modification time and the last connection.

### 3.4 Series

`GET /api/experiments/<id>/series?points=` (`outpost/api/experiments_routes.py`) builds the experiment page's plots. `points` is clamped to 50..1500, default 700. The response is cached in memory. Core shape from `outpost.summaries.series()` (`outpost/summaries/store.py`):

```
{"drive_id", "start", "end", "max_points", "step",
 "devices": {device: {
   "datetime": {column: {"x": [epoch], "mean": [...], "min": [...], "max": [...], "n": [...]}},
   "index": {"step", "files": [...], "columns": {column: points}}}},
 "histograms": {device: {column: [{"value", "n"}]}},
 "binned": {"1"|"4"|"12"|"24": {"step", "devices"}}   // only when a time plot sets an hour bin
}
```

The route adds `"plots"` (the `plot_layout()` output), `"experiment"` (with status), and `"labels": {device: label}`.

- Data comes from precomputed bins (60-second, or hourly for long windows), never raw CSVs. Each point already carries mean, min, max, and count.
- Each device and each column is separate, so temperature and humidity from the same device are distinct series.
- A column with no data for a device is omitted.
- `binned` repeats the device data at wider buckets, so it multiplies the size.
- Files without a datetime column use row-index series, where `x` counts 100-row buckets, not time.

### 3.5 Files

`GET /api/files?device=&sort=latest|device&group=0|1&limit=&offset=` (`outpost/api/files_routes.py`, `outpost/files/index.py`) walks `data/` on disk:

```
{"media_available", "sort", "group", "device", "devices", "total", "limit", "offset",
 "files":  [{path, name, device, size, mtime, mtime_iso, kind: csv|json|other}],   // group=0
 "groups": [{device, count, total_size, latest_mtime, files: [...]}]}             // group=1
```

`limit` defaults to 1000 and is capped at 10000. `path` is relative to `data/`.

### 3.6 Gateway identity

- `gateway_name` is a setting in `hublink.json`, up to 64 characters. Its default is `"Outpost-"` plus 6 hex digits derived from the host MAC (`outpost/settings/validation.py`).
- `hublink.json` and `experiments.json` live on the USB drive, so the name and experiments move with the drive.
- The only UUID is the drive id in `.hublink-drive-id` at the drive root (`outpost/files/drive.py`). It keys the summary tables. A swapped drive gets a new id.
- Credentials and `access.json` live on local storage, never on the drive (SPEC §3.7, §3.8).
- There is no persistent gateway identifier.

### 3.7 Access on the local network

The local UI has no user accounts. An optional password and a view/manage matrix (`access.json`) can limit LAN viewing or changes. The publication goes outside that boundary. Anyone with the link sees the published subset even when LAN viewing needs a password.

## 4. Direction

`dashboard.json` becomes a portable snapshot of existing Gateway API responses inside a small publication envelope. The Hub would then render the same shapes the Gateway pages already use, so local and remote views stay aligned and no second format needs maintaining. A field that no API returns today needs new Gateway code first; the publisher should not compute it on its own.

```json
{
  "schema": 2,
  "kind": "outpost-dashboard",
  "generation": "…",
  "published_at": "2026-12-14T14:00:00Z",
  "service": "drive | dropbox | github",
  "gateway": { "id": null, "name": "Outpost-A1B2C3" },
  "status": { "…": "subset of /api/status" },
  "dashboard": { "…": "subset of /api/dashboard" },
  "experiments": [ { "…": "/api/experiments rows, remotely visible only" } ],
  "plot_types": [ { "…": "hublink.json plot_types referenced by those experiments" } ],
  "series": { "<experiment id>": { "…": "/api/experiments/<id>/series, bounded" } },
  "files": { "…": "counts per device and recent records only" }
}
```

## 5. Proposed sections

**Envelope.** Keep `schema`, `generation`, `published_at`, and `service`. Rename `kind` to `outpost-dashboard`, because anonymous access is a sharing method, not a data type. Drop `workspace`, which has no defined purpose. A new `generation` should change whenever the content changes, so the Hub can tell one publication from another.

**Gateway identity.** `gateway.name` comes from `hublink.json` `gateway_name`. Schema 2 reserves `gateway.id` as nullable. Decision 1 covers where an id would come from.

**Status.** Publish a subset of `/api/status`:
- `collection`: `state`, `label`, `detail`, `updated_at`, `last_scan.at`, `last_connection.at`
- `media_available`, `media_mounted`
- `disk.percent_used`
- `version.app`

Leave out `paths`, the database location, `last_error.message` unless it is reviewed, and `last_connection.address`, `name`, and `upload_path`. `label` and `detail` are text written by the Gateway; they should be checked once so that no path or address appears in them.

**Devices.** Publish `nodes[]` from `/api/dashboard` as `device`, `device_id`, `battery_level` (nullable), `last_connected`, and optionally a downsampled `battery_history`. Omit `mac`. `nodes()` caps this at 100 devices. Decision 5 covers per-device transfer totals, which no API returns. `last_connected` compared with `published_at` already lets the viewer tell a device that stopped reporting from a publication that stopped updating.

**Experiments.** Publish rows in the stored `experiments.json` format with derived `status`: `id`, `name`, `start`, `expiry`, `devices`, `plot_type`, `status`. `notes`, `experimenter`, `devices_excluded`, `auto_add`, `rev`, and unknown keys stay out unless reviewed. Decision 2 covers which experiments are published. Published experiments name their devices, so the device list should be consistent with what is published.

**Plot types.** Publish the `plot_types` entries referenced by published experiments, in their stored form, so the Hub draws the same titles, layout, and axes as the Gateway. Units would come from here once they exist (decision 4).

**Series.** Publish the `/api/experiments/<id>/series` response for each published experiment, keyed by experiment `id`, at a fixed point count (decision 3). It already separates device and column and already provides downsampled mean, min, max, and count. Row-index series and histograms are included only if the Hub chooses to draw them.

**Files.** Publish aggregates and a short recent list instead of the full inventory: per-device `count`, `total_size`, and `latest_mtime` from `group=1`, with the inner `files` lists removed, plus the newest N records from `sort=latest` (`path`, `device`, `size`, `mtime_iso`, `kind`). The newest record also supplies "last file". Counts describe only devices that have files on the drive now.

**Never published.** Raw CSV bytes, file contents, absolute paths, tokens, credentials, MAC addresses, the access password hash, and settings outside `plot_types`.

## 6. Size and exposure

The size bound matters most for GitHub, where every changed publication becomes a new commit.

A rough estimate for series: each bucket stores five numbers (`x`, mean, min, max, n), about 40 to 60 bytes as JSON. At 200 points, one column on one device is roughly 8 to 12 KB. An experiment with 10 devices and 4 plotted columns is then about 0.3 to 0.5 MB. Several such experiments, plus `binned` repeats, can pass the current 1 MB limit. The real figure should be measured on a Gateway with real data before a cap is chosen.

The publisher should:
- enforce a total size cap, and on overflow drop or thin series before dropping status;
- cap series points and recent files;
- leave out `binned` unless the Hub draws hour bins;
- publish only experiments chosen for remote viewing (decision 2).

Device folder names, file paths, experiment names, and `device_id` labels are chosen by the operator and may be sensitive. Publishing them makes them public to link holders.

The unchanged-content skip already in place keeps provider history quiet between real changes.

## 7. Compatibility and rollout

- Hub's `parseDashboard` rejects any document that is not `schema: 1` with `kind: "anonymous-dashboard"`. A schema 2 rollout needs Hub to accept schema 2 (and, during transition, schema 1) before the Gateway publishes it.
- The Gateway allowlist, the Gateway and Hub fixtures, Hub tests, and the connector tests that expect schema 1 fields must change together.
- A schema 2 publisher must read live Gateway data. It must also handle a missing USB drive, an unreadable `experiments.json`, and an unreadable history database without failing the whole publication, for example by publishing status with the other sections marked unavailable.
- Connector reliability tests can keep using schema 1 until schema 2 is decided.

## 8. Open decisions

### 1. Where a persistent gateway ID lives

**Question.** Should each Gateway have an identifier that survives renames and drive swaps, and where is it stored?

**Why it matters.** Hub is designed to eventually show several gateways together, and remembered links are keyed today only by the provider link. A name can change, and the current default name comes from the MAC. Both the name and the drive id travel with the USB drive, so after a drive swap Hub could not tell that the same Pi is publishing. Two gateways could also share a name.

**Facts.** See §3.6. The only existing UUID belongs to the drive. Credentials and the access file already live on local storage, so the Gateway has a place for state that does not move with the drive.

**Options.**
- **No id yet.** Publish `gateway.id: null`. Hub keeps keying gateways by link. Lowest cost; multi-gateway grouping waits.
- **Local storage.** Create a random UUID once in `{LOCAL_STORAGE_PATH}`, next to credentials. It follows the Pi, not the drive. Replacing the Pi creates a new id. Reinstalling or wiping local storage would also create a new id unless the file is preserved.
- **Drive.** Reuse the drive UUID. No new file, but it changes with every drive swap and follows the drive to another Pi.
- **Settings on the drive.** Add a new `hublink.json` key. It is visible and editable on the Gateway page, but it moves with the drive and the settings file is not a good home for identity.

**To settle.** Whether an id is needed before schema 2, whether it is published as-is or as a non-reversible form, and what happens on Pi replacement.

### 2. Which experiments are published

**Question.** Are all non-archived experiments published, or does the operator pick?

**Why it matters.** Publishing an experiment reveals its name, time window, device folders, plot layout, and series data to anyone with the link. A lab may run experiments that should stay local even when other experiments are shared.

**Facts.** See §3.3. There is no visibility field. Archived, upcoming, ended, and active are derived from existing fields. `experiments.json` keeps unknown keys through writes, so a new key could be stored without a format break, but the experiment form and validation would need to handle it.

**Options.**
- **All non-archived experiments.** Simple, nothing new on the Gateway. The operator must archive anything that should stay private, which mixes "finished" with "private".
- **Active and upcoming only.** Ended experiments stop being published. Past data disappears from the remote view when an experiment ends.
- **A new opt-in flag, such as `remote`.** Nothing is published until the operator marks it. Safest default. Needs a Gateway field, validation, form control, and an event.
- **A new opt-out flag.** Everything is published unless marked private. Easy for current users; easy to forget.

**To settle.** The default for existing experiments, whether ended experiments remain published, and whether device and file sections are limited to published experiments' devices.

### 3. Series point budget and total size cap

**Question.** How many points per series, how many series, and what total byte cap?

**Why it matters.** Size grows with experiments × devices × columns × points, and GitHub keeps every changed version. Too few points hide short events; too many make publication slow to read on a phone and large in provider history.

**Facts.** See §3.4 and §6. The Gateway already bounds series to 1500 points through its API, and computes mean, min, max, and count per bucket, so min and max preserve spikes when points are fewer. The current schema 1 cap is 1,000,000 bytes. The publication interval is 60 minutes, with a write only on change.

**Options.**
- **Points per series.** A fixed count for publishing (for example 100, 200, or 300) passed to the same `series()` query. Lower counts give coarser plots; min and max bands keep extremes visible.
- **Series selection.** All plotted columns for every published experiment, or a per-experiment limit on devices or columns.
- **`binned`.** Omit it and let the Hub regroup the published points, or include it for exact Gateway parity at a higher cost.
- **Overflow rule.** Drop the oldest experiments' series first, thin points further, or refuse to publish and keep the previous file.

**To settle.** Measure a realistic publication size on a Gateway with real data, then pick the point count, the cap, and the overflow rule.

### 4. Whether units are added to plot type columns

**Question.** Should the Gateway add a unit to each numeric column, so both the local and remote plots can label axes?

**Why it matters.** Without units, a remote viewer sees `21.4` and the column key `temperature` but cannot show `°C`. Adding units to the publication alone would create a second place to maintain them; the direction in §4 is to reuse Gateway definitions.

**Facts.** See §3.3. Plot type columns have `id`, `key`, and `type` only. Plot titles are free text and can already include a unit by convention, but software cannot read it. Adding a column field is a Gateway settings change (validation, the plot type form, SPEC §5.4).

**Options.**
- **No units.** Hub shows column keys and titles as today.
- **Optional `unit` string per column.** Free text, length-limited. Simple and flexible; no checks on spelling.
- **Optional unit from a short list.** More consistent labeling, but the list needs maintenance and may miss domain units.

**To settle.** Whether units belong in schema 2 at all, and if so, that the Gateway change lands before the publisher relies on it.

### 5. Whether per-device transfer totals are worth adding to the Gateway

**Question.** Should the Gateway compute, per device, how many files and bytes it has delivered and when it last delivered a file, so `dashboard.json` can publish them?

**What "a Gateway query" means.** Hub never calls the Gateway. The publisher runs on the Gateway and can only publish what Gateway code makes available. `files_received`, `bytes_received`, and `last_transfer_at` per device are not returned by any API today. Producing them means adding a query to Gateway code, for example:

```sql
SELECT device, COUNT(*) AS writes, SUM(size) AS bytes, MAX(landed_at) AS last_transfer_at
FROM landings
GROUP BY device
```

Either an existing route such as `/api/dashboard` gains these fields, or the publisher calls a new internal function. Both are Gateway changes. The snapshot rule in §4 says the publisher should copy existing responses rather than invent new computations.

**Why it matters.** A remote user cannot see the Gateway's local pages. Per-device totals answer "is this device still delivering data, and how much?" without reading every file. They also separate "the device connected but sent nothing" from "the device delivered files".

**Facts.**
- `landings` records each write with device, size, and time (§3.2). `connections` records `files_received` per session but no byte count.
- Rows older than 90 days are deleted, so totals would mean "in the last 90 days", not lifetime.
- A re-downloaded file adds another row, so `COUNT(*)` counts writes.
- `/api/files?group=1` already gives each device's current file count, total size, and latest modification time on the drive. Those describe what is stored now. They are not transfer history, and files removed by the storage policy or by hand disappear from them.
- `last_connected` from `nodes[]` already says when a device last completed a session, which covers part of the same need.

**Options.**
- **Publish nothing new.** Use `last_connected`, `battery_level`, and the per-device file counts and latest modification time from the file section. No Gateway change. Less precise for transfer history.
- **Add per-device fields from `landings`.** `files_written` (clearer than `files_received`, since it counts rows), `bytes_written`, and `last_transfer_at`, each labeled with the 90-day window. Needs a Gateway change and tests.
- **Add session-level detail instead.** For example, files received in the last session from `connections`. Cheaper, but still a Gateway change and it says nothing about bytes.

**To settle.** Whether the remote monitoring value justifies the Gateway change, which source is authoritative, the time window to label, and field names that describe what is counted.

## 9. Summary of decisions

| # | Decision | Blocks schema 2? |
| --- | --- | --- |
| 1 | Persistent gateway ID location | No. `gateway.id` can be `null` |
| 2 | Which experiments are published | Yes, it changes what leaves the Gateway |
| 3 | Series point budget, size cap, overflow rule | Yes, it sets the publisher's limits |
| 4 | Units on plot type columns | No. Units can be added later |
| 5 | Per-device transfer totals | No. Schema 2 can start without them |

The Gateway repository is not changed by this proposal.
