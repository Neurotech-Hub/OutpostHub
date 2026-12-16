"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const helpers = require("./helpers");

function load() {
  const ctx = helpers.context(["js/publication.js", "js/plots.js"]);
  const parsed = ctx.OutpostHubPublication.parse(helpers.fixture());
  return { plots: ctx.OutpostHubPlots, parsed };
}

function names(traces) {
  return Array.from(traces.filter((t) => t.name), (t) => t.name);
}

test("each device is a mean line over a min to max band, dashed for the later column", function () {
  const { plots, parsed } = load();
  const colony = parsed.experiments[1];
  const entry = parsed.series[colony.id];
  const label = (device) => entry.labels[device] || device;
  const traces = plots.traces(entry, colony.devices, entry.plots[0].columns, {}, label);
  assert.equal(traces.length, colony.devices.length * 2 * 3, "band low, band high, and mean per device and column");
  assert.deepEqual(names(traces).slice(0, 2), ["A500 · batt_v", "A500 · temp_c"]);
  const mean = traces.filter((t) => t.name === "A500 · temp_c")[0];
  assert.equal(mean.line.dash, "dash");
  assert.equal(mean.yaxis, "y2");
  const band = traces[1];
  assert.equal(band.fill, "tonexty");
  assert.equal(band.hoverinfo, "skip");
});

test("a hidden device is left out of every chart", function () {
  const { plots, parsed } = load();
  const colony = parsed.experiments[1];
  const entry = parsed.series[colony.id];
  const traces = plots.traces(entry, colony.devices, entry.plots[1].columns, { BEAM005: true }, (d) => d);
  assert.equal(names(traces).indexOf("BEAM005"), -1);
  assert.equal(names(traces).length, colony.devices.length - 1);
});

test("the X range follows the experiment window where it has one", function () {
  const { plots, parsed } = load();
  const wheel = parsed.experiments[0];
  const entry = parsed.series[wheel.id];
  const range = plots.xRange(entry, wheel);
  assert.equal(range[0], wheel.start);
  assert.ok(range[1] > range[0]);
  const capped = plots.xRange(entry, Object.assign({}, wheel, { expiry: wheel.start + 3600 }));
  assert.equal(capped[1], wheel.start + 3600);
});

test("a plot with a right-axis column gets yaxis2", function () {
  const { plots, parsed } = load();
  const entry = parsed.series[parsed.experiments[1].id];
  const layout = plots.layout(entry.plots[0].columns, null, "x unified");
  assert.equal(layout.yaxis.title.text, "batt_v");
  assert.equal(layout.yaxis2.title.text, "temp_c");
  assert.equal(layout.yaxis2.side, "right");
  assert.equal(plots.layout(entry.plots[1].columns, null, "closest").yaxis2, undefined);
});

test("wall clock times are local date strings Plotly draws as is", function () {
  const { plots } = load();
  assert.match(plots.wallClock(1796493600), /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/);
});
