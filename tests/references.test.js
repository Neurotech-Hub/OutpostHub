"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const helpers = require("./helpers");

function refs() {
  return helpers.context(["js/references.js"]).OutpostHubReferences;
}

test("Drive links carry a file id and an optional resource key", function () {
  const r = refs();
  const parsed = r.parse("?provider=drive&id=file-123&resourcekey=0-abc_D");
  assert.equal(parsed.ok, true);
  assert.equal(parsed.id, "file-123");
  assert.equal(parsed.resourceKey, "0-abc_D");
  assert.equal(r.canonical(parsed), "?provider=drive&id=file-123&resourcekey=0-abc_D");
  assert.equal(r.parse("?provider=drive&id=../x").ok, false);
  assert.equal(r.parse("?provider=drive&id=ok&resourcekey=bad/key").ok, false);
});

test("Dropbox links must be https Dropbox shared links", function () {
  const r = refs();
  const link = "https://www.dropbox.com/scl/fi/abc/dashboard.json?rlkey=k&dl=0";
  const parsed = r.parse("?provider=dropbox&link=" + encodeURIComponent(link));
  assert.equal(parsed.ok, true);
  assert.equal(r.dropboxDownloadUrl(parsed.link), "https://dl.dropboxusercontent.com/scl/fi/abc/dashboard.json?rlkey=k");
  assert.equal(r.parse("?provider=dropbox&link=" + encodeURIComponent("http://www.dropbox.com/x")).ok, false);
  assert.equal(r.parse("?provider=dropbox&link=" + encodeURIComponent("https://evil.example/x")).ok, false);
});

test("GitHub links name Outpost/<folder>/dashboard.json in one repository", function () {
  const r = refs();
  const parsed = r.parse("?provider=github&owner=lab&repo=outpost-data&branch=main&path=" + encodeURIComponent("Outpost/Bench Pi/dashboard.json"));
  assert.equal(parsed.ok, true);
  assert.equal(parsed.folder, "Bench Pi");
  assert.equal(parsed.rawUrl, "https://raw.githubusercontent.com/lab/outpost-data/main/Outpost/Bench%20Pi/dashboard.json");
  const bad = [
    "dashboard.json",
    "Outpost/../dashboard.json",
    "Outpost/./dashboard.json",
    "Outpost/a/b/dashboard.json",
    "Outpost/.hidden/dashboard.json",
    "Outpost/Bench Pi/other.json",
    "Other/Bench Pi/dashboard.json",
  ];
  bad.forEach(function (path) {
    assert.equal(r.parse("?provider=github&owner=lab&repo=r&branch=main&path=" + encodeURIComponent(path)).ok, false, path);
  });
  assert.equal(r.parse("?provider=github&owner=lab/x&repo=r&branch=main&path=Outpost/A/dashboard.json").ok, false);
});

test("no provider is not a request; an unknown provider is refused", function () {
  const r = refs();
  assert.equal(r.parse("").requested, false);
  const other = r.parse("?provider=box&id=1");
  assert.equal(other.requested, true);
  assert.equal(other.ok, false);
});
