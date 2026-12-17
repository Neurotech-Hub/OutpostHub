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
  assert.match(html, /<span>Your experimental data<\/span><span><em>from anywhere\.<\/em><\/span>/);
  assert.match(css, /font-family: "Instrument Serif"/);
  assert.match(css, /url\("\.\.\/fonts\/instrument-serif-latin-400-italic\.woff2"\)/);
  assert.ok(fs.existsSync(path.join(helpers.ROOT, "fonts/instrument-serif-latin-400-italic.woff2")));
  assert.match(css, /--hub-page: 72rem/);
  assert.match(css, /\.hub-landing__head \.brand__name \{[\s\S]*font-size: 2rem;/);
  assert.match(css, /\.hub-landing__head \{[\s\S]*padding-block: var\(--space-6\) calc\(var\(--space-5\) - 0\.375rem\);/);
  assert.doesNotMatch(html, /Experimental data in the palm of your hand\./);
  assert.match(html, /<a class="hub-landing__lede-link" href="outpost\/">Outpost gateways<\/a> are a low power bluetooth bridge to behavior nodes\. Use one click to sync experiments to the cloud\./);
  assert.match(css, /\.hub-landing__lede-link(?:,[\s\S]*?)? \{[\s\S]*color: var\(--color-text\);[\s\S]*text-decoration: underline;/);
  assert.match(html, /Your cloud account, no servers or fees/);
  assert.match(html, /Institutional network protection/);
  assert.match(html, /View experiments or download data/);
  assert.match(html, /data-sample-toggle[^>]*>[\s\S]*View sample/);
  assert.match(html, /hub-landing__sample-chevron/);
  assert.doesNotMatch(html, /class="hub-landing__sample" href="\?sample"/);
  assert.doesNotMatch(html, /View sample dashboard/);
  const heroAt = html.indexOf('class="hub-landing__hero"');
  const sampleAt = html.indexOf('data-sample-preview');
  const proofAt = html.indexOf('class="hub-proof"');
  const storiesAt = html.indexOf('class="hub-stories"');
  const gatewaysAt = html.indexOf('class="hub-gateways"');
  const ctaAt = html.indexOf('class="hub-landing__cta"');
  const footAt = html.indexOf('class="hub-landing__foot"');
  assert.ok(heroAt > 0 && sampleAt > heroAt && proofAt > sampleAt && storiesAt > proofAt && gatewaysAt > storiesAt && ctaAt > gatewaysAt && footAt > ctaAt);
  assert.match(html, /class="hub-landing__foot"[\s\S]*OutpostHub is built and maintained by the/);
  assert.match(html, /class="hub-landing__privacy" href="notices\/">Notices<\/a>/);
  assert.match(html, /class="hub-landing__privacy" href="privacy\/">Privacy<\/a>/);
  assert.doesNotMatch(html, /hub-landing__services|Google Drive · Dropbox · GitHub/);
  assert.match(html, /<button class="btn hub-landing__cta-btn" type="button" data-get-started>Ready to launch\?<\/button>/);
  assert.match(html, /id="get-started-title">Launch Sequence<\/h2>/);
  assert.doesNotMatch(html, />Get Started</);
  assert.match(html, /class="hub-landing__cta-rule"/);
  assert.match(html, /class="hub-landing__repo-cta" href="https:\/\/github\.com\/Neurotech-Hub\/OutpostHub"/);
  assert.match(html, /Browse the repo/);
  assert.match(css, /\.hub-landing__cta-rule \{[\s\S]*height: 1\.75rem/);
  assert.match(css, /\.hub-landing__cta \{[\s\S]*justify-content: center/);
  assert.match(css, /\.hub-landing__cta \{[\s\S]*padding-block: clamp\(4\.5rem, 9vw, 7\.5rem\)/);
  assert.match(css, /\.hub-landing__cta-btn \{[\s\S]*background: var\(--color-text\)/);
  assert.match(css, /\.hub-landing__cta-btn \{[\s\S]*color: var\(--color-canvas\)/);
  assert.match(html, /data-get-started-modal/);
  assert.match(html, /We are helping select teams implement Outpost\. Detailed instructions for deployment are <em>coming soon<\/em>\. <a href="https:\/\/neurotechhub\.wustl\.edu\/contact\/#get-in-touch" target="_blank" rel="noopener">Get in touch<\/a> with the Neurotech Hub for more information\./);
  assert.doesNotMatch(html, /Full instructions for deployment/);
  assert.match(helpers.read("js/open.js"), /data-get-started-modal/);
  assert.match(helpers.read("js/open.js"), /querySelectorAll\("\[data-get-started\]"\)/);
  assert.doesNotMatch(helpers.read("js/open.js"), /scrollIntoView/);
  assert.match(html, /01\. THE PROBLEM/);
  assert.match(html, /02\. The Hardware/);
  assert.match(html, /03\. The Team/);
  assert.match(html, /Continuous experiments need continuous oversight\./);
  assert.doesNotMatch(html, /Experiments run continuously\. Oversight doesn't\./);
  assert.match(html, /From device to dashboard\./);
  assert.match(html, /Scalable, robust experimental infrastructure\./);
  assert.match(html, /Manually retrieving data from experimental devices is time-consuming and offers only periodic insight into experimental progress\. Between retrievals, device failures and interruptions can go unnoticed, leading to incomplete datasets\./);
  assert.match(html, /Hublink Nodes transfer experimental data wirelessly to self-hosted Outpost Gateways/);
  assert.match(html, /Device integration is open source/);
  assert.match(html, /Gateway software is freely available to install and run on your own hardware/);
  assert.doesNotMatch(html, /open-source collection and management software/);
  assert.doesNotMatch(html, /Outpost, our open-source/);
  assert.match(html, /story-hardware[\s\S]*hub-story__body[\s\S]*<a class="hub-explore" href="outpost\/" data-explore/);
  assert.match(html, /Explore Outpost Gateway/);
  assert.doesNotMatch(html, />Learn more</);
  assert.doesNotMatch(html, /hub-explore"[^>]*data-get-started/);
  assert.match(html, /src="js\/explore\.js"/);
  assert.match(css, /\.hub-explore \{[\s\S]*border-radius: var\(--radius-full\);/);
  assert.match(css, /\.hub-explore__contours \{[\s\S]*outpost-contours-lower-left\.svg/);
  assert.match(css, /\.hub-explore:focus-visible \{[\s\S]*outline:/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\) \{[\s\S]*\.hub-explore__label/);
  assert.match(helpers.read("js/explore.js"), /var threshold = 1;/);
  assert.doesNotMatch(helpers.read("js/explore.js"), /var threshold = 0\.85;/);
  assert.match(helpers.read("js/explore.js"), /prefers-reduced-motion: reduce/);
  assert.match(helpers.read("js/explore.js"), /pointerdown/);
  assert.ok(fs.existsSync(path.join(helpers.ROOT, "js/explore.js")));
  assert.match(html, /We are scientists and engineers at WashU Medicine/);
  assert.match(html, /Eliminate the <em>manual<\/em> workload\./);
  assert.doesNotMatch(html, /THE MANUAL WORKFLOW|12 minutes|Delayed feedback|Device failures can go unnoticed|To retrieve a memory card/);
  assert.doesNotMatch(html, /Up to 24 hours|Without experimental feedback, when checked daily|To manually retrieve data|Between daily progress checks|once-daily retrieval schedule/);
  assert.doesNotMatch(html, /6 hours|Across 30 devices|extrapolation from the 12-minute/);
  assert.match(html, /hub-story__overlay--start/);
  assert.match(css, /\.hub-story__overlay--start \{[\s\S]*align-items: flex-start;/);
  assert.doesNotMatch(html, /hub-story__stat-value--brand|hub-story__stats|hub-story__workflow/);
  assert.match(css, /\.hub-story__panel--problem::before \{[\s\S]*saturate\(0\.72\)/);
  assert.match(css, /@media \(max-width: 47\.99rem\) \{[\s\S]*\.hub-story__panel--problem::before \{[\s\S]*aspect-ratio: 2 \/ 1;/);
  assert.match(css, /\.hub-story__panel--problem::after \{[\s\S]*linear-gradient/);
  assert.match(css, /\.hub-story__problem-title \{[\s\S]*font-size: clamp\(1\.45rem, 1\.15rem \+ 0\.7vw, 1\.85rem\)/);
  assert.match(css, /\.hub-story__compat-title \{[\s\S]*font-size: clamp\(1\.45rem, 1\.15rem \+ 0\.7vw, 1\.85rem\)/);
  assert.match(html, /hub-story__panel--architecture[\s\S]*hub-story__overlay--caption[\s\S]*Your <em>data<\/em>\. Your <em>storage<\/em>\./);
  assert.match(css, /\.hub-landing__title em,[\s\S]*\.hub-story__compat-title em,[\s\S]*\.hub-story__problem-title em,[\s\S]*\.hub-start__copy em \{[\s\S]*font-family: "Instrument Serif"/);
  assert.match(html, /hub-story__matrix/);
  assert.match(html, /Researchers keep their research data/);
  assert.match(html, /GitHub publishing is limited to dashboard data/);
  assert.match(html, /Alexxai \(Lex\) Kravitz, PhD/);
  assert.match(html, /Assistant Professor, Director, Neurotech Hub/);
  assert.match(html, /Alexxai \(Lex\) Kravitz, PhD[\s\S]*Associate Professor/);
  assert.doesNotMatch(html, /Behavioral Neuroscientist/);
  assert.match(html, /Jemin Kachhadiya, MS[\s\S]*Senior Research Engineer, Neurotech Hub/);
  assert.match(html, /Matt Gaidica, PhD[\s\S]*Dept of Neuroscience, WashU Medicine/);
  assert.match(html, /Jemin Kachhadiya, MS[\s\S]*Dept of Neuroscience, WashU Medicine/);
  assert.match(html, /Alexxai \(Lex\) Kravitz, PhD[\s\S]*Dept of Psychiatry, WashU Medicine/);
  assert.match(html, /In-cage animal behavior testing/);
  assert.doesNotMatch(html, /Low-power, in-cage behavioral instrumentation/);
  assert.match(html, /hub-story__panel--problem/);
  assert.match(html, /hub-story__panel--architecture/);
  assert.match(html, /hub-story__people/);
  assert.match(html, /src="img\/team-matt-gaidica\.png"/);
  assert.match(html, /src="img\/team-jemin-kachhadiya\.png"/);
  assert.match(html, /src="img\/team-alexxai-kravtiz\.png"/);
  assert.match(html, /alt="Matt Gaidica"/);
  assert.match(html, /alt="Jemin Kachhadiya"/);
  assert.match(html, /Jemin Kachhadiya, MS/);
  assert.doesNotMatch(html, /Jemin Kachhadiya, M\.S\./);
  assert.doesNotMatch(html, /Jemin Kachhadiya, PhD/);
  assert.match(html, /alt="Alexxai Kravitz"/);
  assert.doesNotMatch(html, /hub-story__portrait/);
  assert.ok(fs.existsSync(path.join(helpers.ROOT, "img/team-matt-gaidica.png")));
  assert.ok(fs.existsSync(path.join(helpers.ROOT, "img/team-jemin-kachhadiya.png")));
  assert.ok(fs.existsSync(path.join(helpers.ROOT, "img/team-alexxai-kravtiz.png")));
  assert.doesNotMatch(html, /hub-story__panel--team/);
  assert.doesNotMatch(html, /story-problem\.svg|story-hardware\.svg|story-team\.svg|hublink\.cloud/);
  assert.match(css, /\.hub-landing::before \{[\s\S]*url\("\.\.\/img\/noise\.png"\)/);
  assert.match(css, /\.hub-proof::after \{[\s\S]*url\("\.\.\/img\/noise\.png"\)/);
  assert.match(css, /url\("\.\.\/img\/story-problem\.png"\)/);
  assert.match(css, /url\("\.\.\/img\/story-hardware\.png"\)/);
  assert.ok(fs.existsSync(path.join(helpers.ROOT, "img/noise.png")));
  assert.ok(fs.existsSync(path.join(helpers.ROOT, "img/story-problem.png")));
  assert.ok(fs.existsSync(path.join(helpers.ROOT, "img/story-hardware.png")));
  ["img/story-problem.svg", "img/story-hardware.svg", "img/story-team.svg"].forEach(function (href) {
    assert.equal(fs.existsSync(path.join(helpers.ROOT, href)), false, href);
  });
  assert.match(css, /\.hub-story \{[\s\S]*grid-template-columns: minmax\(0, 0\.45fr\) minmax\(0, 0\.55fr\)/);
  assert.match(css, /\.hub-story \{[^}]*align-items: start/);
  assert.doesNotMatch(css, /\.hub-story \{[^}]*align-items: center/);
  assert.match(css, /\.hub-stories \{[^}]*padding-top: var\(--space-7\)/);
  assert.match(css, /\.hub-story__panel \{[\s\S]*aspect-ratio: 2 \/ 1/);
  assert.match(css, /\.hub-story__panel \{[\s\S]*--hub-story-position:/);
  assert.doesNotMatch(css, /story-problem\.svg|story-hardware\.svg|story-team\.svg|architecture\.webp|problem\.webp/);
  assert.match(css, /\.hub-story__person img \{[\s\S]*object-fit: cover/);
  assert.match(css, /\.hub-story__person img \{[\s\S]*border: 1px solid var\(--color-border\)/);
  assert.match(css, /\.hub-story__person img \{[\s\S]*border-radius: 14px/);
  assert.match(html, /hub-story__person-title/);
  assert.match(css, /\.hub-story__person-title \{[\s\S]*text-transform: uppercase/);
  assert.match(css, /\.hub-story__person-title \{[\s\S]*letter-spacing: 0\.08em/);
  assert.match(css, /\.hub-story__person \+ \.hub-story__person \{[\s\S]*border-top: 1px solid var\(--color-border\)/);
  assert.doesNotMatch(css, /\.hub-story__person img \{[\s\S]*grayscale/);
  assert.match(css, /@media \(max-width: 47\.99rem\) \{[\s\S]*\.hub-story \{[\s\S]*grid-template-columns: minmax\(0, 1fr\)/);
  assert.doesNotMatch(css, /\.hub-stories \{[^}]*border/);
  assert.doesNotMatch(css, /\.hub-story \{[^}]*border/);
  assert.doesNotMatch(html, /From the experiment to your browser/);
  assert.doesNotMatch(css, /\.hub-stories::before/);
  assert.match(html, /data-sample-frame[^>]*title="Sample dashboard"/);
  assert.match(html, /data-sample-frame[^>]*\binert\b/);
  assert.match(html, /class="hub-sample__window"/);
  assert.match(html, /class="hub-sample__chrome"/);
  assert.doesNotMatch(html, /hub-sample__url|outposthub\.org\/\?sample/);
  assert.doesNotMatch(html, /hub-sample__fade|class="hub-sample__fade"/);
  assert.doesNotMatch(html, /css-device-frames|browser-window|cdn\.jsdelivr/);
  assert.match(css, /\.hub-proof::before \{[\s\S]*transition: opacity 400ms/);
  assert.doesNotMatch(html, /data-sample-collapse|hub-sample__hide|hub-sample__bar/);
  assert.match(html, /data-sample-label>View sample</);
  assert.match(helpers.read("js/preview.js"), /open \? "Hide sample" : "View sample"/);
  assert.match(helpers.read("js/preview.js"), /expand\(!section\.classList\.contains\("is-expanded"\)\)/);
  assert.doesNotMatch(html, /Open full sample/);
  assert.match(html, /q\.has\("sample"\) && q\.has\("embed"\)/);
  assert.match(helpers.read("js/preview.js"), /\?sample&embed/);
  assert.match(helpers.read("js/preview.js"), /location\.assign\("\?sample"\)/);
  assert.match(helpers.read("js/preview.js"), /max-width: 47\.99rem/);
  assert.match(helpers.read("js/app.js"), /params\.has\("embed"\)/);
  assert.match(css, /\.hub-sample \{[\s\S]*width: 95%/);
  assert.match(css, /--hub-sample-peek: 21\.5rem/);
  assert.match(css, /--hub-horizon-rise: 7\.25rem/);
  assert.match(css, /--hub-sample-open: clamp\(40\.625rem, 72vh, 50rem\)/);
  assert.match(css, /--hub-sample-canvas: 80rem/);
  assert.match(css, /\.hub-sample__stage \{[\s\S]*container-type: inline-size/);
  assert.match(css, /\.hub-sample__frame \{[\s\S]*width: var\(--hub-sample-canvas\)/);
  assert.match(css, /transform: scale\(calc\(100cqw \/ var\(--hub-sample-canvas\)\)\)/);
  assert.doesNotMatch(css, /mask-image: radial-gradient\(ellipse var\(--hub-sample-radius-x\)/);
  assert.match(css, /\.hub-proof::before \{[\s\S]*top: calc\(-1 \* \(var\(--hub-horizon-rise\) \+ 6\.5rem\)\)/);
  assert.match(css, /\.hub-proof::before \{[\s\S]*radial-gradient\(\s*ellipse 120% 16rem at 50% 25\.35rem/);
  assert.match(css, /\.hub-sample\.is-expanded \.hub-sample__window::after \{[\s\S]*opacity: 0/);
  assert.match(css, /\.hub-landing__main:has\(\.hub-sample\) \.hub-proof \{[\s\S]*margin-top: calc\(-1 \* \(var\(--space-7\) \+ var\(--hub-horizon-rise\)\)\)/);
  assert.match(css, /\.hub-landing__main:has\(\.hub-sample\.is-expanded\) \.hub-proof::before \{[\s\S]*opacity: 0/);
  assert.doesNotMatch(css, /mask-image: linear-gradient\(to bottom/);
  assert.match(css, /\.hub-sample__stage \{[\s\S]*transition: height 400ms/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\) \{[\s\S]*\.hub-sample__stage/);
  assert.match(css, /html\.hub-embed \[data-open-another\]/);
  assert.match(css, /@media \(max-width: 47\.99rem\) \{[\s\S]*\.hub-sample \{[\s\S]*display: none/);
  assert.match(css, /@media \(max-width: 47\.99rem\) \{[\s\S]*\.hub-landing__sample-chevron \{[\s\S]*display: none/);
  assert.doesNotMatch(html, /class="field__label"/);
  assert.match(html, /class="hub-landing__link"/);
  assert.match(html, /class="hub-landing__providers"/);
  assert.doesNotMatch(html, /data-info-pop|data-info-panel|gateway\/js\/info\.js/);
  assert.doesNotMatch(html, /GitHub only supports dashboards/);
  assert.match(html, /fill="#0066da"/);
  assert.match(html, /fill="#0061ff"/);
  assert.match(html, /class="cloud-logo cloud-logo--mono"/);
  assert.match(css, /\.hub-landing__open-title \{[\s\S]*font-size: var\(--text-xl\)/);
  assert.match(css, /\.hub-landing__actions \{[\s\S]*grid-template-columns: minmax\(0, 1fr\) minmax\(0, 1fr\)/);
  assert.match(css, /@media \(max-width: 47\.99rem\) \{[\s\S]*\.hub-landing__actions \{[\s\S]*grid-template-columns: minmax\(0, 1fr\)/);
  assert.doesNotMatch(html, /No account required/);
  assert.match(css, /\.hub-landing__sample \{[\s\S]*color: var\(--color-text-muted\)/);
  assert.doesNotMatch(html, /Download raw data from anywhere/);
  assert.match(html, /OutpostHub is built and maintained by the <a href="https:\/\/neurotechhub\.wustl\.edu">Neurotech Hub<\/a>/);
  assert.match(html, /class="hub-proof"/);
  assert.match(html, /250,000\+ <span>files<\/span>/);
  ["img/logo-washu-medicine.png", "img/logo-michigan.png", "img/logo-columbia.png", "img/logo-uab-medicine.svg"].forEach(function (href) {
    assert.match(html, new RegExp('src="' + href.replace(/\./g, "\\.") + '"'), href);
    assert.ok(fs.existsSync(path.join(helpers.ROOT, href)), href);
  });
  assert.match(html, /alt="WashU Medicine"/);
  assert.match(html, /alt="University of Michigan"/);
  assert.match(html, /alt="Columbia University"/);
  assert.match(html, /alt="UAB Medicine"/);
  assert.match(css, /url\("\.\.\/img\/landing-proof\.webp"\)/);
  assert.match(html, /data-remembered-section[^>]*\bhidden\b/);
  assert.match(html, /data-remembered/);
  assert.doesNotMatch(html, /data-remembered-empty/);
  assert.match(html, /href="https:\/\/github\.com\/Neurotech-Hub\/OutpostHub"/);
  assert.doesNotMatch(html, /<dialog|data-open-dialog/);
  assert.doesNotMatch(css, /blur\(/);
  assert.match(css, /html:not\(\.hub-dashboard\) \[data-shell\]/);
});

test("the landing page has no contour artwork, and page ids stay unique", function () {
  const html = helpers.read("index.html");
  const css = helpers.read("css/hub.css");
  const landing = html.slice(html.indexOf('class="hub-landing" data-landing'), html.indexOf('class="shell"'));
  assert.doesNotMatch(landing, /hub-landing__art|landing-hero-fade|landing-corner-fade/);
  assert.doesNotMatch(css, /hub-landing__art/);
  const ids = Array.from(html.matchAll(/\bid="([^"]+)"/g)).map((m) => m[1]);
  assert.deepEqual(ids.filter((id, i) => ids.indexOf(id) !== i), []);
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

test("the privacy page is published at privacy/ and stays on this site", function () {
  const html = helpers.read("privacy/index.html");
  const css = helpers.read("css/hub.css");
  assert.match(html, /<title>Privacy · Outpost Hub<\/title>/);
  assert.match(html, /Outpost Hub Privacy Policy/);
  assert.match(html, /Last updated: December 16, 2026/);
  assert.match(html, /gaidica@wustl\.edu/);
  assert.match(html, /href="\.\.\/css\/hub\.css"/);
  assert.match(html, /<script async src="https:\/\/hubtracker\.onrender\.com\/track\.js" data-site="outpost-hub"><\/script>/);
  assert.match(css, /\.hub-landing__legal \{[\s\S]*margin-left: auto;/);
  assert.match(css, /@media \(max-width: 47\.99rem\) \{[\s\S]*\.hub-landing__foot \{[\s\S]*flex-direction: column;[\s\S]*align-items: center;[\s\S]*text-align: center;/);
  assert.match(css, /@media \(max-width: 47\.99rem\) \{[\s\S]*\.hub-landing__legal \{[\s\S]*margin-left: 0;/);
  assert.match(css, /\.hub-landing__privacy \{[\s\S]*color: var\(--color-text\);/);
  assert.match(css, /\.hub-landing__credit a \{[\s\S]*color: var\(--color-text\);/);
  assert.doesNotMatch(css, /\.hub-landing__privacy\[aria-current="page"\]/);
  assert.match(css, /body:has\(\.hub-preview-bar:not\(\[hidden\]\)\) \.hub-landing \{[\s\S]*padding-bottom: 11rem;/);
  const sources = Array.from(html.matchAll(/<(?:script|link|img)[^>]+(?:src|href)="([^"]+)"/g)).map((m) => m[1]);
  sources.forEach(function (src) {
    if (src === "https://hubtracker.onrender.com/track.js") return;
    assert.doesNotMatch(src, /^(https?:)?\/\//, src);
  });
});

test("the tracker is the only remote script, and no sign-in script is present", function () {
  const html = helpers.read("index.html");
  assert.match(html, /<script async src="https:\/\/hubtracker\.onrender\.com\/track\.js" data-site="outpost-hub"><\/script>/);
  const sources = Array.from(html.matchAll(/<(?:script|link)[^>]+(?:src|href)="([^"]+)"/g)).map((m) => m[1]);
  sources.forEach(function (src) {
    if (src === "https://hubtracker.onrender.com/track.js") return;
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

test("the Outpost Learn more page is linked from the landing page at outpost/", function () {
  const html = helpers.read("outpost/index.html");
  const landing = helpers.read("index.html");
  const css = helpers.read("css/hub.css");
  assert.match(html, /<title>Outpost · Outpost Hub<\/title>/);
  assert.match(html, /class="hub-landing__head"/);
  assert.match(html, /class="brand hub-brand" href="\.\.\/"/);
  assert.match(html, /<span>The center of <em>your<\/em><\/span> <span>experimental network\.<\/span>/);
  assert.match(html, /Collect and manage experimental data locally with the Outpost Gateway,<br>with or without an internet connection\./);
  assert.doesNotMatch(html, /hub-outpost__lede[\s\S]*<em>/);
  assert.match(html, /fonts\/instrument-serif-latin-400-italic\.woff2/);
  assert.match(css, /\.hub-outpost__title em \{[\s\S]*font-family: "Instrument Serif"/);
  assert.doesNotMatch(css, /\.hub-outpost__lede \{[^}]*max-width:/);
  assert.doesNotMatch(css, /\.hub-outpost__title \{[^}]*max-width:/);
  assert.match(html, /data-outpost-hero-image/);
  assert.match(html, /src="\.\.\/img\/outpost-hero\.png"/);
  assert.match(html, /alt="Outpost Gateway collecting data from Hublink nodes"/);
  assert.match(html, /class="hub-outpost__hero-art"/);
  assert.doesNotMatch(html, /outpost-contours-hero-left|hub-outpost__hero-art--start/);
  assert.match(css, /url\("\.\.\/img\/outpost-contours-hero-right\.svg"\)/);
  assert.match(css, /\.hub-outpost__hero-art \{[\s\S]*background-size: auto 100%;/);
  assert.match(css, /\.hub-outpost__hero-art \{[\s\S]*100% \* 0\.21/);
  assert.doesNotMatch(css, /\.hub-outpost__hero-art \{[\s\S]*width: max\(0px, calc\(\(100vw - 100%\) \/ 2\)\);/);
  assert.doesNotMatch(css, /\.hub-outpost__hero-art \{[^}]*(?:linear-gradient|radial-gradient|filter:|box-shadow|opacity:)/);
  assert.ok(fs.existsSync(path.join(helpers.ROOT, "img/outpost-hero.png")));
  assert.ok(fs.existsSync(path.join(helpers.ROOT, "img/outpost-contours-hero-right.svg")));
  assert.match(html, /class="hub-landing__foot"/);
  assert.match(html, /Built by the <a href="https:\/\/neurotechhub\.wustl\.edu">Neurotech Hub<\/a>/);
  assert.doesNotMatch(html, /OutpostHub is built and maintained by the/);
  assert.match(html, /href="\.\.\/notices\/">Notices<\/a>/);
  assert.match(html, /href="\.\.\/privacy\/">Privacy<\/a>/);
  assert.match(html, /href="\.\.\/css\/hub\.css"/);
  assert.match(html, /src="\.\.\/js\/outpost-hero\.js"/);
  assert.match(helpers.read("js/outpost-hero.js"), /saturate\(/);
  assert.match(helpers.read("js/outpost-hero.js"), /var period = 7500;/);
  assert.match(helpers.read("js/outpost-hero.js"), /var low = 0\.34;/);
  assert.match(helpers.read("js/outpost-hero.js"), /var high = 1\.7;/);
  assert.match(helpers.read("js/outpost-hero.js"), /prefers-reduced-motion: reduce/);
  assert.ok(fs.existsSync(path.join(helpers.ROOT, "js/outpost-hero.js")));
  assert.match(css, /\.hub-outpost__hero \{[\s\S]*align-items: center;/);
  assert.match(css, /\.hub-outpost__hero \{[\s\S]*text-align: center;/);
  assert.doesNotMatch(css, /\.hub-outpost__hero \{[^}]*min-height:/);
  assert.doesNotMatch(css, /\.hub-outpost__hero \{[^}]*flex: 1;/);
  assert.match(html, /Your data, in one place\./);
  assert.match(html, /Outpost collects files wirelessly from nearby experimental devices and consolidates them onto a single removable USB drive/);
  assert.match(html, /class="hub-outpost__checks"/);
  assert.match(html, /M5 12\.5 9\.5 17 19 7/);
  assert.match(html, /Automatic data collection/);
  assert.match(html, /Removable USB storage/);
  assert.match(html, /Offline operation/);
  assert.match(css, /\.hub-outpost__checks \{[\s\S]*flex-direction: column;/);
  assert.match(css, /\.hub-outpost__checks \.icon \{[\s\S]*color: var\(--color-accent-fg\);/);
  assert.match(html, /Raspberry Pi · Bluetooth Low Energy · Docker/);
  assert.match(html, /href="https:\/\/github\.com\/Neurotech-Hub\/Hublink-Outpost-Setup"/);
  assert.match(html, /Outpost Gateway Setup/);
  assert.match(html, /src="\.\.\/img\/outpost-mark\.png"/);
  assert.match(html, /class="hub-outpost__wordmark">Outpost</);
  assert.doesNotMatch(html, /hub-outpost__lockup[\s\S]*by Hublink/);
  assert.match(html, /data-outpost-dashboard/);
  assert.match(html, /src="\.\.\/img\/outpost-dashboard\.png"/);
  assert.match(html, /alt="Outpost local dashboard for the Wheel pilot experiment"/);
  assert.ok(fs.existsSync(path.join(helpers.ROOT, "img/outpost-dashboard.png")));
  assert.match(html, /Built around your devices\./);
  assert.match(html, /The open-source Hublink Node library brings low-power wireless data transfer to SD card-based experimental devices/);
  assert.doesNotMatch(html, /ESP32-based reference platform|Local SD card logging|Configurable synchronization/);
  assert.match(html, /Currently supports the ESP32 \+ Arduino platform/);
  assert.doesNotMatch(html, /reference implementation, not required hardware/);
  assert.match(html, /href="https:\/\/github\.com\/Neurotech-Hub\/Hublink-Node"/);
  assert.match(html, /Explore Hublink Node/);
  assert.match(html, /data-outpost-nodes-art/);
  assert.match(html, /src="\.\.\/img\/outpost-devices\.png"/);
  assert.match(html, /alt="Geometric running wheel, feeder, and microSD card"/);
  assert.ok(fs.existsSync(path.join(helpers.ROOT, "img/outpost-devices.png")));
  assert.match(html, /Connect on your terms\./);
  assert.doesNotMatch(html, /Connect when you need to\./);
  assert.match(html, /operates entirely offline, with configurable local network access and optional password protection/);
  assert.match(html, /without exposing the gateway to the internet/);
  assert.match(html, /class="hub-outpost__hub">OutpostHub</);
  assert.doesNotMatch(html, /Your infrastructure\. Your storage\. Your data\./);
  assert.doesNotMatch(html, /hub-outpost__statement/);
  assert.match(html, /data-outpost-connect-art/);
  assert.match(html, /src="\.\.\/img\/outpost-secure\.png"/);
  assert.match(html, /alt="Outpost Gateway on a local network, publishing to cloud storage and a remote dashboard"/);
  assert.doesNotMatch(html, /Optional connectivity artwork/);
  assert.ok(fs.existsSync(path.join(helpers.ROOT, "img/outpost-secure.png")));
  assert.match(html, /class="hub-outpost__kicker">Neurotech Hub · WashU Medicine</);
  assert.match(html, /Build with us\./);
  assert.doesNotMatch(html, /Open infrastructure\. Expert support\./);
  assert.match(html, /The Neurotech Hub at WashU Medicine develops technologies for scalable experimental research\. Deploy independently or work with our engineers\./);
  assert.doesNotMatch(html, /Device integration|Hardware provisioning|Custom research engineering/);
  assert.match(html, /class="hub-outpost__invite" href="https:\/\/neurotechhub\.wustl\.edu"/);
  assert.match(html, /Work with the Neurotech Hub/);
  assert.doesNotMatch(html, /hub-outpost__section--close[\s\S]*hub-outpost__link/);
  assert.match(css, /\.hub-outpost__section--close::before \{[\s\S]*height: 1px;/);
  assert.match(css, /\.hub-outpost__kicker \{[\s\S]*text-transform: uppercase;/);
  assert.match(css, /\.hub-outpost__invite \{[\s\S]*border: 1px solid/);
  assert.match(css, /\.hub-outpost__invite \{[\s\S]*border-radius: var\(--radius-full\);/);
  assert.doesNotMatch(css, /\.hub-outpost__invite \{[^}]*border-radius: var\(--radius-sm\);/);
  assert.match(css, /\.hub-outpost__contour--end \{[\s\S]*display: none;/);
  assert.match(css, /@media \(max-width: 47\.99rem\) \{[\s\S]*\.hub-outpost__contour \{[\s\S]*background-size: auto min\(8\.5rem, 22vh\);/);
  assert.doesNotMatch(css, /\.hub-outpost__contour \{[^}]*background-size: auto 100%;/);
  assert.doesNotMatch(html, /utm_source=/);
  assert.doesNotMatch(html, />0[1-4]\.|THE GATEWAY|THE NODES/);
  assert.match(html, /class="hub-outpost__base"/);
  assert.doesNotMatch(html, /hub-outpost__section--split[\s\S]*hub-outpost__contour[\s\S]*hub-outpost__section--close/);
  assert.match(css, /url\("\.\.\/img\/outpost-contours-lower-left\.svg"\)/);
  assert.match(css, /url\("\.\.\/img\/outpost-contours-lower-right\.svg"\)/);
  assert.doesNotMatch(css, /\.hub-outpost__contour--end \{[^}]*scaleX\(-1\)/);
  assert.doesNotMatch(css, /\.hub-outpost__section--close \{[^}]*topo\.webp/);
  assert.ok(fs.existsSync(path.join(helpers.ROOT, "img/outpost-contours-lower-left.svg")));
  assert.ok(fs.existsSync(path.join(helpers.ROOT, "img/outpost-contours-lower-right.svg")));
  assert.match(css, /\.hub-outpost__section--split \{[\s\S]*minmax\(0, 0\.45fr\) minmax\(0, 0\.55fr\)/);
  assert.match(css, /\.hub-outpost__heading \{[\s\S]*clamp\(2rem, 1\.6rem \+ 1vw, 2\.5rem\)/);
  assert.ok(fs.existsSync(path.join(helpers.ROOT, "img/outpost-mark.png")));
  assert.match(landing, /<a class="hub-explore" href="outpost\/" data-explore/);
  assert.match(landing, /Explore Outpost Gateway/);
  assert.doesNotMatch(landing, /hub-explore"[^>]*data-get-started/);
  assert.ok(fs.existsSync(path.join(helpers.ROOT, "outpost/index.html")));
});

test("the notices page publishes Hub, Setup, and Gateway license texts", function () {
  const html = helpers.read("notices/index.html");
  assert.match(html, /<title>Notices · Outpost Hub<\/title>/);
  assert.match(html, /Licenses and third-party notices/);
  assert.match(html, /Outpost Gateway software is proprietary/);
  assert.match(html, /HUB-LICENSE\.txt/);
  assert.match(html, /SETUP-LICENSE\.txt/);
  assert.match(html, /GATEWAY-LICENSE\.md/);
  assert.match(html, /THIRD_PARTY_NOTICES\.txt/);
  assert.match(html, /sbom\.spdx\.json/);
  assert.match(html, /SHA256SUMS/);
  assert.match(html, /immutable image version and digest/);
  assert.ok(fs.existsSync(path.join(helpers.ROOT, "notices/THIRD_PARTY_NOTICES.txt")));
  assert.ok(fs.existsSync(path.join(helpers.ROOT, "notices/sbom.spdx.json")));
  assert.ok(fs.existsSync(path.join(helpers.ROOT, "notices/SHA256SUMS")));
  assert.ok(fs.existsSync(path.join(helpers.ROOT, "notices/GATEWAY-LICENSE.md")));
  assert.ok(fs.existsSync(path.join(helpers.ROOT, "LICENSE")));
  assert.match(helpers.read("LICENSE"), /Branding exclusion/);
  assert.match(helpers.read("notices/GATEWAY-LICENSE.md"), /Outpost Gateway Software License/);
  assert.match(html, /href="\.\.\/privacy\/">Privacy<\/a>/);
});

test("the Local preview bar appears only on a local host", function () {
  const ctx = helpers.context(["js/preview.js"]);
  assert.equal(ctx.OutpostHubPreview.isLocal("127.0.0.1"), true);
  assert.equal(ctx.OutpostHubPreview.isLocal("localhost"), true);
  assert.equal(ctx.OutpostHubPreview.isLocal("outposthub.org"), false);
});

test("the sample dashboard is marked so it is not taken for a live Gateway", function () {
  assert.match(helpers.read("js/preview.js"), /sample:\s*true/);
  assert.match(helpers.read("js/view.js"), /Sample · Outpost Hub/);
  assert.doesNotMatch(helpers.read("js/view.js"), /This is bundled example data/);
  assert.doesNotMatch(helpers.read("js/view.js"), /"Sample dashboard"/);
  assert.match(helpers.read("js/preview.js"), /function embedded/);
  assert.match(helpers.read("js/preview.js"), /startLanding/);
  assert.doesNotMatch(helpers.read("js/view.js"), /pageHead\(name/);
  assert.match(helpers.read("js/view.js"), /\["Provider", null, providerName, providerMark/);
  assert.match(helpers.read("js/view.js"), /visually-hidden", "Home"/);
  assert.match(helpers.read("js/view.js"), /hub-health__refresh/);
  assert.doesNotMatch(helpers.read("js/view.js"), /hub-home__bar/);
  assert.match(helpers.read("css/hub.css"), /data-remembered-section\]:not\(\[hidden\]\)/);
});
