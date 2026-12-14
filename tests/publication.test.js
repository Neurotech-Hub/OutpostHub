"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const helpers = require("./helpers");

test("V06 shared fixture parses to monitoring fields", function () {
  const pub = helpers.publicationContext().OutpostHubPublication;
  const parsed = pub.parseDashboard(helpers.fixture());
  assert.equal(parsed.available, true);
  assert.equal(parsed.generation, "cloud-1");
  assert.equal(parsed.gateway_name, "Sample Gateway");
  assert.equal(parsed.experiments[0].name, "Bench");
  assert.equal(parsed.batteries[0].id, "BEAM001");
  assert.equal(parsed.batteries[0].battery, 86);
  assert.equal(parsed.series[0].points, 3);
  assert.equal(parsed.series[0].last, 21.5);
});

test("V07 rejects HTML, invalid JSON shapes, and unsupported schema", function () {
  const pub = helpers.publicationContext().OutpostHubPublication;
  assert.equal(pub.parseDashboard(null).available, false);
  assert.equal(pub.parseDashboard({ schema: 2, kind: "anonymous-dashboard" }).available, false);
  assert.equal(pub.parseDashboard({ schema: 1, kind: "anonymous-dashboard" }).available, false);
  const dirty = helpers.fixture();
  dirty.experiments = { experiments: [{ name: "<script>alert(1)</script>", status: "active", devices: ["BEAM001"] }] };
  const parsed = pub.parseDashboard(dirty);
  assert.equal(parsed.experiments[0].name, "<script>alert(1)</script>");
});

test("V13 parser keeps remote strings as text values", function () {
  const pub = helpers.publicationContext().OutpostHubPublication;
  const dirty = helpers.fixture();
  dirty.status.gateway_name = "<img src=x onerror=alert(1)>";
  dirty.files.files[0].path = "javascript:alert(1)";
  const parsed = pub.parseDashboard(dirty);
  assert.equal(parsed.gateway_name, "<img src=x onerror=alert(1)>");
  assert.equal(parsed.files[0].path, "javascript:alert(1)");
});
