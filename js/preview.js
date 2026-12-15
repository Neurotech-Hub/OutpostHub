/* Default page: a blurred sample of the monitoring layout behind Open a
   gateway, plus sample-state controls shown only on a local origin. */
(function (root) {
  var SAMPLE_URL = "fixtures/cloud/dashboard.json";
  var LOCAL_HOSTS = { "localhost": true, "127.0.0.1": true, "[::1]": true };
  var sample = null;

  function node(selector) {
    return document.querySelector(selector);
  }

  function isLocal(hostname) {
    return Boolean(LOCAL_HOSTS[String(hostname || "").toLowerCase()]);
  }

  function setPreview(on) {
    var monitor = node("[data-monitor]");
    var overlay = node("[data-open-page]");
    if (monitor) {
      if (on) {
        monitor.setAttribute("data-preview", "");
        monitor.setAttribute("aria-hidden", "true");
      } else {
        monitor.removeAttribute("data-preview");
        monitor.removeAttribute("aria-hidden");
      }
      monitor.inert = Boolean(on);
    }
    if (overlay) {
      overlay.hidden = !on;
    }
    if (on) {
      var input = node("[name=dashboardLink]");
      if (input && input.focus) {
        input.focus({ preventScroll: true });
      }
    }
  }

  function setStatus(label, tone) {
    var text = node("[data-status-label]");
    var dot = node("[data-status-dot]");
    if (text) {
      text.textContent = label;
    }
    if (dot) {
      dot.className = "status-dot" + (tone ? " status-dot--" + tone : "");
    }
  }

  function banner(selector, textSelector, message) {
    var box = node(selector);
    var text = node(textSelector);
    if (!box || !text) {
      return;
    }
    text.textContent = message || "";
    box.hidden = !message;
  }

  function clearBanners() {
    banner("[data-drive-error]", "[data-drive-error-text]", "");
    banner("[data-drive-ok]", "[data-drive-ok-text]", "");
    banner("[data-stale]", "[data-stale-text]", "");
  }

  function loadSample() {
    if (sample) {
      return Promise.resolve(sample);
    }
    return fetch(SAMPLE_URL, { cache: "no-store" }).then(function (response) {
      if (!response.ok) {
        throw new Error("The sample dashboard could not be read.");
      }
      return response.json();
    }).then(function (payload) {
      sample = root.OutpostHubPublication.parseDashboard(payload);
      return sample;
    }).catch(function () {
      return { available: false, error: "The sample dashboard could not be read." };
    });
  }

  function renderSample(label) {
    return loadSample().then(function (publication) {
      clearBanners();
      root.OutpostHubView.render(publication, label);
      setText("[data-service]", "Sample");
      setText("[data-destination]", "Bundled sample");
      setText("[data-refresh-status]", "—");
      setStatus("Sample", "");
      return publication;
    });
  }

  function setText(selector, value) {
    var target = node(selector);
    if (target) {
      target.textContent = value;
    }
  }

  function showSample() {
    setPreview(true);
    return renderSample("Sample data. Open a gateway to see its published dashboard.");
  }

  function openSample() {
    setPreview(false);
    return renderSample("Sample data. No provider was contacted.");
  }

  function staleSample() {
    return openSample().then(function () {
      setStatus("Sample", "warn");
      setText("[data-refresh-status]", "Stale");
      banner("[data-stale]", "[data-stale-text]", "The last publication is still shown. A later refresh did not succeed.");
    });
  }

  function missingSample() {
    setPreview(false);
    clearBanners();
    root.OutpostHubView.render({ available: false, error: "The publication is missing or unreadable." }, "Sample data. No provider was contacted.");
    setStatus("Unavailable", "error");
    setText("[data-refresh-status]", "Unavailable");
  }

  function clearRemembered() {
    if (root.OutpostHubOpen) {
      root.OutpostHubOpen.clear();
    }
  }

  var ACTIONS = {
    sample: showSample,
    open: openSample,
    stale: staleSample,
    missing: missingSample,
    clear: clearRemembered,
  };

  function startBar() {
    var bar = node("[data-preview-bar]");
    if (!bar || !isLocal(root.location.hostname)) {
      return;
    }
    bar.hidden = false;
    var buttons = bar.querySelectorAll("[data-preview-action]");
    for (var i = 0; i < buttons.length; i += 1) {
      buttons[i].addEventListener("click", function (event) {
        var action = ACTIONS[event.currentTarget.getAttribute("data-preview-action")];
        if (action) {
          action();
        }
      });
    }
  }

  function start() {
    startBar();
    return showSample();
  }

  root.OutpostHubPreview = {
    isLocal: isLocal,
    setPreview: setPreview,
    showSample: showSample,
    openSample: openSample,
    staleSample: staleSample,
    missingSample: missingSample,
    start: start,
  };
})(window);
