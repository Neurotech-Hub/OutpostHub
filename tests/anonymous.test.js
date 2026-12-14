"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const helpers = require("./helpers");

function jsonResponse(payload, status) {
  const body = typeof payload === "string" ? payload : JSON.stringify(payload);
  return {
    ok: (status || 200) < 400,
    status: status || 200,
    headers: {
      get: function (name) {
        return name.toLowerCase() === "content-type" ? "application/json" : "";
      },
    },
    text: async function () {
      return body;
    },
  };
}

test("V03 Drive anonymous read omits credentials and uses files.get alt=media", async function () {
  const calls = [];
  const ctx = helpers.anonymousContext("?provider=drive&id=file-123&resourcekey=rk-1", async function (url, options) {
    calls.push({ url: url, options: options });
    return jsonResponse(helpers.fixture());
  });
  assert.equal(ctx.OutpostHubAnonymous.isRequested(), true);
  await ctx.OutpostHubAnonymous.start();
  assert.equal(calls.length, 1);
  assert.match(calls[0].url, /^https:\/\/www\.googleapis\.com\/drive\/v3\/files\/file-123\?/);
  assert.match(calls[0].url, /alt=media/);
  assert.match(calls[0].url, /key=test-drive-key/);
  assert.equal(calls[0].options.credentials, "omit");
  assert.equal(calls[0].options.headers.Authorization, undefined);
  assert.equal(calls[0].options.headers["X-Goog-Drive-Resource-Keys"], "file-123/rk-1");
  assert.equal(ctx.__nodes["[data-gateway]"].textContent, "Sample Gateway");
  assert.equal(ctx.__nodes["[data-generation]"].textContent, "cloud-1");
});

test("V08 refresh issues one request and keeps the same URL", async function () {
  const calls = [];
  const ctx = helpers.anonymousContext("?provider=drive&id=file-123", async function (url, options) {
    calls.push({ url: url, options: options });
    return jsonResponse(helpers.fixture());
  });
  await ctx.OutpostHubAnonymous.start();
  await ctx.OutpostHubAnonymous.refresh();
  assert.equal(calls.length, 2);
  assert.equal(calls[0].url, calls[1].url);
});

test("V09 poll uses the 60-second feasibility interval", async function () {
  const ctx = helpers.anonymousContext("?provider=drive&id=file-123", async function () {
    return jsonResponse(helpers.fixture());
  });
  await ctx.OutpostHubAnonymous.start();
  assert.equal(ctx.__timers.length, 1);
  assert.equal(ctx.__timers[0].ms, 60000);
});

test("V10 network failure keeps the last publication as stale", async function () {
  let fail = false;
  const ctx = helpers.anonymousContext("?provider=drive&id=file-123", async function () {
    if (fail) {
      throw new Error("offline");
    }
    return jsonResponse(helpers.fixture());
  });
  await ctx.OutpostHubAnonymous.start();
  fail = true;
  await ctx.OutpostHubAnonymous.refresh();
  assert.equal(ctx.__nodes["[data-refresh-status]"].textContent, "Stale");
  assert.equal(ctx.__nodes["[data-gateway]"].textContent, "Sample Gateway");
  fail = false;
  await ctx.OutpostHubAnonymous.refresh();
  assert.equal(ctx.__nodes["[data-refresh-status]"].textContent, "Current");
});

test("V11 first fetch failure does not fall back to Connect or a live sample", async function () {
  const ctx = helpers.anonymousContext("?provider=drive&id=missing", async function () {
    return jsonResponse({ error: { message: "File not found" } }, 404);
  });
  await ctx.OutpostHubAnonymous.start();
  assert.equal(ctx.__nodes["[data-publication]"].hidden, true);
  assert.equal(ctx.__nodes["[data-connect]"].hidden, true);
  assert.match(ctx.__nodes["[data-drive-error-text]"].textContent, /unavailable|File not found|not found/i);
});

test("V07 HTML body is rejected", async function () {
  const ctx = helpers.anonymousContext("?provider=drive&id=file-123", async function () {
    return {
      ok: true,
      status: 200,
      headers: {
        get: function () {
          return "text/html";
        },
      },
      text: async function () {
        return "<html>login</html>";
      },
    };
  });
  await ctx.OutpostHubAnonymous.start();
  assert.match(ctx.__nodes["[data-drive-error-text]"].textContent, /HTML/);
});

test("V12/V13 file and experiment labels are assigned as text", async function () {
  const dirty = helpers.fixture();
  dirty.status.gateway_name = "<b>Sample</b>";
  dirty.experiments.experiments[0].name = "<script>alert(1)</script>";
  const ctx = helpers.anonymousContext("?provider=drive&id=file-123", async function () {
    return jsonResponse(dirty);
  });
  await ctx.OutpostHubAnonymous.start();
  assert.equal(ctx.__nodes["[data-gateway]"].textContent, "<b>Sample</b>");
});

test("V15 gateway name is displayed from the fixture", async function () {
  const ctx = helpers.anonymousContext("?provider=drive&id=file-123", async function () {
    return jsonResponse(helpers.fixture());
  });
  await ctx.OutpostHubAnonymous.start();
  assert.equal(ctx.__nodes["[data-gateway]"].textContent, "Sample Gateway");
});
