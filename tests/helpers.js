"use strict";

const fs = require("fs");
const path = require("path");
const vm = require("vm");

const ROOT = path.join(__dirname, "..");

function read(relative) {
  return fs.readFileSync(path.join(ROOT, relative), "utf8");
}

function fixture() {
  return JSON.parse(read("fixtures/dashboard.json"));
}

function memoryStorage() {
  const store = {};
  return {
    getItem: (key) => (Object.prototype.hasOwnProperty.call(store, key) ? store[key] : null),
    setItem: (key, value) => {
      store[key] = String(value);
    },
    removeItem: (key) => {
      delete store[key];
    },
  };
}

// A context with no DOM: modules that only parse, fetch, or compute.
function context(files, extra) {
  const ctx = Object.assign(
    {
      console,
      URL,
      URLSearchParams,
      Date,
      Promise,
      Intl,
      encodeURIComponent,
      location: { href: "http://127.0.0.1:4173/", search: "", hash: "", hostname: "127.0.0.1", assign: function () {} },
      localStorage: memoryStorage(),
      document: { querySelector: () => null, querySelectorAll: () => [] },
      setInterval: () => 1,
      clearInterval: () => {},
    },
    extra || {}
  );
  ctx.window = ctx;
  files.forEach((file) => vm.runInNewContext(read(file), ctx, { filename: file }));
  return ctx;
}

function response(status, body, contentType) {
  const text = typeof body === "string" ? body : JSON.stringify(body);
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: { get: (name) => (name.toLowerCase() === "content-type" ? contentType || "application/json" : null) },
    text: () => Promise.resolve(text),
  };
}

module.exports = { ROOT, read, fixture, context, response };
