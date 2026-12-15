"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const helpers = require("./helpers");

test("the page uses the Gateway's styles, frame, and scripts from gateway/", function () {
  const html = helpers.read("index.html");
  ["gateway/css/tokens.css", "gateway/css/base.css", "gateway/css/components.css", "gateway/css/pages.css", "css/hub.css"].forEach(function (href) {
    assert.match(html, new RegExp('href="' + href.replace(/\./g, "\\.") + '"'), href);
  });
  assert.match(html, /gateway\/js\/chart_theme\.js/);
  assert.match(html, /gateway\/js\/shell\.js/);
  assert.match(html, /class="shell" data-shell/);
  assert.match(html, /class="sidebar"/);
  assert.match(html, /name="viewport"/);
  assert.match(html, /data-content/);
});

test("without a link the page is a landing page, not a dialog over a blurred sample", function () {
  const html = helpers.read("index.html");
  const css = helpers.read("css/hub.css");
  assert.match(html, /class="hub-landing" data-landing/);
  assert.match(html, /data-open-form/);
  assert.match(html, /data-remembered-section[^>]*\bhidden\b/);
  assert.match(html, /data-remembered/);
  assert.doesNotMatch(html, /data-remembered-empty/);
  assert.match(html, /href="https:\/\/github\.com\/Neurotech-Hub\/OutpostHub"/);
  assert.doesNotMatch(html, /<dialog|data-open-dialog/);
  assert.doesNotMatch(css, /blur\(/);
  assert.match(css, /html:not\(\.hub-dashboard\) \[data-shell\]/);
});

test("contour artwork is inline, decorative, and each gradient id is unique", function () {
  const html = helpers.read("index.html");
  const landing = html.slice(html.indexOf('class="hub-landing" data-landing'), html.indexOf('class="shell"'));
  const art = Array.from(landing.matchAll(/<div class="hub-landing__art[^"]*" aria-hidden="true">[\s\S]*?<\/svg><\/div>/g)).map((m) => m[0]);
  assert.equal(art.length, 3);
  art.forEach(function (svg) {
    assert.match(svg, /color:var\(--color-accent,#159be5\)/);
    assert.doesNotMatch(svg, /<image|<filter|xlink:href|https?:/);
  });
  const ids = Array.from(html.matchAll(/\bid="([^"]+)"/g)).map((m) => m[1]);
  assert.deepEqual(ids.filter((id, i) => ids.indexOf(id) !== i), []);
  ["landing-hero-fade", "landing-corner-fade-left", "landing-corner-fade-right"].forEach(function (id) {
    assert.ok(ids.includes(id), id);
    assert.match(html, new RegExp("url\\(#" + id + "\\)"));
  });
});

test("Hub favicons are the Hub set under img/", function () {
  const html = helpers.read("index.html");
  [
    "img/favicon.svg",
    "img/favicon.ico",
    "img/favicon-32x32.png",
    "img/favicon-16x16.png",
    "img/apple-touch-icon.png",
    "img/icon-192.png",
    "img/icon-512.png",
  ].forEach(function (href) {
    assert.match(html, new RegExp('href="' + href.replace(/\./g, "\\.") + '"'), href);
    assert.ok(fs.existsSync(path.join(helpers.ROOT, href)), href);
  });
  assert.doesNotMatch(html, /gateway\/img\/favicon|favicon-32\.png/);
  assert.ok(!fs.existsSync(path.join(helpers.ROOT, "img/favicon-32.png")));
  assert.ok(!fs.existsSync(path.join(helpers.ROOT, "scripts/make-favicons.sh")));
});

test("nothing loads from another origin, and no sign-in script is present", function () {
  const html = helpers.read("index.html");
  const sources = Array.from(html.matchAll(/<(?:script|link)[^>]+(?:src|href)="([^"]+)"/g)).map((m) => m[1]);
  sources.forEach(function (src) {
    assert.doesNotMatch(src, /^(https?:)?\/\//, src);
  });
  const scripts = fs.readdirSync(path.join(helpers.ROOT, "js")).map((name) => helpers.read("js/" + name)).join("\n");
  assert.doesNotMatch(scripts + html, /accounts\.google\.com|apis\.google\.com|cdn\.plot\.ly/);
  assert.match(helpers.read("js/plots.js"), /gateway\/vendor\/plotly\/plotly-basic\.min\.js/);
});

test("every synced Gateway file is present and the copy names its source", function () {
  const files = [
    "gateway/css/tokens.css",
    "gateway/css/base.css",
    "gateway/css/components.css",
    "gateway/css/pages.css",
    "gateway/js/chart_theme.js",
    "gateway/js/shell.js",
    "gateway/vendor/plotly/plotly-basic.min.js",
    "gateway/fonts/inter-latin-400-normal.woff2",
    "gateway/img/topo.webp",
  ];
  files.forEach((file) => assert.ok(fs.existsSync(path.join(helpers.ROOT, file)), file));
  assert.match(helpers.read("gateway/SOURCE"), /Copied from Hublink-Gateway-Outpost/);
  const urls = Array.from(helpers.read("gateway/css/tokens.css").matchAll(/url\("\.\.\/([^"]+)"\)/g)).map((m) => m[1]);
  assert.ok(urls.length > 0);
  urls.forEach((url) => assert.ok(fs.existsSync(path.join(helpers.ROOT, "gateway", url)), url));
});

test("hub.css may recolor Gateway accents, and leaves the plot series alone", function () {
  const css = helpers.read("css/hub.css").replace(/\/\*[\s\S]*?\*\//g, "");
  assert.match(css, /--hub-hue:\s*198\b/);
  assert.doesNotMatch(css, /--chart-series-/);
  assert.doesNotMatch(css, /--color-ok\b|--color-error\b|--color-warn\b|--color-info\b/);
  const hex = Array.from(css.matchAll(/#[0-9a-f]{3,8}\b/gi));
  assert.ok(hex.length > 0, "accent overrides name the Gateway source colors");
  hex.forEach(function (match) {
    const before = css.slice(Math.max(0, match.index - 12), match.index);
    assert.match(before, /from\s+$/i, "hex only as oklch(from …) sources, not a parallel palette");
  });
});

test("the Local preview bar appears only on a local host", function () {
  const ctx = helpers.context(["js/preview.js"]);
  assert.equal(ctx.OutpostHubPreview.isLocal("127.0.0.1"), true);
  assert.equal(ctx.OutpostHubPreview.isLocal("localhost"), true);
  assert.equal(ctx.OutpostHubPreview.isLocal("neurotech-hub.github.io"), false);
});

test("the sample dashboard is marked so it is not taken for a live Gateway", function () {
  assert.match(helpers.read("js/preview.js"), /sample:\s*true/);
  assert.match(helpers.read("js/view.js"), /Sample dashboard/);
  assert.match(helpers.read("css/hub.css"), /data-remembered-section\]:not\(\[hidden\]\)/);
});
