"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const helpers = require("./helpers");

function source(search, fetchImpl) {
  const ctx = helpers.context(["config.js", "js/references.js", "js/publication.js", "js/source.js"]);
  const reference = ctx.OutpostHubReferences.parse(search);
  const updates = [];
  const s = ctx.OutpostHubSource.create(reference, { fetch: fetchImpl, onUpdate: (u) => updates.push(u) });
  return { s, updates };
}

test("Drive reads use the public key and resource key, and send no credentials", async function () {
  const calls = [];
  const { s, updates } = source("?provider=drive&id=file-1&resourcekey=rk-1", async (url, init) => {
    calls.push({ url, init });
    return helpers.response(200, helpers.fixture());
  });
  await s.refresh();
  assert.equal(calls.length, 1);
  assert.match(calls[0].url, /^https:\/\/www\.googleapis\.com\/drive\/v3\/files\/file-1\?alt=media&key=/);
  assert.equal(calls[0].init.credentials, "omit");
  assert.equal(calls[0].init.cache, "no-store");
  assert.equal(calls[0].init.headers["X-Goog-Drive-Resource-Keys"], "file-1/rk-1");
  assert.deepEqual(updates.map((u) => u.state), ["loading", "current"]);
  assert.equal(updates[1].publication.gateway.name, "Bench Pi");
});

test("Dropbox and GitHub read the file itself", async function () {
  const seen = [];
  const fetchImpl = async (url) => {
    seen.push(url);
    return helpers.response(200, helpers.fixture(), "text/plain; charset=utf-8");
  };
  await source("?provider=dropbox&link=" + encodeURIComponent("https://www.dropbox.com/scl/fi/a/dashboard.json?rlkey=k&dl=0"), fetchImpl).s.refresh();
  await source("?provider=github&owner=lab&repo=r&branch=main&path=" + encodeURIComponent("Outpost/Bench Pi/dashboard.json"), fetchImpl).s.refresh();
  assert.deepEqual(seen, [
    "https://dl.dropboxusercontent.com/scl/fi/a/dashboard.json?rlkey=k",
    "https://raw.githubusercontent.com/lab/r/main/Outpost/Bench%20Pi/dashboard.json",
  ]);
});

test("a network error after a good read keeps the last dashboard as stale", async function () {
  let fail = false;
  const { s, updates } = source("?provider=drive&id=f", async () => {
    if (fail) {
      throw new TypeError("offline");
    }
    return helpers.response(200, helpers.fixture());
  });
  await s.refresh();
  fail = true;
  await s.refresh();
  const last = updates[updates.length - 1];
  assert.equal(last.state, "stale");
  assert.equal(last.publication.gateway.name, "Bench Pi");
  assert.match(last.error, /could not be reached/);
});

test("an unshared or removed file clears the dashboard", async function () {
  let status = 200;
  const { s, updates } = source("?provider=drive&id=f", async () => helpers.response(status, status === 200 ? helpers.fixture() : { error: {} }));
  await s.refresh();
  status = 404;
  await s.refresh();
  const last = updates[updates.length - 1];
  assert.equal(last.state, "unavailable");
  assert.equal(last.publication, null);
  assert.match(last.error, /not found/);
});

test("a web page or another schema is not shown", async function () {
  const page = await (async () => {
    const { s, updates } = source("?provider=drive&id=f", async () => helpers.response(200, "<!doctype html><p>Sign in</p>", "text/html"));
    await s.refresh();
    return updates[updates.length - 1];
  })();
  assert.equal(page.state, "unavailable");
  assert.match(page.error, /web page/);
  const old = await (async () => {
    const { s, updates } = source("?provider=drive&id=f", async () => helpers.response(200, { schema: 1, kind: "anonymous-dashboard" }));
    await s.refresh();
    return updates[updates.length - 1];
  })();
  assert.equal(old.state, "unavailable");
  assert.match(old.error, /not an Outpost dashboard/);
});
