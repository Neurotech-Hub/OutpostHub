"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const vm = require("vm");

function context() {
  const store = {};
  const ctx = {
    window: {},
    URL,
    URLSearchParams,
    location: { href: "http://127.0.0.1:4173/", search: "", assign: function () {} },
    localStorage: {
      getItem: function (key) {
        return Object.prototype.hasOwnProperty.call(store, key) ? store[key] : null;
      },
      setItem: function (key, value) {
        store[key] = String(value);
      },
    },
    document: {
      querySelector: function () {
        return null;
      },
      createElement: function () {
        return { appendChild: function () {}, addEventListener: function () {} };
      },
    },
  };
  ctx.window = ctx;
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, "..", "js/references.js"), "utf8"), ctx);
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, "..", "js/open.js"), "utf8"), ctx);
  return ctx;
}

test("open page accepts a Hub link and rejects an arbitrary URL", function () {
  const open = context().OutpostHubOpen;
  const github = open.canonical("?provider=github&owner=mattgaidica&repo=outpost-monitor-test&branch=main&path=dashboard.json");
  assert.equal(github.provider, "github");
  assert.equal(github.label, "mattgaidica/outpost-monitor-test");
  assert.equal(open.canonical("?provider=drive&id=file-123").href, "?provider=drive&id=file-123");
  assert.equal(open.openLink("https://evil.example/dashboard.json"), false);
});

test("remembered gateways stay local and drop a removed link", function () {
  const ctx = context();
  const open = ctx.OutpostHubOpen;
  open.remember("https://neurotech-hub.github.io/OutpostHub/?provider=drive&id=file-123");
  open.remember("?provider=github&owner=mattgaidica&repo=outpost-monitor-test&branch=main&path=dashboard.json");
  const rows = open.read();
  assert.equal(rows.length, 2);
  assert.equal(rows[0].provider, "github");
  open.forget(rows[0].href);
  assert.equal(open.read().length, 1);
  assert.equal(open.read()[0].provider, "drive");
});
