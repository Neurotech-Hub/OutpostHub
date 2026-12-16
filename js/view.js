/* Renders one dashboard into the Gateway's page layout. The route is the URL
   hash, so the link's query string stays intact:
     #home (or none)       gateway, KPI cards, device connections, recent files
     #experiments          the active experiments
     #experiments/<id>     one experiment: its plots and devices
     #experimenters/<name> one person's active experiments
   The page is redrawn only when the publication's generation or the route
   changes, so the minute poll does not redraw the plots. Banners and the
   sidebar Gateway card update on every read.

     OutpostHubView.show(update, opts)  update from OutpostHubSource;
                                        opts: { provider, onRefresh, onOpen, sample }
     OutpostHubView.route()             { view, id } */
(function (root) {
  var ui = root.OutpostHubUi;
  var PROVIDERS = { drive: "Google Drive", dropbox: "Dropbox", github: "GitHub" };
  var SVG = "http://www.w3.org/2000/svg";
  var PROVIDER_MARKS = {
    drive: {
      viewBox: "0 0 87.3 78",
      paths: [
        ["#0066da", "m6.6 66.85 3.85 6.65c.8 1.4 1.95 2.5 3.3 3.3l13.75-23.8h-27.5c0 1.55.4 3.1 1.2 4.5z"],
        ["#00ac47", "m43.65 25-13.75-23.8c-1.35.8-2.5 1.9-3.3 3.3l-25.4 44a9.06 9.06 0 0 0-1.2 4.5h27.5z"],
        ["#ea4335", "m73.55 76.8c1.35-.8 2.5-1.9 3.3-3.3l1.6-2.75 7.65-13.25c.8-1.4 1.2-2.95 1.2-4.5h-27.502l5.852 11.5z"],
        ["#00832d", "m43.65 25 13.75-23.8c-1.35-.8-2.9-1.2-4.5-1.2h-18.5c-1.6 0-3.15.45-4.5 1.2z"],
        ["#2684fc", "m59.8 53h-32.3l-13.75 23.8c1.35.8 2.9 1.2 4.5 1.2h50.8c1.6 0 3.15-.45 4.5-1.2z"],
        ["#ffba00", "m73.4 26.5-12.7-22c-.8-1.4-1.95-2.5-3.3-3.3l-13.75 23.8 16.15 28h27.45c0-1.55-.4-3.1-1.2-4.5z"],
      ],
    },
    dropbox: {
      viewBox: "0 0 24 24",
      paths: [["#0061ff", "M6 1.807 0 5.629l6 3.822 6.001-3.822zm12 0-6 3.822 6 3.822 6-3.822zM0 13.274l6 3.822 6.001-3.822L6 9.452zm18-3.822-6 3.822 6 3.822 6-3.822zM6 18.371l6.001 3.822 6-3.822-6-3.822z"]],
    },
    github: {
      viewBox: "0 0 24 24",
      mono: true,
      paths: [["currentColor", "M12 .5C5.73.5.5 5.73.5 12c0 5.08 3.29 9.39 7.86 10.91.58.1.79-.25.79-.56v-2c-3.2.7-3.87-1.37-3.87-1.37-.52-1.33-1.28-1.69-1.28-1.69-1.04-.71.08-.7.08-.7 1.15.08 1.76 1.18 1.76 1.18 1.03 1.76 2.69 1.25 3.35.96.1-.74.4-1.25.73-1.54-2.55-.29-5.24-1.28-5.24-5.69 0-1.26.45-2.29 1.18-3.1-.12-.29-.51-1.46.11-3.05 0 0 .97-.31 3.17 1.18a11 11 0 0 1 5.77 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.81 1.18 1.84 1.18 3.1 0 4.42-2.69 5.39-5.26 5.68.41.36.78 1.06.78 2.14v3.17c0 .31.21.67.8.56A11.5 11.5 0 0 0 23.5 12C23.5 5.73 18.27.5 12 .5z"]],
    },
  };
  var SECTIONS = { status: "status", gateway: "the gateway name", experiments: "experiments", plot_types: "plot types", devices: "devices", series: "plot data", files: "files" };
  var last = { key: "", update: null, opts: {} };
  var listening = false;

  function node(selector) {
    return document.querySelector(selector);
  }

  function clear(target) {
    while (target && target.firstChild) {
      target.removeChild(target.firstChild);
    }
    return target;
  }

  function decoded(text) {
    try {
      return decodeURIComponent(text);
    } catch (err) {
      return "";
    }
  }

  function route() {
    var hash = String((root.location && root.location.hash) || "");
    if (hash === "#experiments") {
      return { view: "experiments" };
    }
    if (hash.indexOf("#experiments/") === 0) {
      return { view: "experiment", id: decoded(hash.slice("#experiments/".length)) };
    }
    if (hash.indexOf("#experimenters/") === 0) {
      return { view: "experimenter", id: decoded(hash.slice("#experimenters/".length)) };
    }
    return { view: "home" };
  }

  function experimentHref(experiment) {
    return "#experiments/" + encodeURIComponent(experiment.id);
  }

  function personHref(name) {
    return "#experimenters/" + encodeURIComponent(name);
  }

  function countOf(n) {
    return n + " experiment" + (n === 1 ? "" : "s");
  }

  function findExperiment(publication, id) {
    var rows = publication.experiments || [];
    for (var i = 0; i < rows.length; i += 1) {
      if (rows[i].id === id) {
        return rows[i];
      }
    }
    return null;
  }

  function plotTypeName(publication, id) {
    var rows = publication.plotTypes || [];
    for (var i = 0; i < rows.length; i += 1) {
      if (rows[i].id === id) {
        return rows[i].name;
      }
    }
    return "";
  }

  /* ------------------------------------------------------------- shared */

  function pageHead(title, opts) {
    var o = opts || {};
    var head = ui.el("header", "page-head");
    var main = ui.el("div", "page-head__main");
    if (o.crumbs) {
      var ol = ui.el("ol", "crumbs");
      ol.setAttribute("aria-label", "Location");
      o.crumbs.forEach(function (crumb) {
        var li = ui.el("li");
        if (crumb[1]) {
          var a = ui.el("a", "", crumb[0]);
          a.href = crumb[1];
          li.appendChild(a);
        } else {
          var span = ui.el("span", "", crumb[0]);
          span.setAttribute("aria-current", "page");
          li.appendChild(span);
        }
        ol.appendChild(li);
      });
      main.appendChild(ol);
    }
    main.appendChild(ui.el("h1", "page-head__title", title));
    if (o.sub) {
      var sub = ui.el("p", "page-head__sub");
      o.sub.forEach(function (part, i) {
        if (i) {
          sub.appendChild(document.createTextNode(" · "));
        }
        sub.appendChild(typeof part === "string" ? document.createTextNode(part) : part);
      });
      main.appendChild(sub);
    }
    if (o.meta) {
      var meta = ui.el("div", "page-head__meta");
      meta.appendChild(o.meta);
      main.appendChild(meta);
    }
    head.appendChild(main);
    if (o.aside) {
      var aside = ui.el("div", "page-head__aside");
      aside.appendChild(o.aside);
      head.appendChild(aside);
    }
    return head;
  }

  function windowOf(experiment, openExpiry) {
    var box = ui.el("span", "experiment-meta__window");
    var start = ui.el("span", "nowrap");
    start.appendChild(experiment.start != null ? ui.time(experiment.start, "full") : ui.el("span", "muted", "All data"));
    var arrow = ui.el("span", "muted", "→");
    arrow.setAttribute("aria-hidden", "true");
    var end = ui.el("span", "nowrap");
    end.appendChild(experiment.expiry != null ? ui.time(experiment.expiry, "full") : ui.el("span", "muted", openExpiry || "Never"));
    box.appendChild(start);
    box.appendChild(document.createTextNode(" "));
    box.appendChild(arrow);
    box.appendChild(ui.el("span", "visually-hidden", "to"));
    box.appendChild(document.createTextNode(" "));
    box.appendChild(end);
    return box;
  }

  function expState(status) {
    var labels = { active: "Active", upcoming: "Upcoming", ended: "Ended", archived: "Archived" };
    return ui.el("span", "exp-state exp-state--" + status, labels[status] || status);
  }

  function plotTypeTag(name) {
    if (!name) {
      return ui.el("span", "muted", "No plot type");
    }
    var tag = ui.el("span", "plot-type-name");
    tag.appendChild(ui.icon("chart"));
    tag.appendChild(document.createTextNode(name));
    return tag;
  }

  // One or two names are written out; three or more become the first name and
  // "and N others". Each shown name links to that person's page.
  function people(names) {
    var box = ui.el("span", "experimenter-names");
    var shown = names.length <= 2 ? names : names.slice(0, 1);
    shown.forEach(function (name) {
      var a = ui.el("a", "experimenter-name");
      a.href = personHref(name);
      a.appendChild(ui.icon("person"));
      a.appendChild(document.createTextNode(name));
      box.appendChild(a);
    });
    if (names.length > 2) {
      var rest = ui.el("span", "", "and " + (names.length - 1) + " others");
      rest.title = names.slice(1).join(", ");
      box.appendChild(rest);
    }
    return box;
  }

  function filesCell(publication, device) {
    var files = root.OutpostHubPublication.filesOf(publication, device);
    if (!files) {
      return ui.el("span", "muted", "None");
    }
    return document.createTextNode(files.count + " file" + (files.count === 1 ? "" : "s") + " · " + ui.fileSize(files.totalSize));
  }

  function deviceTable(publication, devices, experimentId) {
    var table = ui.table([["Device", "col-main"], ["Battery"], ["Last connected"], ["Files"]]);
    table.node.querySelector("table").classList.add("table--compact");
    devices.forEach(function (device) {
      var row = root.OutpostHubPublication.deviceRow(publication, device) || { device: device, battery: null, lastConnected: null };
      var label = root.OutpostHubPublication.labelOf(publication, device, experimentId);
      var tr = ui.el("tr");
      var main = ui.el("td", "col-main");
      main.appendChild(ui.el("span", "mono", label));
      if (label !== device) {
        main.appendChild(ui.el("span", "table__note mono", device));
      }
      tr.appendChild(main);
      tr.appendChild(ui.cell("Battery", ui.batteryReading(row.battery)));
      var connected = ui.cell("Last connected", ui.time(row.lastConnected), "nowrap");
      if (row.lastConnected != null) {
        connected.appendChild(ui.el("span", "table__note", ui.time(row.lastConnected, "full").textContent));
      }
      tr.appendChild(connected);
      tr.appendChild(ui.cell("Files", filesCell(publication, device)));
      table.body.appendChild(tr);
    });
    return table.node;
  }

  function sectionMissing(title) {
    return ui.empty(title, "The Gateway could not read this part when it published. The rest of the dashboard is current.", "warn");
  }

  /* --------------------------------------------------------------- Home */

  function kpiCard(label, value, note, art, foot) {
    var c = ui.card(null, { foot: foot });
    var box = ui.el("div", "kpi-card");
    var stat = ui.el("div", "stat stat--kpi");
    var head = ui.el("div", "stat__head");
    head.appendChild(ui.el("h2", "stat__label", label));
    stat.appendChild(head);
    var row = ui.el("div", "stat__row");
    row.appendChild(ui.el("p", "stat__value" + (value == null ? " stat__value--unknown" : ""), value == null ? "n/a" : value));
    stat.appendChild(row);
    if (note) {
      stat.appendChild(ui.el("p", "stat__note", note));
    }
    box.appendChild(stat);
    var image = ui.el("span", "kpi-art kpi-art--" + art);
    image.setAttribute("aria-hidden", "true");
    box.appendChild(image);
    c.body.appendChild(box);
    return c.node;
  }

  function kpiFoot(tagText, link) {
    var foot = ui.el("div", "kpi-foot");
    foot.appendChild(ui.tag(tagText));
    if (link) {
      var a = ui.el("a", "btn btn--sm", link[0]);
      a.href = link[1];
      foot.appendChild(a);
    }
    return foot;
  }

  function providerMark(provider) {
    var mark = PROVIDER_MARKS[provider];
    if (!mark) {
      return ui.icon("cloud");
    }
    var svg = document.createElementNS(SVG, "svg");
    svg.setAttribute("class", mark.mono ? "cloud-logo cloud-logo--mono" : "cloud-logo");
    svg.setAttribute("viewBox", mark.viewBox);
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("focusable", "false");
    mark.paths.forEach(function (part) {
      var path = document.createElementNS(SVG, "path");
      path.setAttribute("fill", part[0]);
      path.setAttribute("d", part[1]);
      svg.appendChild(path);
    });
    return svg;
  }

  function renderHome(target, publication) {
    target.appendChild(ui.el("h1", "visually-hidden", "Home"));

    var grid = ui.el("div", "home-grid");
    var stats = ui.el("div", "home-grid__stats kpi-grid");
    var cards = ui.el("div", "kpi-grid__cards");
    var experiments = publication.experiments;
    var devices = publication.devices;
    var files = publication.files;
    var fileCount = null;
    var fileBytes = 0;
    if (files) {
      fileCount = 0;
      files.devices.forEach(function (row) {
        fileCount += row.count;
        fileBytes += row.totalSize;
      });
    }
    cards.appendChild(kpiCard("Devices", devices ? String(devices.length) : null, devices ? "In active experiments" : null, "nodes", kpiFoot("at publish")));
    cards.appendChild(kpiCard("Files", fileCount == null ? null : fileCount.toLocaleString("en-US"), files ? ui.fileSize(fileBytes) + " on the drive" : null, "transfers", kpiFoot("at publish")));
    cards.appendChild(kpiCard("Active experiments", experiments ? String(experiments.length) : null, experiments ? "Published from this Gateway" : null, "experiments", kpiFoot("at publish", ["View Experiments", "#experiments"])));
    stats.appendChild(cards);
    grid.appendChild(stats);

    var deviceCard = ui.card("Device connections", { id: "nodes", flush: true });
    if (!devices) {
      deviceCard.body.appendChild(sectionMissing("Device list unavailable"));
    } else if (!devices.length) {
      deviceCard.body.appendChild(ui.empty("No devices in active experiments", "Devices appear here once an active experiment lists them."));
    } else {
      deviceCard.body.appendChild(deviceTable(publication, devices.map(function (row) { return row.device; }), null));
    }
    var wide = ui.el("div", "home-grid__wide");
    wide.appendChild(deviceCard.node);
    grid.appendChild(wide);

    var recent = ui.card("Recent files", { id: "files", flush: true, aside: ui.el("span", "small muted", "Newest first. File contents stay on the Gateway.") });
    if (!files) {
      recent.body.appendChild(sectionMissing("File list unavailable"));
    } else if (!files.recent.length) {
      recent.body.appendChild(ui.empty("No files yet", "Files from devices in active experiments are listed here."));
    } else {
      var table = ui.table([["File", "col-main"], ["Size"], ["Modified"]]);
      table.node.querySelector("table").classList.add("table--compact");
      files.recent.forEach(function (row) {
        var tr = ui.el("tr");
        var main = ui.el("td", "col-main");
        main.appendChild(ui.path(row.path));
        tr.appendChild(main);
        tr.appendChild(ui.cell("Size", ui.fileSize(row.size), "num"));
        tr.appendChild(ui.cell("Modified", ui.time(ui.epochOf(row.modified)), "nowrap"));
        table.body.appendChild(tr);
      });
      recent.body.appendChild(table.node);
    }
    var wide2 = ui.el("div", "home-grid__wide");
    wide2.appendChild(recent.node);
    grid.appendChild(wide2);
    target.appendChild(grid);
  }

  /* -------------------------------------------------------- Experiments */

  function lastData(publication, experiment) {
    var latest = null;
    experiment.devices.forEach(function (device) {
      var files = root.OutpostHubPublication.filesOf(publication, device);
      if (files && files.latestMtime != null && (latest == null || files.latestMtime > latest)) {
        latest = files.latestMtime;
      }
    });
    return latest;
  }

  function renderExperiments(target, publication) {
    target.appendChild(ui.el("h1", "visually-hidden", "Experiments"));
    var rows = publication.experiments;
    var count = rows ? rows.length + " active" : "";
    var c = ui.card("Experiments", { id: "experiments", flush: true, aside: ui.el("span", "small muted", count) });
    if (!rows) {
      c.body.appendChild(sectionMissing("Experiments unavailable"));
    } else if (!rows.length) {
      c.body.appendChild(ui.empty("No active experiments", "Only active experiments are published. Experiments that are upcoming, ended, or archived stay on the Gateway."));
    } else {
      var table = ui.table([["Experiment", "col-main"], ["Experimenter"], ["Window"], ["Plot type"], ["Devices"], ["Last data"]], "table-wrap--inset experiments-list");
      rows.forEach(function (experiment) {
        var tr = ui.el("tr");
        var main = ui.el("td", "col-main");
        var link = ui.el("a", "table__name");
        link.href = experimentHref(experiment);
        link.appendChild(ui.icon("experiments"));
        link.appendChild(document.createTextNode(experiment.name));
        main.appendChild(link);
        tr.appendChild(main);
        tr.appendChild(ui.cell("Experimenter", experiment.experimenters.length ? people(experiment.experimenters) : ui.el("span", "muted", "None")));
        tr.appendChild(ui.cell("Window", windowOf(experiment)));
        tr.appendChild(ui.cell("Plot type", plotTypeTag(plotTypeName(publication, experiment.plotType))));
        tr.appendChild(ui.cell("Devices", String(experiment.devices.length), "num"));
        tr.appendChild(ui.cell("Last data", ui.time(lastData(publication, experiment)), "nowrap"));
        table.body.appendChild(tr);
      });
      c.body.appendChild(table.node);
    }
    target.appendChild(c.node);
  }

  /* --------------------------------------------------------- Experiment */

  function renderExperiment(target, publication, id) {
    var experiment = findExperiment(publication, id);
    if (!experiment) {
      target.appendChild(pageHead("Experiment not found", { crumbs: [["Experiments", "#experiments"]] }));
      var missing = ui.card(null);
      missing.body.appendChild(ui.empty("Experiment not found", "This dashboard has no active experiment at that address. Only active experiments are published.", "error"));
      target.appendChild(missing.node);
      return;
    }
    var meta = ui.el("div", "experiment-meta");
    if (experiment.experimenters.length) {
      meta.appendChild(people(experiment.experimenters));
    }
    meta.appendChild(windowOf(experiment, "No expiry"));
    meta.appendChild(expState(experiment.status));
    meta.appendChild(plotTypeTag(plotTypeName(publication, experiment.plotType)));
    target.appendChild(pageHead(experiment.name, { crumbs: [["Experiments", "#experiments"]], meta: meta }));

    var zone = root.OutpostHubPlots.zoneName();
    var plots = ui.card("Plots", { id: "plots", aside: ui.el("span", "small muted", "Your time" + (zone ? ", " + zone : "")) });
    var entry = publication.series ? publication.series[experiment.id] : null;
    if (!publication.series) {
      plots.body.appendChild(sectionMissing("Plot data unavailable"));
    } else if (!experiment.devices.length) {
      plots.body.appendChild(ui.empty("Nothing to plot yet", "This experiment has no devices."));
    } else if (!entry || !entry.plots.length) {
      plots.body.appendChild(ui.empty("No time plots", "This experiment's plot type has no time plots with columns. Histograms stay on the Gateway's own pages."));
    } else {
      var host = ui.el("div");
      plots.body.appendChild(host);
      root.OutpostHubPlots.render(host, experiment, entry, function (device) {
        return root.OutpostHubPublication.labelOf(publication, device, experiment.id);
      });
    }
    target.appendChild(plots.node);

    var n = experiment.devices.length;
    var devices = ui.card("Devices", { id: "devices", flush: true, aside: ui.el("span", "small muted", n + " device" + (n === 1 ? "" : "s")) });
    if (!n) {
      devices.body.appendChild(ui.empty("No devices in this experiment", "Devices are added on the Gateway."));
    } else {
      devices.body.appendChild(deviceTable(publication, experiment.devices, experiment.id));
    }
    target.appendChild(devices.node);
  }

  /* ------------------------------------------------------- Experimenters */

  function fact(label, value) {
    var row = ui.el("div");
    row.appendChild(ui.el("dt", "", label));
    var dd = ui.el("dd");
    dd.appendChild(typeof value === "string" ? document.createTextNode(value) : value);
    row.appendChild(dd);
    return row;
  }

  function renderExperimenter(target, publication, name) {
    var rows = root.OutpostHubPublication.experimentsOf(publication, name);
    if (!rows.length) {
      target.appendChild(pageHead("Experimenter not found", { crumbs: [["Experiments", "#experiments"]] }));
      var missing = ui.card(null);
      missing.body.appendChild(ui.empty("Experimenter not found", "No active experiment lists this name. Only active experiments are published.", "error"));
      target.appendChild(missing.node);
      return;
    }
    var key = String(name).trim().toLowerCase();
    var spelled = rows[0].experimenters.filter(function (item) { return item.toLowerCase() === key; })[0];
    target.appendChild(pageHead(spelled, { crumbs: [["Experiments", "#experiments"]] }));
    var cards = ui.el("div", "experimenter-cards");
    rows.forEach(function (experiment) {
      var a = ui.el("a", "card experimenter-card");
      a.href = experimentHref(experiment);
      var head = ui.el("span", "experimenter-card__head");
      var title = ui.el("span", "experimenter-card__name");
      title.appendChild(ui.icon("experiments"));
      title.appendChild(document.createTextNode(experiment.name));
      head.appendChild(title);
      head.appendChild(expState(experiment.status));
      a.appendChild(head);
      var facts = ui.el("dl", "experimenter-card__facts");
      var n = experiment.devices.length;
      var latest = lastData(publication, experiment);
      facts.appendChild(fact("Window", windowOf(experiment)));
      facts.appendChild(fact("Plot type", plotTypeTag(plotTypeName(publication, experiment.plotType))));
      facts.appendChild(fact("Devices", n + " device" + (n === 1 ? "" : "s")));
      facts.appendChild(fact("Last data", latest != null ? ui.time(latest) : ui.el("span", "muted", "None yet")));
      a.appendChild(facts);
      cards.appendChild(a);
    });
    target.appendChild(cards);
  }

  /* ----------------------------------------------------- shell and banners */

  function setNav(view) {
    var current = view === "home" ? "home" : "experiments";
    var items = document.querySelectorAll("[data-nav]");
    for (var i = 0; i < items.length; i += 1) {
      var on = items[i].getAttribute("data-nav") === current;
      items[i].classList.toggle("nav__item--active", on);
      var link = items[i].querySelector(".nav__link");
      if (link) {
        if (on) {
          link.setAttribute("aria-current", "page");
        } else {
          link.removeAttribute("aria-current");
        }
      }
    }
  }

  function renderSidebar(publication) {
    var wrap = node("[data-sidebar-active]");
    var list = clear(node("[data-sidebar-active-list]"));
    var rows = (publication && publication.experiments) || [];
    if (list) {
      rows.slice(0, 8).forEach(function (experiment) {
        var li = ui.el("li");
        var a = ui.el("a");
        a.href = experimentHref(experiment);
        a.appendChild(ui.icon("experiments"));
        a.appendChild(document.createTextNode(experiment.name));
        li.appendChild(a);
        list.appendChild(li);
      });
      if (rows.length > 8) {
        var more = ui.el("li");
        var all = ui.el("a", "", "All experiments");
        all.href = "#experiments";
        more.appendChild(all);
        list.appendChild(more);
      }
    }
    if (wrap) {
      wrap.hidden = !rows.length;
    }
    var everyone = publication && publication.experiments ? root.OutpostHubPublication.people(publication) : [];
    var peopleList = clear(node("[data-sidebar-people-list]"));
    if (peopleList) {
      everyone.forEach(function (person) {
        var li = ui.el("li");
        var a = ui.el("a");
        a.href = personHref(person.name);
        a.appendChild(ui.icon("person"));
        a.appendChild(ui.el("span", "", person.name));
        a.appendChild(ui.el("span", "sidebar-list__count", countOf(person.count)));
        li.appendChild(a);
        peopleList.appendChild(li);
      });
    }
    var peopleWrap = node("[data-sidebar-people]");
    if (peopleWrap) {
      peopleWrap.hidden = !everyone.length;
    }
    var health = clear(node("[data-health]"));
    if (!health) {
      return;
    }
    if (!publication) {
      return;
    }
    var status = publication.status;
    var rowsOut = [];
    var disk = null;
    var checked = ui.epochOf(publication.checkedAt || publication.publishedAt);
    if (PROVIDERS[last.opts.provider]) {
      var providerName = ui.el("span", "health__provider", PROVIDERS[last.opts.provider]);
      rowsOut.push(["Provider", null, providerName, providerMark(last.opts.provider)]);
    }
    if (checked != null) {
      rowsOut.push(["Updated", null, ui.time(checked), "clock"]);
    }
    if (status) {
      rowsOut.push(["Health", status.health.state, status.health.label, "pulse"]);
      disk = status.diskPercent;
    }
    var card = ui.health(rowsOut, disk, publication.gateway.name);
    var refresh = ui.el("button", "btn btn--sm hub-health__refresh");
    refresh.type = "button";
    refresh.appendChild(ui.icon("refresh"));
    refresh.appendChild(ui.el("span", "", "Refresh"));
    refresh.setAttribute("aria-label", "Refresh");
    refresh.addEventListener("click", function () {
      if (last.opts.onRefresh) {
        last.opts.onRefresh();
      }
    });
    card.appendChild(refresh);
    health.appendChild(card);
  }

  function renderBanners(update, opts) {
    var box = clear(node("[data-banners]"));
    if (!box) {
      return;
    }
    if (update.state === "stale") {
      var text = (update.error ? update.error + " " : "") + "The dashboard below is from the last good read" + (update.readAt ? ", " + ui.ago(update.readAt / 1000) : "") + ".";
      box.appendChild(ui.banner("warn", "Showing the last good read", text));
    }
    var publication = update.publication;
    if (publication && publication.unavailable.length) {
      var names = publication.unavailable.map(function (name) { return SECTIONS[name] || name; });
      box.appendChild(ui.banner("warn", "Part of this dashboard is missing", "When it published, the Gateway could not read " + names.join(", ") + "."));
    }
  }

  function renderFooter(publication) {
    var meta = clear(node("[data-footer-meta]"));
    if (!meta || !publication) {
      return;
    }
    var parts = [];
    if (publication.generation) {
      parts.push("Generation " + publication.generation);
    }
    if (publication.status && publication.status.version) {
      parts.push("Outpost " + publication.status.version);
    }
    meta.textContent = parts.join(" · ");
  }

  function renderState(target, update, opts) {
    var c = ui.card(null);
    if (update.state === "loading") {
      c.body.appendChild(ui.empty("Loading the dashboard", "Reading dashboard.json from " + (PROVIDERS[opts.provider] || "the link") + "."));
    } else {
      var box = ui.empty("Dashboard unavailable", update.error || "The dashboard could not be read.", "error");
      var actions = ui.el("div", "empty__actions");
      var again = ui.el("button", "btn", "Try again");
      again.type = "button";
      again.addEventListener("click", function () {
        if (opts.onRefresh) {
          opts.onRefresh();
        }
      });
      var other = ui.el("button", "btn", "Open another gateway");
      other.type = "button";
      other.addEventListener("click", function () {
        if (opts.onOpen) {
          opts.onOpen();
        }
      });
      actions.appendChild(again);
      actions.appendChild(other);
      box.appendChild(actions);
      c.body.appendChild(box);
    }
    target.appendChild(c.node);
  }

  function draw() {
    var update = last.update;
    var opts = last.opts;
    var target = node("[data-content]");
    if (!update || !target) {
      return;
    }
    var where = route();
    var publication = update.publication;
    var key = (publication ? publication.generation + "|" + publication.publishedAt : update.state) + "|" + where.view + "|" + (where.id || "");
    renderBanners(update, opts);
    renderSidebar(publication);
    renderFooter(publication);
    setNav(where.view);
    if (key === last.key) {
      return;
    }
    last.key = key;
    clear(target);
    if (!publication) {
      renderState(target, update, opts);
      return;
    }
    if (opts.sample) {
      document.title = "Sample · Outpost Hub";
    } else if (publication.gateway.name) {
      document.title = publication.gateway.name + " · Outpost Hub";
    }
    if (where.view === "experiments") {
      renderExperiments(target, publication);
    } else if (where.view === "experiment") {
      renderExperiment(target, publication, where.id);
    } else if (where.view === "experimenter") {
      renderExperimenter(target, publication, where.id);
    } else {
      renderHome(target, publication);
    }
  }

  function show(update, opts) {
    last.update = update;
    last.opts = opts || last.opts || {};
    if (!listening && root.addEventListener) {
      listening = true;
      root.addEventListener("hashchange", function () {
        draw();
        if (root.scrollTo) {
          root.scrollTo(0, 0);
        }
      });
    }
    draw();
  }

  root.OutpostHubView = {
    show: show,
    route: route,
  };
})(window);
