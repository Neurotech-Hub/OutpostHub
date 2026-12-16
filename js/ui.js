/* DOM versions of the Gateway's UI macros
   (Hublink-Gateway-Outpost outpost/web/templates/macros/ui.html), producing
   the same markup and classes so gateway/css/components.css styles them.
   Every remote value is set as text, never as HTML.

     OutpostHubUi.el(tag, className, text)
     icon(name) card(title, opts) facts(rows) empty(title, text, tone)
     banner(tone, title, text) status(state, label) meter(percent, label)
     time(epoch, show) path(value) badge(text, tone) tag(text)
     health(rows, disk, name) table(headers) fileSize(bytes) ago(epoch) */
(function (root) {
  var SVG = "http://www.w3.org/2000/svg";
  // The Gateway's glyphs (24px grid) used here.
  var GLYPHS = {
    home: "M3.5 10.25 12 3.5l8.5 6.75V19.5a1 1 0 0 1-1 1H15v-6H9v6H4.5a1 1 0 0 1-1-1z",
    experiments: "M9 3.5h6M10 3.5v6.25l-5.4 8.9A1.6 1.6 0 0 0 5.97 21h12.06a1.6 1.6 0 0 0 1.37-2.35L14 9.75V3.5M7.2 15h9.6",
    cloud: "M7 18.5h10.2a3.8 3.8 0 0 0 .5-7.55 5.6 5.6 0 0 0-10.75-1.2A4.15 4.15 0 0 0 7 18.5z",
    info: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 11v5M12 7.75h.01",
    check: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM8.5 12.25l2.5 2.5 4.5-5",
    alert: "M10.3 4.3 2.7 17.4a2 2 0 0 0 1.7 3h15.2a2 2 0 0 0 1.7-3L13.7 4.3a2 2 0 0 0-3.4 0zM12 9.5v4M12 16.75h.01",
    error: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM9.5 9.5l5 5M14.5 9.5l-5 5",
    chart: "M4 20h16M7.5 16.5v-5M12 16.5v-10M16.5 16.5v-7",
    clock: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7.5V12l3 2",
    pulse: "M3 12h3.5L9 5l6 14 2.5-7H21",
    person: "M12 11.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM5 20a7 7 0 0 1 14 0",
    signal: "M2.75 9.25a13.5 13.5 0 0 1 18.5 0M5.75 12.75a9 9 0 0 1 12.5 0M8.75 16.1a4.6 4.6 0 0 1 6.5 0M12 19.5h.01",
    usb: "M8 10.5h8V19a1.5 1.5 0 0 1-1.5 1.5h-5A1.5 1.5 0 0 1 8 19zM9.5 10.5v-7h5v7M11 6.5h.01M13 6.5h.01",
    disk: "M3.5 13.5 5.7 6a2 2 0 0 1 1.9-1.5h8.8a2 2 0 0 1 1.9 1.5l2.2 7.5M3.5 13.5h17v5a1.5 1.5 0 0 1-1.5 1.5H5a1.5 1.5 0 0 1-1.5-1.5zM7.5 17h.01M10.5 17h.01",
    chevron: "M9.5 6l6 6-6 6",
    refresh: "M19.5 11a7.5 7.5 0 0 0-13.4-4.6L4.5 8.5M4.5 4v4.5H9M4.5 13a7.5 7.5 0 0 0 13.4 4.6l1.6-2.1M19.5 20v-4.5H15",
    // Hub only: the landing page's gateway cards.
    chip: "M7.5 6h9A1.5 1.5 0 0 1 18 7.5v9a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 6 16.5v-9A1.5 1.5 0 0 1 7.5 6zM9.75 9.75h4.5v4.5h-4.5zM9.5 2.75V6M14.5 2.75V6M9.5 18v3.25M14.5 18v3.25M2.75 9.5H6M2.75 14.5H6M18 9.5h3.25M18 14.5h3.25",
    arrow: "M5 12h14M13 6l6 6-6 6",
  };
  var CONTROLS = {
    remove: "M4 4l8 8M12 4l-8 8",
  };

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) {
      node.className = className;
    }
    if (text != null) {
      node.textContent = String(text);
    }
    return node;
  }

  function icon(name) {
    var control = Object.prototype.hasOwnProperty.call(CONTROLS, name);
    var svg = document.createElementNS(SVG, "svg");
    svg.setAttribute("class", "icon");
    svg.setAttribute("viewBox", control ? "0 0 16 16" : "0 0 24 24");
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "1.75");
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("stroke-linejoin", "round");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("focusable", "false");
    var path = document.createElementNS(SVG, "path");
    path.setAttribute("d", control ? CONTROLS[name] : GLYPHS[name]);
    svg.appendChild(path);
    return svg;
  }

  // { id, flush, aside: Node, foot: Node } -> { node, body }
  function card(title, opts) {
    var o = opts || {};
    var section = el("section", "card" + (o.flush ? " card--flush" : ""));
    if (o.id) {
      section.id = o.id;
    }
    if (title) {
      var head = el("header", "card__head");
      var h = el("h2", "card__title", title);
      if (o.id) {
        h.id = o.id + "-title";
        section.setAttribute("aria-labelledby", h.id);
      }
      head.appendChild(h);
      if (o.aside) {
        var aside = el("div", "card__aside");
        aside.appendChild(o.aside);
        head.appendChild(aside);
      }
      section.appendChild(head);
    }
    var body = el("div", "card__body");
    section.appendChild(body);
    if (o.foot) {
      var foot = el("footer", "card__foot");
      foot.appendChild(o.foot);
      section.appendChild(foot);
    }
    return { node: section, body: body };
  }

  // rows: [[label, value (text or Node)]]
  function facts(rows) {
    var dl = el("dl", "facts");
    rows.forEach(function (row) {
      var item = el("div", "facts__item");
      item.appendChild(el("dt", "", row[0]));
      var dd = el("dd");
      append(dd, row[1]);
      item.appendChild(dd);
      dl.appendChild(item);
    });
    return dl;
  }

  function append(parent, value) {
    if (value && typeof value === "object" && value.nodeType) {
      parent.appendChild(value);
    } else {
      parent.textContent = value == null || value === "" ? "—" : String(value);
    }
    return parent;
  }

  function empty(title, text, tone) {
    var box = el("div", "empty" + (tone ? " empty--" + tone : ""));
    box.appendChild(el("p", "empty__title", title));
    if (text) {
      box.appendChild(el("p", "empty__text", text));
    }
    return box;
  }

  function banner(tone, title, text) {
    var glyph = { ok: "check", warn: "alert", error: "error" }[tone] || "info";
    var box = el("div", "banner banner--" + tone);
    box.setAttribute("role", tone === "error" ? "alert" : "status");
    var mark = el("span", "banner__icon");
    mark.appendChild(icon(glyph));
    box.appendChild(mark);
    var body = el("div", "banner__body");
    if (title) {
      body.appendChild(el("p", "banner__title", title));
    }
    var copy = el("div", "banner__text");
    if (text) {
      copy.appendChild(el("p", "", text));
    }
    body.appendChild(copy);
    box.appendChild(body);
    return box;
  }

  function status(state, label) {
    return el("span", "status status--" + state, label);
  }

  function meter(percent, label) {
    var value = Math.round(Math.max(0, Math.min(100, percent)));
    var node = el("span", "meter");
    node.setAttribute("role", "meter");
    node.setAttribute("aria-label", label);
    node.setAttribute("aria-valuemin", "0");
    node.setAttribute("aria-valuemax", "100");
    node.setAttribute("aria-valuenow", String(value));
    node.style.setProperty("--meter", value + "%");
    return node;
  }

  function batteryReading(level) {
    if (level == null) {
      return el("span", "muted", "Not reported");
    }
    var reading = el("span", "meter-reading");
    reading.appendChild(meter(level, "Battery"));
    reading.appendChild(el("span", "", Math.round(level) + "%"));
    return reading;
  }

  function pad2(n) {
    return n < 10 ? "0" + n : String(n);
  }

  function exact(epoch) {
    var d = new Date(epoch * 1000);
    return d.getFullYear() + "-" + pad2(d.getMonth() + 1) + "-" + pad2(d.getDate()) + " " + pad2(d.getHours()) + ":" + pad2(d.getMinutes()) + ":" + pad2(d.getSeconds());
  }

  function full(epoch) {
    return exact(epoch).slice(0, 16);
  }

  function ago(epoch, now) {
    var seconds = Math.round(((now || Date.now()) / 1000) - epoch);
    if (seconds < 0) {
      return full(epoch);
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

  // show: ago | full
  function time(epoch, show) {
    if (epoch == null) {
      return el("span", "muted", "None yet");
    }
    var node = el("time", "", show === "full" ? full(epoch) : ago(epoch));
    node.setAttribute("datetime", new Date(epoch * 1000).toISOString());
    node.title = exact(epoch);
    return node;
  }

  function epochOf(iso) {
    var at = Date.parse(iso);
    return isNaN(at) ? null : at / 1000;
  }

  function path(value) {
    var text = String(value);
    var cut = text.lastIndexOf("/");
    var node = el("span", "path");
    if (cut >= 0) {
      node.appendChild(el("span", "path__lead", text.slice(0, cut + 1)));
    }
    node.appendChild(document.createTextNode(text.slice(cut + 1)));
    return node;
  }

  function badge(text, tone) {
    return el("span", "badge badge--" + (tone || "neutral"), text);
  }

  function tag(text) {
    return el("span", "tag", text);
  }

  function fileSize(bytes) {
    var value = Number(bytes);
    if (bytes == null || !isFinite(value) || value < 0) {
      return "";
    }
    var units = ["B", "KB", "MB", "GB", "TB"];
    var i = 0;
    while (value >= 1024 && i < units.length - 1) {
      value /= 1024;
      i += 1;
    }
    return (i === 0 ? String(value) : value.toFixed(1)) + " " + units[i];
  }

  // The Gateway card at the foot of the sidebar. rows: [[label, state, text, glyph]];
  // a row with no state shows its text, or node, without a status dot.
  function health(rows, disk, name) {
    var summary = [name].concat(rows.map(function (row) { return row[0] + ": " + (row[2].nodeType ? row[2].textContent : row[2]); }));
    if (disk != null) {
      summary.push("Disk: " + Math.round(disk) + "% used");
    }
    var box = el("section", "health");
    box.setAttribute("aria-label", "Gateway");
    box.setAttribute("data-summary", summary.filter(Boolean).join("\n"));
    box.appendChild(el("p", "health__title", "Gateway"));
    if (name) {
      var title = el("p", "health__name", name);
      title.title = "Gateway name";
      box.appendChild(title);
    }
    var dl = el("dl", "health__list");
    rows.forEach(function (row) {
      var item = el("div", "health__row");
      var dt = el("dt");
      var glyph = el("span", "health__glyph");
      glyph.appendChild(row[3] && row[3].nodeType ? row[3] : icon(row[3]));
      dt.appendChild(glyph);
      dt.appendChild(el("span", "health__label", row[0]));
      var dd = el("dd", "health__state");
      dd.appendChild(row[1] ? status(row[1], row[2]) : row[2].nodeType ? row[2] : document.createTextNode(row[2]));
      item.appendChild(dt);
      item.appendChild(dd);
      dl.appendChild(item);
    });
    if (disk != null) {
      var meterRow = el("div", "health__row health__row--meter");
      var dt2 = el("dt");
      var glyph2 = el("span", "health__glyph");
      glyph2.appendChild(icon("disk"));
      dt2.appendChild(glyph2);
      dt2.appendChild(el("span", "health__label", "Disk"));
      var reading = el("dd", "health__reading num", Math.round(disk) + "%");
      reading.appendChild(el("span", "health__unit", " used"));
      var bar = el("dd", "health__meter");
      bar.appendChild(meter(disk, "Disk used"));
      meterRow.appendChild(dt2);
      meterRow.appendChild(reading);
      meterRow.appendChild(bar);
      dl.appendChild(meterRow);
    }
    box.appendChild(dl);
    return box;
  }

  // headers: [[text, className]] -> { node (the .table-wrap), body (tbody) }
  function table(headers, wrapClass) {
    var wrap = el("div", "table-wrap " + (wrapClass || "table-wrap--inset"));
    var t = el("table", "table table--stack");
    var head = el("thead");
    var row = el("tr");
    headers.forEach(function (header) {
      var th = el("th", header[1] || "", header[0]);
      th.setAttribute("scope", "col");
      row.appendChild(th);
    });
    head.appendChild(row);
    t.appendChild(head);
    var body = el("tbody");
    t.appendChild(body);
    wrap.appendChild(t);
    return { node: wrap, body: body };
  }

  // A <td> with the narrow-screen label the Gateway tables carry.
  function cell(label, value, className) {
    var td = el("td", className || "");
    if (label) {
      td.appendChild(el("span", "table__label", label));
    }
    if (value && typeof value === "object" && value.nodeType) {
      td.appendChild(value);
    } else {
      td.appendChild(document.createTextNode(value == null ? "" : String(value)));
    }
    return td;
  }

  root.OutpostHubUi = {
    el: el,
    icon: icon,
    card: card,
    facts: facts,
    empty: empty,
    banner: banner,
    status: status,
    meter: meter,
    batteryReading: batteryReading,
    time: time,
    epochOf: epochOf,
    ago: ago,
    path: path,
    badge: badge,
    tag: tag,
    fileSize: fileSize,
    health: health,
    table: table,
    cell: cell,
  };
})(window);
