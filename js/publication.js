/* Reads one published dashboard.json: schema 2, kind "outpost-dashboard".
   Anything else is refused. The shape is described in docs/dashboard-schema.md.
   Remote strings stay text, numbers are checked, and a section the Gateway
   could not read arrives as null and is named in unavailable.

     OutpostHubPublication.parse(payload) -> { available: true, ... } or
                                             { available: false, error } */
(function (root) {
  var SCHEMA = 2;
  var KIND = "outpost-dashboard";
  var STATES = { ok: true, idle: true, warn: true, error: true };

  function isObject(value) {
    return value !== null && typeof value === "object" && !Array.isArray(value);
  }

  function text(value) {
    return value == null ? "" : String(value);
  }

  function number(value) {
    return typeof value === "number" && isFinite(value) ? value : null;
  }

  function list(value) {
    return Array.isArray(value) ? value : [];
  }

  function own(object, key) {
    return Object.prototype.hasOwnProperty.call(object, key);
  }

  // A map from remote keys, safe for keys such as "__proto__".
  function table() {
    return Object.create(null);
  }

  function status(value) {
    if (!isObject(value)) {
      return null;
    }
    var health = isObject(value.health) ? value.health : {};
    var disk = isObject(value.disk) ? number(value.disk.percent_used) : null;
    var version = isObject(value.version) ? text(value.version.app) : "";
    return {
      health: {
        state: STATES[health.state] ? health.state : "idle",
        label: text(health.label) || "Unknown",
      },
      diskPercent: disk == null ? null : Math.max(0, Math.min(100, disk * 100)),
      version: version,
    };
  }

  // Names as the Gateway lists them: trimmed, a string read as one name, and a
  // repeat ignoring case dropped so the first spelling stays.
  function names(value) {
    var seen = {};
    var raw = typeof value === "string" ? [value] : list(value);
    return raw.map(function (name) {
      return text(name).trim();
    }).filter(function (name) {
      var key = name.toLowerCase();
      if (!name || seen[key]) {
        return false;
      }
      seen[key] = true;
      return true;
    });
  }

  function experiments(value) {
    return list(value).filter(function (row) {
      return isObject(row) && row.id && row.name;
    }).map(function (row) {
      return {
        id: text(row.id),
        name: text(row.name),
        experimenters: names(row.experimenter),
        start: number(row.start),
        expiry: number(row.expiry),
        devices: list(row.devices).map(text).filter(Boolean),
        plotType: text(row.plot_type),
        status: text(row.status),
      };
    });
  }

  function devices(value) {
    return list(value).filter(function (row) {
      return isObject(row) && row.device;
    }).map(function (row) {
      return {
        device: text(row.device),
        deviceId: text(row.device_id),
        battery: number(row.battery_level),
        lastConnected: number(row.last_connected),
        batteryHistory: list(row.battery_history).filter(isObject).map(function (point) {
          return { t: number(point.t), level: number(point.level) };
        }).filter(function (point) {
          return point.t != null && point.level != null;
        }),
      };
    });
  }

  function plotTypes(value) {
    return list(value).filter(function (row) {
      return isObject(row) && row.id;
    }).map(function (row) {
      return { id: text(row.id), name: text(row.name) };
    });
  }

  function plotColumns(value) {
    return list(value).filter(function (col) {
      return isObject(col) && col.key;
    }).map(function (col) {
      return {
        key: text(col.key),
        plot: col.plot === "bar" ? "bar" : "line",
        axis: col.axis === "right" ? "right" : "left",
      };
    });
  }

  function plots(value) {
    return list(value).filter(function (plot) {
      return isObject(plot) && plot.kind === "time";
    }).map(function (plot) {
      return {
        id: text(plot.id),
        title: text(plot.title),
        width: plot.width === "half" ? "half" : "full",
        columns: plotColumns(plot.series),
      };
    }).filter(function (plot) {
      return plot.columns.length > 0;
    });
  }

  function points(value) {
    if (!isObject(value)) {
      return null;
    }
    var x = list(value.x).map(number);
    var mean = list(value.mean).map(number);
    var min = list(value.min).map(number);
    var max = list(value.max).map(number);
    var n = list(value.n).map(number);
    var count = Math.min(x.length, mean.length, min.length, max.length, n.length);
    var out = { x: [], mean: [], min: [], max: [], n: [] };
    for (var i = 0; i < count; i += 1) {
      if (x[i] == null) {
        continue;
      }
      out.x.push(x[i]);
      out.mean.push(mean[i]);
      out.min.push(min[i]);
      out.max.push(max[i]);
      out.n.push(n[i]);
    }
    return out.x.length ? out : null;
  }

  function seriesEntry(value) {
    var labels = table();
    var byDevice = table();
    if (isObject(value.labels)) {
      Object.keys(value.labels).forEach(function (device) {
        labels[device] = text(value.labels[device]) || device;
      });
    }
    if (isObject(value.devices)) {
      Object.keys(value.devices).forEach(function (device) {
        var columns = value.devices[device];
        if (!isObject(columns)) {
          return;
        }
        var kept = table();
        var any = false;
        Object.keys(columns).forEach(function (key) {
          var read = points(columns[key]);
          if (read) {
            kept[key] = read;
            any = true;
          }
        });
        if (any) {
          byDevice[device] = kept;
        }
      });
    }
    return {
      plots: plots(value.plots),
      labels: labels,
      step: number(value.step),
      devices: byDevice,
    };
  }

  function series(value) {
    var out = table();
    Object.keys(value).forEach(function (id) {
      if (isObject(value[id])) {
        out[id] = seriesEntry(value[id]);
      }
    });
    return out;
  }

  function files(value) {
    return {
      devices: list(value.devices).filter(function (row) {
        return isObject(row) && row.device;
      }).map(function (row) {
        return {
          device: text(row.device),
          count: number(row.count) || 0,
          totalSize: number(row.total_size) || 0,
          latestMtime: number(row.latest_mtime),
        };
      }),
      recent: list(value.recent).filter(function (row) {
        return isObject(row) && row.path;
      }).map(function (row) {
        return {
          path: text(row.path),
          device: text(row.device),
          size: number(row.size),
          modified: text(row.mtime_iso),
          kind: text(row.kind),
        };
      }),
    };
  }

  function parse(payload) {
    if (!isObject(payload) || payload.schema !== SCHEMA || payload.kind !== KIND) {
      return { available: false, error: "This file is not an Outpost dashboard this Hub can read." };
    }
    var gateway = isObject(payload.gateway) ? payload.gateway : {};
    if (!gateway.id) {
      return { available: false, error: "The dashboard does not name its Gateway." };
    }
    return {
      available: true,
      generation: text(payload.generation),
      publishedAt: text(payload.published_at),
      checkedAt: text(payload.checked_at),
      service: text(payload.service),
      gateway: { id: text(gateway.id), name: text(gateway.name) },
      status: status(payload.status),
      experiments: Array.isArray(payload.experiments) ? experiments(payload.experiments) : null,
      devices: Array.isArray(payload.devices) ? devices(payload.devices) : null,
      plotTypes: plotTypes(payload.plot_types),
      series: isObject(payload.series) ? series(payload.series) : null,
      files: isObject(payload.files) ? files(payload.files) : null,
      unavailable: list(payload.unavailable).map(text),
    };
  }

  // The display label for a device folder: the experiment's label, then the
  // device id the Gateway reported, then the folder.
  function labelOf(publication, device, experimentId) {
    var entry = publication.series && experimentId && own(publication.series, experimentId) ? publication.series[experimentId] : null;
    if (entry && entry.labels[device]) {
      return entry.labels[device];
    }
    var row = deviceRow(publication, device);
    return (row && row.deviceId) || device;
  }

  function deviceRow(publication, device) {
    var rows = publication.devices || [];
    for (var i = 0; i < rows.length; i += 1) {
      if (rows[i].device === device) {
        return rows[i];
      }
    }
    return null;
  }

  // Each experimenter on the published experiments with how many they are on,
  // in name order. A name is matched ignoring case; the first spelling wins.
  function people(publication) {
    var byKey = table();
    (publication.experiments || []).forEach(function (experiment) {
      experiment.experimenters.forEach(function (name) {
        var key = name.toLowerCase();
        if (!byKey[key]) {
          byKey[key] = { name: name, count: 0 };
        }
        byKey[key].count += 1;
      });
    });
    return Object.keys(byKey).sort(function (a, b) {
      return a < b ? -1 : a > b ? 1 : byKey[a].name < byKey[b].name ? -1 : 1;
    }).map(function (key) {
      return byKey[key];
    });
  }

  function experimentsOf(publication, name) {
    var key = String(name || "").trim().toLowerCase();
    return (publication.experiments || []).filter(function (experiment) {
      return key && experiment.experimenters.some(function (item) {
        return item.toLowerCase() === key;
      });
    });
  }

  function filesOf(publication, device) {
    var rows = (publication.files && publication.files.devices) || [];
    for (var i = 0; i < rows.length; i += 1) {
      if (rows[i].device === device) {
        return rows[i];
      }
    }
    return null;
  }

  root.OutpostHubPublication = {
    SCHEMA: SCHEMA,
    KIND: KIND,
    parse: parse,
    labelOf: labelOf,
    deviceRow: deviceRow,
    filesOf: filesOf,
    people: people,
    experimentsOf: experimentsOf,
  };
})(window);
