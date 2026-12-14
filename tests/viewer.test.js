"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const helpers = require("./helpers");

test("V01 default page still uses the authenticated sample path", function () {
  const app = fs.readFileSync(path.join(helpers.ROOT, "js/app.js"), "utf8");
  const html = fs.readFileSync(path.join(helpers.ROOT, "index.html"), "utf8");
  assert.match(app, /loadSample/);
  assert.match(html, /Connect Google Drive/);
  assert.equal(helpers.anonymousContext("", async function () { throw new Error("no fetch"); }).OutpostHubAnonymous.isRequested(), false);
});

test("V16 layout keeps a viewport meta tag and publication lists", function () {
  const html = fs.readFileSync(path.join(helpers.ROOT, "index.html"), "utf8");
  assert.match(html, /name="viewport"/);
  assert.match(html, /data-experiments/);
  assert.match(html, /data-batteries/);
});

test("pending Hub cases stay explicit", function (t) {
  t.skip("V04 live Dropbox CORS and sharing remain a browser go/no-go");
});
