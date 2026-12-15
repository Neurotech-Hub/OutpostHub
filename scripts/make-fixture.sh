#!/bin/sh
# Rebuild fixtures/dashboard.json from the Gateway's development data, through
# the Gateway's own snapshot, allowlist, and encoder. The large experiment is
# cut to four devices.
#
#   scripts/make-fixture.sh [path/to/Hublink-Gateway-Outpost]
set -eu

HUB="$(cd "$(dirname "$0")/.." && pwd)"
SRC="$(cd "${1:-$HUB/../Hublink-Gateway-Outpost}" && pwd)"

cd "$SRC"
ENVIRONMENT=dev LOCAL_STORAGE_PATH=./.dev MEDIA_STORAGE_PATH=./fixtures/dev-media PYTHONPATH=. \
  .venv/bin/python - "$HUB/fixtures/dashboard.json" <<'EOF'
import logging
import sys

from outpost.cloud import dashboard, snapshot

logging.disable(logging.WARNING)
doc = snapshot.build("3f6c2a8e-5b1d-4c7a-9e2f-8a1b0c4d6e7f", now=1797300000)
for experiment in doc["experiments"]:
    experiment["devices"] = experiment["devices"][:4]
    if experiment["name"] == "Wheel pilot":
        experiment["start"] = 1796493600.0
keep = {d for e in doc["experiments"] for d in e["devices"]}
doc["devices"] = [d for d in doc["devices"] if d["device"] in keep]
for entry in doc["series"].values():
    entry["devices"] = {k: v for k, v in entry["devices"].items() if k in keep}
    entry["labels"] = {k: v for k, v in entry["labels"].items() if k in keep}
doc["files"]["devices"] = [g for g in doc["files"]["devices"] if g["device"] in keep]
doc["files"]["recent"] = [f for f in doc["files"]["recent"] if f["device"] in keep]
doc["gateway"]["name"] = "Bench Pi"
doc["generation"] = dashboard.content_hash(doc)[:12]
doc["published_at"] = "2026-12-14T19:20:00Z"
doc["checked_at"] = "2026-12-14T21:20:00Z"
doc["service"] = "drive"
raw = dashboard.encode(doc)
with open(sys.argv[1], "wb") as fh:
    fh.write(raw)
print(f"Wrote {sys.argv[1]} ({len(raw):,} bytes)")
EOF
