# dashboard.json, schema 2

The one file an Outpost Gateway publishes and Outpost Hub reads. The Gateway writes it to `Outpost/<folder>/dashboard.json` on Google Drive, Dropbox, or GitHub. The Gateway code is `outpost/cloud/snapshot.py` (content) and `outpost/cloud/dashboard.py` (field allowlist, encoding, limit). The Hub reader is [`js/publication.js`](../js/publication.js). [`fixtures/dashboard.json`](../fixtures/dashboard.json) is a real example built by the Gateway's own code.

## Rules

- Compact UTF-8 JSON, at most 1,000,000 bytes. The Gateway refuses a larger file and leaves the previous one in place.
- Only fields listed here are written. A field added to a Gateway response does not appear in the file until it is added to `dashboard.py`.
- Only experiments whose status is active are published. `devices`, `files`, and `series` are limited to the devices those experiments list.
- Times are epoch seconds unless the field name says ISO. The Hub shows them in the viewer's time zone.
- A section the Gateway could not read is `null` and its name is in `unavailable`. The Hub shows the rest with a notice.
- The Hub refuses a file whose `schema` is not `2`, whose `kind` is not `outpost-dashboard`, or that has no `gateway.id`.

## Top level

| Field | Type | Meaning |
| --- | --- | --- |
| `schema` | `2` | |
| `kind` | `"outpost-dashboard"` | |
| `generation` | string | First 12 hex characters of the content hash. Unchanged while the content is unchanged. |
| `published_at` | ISO 8601 UTC | When the content last changed, not when the file was last checked. |
| `checked_at` | ISO 8601 UTC | When the Gateway last wrote the file. It writes every hour, changed or not, so an old `checked_at` means the Gateway has stopped publishing. The Hub shows it as Updated. |
| `service` | `drive`, `dropbox`, `github` | |
| `gateway` | `{id, name}` | `id` is a random UUID kept on the Gateway in `cloud/gateway.json`. `name` is the current Gateway name. |
| `status` | object or null | Below. |
| `devices` | array or null | Below. |
| `experiments` | array or null | Below. |
| `plot_types` | array or null | The plot types those experiments use. |
| `series` | object or null | Keyed by experiment id. Below. |
| `files` | object or null | Below. |
| `unavailable` | array of strings | Names of sections that could not be read. |

The content hash covers everything except `generation`, `published_at`, `checked_at`, and `service`.

## status

```json
{
  "health": {"state": "ok", "label": "Healthy"},
  "disk": {"percent_used": 0.93},
  "version": {"app": "0.2.0"}
}
```

`health` is the App row of the Gateway's status card: `ok` Healthy, `warn` Degraded, or `error` Unhealthy. Collection and drive state are not published because they change faster than the file is written. `disk.percent_used` is a fraction from 0 to 1, or `disk` is null.

## devices

```json
{"device": "BEAM002", "device_id": "BD93", "battery_level": 55, "last_connected": 1797281280.0,
 "battery_history": [{"t": 1796698800.0, "level": 81}]}
```

`device` is the folder name on the USB drive. `device_id` is the label shown for it, or null. `battery_history` keeps the last reading in each 4-hour block.

## experiments

```json
{"id": "6a64d4c2d85e", "name": "Wheel pilot", "experimenter": ["Matt G", "Alice"],
 "start": 1796493600.0, "expiry": null, "devices": ["BEAM002"], "plot_type": "666b7620d1a6", "status": "active"}
```

`experimenter` is the experiment's list of names, possibly empty. The Hub matches a name ignoring case and keeps the first spelling. Notes are not published. `start` null means all data. `expiry` null means no expiry. A start or expiry stored without an offset is read as Gateway local time before it is converted.

## plot_types

The Gateway's plot type as stored: `{id, name, columns: [{id, key, type}], plots: [...]}`. The Hub uses `id` and `name`. The resolved plots it draws are in `series`.

## series

```json
{
  "6a64d4c2d85e": {
    "plots": [{"id": "p1", "title": "", "width": "full", "kind": "time", "bin": "4",
               "series": [{"key": "batt_v", "type": "float", "plot": "line", "axis": "left"},
                          {"key": "temp_c", "type": "float", "plot": "line", "axis": "right"}]}],
    "labels": {"BEAM002": "BEAM002"},
    "step": 3060,
    "devices": {"BEAM002": {"batt_v": {"x": [1796493600], "mean": [3.91109], "min": [3.91], "max": [3.912], "n": [11]}}}
  }
}
```

- `plots` holds only time plots. Histogram plots and string columns stay on the Gateway. A time plot's `bin` is published, but the Hub draws the series as lines and does not re-bin.
- `labels` maps each device to its display label.
- `step` is the bucket width in seconds. The window is the experiment's start to expiry, or all data, in at most 200 buckets.
- `devices[device][key]` holds parallel arrays. `x` is the bucket start. Values are rounded to 6 significant digits. A device with no data is absent.

## files

```json
{
  "devices": [{"device": "BEAM002", "count": 10, "total_size": 109200, "latest_mtime": 1797114952.68}],
  "recent": [{"path": "BEAM002/2026-12-05.csv", "device": "BEAM002", "size": 3915,
              "mtime_iso": "2026-12-12T22:35:52.685058Z", "kind": "csv"}]
}
```

`recent` is the 20 newest files. File contents are never published.

## Size

Measured on the development Gateway on 2026-12-14:

| Case | Bytes |
| --- | --- |
| This fixture: 2 experiments, 5 devices | 77,492 |
| 2 experiments, 18 devices, 36 plotted columns | 265,801 (series 236,554) |
| Largest experiment's series doubled to 34 devices | 488,245 |
| Quadrupled to 68 devices | 933,173 |

Each device with two plotted columns adds about 13 KB, so the limit is reached near 145 device columns across all active experiments.

## Changing the schema

Change `dashboard.py`, `snapshot.py`, and their tests on the Gateway, then `js/publication.js` and its tests here, then run `scripts/make-fixture.sh` and update this document. A breaking change raises `schema`. There is no reader for older schemas.
