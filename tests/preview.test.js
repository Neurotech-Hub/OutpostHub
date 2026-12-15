"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const helpers = require("./helpers");

function previewContext(hostname) {
  const context = helpers.anonymousContext("", async function () {
    return {
      ok: true,
      json: async function () {
        return helpers.fixture();
      },
    };
  });
  const monitor = context.document.querySelector("[data-monitor]");
  const extra = {
    "[data-monitor]": monitor,
  };
  ["[data-monitor]", "[data-open-page]", "[data-preview-bar]", "[data-service]", "[name=dashboardLink]"].forEach(function (selector) {
    context.__nodes[selector] = context.__nodes[selector] || extra[selector] || {
      hidden: true,
      textContent: "",
      attributes: {},
      setAttribute: function (name, value) {
        this.attributes[name] = String(value);
      },
      removeAttribute: function (name) {
        delete this.attributes[name];
      },
      querySelectorAll: function () {
        return [];
      },
    };
  });
  context.location.hostname = hostname;
  const source = fs.readFileSync(path.join(helpers.ROOT, "js/preview.js"), "utf8");
  require("vm").runInNewContext(source, context, { filename: "js/preview.js" });
  return context;
}

test("view renders devices, a clamped battery meter, experiments, and files from the fixture", function () {
  const context = helpers.anonymousContext("", async function () { throw new Error("no fetch"); });
  const publication = context.OutpostHubPublication.parseDashboard(helpers.fixture());
  publication.batteries.push({ id: "BEAM009", battery: 140 });
  context.OutpostHubView.render(publication, "Sample.");
  const nodes = context.__nodes;
  assert.equal(nodes["[data-gateway]"].textContent, "Sample Gateway");
  assert.equal(nodes["[data-device-count]"].textContent, "3");
  assert.equal(nodes["[data-experiment-count]"].textContent, "1");
  assert.equal(nodes["[data-nav-experiment-count]"].textContent, "1");
  assert.equal(nodes["[data-experiment-cards]"].children.length, 1);
  assert.equal(nodes["[data-experiment-cards]"].children[0].href, "#experiments/sample-bench");
  assert.equal(nodes["[data-file-count]"].textContent, "2");
  const clamped = nodes["[data-devices]"].children[2].children[1].children[0];
  assert.equal(clamped.children[0].style.width, "100%");
  assert.equal(publication.series[0].values.length, publication.series[0].points);
  assert.equal(nodes["[data-publication]"].hidden, false);
  assert.equal(nodes["[data-publication-missing]"].hidden, true);
});

test("hash routes pick Home, Experiments, and one experiment", function () {
  const context = helpers.anonymousContext("", async function () { throw new Error("no fetch"); });
  context.location.hash = "";
  assert.equal(context.OutpostHubView.route().view, "home");
  context.location.hash = "#experiments";
  assert.equal(context.OutpostHubView.route().view, "experiments");
  context.location.hash = "#experiments/sample-bench";
  assert.equal(context.OutpostHubView.route().id, "sample-bench");
  context.location.hash = "#main";
  assert.equal(context.OutpostHubView.route().view, "home");
  const publication = context.OutpostHubPublication.parseDashboard(helpers.fixture());
  context.location.hash = "#experiments/sample-bench";
  context.OutpostHubView.render(publication, "Sample.");
  assert.equal(context.__nodes["[data-experiment-name]"].textContent, "Bench");
  assert.equal(context.__nodes["[data-experiment-device-list]"].children.length, 2);
  assert.match(context.__nodes["[data-plot-status]"].textContent, /plot/i);
});

test("view shows the unreadable state without publication content", function () {
  const context = helpers.anonymousContext("", async function () { throw new Error("no fetch"); });
  context.OutpostHubView.render({ available: false, error: "Unreadable." }, "Sample.");
  assert.equal(context.__nodes["[data-publication]"].hidden, true);
  assert.equal(context.__nodes["[data-publication-missing]"].hidden, false);
  assert.equal(context.__nodes["[data-publication-missing-text]"].textContent, "Unreadable.");
});

test("preview controls are local only", function () {
  const local = previewContext("localhost");
  assert.equal(local.OutpostHubPreview.isLocal("localhost"), true);
  assert.equal(local.OutpostHubPreview.isLocal("127.0.0.1"), true);
  assert.equal(local.OutpostHubPreview.isLocal("mattgaidica.github.io"), false);
  assert.equal(local.OutpostHubPreview.isLocal(""), false);
});

test("preview bar stays hidden on a non-local origin and shows locally", async function () {
  const pages = previewContext("mattgaidica.github.io");
  await pages.OutpostHubPreview.start();
  assert.equal(pages.__nodes["[data-preview-bar]"].hidden, true);
  assert.equal(pages.__nodes["[data-open-page]"].hidden, false);
  assert.equal("data-preview" in pages.__nodes["[data-monitor]"].attributes, true);

  const local = previewContext("127.0.0.1");
  await local.OutpostHubPreview.start();
  assert.equal(local.__nodes["[data-preview-bar]"].hidden, false);
});

test("open sample dismisses the dialog and makes no provider call", async function () {
  const context = previewContext("localhost");
  let calls = 0;
  context.fetch = async function (url) {
    calls += 1;
    assert.equal(url, "fixtures/cloud/dashboard.json");
    return { ok: true, json: async function () { return helpers.fixture(); } };
  };
  await context.OutpostHubPreview.openSample();
  await context.OutpostHubPreview.staleSample();
  assert.equal(context.__nodes["[data-open-page]"].hidden, true);
  assert.equal("data-preview" in context.__nodes["[data-monitor]"].attributes, false);
  assert.equal(context.__nodes["[data-stale]"].hidden, false);
  assert.equal(calls, 1);
});
