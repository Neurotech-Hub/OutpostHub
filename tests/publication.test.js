"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const helpers = require("./helpers");

function pub() {
  return helpers.context(["js/publication.js"]).OutpostHubPublication;
}

test("the fixture parses into gateway, status, experiments, devices, series, and files", function () {
  const parsed = pub().parse(helpers.fixture());
  assert.equal(parsed.available, true);
  assert.equal(parsed.gateway.name, "Bench Pi");
  assert.match(parsed.gateway.id, /^[0-9a-f-]{36}$/);
  assert.match(parsed.generation, /^[0-9a-f]{12}$/);
  assert.equal(parsed.checkedAt, "2026-12-14T21:20:00Z");
  assert.equal(parsed.publishedAt, "2026-12-14T19:20:00Z");
  assert.deepEqual({ ...parsed.status.health }, { state: "ok", label: "Healthy" });
  assert.equal(parsed.status.collection, undefined);
  assert.equal(Math.round(parsed.status.diskPercent), 93);
  assert.deepEqual(parsed.experiments.map((e) => e.name), ["Wheel pilot", "Colony scale-up"]);
  assert.equal(parsed.experiments[0].start, 1796493600);
  assert.equal(parsed.experiments[0].expiry, null);
  assert.equal(parsed.devices.length, 4);
  assert.equal(parsed.files.recent.length, 9);
  assert.equal(parsed.devices.some((row) => row.battery == null), false);
  assert.equal(parsed.files.recent[0].path.indexOf("/") > 0, true);
  const entry = parsed.series[parsed.experiments[1].id];
  assert.deepEqual(entry.plots.map((p) => p.columns.map((c) => c.key + ":" + c.axis)), [["batt_v:left", "temp_c:right"], ["batt_v:left"]]);
  const points = entry.devices.BEAM005.batt_v;
  assert.equal(points.x.length, points.mean.length);
  assert.ok(points.x.length > 0 && points.x.length <= 200);
  assert.deepEqual(parsed.unavailable, []);
});

test("experimenters come from each experiment and are counted per person", function () {
  const p = pub();
  const parsed = p.parse(helpers.fixture());
  assert.deepEqual(Array.from(parsed.experiments[0].experimenters), ["Matt G", "Alice", "Alex", "Bill M.", "Daniel"]);
  assert.deepEqual(Array.from(p.people(parsed), (person) => person.name + ":" + person.count),
    ["Alex:1", "Alice:2", "Bill M.:1", "Daniel:1", "Matt G:2"]);
  assert.deepEqual(Array.from(p.experimentsOf(parsed, "  alice "), (e) => e.name), ["Wheel pilot", "Colony scale-up"]);
  assert.deepEqual(Array.from(p.experimentsOf(parsed, "Nobody")), []);
  assert.deepEqual(Array.from(p.experimentsOf(parsed, "")), []);
});

test("experimenter names are cleaned and matched ignoring case", function () {
  const p = pub();
  const doc = { schema: 2, kind: "outpost-dashboard", gateway: { id: "g" }, experiments: [
    { id: "a", name: "One", experimenter: ["Ann", " ann ", "", "Bo"] },
    { id: "b", name: "Two", experimenter: "ANN" },
    { id: "c", name: "Three" },
  ] };
  const parsed = p.parse(doc);
  assert.deepEqual(Array.from(parsed.experiments, (e) => e.experimenters.join("|")), ["Ann|Bo", "ANN", ""]);
  assert.deepEqual(Array.from(p.people(parsed), (person) => person.name + ":" + person.count), ["Ann:2", "Bo:1"]);
});

test("only schema 2 outpost-dashboard files are read", function () {
  const p = pub();
  assert.equal(p.parse(null).available, false);
  assert.equal(p.parse({ schema: 1, kind: "anonymous-dashboard", gateway: { id: "g" } }).available, false);
  assert.equal(p.parse({ schema: 2, kind: "anonymous-dashboard", gateway: { id: "g" } }).available, false);
  assert.equal(p.parse({ schema: 2, kind: "outpost-dashboard" }).available, false, "a dashboard must name its Gateway");
  assert.equal(p.parse({ schema: 2, kind: "outpost-dashboard", gateway: { id: "g" } }).available, true);
});

test("a section the Gateway could not read stays null and is named", function () {
  const doc = helpers.fixture();
  doc.series = null;
  doc.files = null;
  doc.unavailable = ["series", "files"];
  const parsed = pub().parse(doc);
  assert.equal(parsed.available, true);
  assert.equal(parsed.series, null);
  assert.equal(parsed.files, null);
  assert.deepEqual(parsed.unavailable, ["series", "files"]);
  assert.equal(parsed.experiments.length, 2);
});

test("remote values are checked: text stays text, bad numbers drop, odd keys are safe", function () {
  const doc = helpers.fixture();
  doc.gateway.name = "<img src=x onerror=alert(1)>";
  doc.devices[0].battery_level = "55";
  doc.status.health.state = "on-fire";
  const id = doc.experiments[0].id;
  doc.series[id].labels = { __proto__: "x", BEAM002: "Wheel 2" };
  doc.series[id].devices.BEAM002.batt_v.x.push("later");
  doc.series[id].plots.push({ id: "h", kind: "hist", series: [{ key: "state" }] });
  const parsed = pub().parse(doc);
  assert.equal(parsed.gateway.name, "<img src=x onerror=alert(1)>");
  assert.equal(parsed.devices[0].battery, null);
  assert.equal(parsed.status.health.state, "idle");
  assert.equal(parsed.series[id].labels.BEAM002, "Wheel 2");
  assert.equal(parsed.series[id].plots.length, 2, "histograms are not drawn on the Hub");
  const pts = parsed.series[id].devices.BEAM002.batt_v;
  assert.equal(pts.x.length, pts.mean.length);
  assert.ok(pts.x.every((x) => typeof x === "number"));
});

test("labels come from the experiment, then the device id, then the folder", function () {
  const p = pub();
  const parsed = p.parse(helpers.fixture());
  const colony = parsed.experiments[1];
  assert.equal(p.labelOf(parsed, "BEAM005", colony.id), "A500");
  assert.equal(p.labelOf(parsed, "BEAM006", colony.id), "BEAM006");
  assert.equal(p.labelOf(parsed, "BEAM005", null), "A500");
  assert.equal(p.labelOf(parsed, "UNKNOWN", null), "UNKNOWN");
});
