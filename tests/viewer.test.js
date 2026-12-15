"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const helpers = require("./helpers");

test("V01 default page opens a pasted dashboard link without Connect", function () {
  const app = fs.readFileSync(path.join(helpers.ROOT, "js/app.js"), "utf8");
  const html = fs.readFileSync(path.join(helpers.ROOT, "index.html"), "utf8");
  assert.match(html, /Open a gateway/);
  assert.match(html, /data-open-form/);
  assert.match(html, /data-remembered/);
  assert.doesNotMatch(html, /Connect Google Drive/);
  assert.match(app, /OutpostHubOpen\.start/);
  assert.equal(helpers.anonymousContext("", async function () { throw new Error("no fetch"); }).OutpostHubAnonymous.isRequested(), false);
});

test("V16 layout keeps a viewport meta tag and publication lists", function () {
  const html = fs.readFileSync(path.join(helpers.ROOT, "index.html"), "utf8");
  assert.match(html, /name="viewport"/);
  assert.match(html, /data-experiments/);
  assert.match(html, /data-devices/);
  assert.match(html, /data-experiment-cards/);
  assert.match(html, /data-experiment-plot/);
  assert.match(html, /data-nav="home"/);
  assert.match(html, /data-files/);
  assert.doesNotMatch(html, /<script[^>]+cdn\.plot\.ly/, "Plotly loads only when an experiment plot is drawn");
});

test("pending Hub cases stay explicit", function (t) {
  t.skip("V04 live Dropbox CORS and sharing remain a browser go/no-go");
});
