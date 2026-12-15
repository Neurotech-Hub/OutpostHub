"use strict";

const fs = require("fs");
const path = require("path");
const vm = require("vm");

const ROOT = path.join(__dirname, "..");

function loadScript(relative, context) {
  const source = fs.readFileSync(path.join(ROOT, relative), "utf8");
  vm.runInNewContext(source, context, { filename: relative });
  return context;
}

function publicationContext() {
  const context = { window: {}, console };
  context.window = context;
  loadScript("js/publication.js", context);
  return context;
}

function fixture() {
  return JSON.parse(fs.readFileSync(path.join(ROOT, "fixtures/cloud/dashboard.json"), "utf8"));
}

function fakeNode(extra) {
  return Object.assign(
    {
      hidden: false,
      textContent: "",
      className: "",
      disabled: false,
      value: "",
      style: {},
      children: [],
      attributes: {},
      addEventListener: function () {},
      appendChild: function (child) {
        this.children.push(child);
        return child;
      },
      setAttribute: function (name, value) {
        this.attributes[name] = String(value);
      },
      removeAttribute: function (name) {
        delete this.attributes[name];
      },
    },
    extra || {}
  );
}

function anonymousContext(search, fetchImpl) {
  const nodes = {};
  const selectors = [
    "[data-status-dot]",
    "[data-status-label]",
    "[data-scope]",
    "[data-destination]",
    "[data-connect]",
    "[data-pick-folder]",
    "[data-pick-files]",
    "[data-refresh]",
    "[data-disconnect]",
    "[data-connect-help]",
    "[data-setup]",
    "[data-folder-form]",
    "[data-drive-error]",
    "[data-drive-error-text]",
    "[data-drive-ok]",
    "[data-drive-ok-text]",
    "[data-source]",
    "[data-publication]",
    "[data-publication-missing]",
    "[data-generation]",
    "[data-published]",
    "[data-gateway]",
    "[data-collection]",
    "[data-drive]",
    "[data-last-file]",
    "[data-publication-missing-text]",
    "[data-experiments]",
    "[data-experiment-count]",
    "[data-files]",
    "[data-file-count]",
    "[data-devices]",
    "[data-device-count]",
    "[data-experiments-gateway]",
    "[data-experiment-cards]",
    "[data-experiments-empty]",
    "[data-nav-experiment-count]",
    "[data-experiment-name]",
    "[data-experiment-status]",
    "[data-experiment-devices]",
    "[data-experiment-device-list]",
    "[data-experiment-plot]",
    "[data-plot-status]",
    "[data-refresh-status]",
    "[data-last-refresh]",
    "[data-request-count]",
    "[data-stale]",
    "[data-stale-text]",
    "[data-drive-key-form]",
  ];
  selectors.forEach(function (selector) {
    nodes[selector] = fakeNode();
  });
  const timers = [];
  const context = {
    window: {},
    console,
    URL,
    URLSearchParams,
    Date,
    Promise,
    encodeURIComponent,
    fetch: fetchImpl,
    document: {
      querySelector: function (selector) {
        return nodes[selector] || null;
      },
      querySelectorAll: function () {
        return [];
      },
      createElement: function () {
        return fakeNode();
      },
    },
    location: { search: search || "" },
    setInterval: function (fn, ms) {
      const id = timers.length + 1;
      timers.push({ id: id, fn: fn, ms: ms });
      return id;
    },
    clearInterval: function (id) {
      for (let i = 0; i < timers.length; i += 1) {
        if (timers[i].id === id) {
          timers.splice(i, 1);
        }
      }
    },
    OutpostHubDrive: {
      config: function () {
        return { driveApiKey: "test-drive-key" };
      },
      saveConfig: function () {},
    },
  };
  context.window = context;
  loadScript("js/publication.js", context);
  loadScript("js/view.js", context);
  loadScript("js/anonymous.js", context);
  context.__nodes = nodes;
  context.__timers = timers;
  return context;
}

module.exports = {
  ROOT,
  publicationContext,
  fixture,
  anonymousContext,
};
