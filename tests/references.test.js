"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const vm = require("vm");

function context() {
  const ctx = { window: {}, URL, URLSearchParams };
  ctx.window = ctx;
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, "..", "js/references.js"), "utf8"), ctx);
  return ctx.OutpostHubReferences;
}

test("V02 routes Drive, Dropbox, and GitHub references", function () {
  const refs = context();
  const drive = refs.parse("?provider=drive&id=file-123&resourcekey=rk-1");
  assert.equal(drive.ok, true);
  assert.equal(drive.provider, "drive");
  assert.equal(drive.id, "file-123");
  const dropbox = refs.parse("?provider=dropbox&link=" + encodeURIComponent("https://www.dropbox.com/s/abc/dashboard.json"));
  assert.equal(dropbox.ok, true);
  const github = refs.parse("?provider=github&owner=mattgaidica&repo=outpost-monitor-test&branch=main&path=dashboard.json");
  assert.equal(github.ok, true);
  assert.equal(github.rawUrl, "https://raw.githubusercontent.com/mattgaidica/outpost-monitor-test/main/dashboard.json");
});

test("V02 rejects malformed and arbitrary references", function () {
  const refs = context();
  assert.equal(refs.parse("?provider=drive").ok, false);
  assert.equal(refs.parse("?provider=dropbox&link=" + encodeURIComponent("https://evil.example/dashboard.json")).ok, false);
  assert.equal(refs.parse("?provider=dropbox&link=" + encodeURIComponent("http://www.dropbox.com/s/abc/dashboard.json")).ok, false);
  assert.equal(refs.parse("?provider=github&owner=../etc&repo=x&branch=main").ok, false);
  assert.equal(refs.parse("?provider=box&id=1").ok, false);
});

test("V04 Dropbox download URL stays on the approved host", function () {
  const refs = context();
  const url = refs.dropboxDownloadUrl("https://www.dropbox.com/s/abc/dashboard.json?dl=0&rlkey=abc");
  assert.match(url, /^https:\/\/dl\.dropboxusercontent\.com\//);
  assert.match(url, /rlkey=abc/);
  assert.equal(url.includes("dl="), false);
  assert.equal(url.includes("token"), false);
});

test("V05 GitHub raw URL has no token", function () {
  const refs = context();
  const parsed = refs.parse("?provider=github&owner=mattgaidica&repo=outpost-monitor-test&branch=main");
  assert.equal(parsed.rawUrl.includes("token"), false);
  assert.equal(parsed.path, "dashboard.json");
});
