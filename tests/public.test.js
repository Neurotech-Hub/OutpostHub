"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const helpers = require("./helpers");

function publicContext(search, fetchImpl) {
  const ctx = helpers.anonymousContext(search, fetchImpl);
  vm.runInNewContext(fs.readFileSync(path.join(helpers.ROOT, "js/references.js"), "utf8"), ctx);
  vm.runInNewContext(fs.readFileSync(path.join(helpers.ROOT, "js/public.js"), "utf8"), ctx);
  return ctx;
}

function jsonResponse(payload) {
  return {
    ok: true,
    status: 200,
    headers: {
      get: function () {
        return "application/json";
      },
    },
    text: async function () {
      return JSON.stringify(payload);
    },
  };
}

test("V04/V06 Dropbox reader fetches the approved download URL with no auth header", async function () {
  const calls = [];
  const ctx = publicContext(
    "?provider=dropbox&link=" + encodeURIComponent("https://www.dropbox.com/s/abc/dashboard.json"),
    async function (url, options) {
      calls.push({ url: url, options: options });
      return jsonResponse(helpers.fixture());
    }
  );
  assert.equal(ctx.OutpostHubPublic.isRequested(), true);
  await ctx.OutpostHubPublic.start();
  assert.equal(calls.length, 1);
  assert.match(calls[0].url, /^https:\/\/dl\.dropboxusercontent\.com\//);
  assert.equal(calls[0].options.credentials, "omit");
  assert.equal(calls[0].options.headers, undefined);
  assert.equal(ctx.__nodes["[data-gateway]"].textContent, "Sample Gateway");
});

test("V05/V06 GitHub reader uses the raw URL and no auth header", async function () {
  const calls = [];
  const ctx = publicContext(
    "?provider=github&owner=mattgaidica&repo=outpost-monitor-test&branch=main",
    async function (url, options) {
      calls.push({ url: url, options: options });
      return jsonResponse(helpers.fixture());
    }
  );
  await ctx.OutpostHubPublic.start();
  assert.equal(calls[0].url, "https://raw.githubusercontent.com/mattgaidica/outpost-monitor-test/main/dashboard.json");
  assert.equal(calls[0].options.credentials, "omit");
  assert.equal(ctx.__nodes["[data-connect-help]"].textContent.includes("discoverable"), true);
  assert.equal(ctx.__nodes["[data-connect-help]"].textContent.toLowerCase().includes("zip"), false);
});

test("V14 GitHub anonymous path does not expose archive or ZIP actions", function () {
  const html = fs.readFileSync(path.join(helpers.ROOT, "index.html"), "utf8");
  assert.equal(/package|zip|archive/i.test(html), false);
});
