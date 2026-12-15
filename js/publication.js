/* Publication reader for the Outpost Hub viewer.
   Parses the Gateway sample layout. Remote strings are treated as text. */
(function (root) {
  function isObject(value) {
    return value !== null && typeof value === "object" && !Array.isArray(value);
  }

  function asText(value) {
    return value == null ? "" : String(value);
  }

  function safeRelativePath(path) {
    if (typeof path !== "string" || !path) {
      return null;
    }
    if (path.charAt(0) === "/" || path.indexOf("\\") !== -1) {
      return null;
    }
    var parts = path.split("/");
    for (var i = 0; i < parts.length; i += 1) {
      if (!parts[i] || parts[i] === "." || parts[i] === "..") {
        return null;
      }
    }
    return path;
  }

  function parsePublication(manifest, status, experiments, files) {
    if (!isObject(manifest) || !isObject(status) || !isObject(experiments) || !isObject(files)) {
      return { available: false, error: "The publication files are missing or unreadable." };
    }
    if (manifest.schema !== 1) {
      return { available: false, error: "This publication schema is not supported." };
    }

    var snapshots = isObject(manifest.snapshots) ? manifest.snapshots : {};
    var statusPath = safeRelativePath(snapshots.status);
    var experimentsPath = safeRelativePath(snapshots.experiments);
    var filesPath = safeRelativePath(snapshots.files);
    if (!statusPath || !experimentsPath || !filesPath) {
      return { available: false, error: "The manifest snapshot paths are missing or invalid." };
    }

    var experimentRows = [];
    var experimentList = Array.isArray(experiments.experiments) ? experiments.experiments : [];
    for (var i = 0; i < experimentList.length; i += 1) {
      var item = experimentList[i];
      if (!isObject(item) || !item.name) {
        continue;
      }
      var devices = Array.isArray(item.devices) ? item.devices : [];
      experimentRows.push({
        name: asText(item.name),
        status: asText(item.status),
        devices: devices.map(asText).join(", "),
      });
    }

    var fileRows = [];
    var fileList = Array.isArray(files.files) ? files.files : [];
    for (var j = 0; j < fileList.length; j += 1) {
      var file = fileList[j];
      if (!isObject(file) || !file.path) {
        continue;
      }
      fileRows.push({
        path: asText(file.path),
        bytes: file.bytes,
      });
    }

    return {
      available: true,
      schema: 1,
      workspace: asText(manifest.workspace),
      generation: asText(manifest.generation),
      published_at: asText(manifest.published_at),
      service: asText(manifest.service),
      snapshots: {
        status: statusPath,
        experiments: experimentsPath,
        files: filesPath,
      },
      gateway_name: asText(status.gateway_name),
      collection: asText(status.collection),
      drive: asText(status.drive),
      last_file: asText(status.last_file),
      experiments: experimentRows,
      files: fileRows,
    };
  }

  function parseDashboard(payload) {
    if (!isObject(payload) || payload.schema !== 1 || payload.kind !== "anonymous-dashboard") {
      return { available: false, error: "The dashboard publication is missing or unreadable." };
    }
    if (!isObject(payload.status) || !isObject(payload.experiments) || !isObject(payload.files)) {
      return { available: false, error: "The dashboard publication is missing or unreadable." };
    }

    var experimentRows = [];
    var experimentList = Array.isArray(payload.experiments.experiments) ? payload.experiments.experiments : [];
    for (var i = 0; i < experimentList.length; i += 1) {
      var item = experimentList[i];
      if (!isObject(item) || !item.name) {
        continue;
      }
      var devices = Array.isArray(item.devices) ? item.devices : [];
      experimentRows.push({
        id: asText(item.id) || asText(item.name),
        name: asText(item.name),
        status: asText(item.status),
        devices: devices.map(asText).join(", "),
        deviceList: devices.map(asText),
      });
    }

    var fileRows = [];
    var fileList = Array.isArray(payload.files.files) ? payload.files.files : [];
    for (var j = 0; j < fileList.length; j += 1) {
      var file = fileList[j];
      if (!isObject(file) || !file.path) {
        continue;
      }
      fileRows.push({
        path: asText(file.path),
        bytes: file.bytes,
      });
    }

    var batteryRows = [];
    var deviceList = Array.isArray(payload.devices) ? payload.devices : [];
    for (var d = 0; d < deviceList.length; d += 1) {
      var device = deviceList[d];
      if (!isObject(device) || !device.id) {
        continue;
      }
      batteryRows.push({
        id: asText(device.id),
        battery: device.battery,
      });
    }

    var seriesRows = [];
    var seriesList = Array.isArray(payload.series) ? payload.series : [];
    for (var s = 0; s < seriesList.length; s += 1) {
      var series = seriesList[s];
      if (!isObject(series)) {
        continue;
      }
      var xs = Array.isArray(series.x) ? series.x : [];
      var ys = Array.isArray(series.y) ? series.y : [];
      var count = Math.min(xs.length, ys.length);
      seriesRows.push({
        experiment: asText(series.experiment),
        device: asText(series.device),
        points: count,
        last: ys.length ? ys[ys.length - 1] : "",
        times: xs.slice(0, count).map(asText),
        values: ys.slice(0, count).map(function (value) {
          var number = Number(value);
          return typeof value === "number" && isFinite(number) ? number : null;
        }),
      });
    }

    return {
      available: true,
      schema: 1,
      workspace: asText(payload.workspace),
      generation: asText(payload.generation),
      published_at: asText(payload.published_at),
      service: asText(payload.service),
      gateway_name: asText(payload.status.gateway_name),
      collection: asText(payload.status.collection),
      drive: asText(payload.status.drive),
      last_file: asText(payload.status.last_file),
      experiments: experimentRows,
      files: fileRows,
      batteries: batteryRows,
      series: seriesRows,
    };
  }

  function fetchJson(url) {
    return fetch(url, { cache: "no-store" }).then(function (response) {
      if (!response.ok) {
        throw new Error("The bundled sample could not be read.");
      }
      return response.json();
    });
  }

  function loadSample() {
    var base = "fixtures/sample/";
    return fetchJson(base + "manifest.json").then(function (manifest) {
      var parsed = parsePublication(manifest, {}, {}, {});
      if (!parsed.available && parsed.error !== "The publication files are missing or unreadable.") {
        return parsed;
      }
      var snapshots = isObject(manifest.snapshots) ? manifest.snapshots : {};
      var statusPath = safeRelativePath(snapshots.status);
      var experimentsPath = safeRelativePath(snapshots.experiments);
      var filesPath = safeRelativePath(snapshots.files);
      if (!statusPath || !experimentsPath || !filesPath) {
        return { available: false, error: "The manifest snapshot paths are missing or invalid." };
      }
      return Promise.all([
        fetchJson(base + statusPath),
        fetchJson(base + experimentsPath),
        fetchJson(base + filesPath),
      ]).then(function (parts) {
        return parsePublication(manifest, parts[0], parts[1], parts[2]);
      });
    }).catch(function () {
      return { available: false, error: "The bundled sample is missing." };
    });
  }

  root.OutpostHubPublication = {
    parsePublication: parsePublication,
    parseDashboard: parseDashboard,
    loadSample: loadSample,
    safeRelativePath: safeRelativePath,
  };
})(window);
