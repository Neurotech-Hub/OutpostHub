/* Home, Experiments, and experiment views for one parsed dashboard
   publication. Remote text is always assigned as text. The view lives in the
   URL hash (#home, #experiments, #experiments/<id>) so the dashboard query
   string stays intact. Plots load Plotly on demand. */
(function (root) {
  var PLOTLY_URL = "https://cdn.plot.ly/plotly-3.3.1.min.js";
  var TRACE_COLORS = ["#ff6005", "#60a5fa", "#4ade80", "#facc15", "#c084fc", "#f472b6", "#2dd4bf", "#fb923c"];
  var current = null;
  var lastRoute = { view: "home" };
  var plotlyPromise = null;
  var listening = false;

  function node(selector) {
    return document.querySelector(selector);
  }

  function setText(selector, value) {
    var target = node(selector);
    if (target) {
      target.textContent = value == null || value === "" ? "—" : String(value);
    }
    return target;
  }

  function clear(target) {
    if (target) {
      target.textContent = "";
    }
  }

  function element(tag, className, text) {
    var item = document.createElement(tag);
    if (className) {
      item.className = className;
    }
    if (text != null) {
      item.textContent = String(text);
    }
    return item;
  }

  function relativeTime(iso, now) {
    var at = Date.parse(iso);
    if (!iso || isNaN(at)) {
      return "";
    }
    var seconds = Math.round(((now || Date.now()) - at) / 1000);
    if (seconds < 0) {
      return iso;
    }
    if (seconds < 60) {
      return "just now";
    }
    if (seconds < 3600) {
      return Math.floor(seconds / 60) + " min ago";
    }
    if (seconds < 86400) {
      return Math.floor(seconds / 3600) + " h ago";
    }
    return Math.floor(seconds / 86400) + " d ago";
  }

  function fileSize(bytes) {
    var value = Number(bytes);
    if (bytes == null || bytes === "" || !isFinite(value) || value < 0) {
      return "";
    }
    if (value < 1024) {
      return value + " B";
    }
    if (value < 1024 * 1024) {
      return (value / 1024).toFixed(1) + " KB";
    }
    return (value / (1024 * 1024)).toFixed(1) + " MB";
  }

  function battery(value) {
    var level = Number(value);
    if (value == null || value === "" || !isFinite(level)) {
      return null;
    }
    return Math.max(0, Math.min(100, Math.round(level)));
  }

  function setCount(selector, count) {
    var target = node(selector);
    if (target) {
      target.textContent = String(count);
    }
  }

  function empty(list, text) {
    list.appendChild(element("li", "row-list__empty muted", text));
  }

  function batteryReading(batteryRows, id) {
    for (var i = 0; i < batteryRows.length; i += 1) {
      if (batteryRows[i].id === id) {
        return batteryRows[i].battery;
      }
    }
    return null;
  }

  function deviceRow(id, batteryValue, known) {
    var item = element("li", "row-list__item");
    item.appendChild(element("span", "mono", id));
    if (!known) {
      item.appendChild(element("span", "small muted", "No reading yet"));
      return item;
    }
    var level = battery(batteryValue);
    var meter = element("span", "meter");
    meter.setAttribute("role", "img");
    meter.setAttribute("aria-label", level == null ? "Battery unknown" : "Battery " + level + "%");
    var fill = element("span", "meter__fill");
    fill.style.width = (level == null ? 0 : level) + "%";
    meter.appendChild(fill);
    var reading = element("span", "device-battery");
    reading.appendChild(meter);
    reading.appendChild(element("span", "num small", level == null ? "—" : level + "%"));
    item.appendChild(reading);
    return item;
  }

  function renderDevices(rows) {
    var list = node("[data-devices]");
    if (!list) {
      return;
    }
    clear(list);
    setCount("[data-device-count]", rows.length);
    if (!rows.length) {
      empty(list, "No devices in this publication.");
      return;
    }
    rows.forEach(function (row) {
      list.appendChild(deviceRow(row.id, row.battery, true));
    });
  }

  function experimentHref(experiment) {
    return "#experiments/" + encodeURIComponent(experiment.id);
  }

  function renderHomeExperiments(rows) {
    var list = node("[data-experiments]");
    if (!list) {
      return;
    }
    clear(list);
    setCount("[data-experiment-count]", rows.length);
    if (!rows.length) {
      empty(list, "No experiments in this publication.");
      return;
    }
    rows.forEach(function (row) {
      var item = element("li", "row-list__item");
      var main = element("span", "row-list__main");
      var link = element("a", "row-list__title", row.name);
      link.href = experimentHref(row);
      main.appendChild(link);
      if (row.devices) {
        main.appendChild(element("span", "mono small muted", row.devices));
      }
      item.appendChild(main);
      if (row.status) {
        item.appendChild(element("span", "badge", row.status));
      }
      list.appendChild(item);
    });
  }

  function fact(list, label, value, className) {
    var wrap = element("div");
    wrap.appendChild(element("dt", "", label));
    wrap.appendChild(element("dd", className || "", value));
    list.appendChild(wrap);
  }

  function renderExperimentCards(publication) {
    var cards = node("[data-experiment-cards]");
    var none = node("[data-experiments-empty]");
    if (!cards) {
      return;
    }
    clear(cards);
    var rows = publication.experiments || [];
    if (none) {
      none.hidden = rows.length > 0;
    }
    rows.forEach(function (row) {
      var card = element("a", "card experiment-card");
      card.href = experimentHref(row);
      var head = element("span", "experiment-card__head");
      head.appendChild(element("span", "experiment-card__name", row.name));
      if (row.status) {
        head.appendChild(element("span", "badge", row.status));
      }
      card.appendChild(head);
      var facts = element("dl", "experiment-card__facts");
      var devices = row.deviceList || [];
      fact(facts, "Devices", devices.length ? String(devices.length) : "None");
      var series = seriesFor(publication, row);
      fact(facts, "Series", series.length ? String(series.length) : "None");
      var last = series.length ? series[series.length - 1] : null;
      fact(facts, "Last point", last && last.times && last.times.length ? relativeOrIso(last.times[last.times.length - 1]) : "—");
      card.appendChild(facts);
      if (row.devices) {
        card.appendChild(element("span", "mono small muted", row.devices));
      }
      cards.appendChild(card);
    });
  }

  function relativeOrIso(iso) {
    return relativeTime(iso) || iso;
  }

  function seriesFor(publication, experiment) {
    return (publication.series || []).filter(function (row) {
      return row.experiment === experiment.name || (row.experimentId && row.experimentId === experiment.id);
    });
  }

  function renderFiles(rows) {
    var list = node("[data-files]");
    if (!list) {
      return;
    }
    clear(list);
    setCount("[data-file-count]", rows.length);
    if (!rows.length) {
      empty(list, "No files in this publication.");
      return;
    }
    rows.forEach(function (row) {
      var item = element("li", "row-list__item");
      item.appendChild(element("span", "mono", row.path));
      item.appendChild(element("span", "num small muted", fileSize(row.bytes)));
      list.appendChild(item);
    });
  }

  function route() {
    var hash = String((root.location && root.location.hash) || "");
    if (hash === "#experiments") {
      return { view: "experiments" };
    }
    if (hash.indexOf("#experiments/") === 0) {
      var id = hash.slice("#experiments/".length);
      try {
        id = decodeURIComponent(id);
      } catch (err) {
        id = "";
      }
      return { view: "experiment", id: id };
    }
    if (hash === "" || hash === "#" || hash === "#home") {
      return { view: "home" };
    }
    return lastRoute;
  }

  function showView(name) {
    var views = document.querySelectorAll("[data-view]");
    for (var i = 0; i < views.length; i += 1) {
      views[i].hidden = views[i].getAttribute("data-view") !== name;
    }
    var navName = name === "home" ? "home" : "experiments";
    var links = document.querySelectorAll("[data-nav]");
    for (var j = 0; j < links.length; j += 1) {
      if (links[j].getAttribute("data-nav") === navName) {
        links[j].setAttribute("aria-current", "page");
      } else {
        links[j].removeAttribute("aria-current");
      }
    }
  }

  function loadPlotly() {
    if (root.Plotly) {
      return Promise.resolve(root.Plotly);
    }
    if (plotlyPromise) {
      return plotlyPromise;
    }
    plotlyPromise = new Promise(function (resolve, reject) {
      var script = document.createElement("script");
      script.src = PLOTLY_URL;
      script.async = true;
      script.onload = function () {
        if (root.Plotly) {
          resolve(root.Plotly);
        } else {
          reject(new Error("Plotly did not start."));
        }
      };
      script.onerror = function () {
        plotlyPromise = null;
        reject(new Error("Plotly could not be loaded."));
      };
      document.head.appendChild(script);
    });
    return plotlyPromise;
  }

  function cssVar(name, fallback) {
    if (!root.getComputedStyle) {
      return fallback;
    }
    var value = root.getComputedStyle(document.documentElement).getPropertyValue(name);
    return value && value.trim() ? value.trim() : fallback;
  }

  function plotStatus(message) {
    var status = node("[data-plot-status]");
    if (status) {
      status.textContent = message || "";
      status.hidden = !message;
    }
  }

  function drawPlot(experiment, rows) {
    var host = node("[data-experiment-plot]");
    if (!host) {
      return;
    }
    if (host.__experiment === experiment.id && host.childNodes && host.childNodes.length && root.Plotly) {
      root.Plotly.Plots.resize(host);
    }
    host.__experiment = experiment.id;
    if (!rows.length) {
      if (root.Plotly && root.Plotly.purge) {
        root.Plotly.purge(host);
      }
      plotStatus("No series for this experiment in this publication.");
      return;
    }
    plotStatus("Loading plot…");
    loadPlotly().then(function (Plotly) {
      if (host.__experiment !== experiment.id) {
        return;
      }
      var traces = rows.map(function (row, index) {
        return {
          type: "scatter",
          mode: "lines+markers",
          name: row.device || "Series",
          x: row.times || [],
          y: row.values || [],
          line: { color: TRACE_COLORS[index % TRACE_COLORS.length], width: 2 },
          marker: { size: 5 },
        };
      });
      var grid = cssVar("--color-border", "#29333e");
      var layout = {
        paper_bgcolor: "rgba(0,0,0,0)",
        plot_bgcolor: "rgba(0,0,0,0)",
        font: { family: cssVar("--font-ui", "Inter, sans-serif"), color: cssVar("--color-text-secondary", "#c1c9d2"), size: 12 },
        margin: { l: 48, r: 16, t: 8, b: 40 },
        hovermode: "x unified",
        legend: { orientation: "h", y: 1.12, x: 0 },
        xaxis: { type: "date", gridcolor: grid, zeroline: false },
        yaxis: { gridcolor: grid, zeroline: false },
      };
      Plotly.react(host, traces, layout, { displayModeBar: false, responsive: true });
      plotStatus("");
    }).catch(function (error) {
      if (host.__experiment === experiment.id) {
        plotStatus((error && error.message) || "The plot could not be drawn.");
      }
    });
  }

  function renderExperiment(publication, id) {
    var experiments = publication.experiments || [];
    var experiment = null;
    for (var i = 0; i < experiments.length; i += 1) {
      if (experiments[i].id === id) {
        experiment = experiments[i];
      }
    }
    if (!experiment) {
      showView("missing-experiment");
      return;
    }
    showView("experiment");
    setText("[data-experiment-name]", experiment.name);
    var badge = node("[data-experiment-status]");
    if (badge) {
      badge.textContent = experiment.status || "";
      badge.hidden = !experiment.status;
    }
    setText("[data-experiment-devices]", experiment.devices);
    var list = node("[data-experiment-device-list]");
    if (list) {
      clear(list);
      var ids = experiment.deviceList || [];
      if (!ids.length) {
        empty(list, "No devices in this experiment.");
      }
      ids.forEach(function (deviceId) {
        var known = (publication.batteries || []).some(function (row) {
          return row.id === deviceId;
        });
        list.appendChild(deviceRow(deviceId, batteryReading(publication.batteries || [], deviceId), known));
      });
    }
    drawPlot(experiment, seriesFor(publication, experiment));
  }

  function renderRoute() {
    var views = document.querySelectorAll("[data-view]");
    if (!current || !current.available) {
      for (var i = 0; i < views.length; i += 1) {
        views[i].hidden = true;
      }
      return;
    }
    var where = route();
    lastRoute = where;
    if (where.view === "experiments") {
      showView("experiments");
    } else if (where.view === "experiment") {
      renderExperiment(current, where.id);
    } else {
      showView("home");
    }
  }

  function render(publication, sourceLabel) {
    var content = node("[data-publication]");
    var missing = node("[data-publication-missing]");
    if (!listening && root.addEventListener) {
      listening = true;
      root.addEventListener("hashchange", renderRoute);
    }
    setText("[data-source]", sourceLabel || "Published dashboard.");
    current = publication && publication.available ? publication : null;
    if (!current) {
      if (content) {
        content.hidden = true;
      }
      if (missing) {
        missing.hidden = false;
      }
      setText("[data-publication-missing-text]", (publication && publication.error) || "The publication is missing or unreadable.");
      setText("[data-gateway]", "Gateway");
      setText("[data-published]", "");
      renderRoute();
      return;
    }
    if (content) {
      content.hidden = false;
    }
    if (missing) {
      missing.hidden = true;
    }
    setText("[data-gateway]", publication.gateway_name);
    setText("[data-experiments-gateway]", publication.gateway_name);
    setText("[data-generation]", publication.generation);
    setText("[data-collection]", publication.collection);
    setText("[data-drive]", publication.drive);
    setText("[data-last-file]", publication.last_file);
    var published = setText("[data-published]", relativeTime(publication.published_at) || publication.published_at);
    if (published && published.setAttribute && publication.published_at) {
      published.setAttribute("datetime", publication.published_at);
      published.setAttribute("title", publication.published_at);
    }
    var experiments = publication.experiments || [];
    setCount("[data-nav-experiment-count]", experiments.length);
    renderDevices(publication.batteries || []);
    renderHomeExperiments(experiments);
    renderExperimentCards(publication);
    renderFiles(publication.files || []);
    renderRoute();
  }

  root.OutpostHubView = {
    render: render,
    route: route,
    relativeTime: relativeTime,
    fileSize: fileSize,
  };
})(window);
