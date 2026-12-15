/* Experiment plots, drawn as the Gateway's experiment page draws them
   (outpost/web/static/js/experiment_plots.js): one chart per time plot in the
   plot type's layout, one trace per device and column. Line columns are the
   mean with a shaded min to max band; bar columns are mean bars. With more
   than one device, a device keeps its color (Outpost.chartTheme.color, in
   experiment order) on every chart and the later columns of a plot are
   dashed. With one device, each column takes the next color. A right-axis
   column reads against yaxis2. The device key hides or shows a device on
   every chart; double-click shows only that device.

   Times are drawn in this browser's time zone. Plotly (the Gateway's copy
   under gateway/vendor/) loads the first time a plot is drawn.

     OutpostHubPlots.render(host, experiment, entry, labelOf) -> Promise
     OutpostHubPlots.traces(...), layout(...), wallClock(epoch)  for tests */
(function (root) {
  var PLOTLY_SRC = "gateway/vendor/plotly/plotly-basic.min.js";
  var BAND_ALPHA = 0.16;
  var DASHES = ["solid", "dash", "dot", "dashdot", "longdash", "longdashdot"];
  var DASH_ARRAYS = { dash: "9 9", dot: "3 3", dashdot: "9 3 3 3", longdash: "15 15", longdashdot: "15 6 3 6" };
  var UNIFIED_MAX = 8;
  var SVG = "http://www.w3.org/2000/svg";
  var plotlyLoading = null;
  var hiddenByExperiment = Object.create(null);

  function theme() {
    return (root.Outpost && root.Outpost.chartTheme) || null;
  }

  function colorOf(index) {
    var ct = theme();
    return ct ? ct.color(index) : ["#e64b17", "#60a5fa", "#4ade80", "#facc15"][index % 4];
  }

  function fade(color, alpha) {
    var ct = theme();
    return ct ? ct.fade(color, alpha) : color;
  }

  function pad2(n) {
    return n < 10 ? "0" + n : String(n);
  }

  // Epoch seconds -> "YYYY-MM-DD HH:MM:SS" in this browser's zone, which
  // Plotly draws as is on a date axis.
  function wallClock(epoch) {
    var d = new Date(epoch * 1000);
    return d.getFullYear() + "-" + pad2(d.getMonth() + 1) + "-" + pad2(d.getDate()) + " " +
      pad2(d.getHours()) + ":" + pad2(d.getMinutes()) + ":" + pad2(d.getSeconds());
  }

  function zoneName() {
    try {
      return Intl.DateTimeFormat().resolvedOptions().timeZone || "";
    } catch (err) {
      return "";
    }
  }

  function loadPlotly() {
    if (root.Plotly) {
      return Promise.resolve(root.Plotly);
    }
    if (plotlyLoading) {
      return plotlyLoading;
    }
    plotlyLoading = new Promise(function (resolve, reject) {
      var script = document.createElement("script");
      script.src = PLOTLY_SRC;
      script.async = true;
      script.onload = function () {
        if (root.Plotly) {
          resolve(root.Plotly);
        } else {
          plotlyLoading = null;
          reject(new Error("The plotting library did not start."));
        }
      };
      script.onerror = function () {
        plotlyLoading = null;
        reject(new Error("The plotting library could not be loaded."));
      };
      document.head.appendChild(script);
    });
    return plotlyLoading;
  }

  function lineDash(columnIndex) {
    return DASHES[columnIndex % DASHES.length];
  }

  function pointsOf(entry, device, key) {
    var columns = entry.devices[device];
    return columns && columns[key] ? columns[key] : null;
  }

  function hasPoints(entry, device, cols) {
    return cols.some(function (col) {
      return Boolean(pointsOf(entry, device, col.key));
    });
  }

  function safeLabel(label) {
    return String(label).replace(/[<>&]/g, "");
  }

  function traces(entry, devices, cols, hidden, labelOf) {
    var out = [];
    var shared = cols.length > 1;
    var byColumn = devices.length === 1 && shared;
    devices.forEach(function (device, index) {
      if (hidden[device]) {
        return;
      }
      var deviceLabel = labelOf(device);
      cols.forEach(function (col, columnIndex) {
        var points = pointsOf(entry, device, col.key);
        if (!points) {
          return;
        }
        var color = colorOf(byColumn ? columnIndex : index);
        var label = shared ? deviceLabel + " · " + col.key : deviceLabel;
        var x = points.x.map(wallClock);
        var range = points.min.map(function (lo, i) {
          return [lo, points.max[i], points.n[i]];
        });
        var hover = "%{y:.4~g}  (min %{customdata[0]:.4~g}, max %{customdata[1]:.4~g}, %{customdata[2]} values)<extra>" + safeLabel(label) + "</extra>";
        var onAxis = col.axis === "right" ? { yaxis: "y2" } : {};
        if (col.plot === "bar") {
          out.push(Object.assign({ type: "bar", name: label, meta: device, showlegend: false, x: x, y: points.mean, customdata: range, hovertemplate: hover, marker: { color: color } }, onAxis));
          return;
        }
        var band = Object.assign({ type: "scatter", mode: "lines", x: x, line: { width: 0, color: color }, legendgroup: device, showlegend: false, hoverinfo: "skip" }, onAxis);
        out.push(Object.assign({}, band, { y: points.min }));
        out.push(Object.assign({}, band, { y: points.max, fill: "tonexty", fillcolor: fade(color, BAND_ALPHA) }));
        out.push(Object.assign({
          type: "scatter",
          mode: points.x.length > 1 ? "lines" : "lines+markers",
          name: label,
          meta: device,
          showlegend: false,
          legendgroup: device,
          x: x,
          y: points.mean,
          customdata: range,
          hovertemplate: hover,
          line: { color: color, width: 2, dash: byColumn ? "solid" : lineDash(columnIndex) },
          marker: { color: color, size: 6 },
        }, onAxis));
      });
    });
    return out;
  }

  // One X range for every chart, so the stack lines up: the experiment
  // window, narrowed to the data where a bound is open.
  function xRange(entry, experiment) {
    var lo = Infinity;
    var hi = -Infinity;
    Object.keys(entry.devices).forEach(function (device) {
      var columns = entry.devices[device];
      Object.keys(columns).forEach(function (key) {
        var xs = columns[key].x;
        lo = Math.min(lo, xs[0]);
        hi = Math.max(hi, xs[xs.length - 1] + (entry.step || 0));
      });
    });
    if (!isFinite(lo)) {
      return null;
    }
    if (experiment && experiment.start != null) {
      lo = Math.min(lo, experiment.start);
    }
    if (experiment && experiment.expiry != null) {
      hi = experiment.expiry;
    }
    return hi > lo ? [lo, hi] : null;
  }

  function axisTitles(cols) {
    var right = cols.filter(function (col) { return col.axis === "right"; });
    var left = cols.filter(function (col) { return col.axis !== "right"; });
    var names = function (list) { return list.map(function (col) { return col.key; }).join(", "); };
    return { left: names(left.length ? left : cols), right: right.length ? names(right) : null };
  }

  function layout(cols, range, hovermode) {
    var titles = axisTitles(cols);
    var spec = {
      margin: { l: 16, r: 16, t: 8, b: 8 },
      barmode: "group",
      hovermode: hovermode,
      showlegend: false,
      xaxis: {
        type: "date",
        range: range ? [wallClock(range[0]), wallClock(range[1])] : undefined,
        autorange: !range,
      },
      yaxis: { rangemode: "normal", title: { text: titles.left } },
    };
    if (titles.right !== null) {
      spec.yaxis2 = { overlaying: "y", side: "right", showgrid: false, rangemode: "normal", title: { text: titles.right } };
    }
    var ct = theme();
    return ct ? ct.layout(spec) : spec;
  }

  function config() {
    var ct = theme();
    return ct ? ct.config() : { displayModeBar: false, displaylogo: false, responsive: true };
  }

  /* ---------------------------------------------------------------- markup */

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

  function lineSample(color, dash, bar) {
    var svg = document.createElementNS(SVG, "svg");
    svg.setAttribute("class", "plot-key__sample");
    svg.setAttribute("viewBox", "0 0 32 8");
    svg.setAttribute("aria-hidden", "true");
    var mark = document.createElementNS(SVG, bar ? "rect" : "line");
    if (bar) {
      mark.setAttribute("x", "10");
      mark.setAttribute("y", "0");
      mark.setAttribute("width", "12");
      mark.setAttribute("height", "8");
      mark.setAttribute("rx", "2");
      mark.setAttribute("fill", color);
    } else {
      mark.setAttribute("x1", "0");
      mark.setAttribute("y1", "4");
      mark.setAttribute("x2", "32");
      mark.setAttribute("y2", "4");
      mark.setAttribute("stroke", color);
      mark.setAttribute("stroke-width", "2");
      if (DASH_ARRAYS[dash]) {
        mark.setAttribute("stroke-dasharray", DASH_ARRAYS[dash]);
      }
    }
    svg.appendChild(mark);
    return svg;
  }

  function placeholder(mount, title, detail) {
    mount.textContent = "";
    var box = el("div", "chart__placeholder");
    box.appendChild(el("p", "chart__placeholder-title", title));
    if (detail) {
      box.appendChild(el("p", "", detail));
    }
    mount.appendChild(box);
  }

  function columnKey(cols, byColumn) {
    var row = el("p", "plot-key plot-key--columns");
    cols.forEach(function (col, columnIndex) {
      var item = el("span", "plot-key__column");
      item.appendChild(lineSample(byColumn ? colorOf(columnIndex) : "currentColor", byColumn ? "solid" : lineDash(columnIndex), col.plot === "bar"));
      item.appendChild(el("span", "mono", col.key));
      row.appendChild(item);
    });
    return row;
  }

  function deviceKey(devices, hidden, labelOf, onToggle) {
    var key = el("div", "plot-key plot-key--devices");
    var list = el("div", "plot-key__list");
    list.setAttribute("role", "group");
    list.setAttribute("aria-label", "Devices");
    devices.forEach(function (device, index) {
      var label = labelOf(device);
      var shown = !hidden[device];
      var button = el("button", "plot-key__item");
      button.type = "button";
      button.setAttribute("aria-pressed", shown ? "true" : "false");
      button.title = (shown ? "Hide " : "Show ") + label + (label !== device ? " (" + device + ")" : "");
      button.appendChild(lineSample(colorOf(index), "solid", false));
      button.appendChild(el("span", "plot-key__label", label));
      button.addEventListener("click", function (event) {
        onToggle(device, event.detail >= 2);
      });
      list.appendChild(button);
    });
    key.appendChild(list);
    return key;
  }

  function render(host, experiment, entry, labelOf) {
    host.textContent = "";
    var hidden = hiddenByExperiment[experiment.id] || (hiddenByExperiment[experiment.id] = Object.create(null));
    var devices = experiment.devices;
    var plotted = devices.filter(function (device) {
      return entry.plots.some(function (plot) {
        return hasPoints(entry, device, plot.columns);
      });
    });
    var layoutBox = el("div", "plot-layout");
    if (plotted.length) {
      layoutBox.appendChild(deviceKey(plotted, hidden, labelOf, function (device, only) {
        if (only) {
          var others = plotted.filter(function (other) { return other !== device; });
          var isolated = others.every(function (other) { return hidden[other]; });
          Object.keys(hidden).forEach(function (name) { delete hidden[name]; });
          if (!isolated) {
            others.forEach(function (other) { hidden[other] = true; });
          }
        } else if (hidden[device]) {
          delete hidden[device];
        } else {
          hidden[device] = true;
        }
        render(host, experiment, entry, labelOf);
      }));
    }
    var stack = el("div", "plot-stack");
    layoutBox.appendChild(stack);
    host.appendChild(layoutBox);
    var range = xRange(entry, experiment);
    var mounts = entry.plots.map(function (plot) {
      var item = el("div", "plot-stack__item plot-stack__item--" + plot.width);
      if (plot.title) {
        item.appendChild(el("p", "plot-stack__title", plot.title));
      }
      if (plot.columns.length > 1) {
        item.appendChild(columnKey(plot.columns, devices.length === 1));
      }
      var chart = el("div", "chart");
      var mount = el("div", "chart__plot");
      chart.appendChild(mount);
      item.appendChild(chart);
      stack.appendChild(item);
      var keys = plot.columns.map(function (col) { return col.key; }).join(", ");
      var any = devices.some(function (device) { return hasPoints(entry, device, plot.columns); });
      if (!any) {
        placeholder(mount, "No " + keys + " data in this publication", "The Gateway publishes up to 200 points per column for the experiment window.");
        return null;
      }
      placeholder(mount, plot.title || keys, "Loading the plot.");
      return { mount: mount, plot: plot };
    }).filter(Boolean);
    if (!mounts.length) {
      return Promise.resolve();
    }
    return loadPlotly().then(function (Plotly) {
      if (!host.isConnected && host.isConnected !== undefined) {
        return null;
      }
      return Promise.all(mounts.map(function (item) {
        var data = traces(entry, devices, item.plot.columns, hidden, labelOf);
        var named = data.filter(function (trace) { return trace.name; }).length;
        item.mount.textContent = "";
        return Plotly.react(item.mount, data, layout(item.plot.columns, range, named <= UNIFIED_MAX ? "x unified" : "closest"), config());
      }));
    }).catch(function (error) {
      mounts.forEach(function (item) {
        placeholder(item.mount, "The plot could not be drawn", (error && error.message) || "The plotting library did not load.");
      });
    });
  }

  root.OutpostHubPlots = {
    render: render,
    traces: traces,
    layout: layout,
    xRange: xRange,
    wallClock: wallClock,
    zoneName: zoneName,
  };
})(window);
