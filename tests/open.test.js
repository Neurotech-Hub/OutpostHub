"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const helpers = require("./helpers");

function open() {
  const ctx = helpers.context(["js/references.js", "js/open.js"]);
  ctx.assigned = [];
  ctx.location.assign = (href) => ctx.assigned.push(href);
  return ctx;
}

function publication(id, name) {
  return { gateway: { id: id, name: name } };
}

test("a pasted Hub link opens in canonical form; anything else is refused", function () {
  const ctx = open();
  const o = ctx.OutpostHubOpen;
  assert.equal(o.openLink("https://neurotech-hub.github.io/OutpostHub/?id=f1&provider=drive&utm=x"), true);
  assert.deepEqual(ctx.assigned, ["?provider=drive&id=f1"]);
  assert.equal(o.openLink("https://evil.example/dashboard.json"), false);
  assert.equal(o.openLink(""), false);
});

test("gateways are remembered by gateway.id, newest first, and a new link replaces the old one", function () {
  const o = open().OutpostHubOpen;
  o.remember(publication("g-1", "Bench Pi"), "?provider=drive&id=old", "drive", 1000);
  o.remember(publication("g-2", "Rack B"), "?provider=dropbox&link=" + encodeURIComponent("https://www.dropbox.com/s/x/dashboard.json"), "dropbox", 2000);
  o.remember(publication("g-1", "Bench Pi (renamed)"), "?provider=github&owner=lab&repo=r&branch=main&path=Outpost%2FBench%20Pi%2Fdashboard.json", "github", 3000);
  const rows = o.read();
  assert.deepEqual(Array.from(rows, (row) => row.id), ["g-1", "g-2"]);
  assert.equal(rows[0].name, "Bench Pi (renamed)");
  assert.equal(rows[0].provider, "github");
  assert.equal(rows[0].openedAt, 3);
  o.forget("g-1");
  assert.deepEqual(Array.from(o.read(), (row) => row.id), ["g-2"]);
});

test("a remembered gateway keeps the card figures from the read", function () {
  const o = open().OutpostHubOpen;
  o.remember({
    gateway: { id: "g-1", name: "Bench Pi" },
    experiments: [{}, {}],
    devices: [{}, {}, {}, {}, {}],
    checkedAt: "2026-12-15T10:00:00Z",
  }, "?provider=drive&id=f1", "drive", 5000);
  o.remember(publication("g-2", "Old"), "?provider=drive&id=f2", "drive", 6000);
  const rows = o.read();
  assert.equal(rows[1].experiments, 2);
  assert.equal(rows[1].devices, 5);
  assert.equal(rows[1].checkedAt, Date.parse("2026-12-15T10:00:00Z") / 1000);
  assert.equal(rows[0].experiments, null);
  assert.equal(rows[0].checkedAt, null);
});

test("rows with a link the Hub would refuse are dropped on read", function () {
  const ctx = open();
  ctx.localStorage.setItem("outpost-hub.remembered", JSON.stringify([
    { id: "g-1", name: "Good", href: "?provider=drive&id=f1", provider: "drive" },
    { id: "g-2", name: "Bad", href: "https://evil.example/", provider: "drive" },
    { name: "No id", href: "?provider=drive&id=f2", provider: "drive" },
  ]));
  assert.deepEqual(Array.from(ctx.OutpostHubOpen.read(), (row) => row.id), ["g-1"]);
});

test("a publication without a gateway id is not remembered", function () {
  const o = open().OutpostHubOpen;
  o.remember({ gateway: { name: "No id" } }, "?provider=drive&id=f1", "drive");
  assert.equal(o.read().length, 0);
});
