/* Anonymous Drive dashboard reader. No GIS, OAuth, or Picker on this path. */
(function (root) {
  var FILES_URL = "https://www.googleapis.com/drive/v3/files";
  var POLL_MS = 60000;
  var lastGood = null;
  var lastGoodAt = 0;
  var requestCount = 0;
  var inFlight = false;
  var pollTimer = 0;
  var fileId = "";
  var resourceKey = "";

  var els = {
    statusDot: document.querySelector("[data-status-dot]"),
    statusLabel: document.querySelector("[data-status-label]"),
    scope: document.querySelector("[data-scope]"),
    destination: document.querySelector("[data-destination]"),
    connect: document.querySelector("[data-connect]"),
    pickFolder: document.querySelector("[data-pick-folder]"),
    pickFiles: document.querySelector("[data-pick-files]"),
    refresh: document.querySelector("[data-refresh]"),
    disconnect: document.querySelector("[data-disconnect]"),
    connectHelp: document.querySelector("[data-connect-help]"),
    setup: document.querySelector("[data-setup]"),
    folderForm: document.querySelector("[data-folder-form]"),
    driveError: document.querySelector("[data-drive-error]"),
    driveErrorText: document.querySelector("[data-drive-error-text]"),
    driveOk: document.querySelector("[data-drive-ok]"),
    driveOkText: document.querySelector("[data-drive-ok-text]"),
    source: document.querySelector("[data-source]"),
    publication: document.querySelector("[data-publication]"),
    missing: document.querySelector("[data-publication-missing]"),
    generation: document.querySelector("[data-generation]"),
    published: document.querySelector("[data-published]"),
    gateway: document.querySelector("[data-gateway]"),
    collection: document.querySelector("[data-collection]"),
    drive: document.querySelector("[data-drive]"),
    lastFile: document.querySelector("[data-last-file]"),
    experiments: document.querySelector("[data-experiments]"),
    files: document.querySelector("[data-files]"),
    batteries: document.querySelector("[data-batteries]"),
    series: document.querySelector("[data-series]"),
    extra: document.querySelector("[data-dashboard-extra]"),
    refreshStatus: document.querySelector("[data-refresh-status]"),
    lastRefresh: document.querySelector("[data-last-refresh]"),
    requestCount: document.querySelector("[data-request-count]"),
    stale: document.querySelector("[data-stale]"),
    staleText: document.querySelector("[data-stale-text]"),
    keyForm: document.querySelector("[data-drive-key-form]"),
  };

  function query() {
    return new URLSearchParams(root.location.search);
  }

  function isRequested() {
    var params = query();
    return String(params.get("provider") || "").toLowerCase() === "drive" && Boolean(String(params.get("id") || "").trim());
  }

  function setStatus(label, tone) {
    els.statusLabel.textContent = label;
    els.statusDot.className = "status-dot" + (tone ? " status-dot--" + tone : "");
  }

  function showBanner(node, textNode, message) {
    if (!node || !textNode) {
      return;
    }
    if (!message) {
      node.hidden = true;
      textNode.textContent = "";
      return;
    }
    textNode.textContent = message;
    node.hidden = false;
  }

  function renderList(node, rows, format) {
    if (!node) {
      return;
    }
    node.textContent = "";
    if (!rows.length) {
      var empty = document.createElement("li");
      empty.textContent = "None";
      node.appendChild(empty);
      return;
    }
    for (var i = 0; i < rows.length; i += 1) {
      var item = document.createElement("li");
      item.textContent = format(rows[i]);
      node.appendChild(item);
    }
  }

  function renderPublication(publication, sourceLabel) {
    if (!publication || !publication.available) {
      els.publication.hidden = true;
      els.missing.hidden = false;
      els.source.textContent = sourceLabel || "Anonymous Drive publication.";
      els.missing.textContent = (publication && publication.error) || "The publication is unavailable.";
      return;
    }
    els.publication.hidden = false;
    els.missing.hidden = true;
    els.source.textContent = sourceLabel;
    els.generation.textContent = publication.generation || "—";
    els.published.textContent = publication.published_at || "—";
    els.gateway.textContent = publication.gateway_name || "—";
    els.collection.textContent = publication.collection || "—";
    els.drive.textContent = publication.drive || "—";
    els.lastFile.textContent = publication.last_file || "—";
    renderList(els.experiments, publication.experiments || [], function (row) {
      return row.name + " · " + row.status + " · " + row.devices;
    });
    renderList(els.files, publication.files || [], function (row) {
      var bytes = row.bytes == null || row.bytes === "" ? "" : " · " + row.bytes + " bytes";
      return row.path + bytes;
    });
    if (els.extra) {
      els.extra.hidden = false;
    }
    renderList(els.batteries, publication.batteries || [], function (row) {
      var battery = row.battery == null || row.battery === "" ? "—" : row.battery + "%";
      return row.id + " · battery " + battery;
    });
    renderList(els.series, publication.series || [], function (row) {
      return row.experiment + " · " + row.device + " · " + row.points + " points · last " + row.last;
    });
  }

  function gisLoaded() {
    var scripts = document.querySelectorAll("script[src]");
    for (var i = 0; i < scripts.length; i += 1) {
      if (/accounts\.google\.com\/gsi/i.test(scripts[i].src)) {
        return true;
      }
    }
    return Boolean(root.google && root.google.accounts);
  }

  function googleError(payload, fallback) {
    if (!payload || !payload.error) {
      return fallback;
    }
    var parts = [];
    if (payload.error.status) {
      parts.push(String(payload.error.status));
    }
    if (payload.error.message) {
      parts.push(String(payload.error.message));
    }
    var errors = payload.error.errors;
    if (Array.isArray(errors)) {
      for (var i = 0; i < errors.length; i += 1) {
        if (errors[i] && errors[i].reason) {
          parts.push(String(errors[i].reason));
        }
      }
    }
    return parts.length ? parts.join(" · ") : fallback;
  }

  function currentKey() {
    var formKey = els.keyForm && els.keyForm.driveApiKey ? String(els.keyForm.driveApiKey.value || "").trim() : "";
    return formKey || (root.OutpostHubDrive && root.OutpostHubDrive.config().driveApiKey) || "";
  }

  function anonymousFetch(targetId, targetResourceKey) {
    var key = currentKey();
    if (!key) {
      return Promise.reject({
        code: "missing_key",
        message: "A Drive API key is required for anonymous reads. Add driveApiKey, then reload. This page will not start Connect.",
      });
    }
    var url = FILES_URL + "/" + encodeURIComponent(targetId) + "?" + new URLSearchParams({
      alt: "media",
      key: key,
    }).toString();
    var headers = {};
    if (targetResourceKey) {
      headers["X-Goog-Drive-Resource-Keys"] = targetId + "/" + targetResourceKey;
    }
    requestCount += 1;
    if (els.requestCount) {
      els.requestCount.textContent = String(requestCount);
    }
    return fetch(url, {
      method: "GET",
      credentials: "omit",
      cache: "no-store",
      headers: headers,
    }).then(function (response) {
      return response.text().then(function (text) {
        var contentType = String(response.headers.get("content-type") || "");
        var payload = null;
        if (text) {
          try {
            payload = JSON.parse(text);
          } catch (err) {
            payload = null;
          }
        }
        var looksHtml = /text\/html/i.test(contentType) || /^\s*</.test(text);
        if (!response.ok || !payload || looksHtml) {
          var error = new Error(
            looksHtml
              ? "Drive returned HTML instead of the dashboard JSON."
              : googleError(payload, response.ok ? "The dashboard JSON could not be read." : "The publication is unavailable.")
          );
          error.status = response.status;
          error.code = response.status === 403 ? "forbidden" : response.status === 404 ? "not_found" : looksHtml ? "html" : "request_failed";
          error.reason = googleError(payload, "");
          error.contentType = contentType;
          throw error;
        }
        return {
          payload: payload,
          status: response.status,
          contentType: contentType,
        };
      });
    }, function () {
      var error = new Error("The publication could not be reached.");
      error.code = "network";
      throw error;
    });
  }

  function showRefreshState(kind, message) {
    if (els.refreshStatus) {
      els.refreshStatus.textContent = message;
    }
    if (kind === "stale") {
      showBanner(els.stale, els.staleText, "The last publication is still shown. A later refresh did not succeed.");
      setStatus("Anonymous", "warn");
      return;
    }
    showBanner(els.stale, els.staleText, "");
    if (kind === "ok") {
      setStatus("Anonymous", "ok");
      return;
    }
    setStatus("Anonymous", "error");
  }

  function applySuccess(result) {
    var publication = root.OutpostHubPublication.parseDashboard(result.payload);
    if (!publication.available) {
      if (lastGood) {
        renderPublication(lastGood, "Anonymous Drive publication. The latest response did not match the dashboard schema.");
        showRefreshState("stale", "Latest read was unreadable");
        return;
      }
      renderPublication(publication, "Anonymous Drive publication.");
      showRefreshState("error", "Unavailable");
      showBanner(els.driveError, els.driveErrorText, publication.error);
      return;
    }
    lastGood = publication;
    lastGoodAt = Date.now();
    renderPublication(publication, "Anonymous Drive publication from dashboard.json.");
    if (els.lastRefresh) {
      els.lastRefresh.textContent = new Date(lastGoodAt).toISOString();
    }
    showRefreshState("ok", "Current");
    showBanner(els.driveError, els.driveErrorText, "");
    showBanner(els.driveOk, els.driveOkText, "The anonymous viewer read dashboard.json without Connect or Google sign-in.");
    if (gisLoaded()) {
      showBanner(els.driveError, els.driveErrorText, "Google Identity Services loaded on the anonymous path.");
    }
  }

  function applyFailure(error) {
    var message = (error && error.message) || "The publication is unavailable.";
    if (error && error.reason && message.indexOf(error.reason) === -1) {
      message += " " + error.reason;
    }
    if (lastGood && error && error.code === "network") {
      renderPublication(lastGood, "Anonymous Drive publication. Showing the last successful read.");
      showRefreshState("stale", "Stale");
      showBanner(els.driveOk, els.driveOkText, "");
      showBanner(els.driveError, els.driveErrorText, message);
      return;
    }
    lastGood = null;
    lastGoodAt = 0;
    renderPublication({ available: false, error: "The publication is unavailable." }, "");
    showRefreshState("error", "Unavailable");
    showBanner(els.driveOk, els.driveOkText, "");
    showBanner(els.driveError, els.driveErrorText, message);
  }

  function refreshPublication() {
    if (inFlight) {
      return Promise.resolve();
    }
    inFlight = true;
    if (els.refresh) {
      els.refresh.disabled = true;
    }
    showRefreshState(lastGood ? "ok" : "error", lastGood ? "Refreshing" : "Loading");
    return anonymousFetch(fileId, resourceKey).then(applySuccess).catch(applyFailure).then(function () {
      inFlight = false;
      if (els.refresh) {
        els.refresh.disabled = false;
      }
    });
  }

  function startPolling() {
    if (pollTimer) {
      root.clearInterval(pollTimer);
    }
    pollTimer = root.setInterval(function () {
      refreshPublication();
    }, POLL_MS);
  }

  function anonymousUi() {
    if (els.connect) {
      els.connect.hidden = true;
    }
    if (els.pickFolder) {
      els.pickFolder.hidden = true;
    }
    if (els.pickFiles) {
      els.pickFiles.hidden = true;
    }
    if (els.disconnect) {
      els.disconnect.hidden = true;
    }
    if (els.folderForm) {
      els.folderForm.hidden = true;
    }
    if (els.setup) {
      els.setup.hidden = true;
    }
    if (els.refresh) {
      els.refresh.hidden = false;
    }
    if (els.scope) {
      els.scope.textContent = "none";
    }
    if (els.destination) {
      els.destination.textContent = fileId;
    }
    if (els.connectHelp) {
      els.connectHelp.textContent = "This anonymous link reads dashboard.json with a Drive API key. It does not load Google sign-in.";
    }
    if (els.keyForm) {
      els.keyForm.hidden = Boolean(currentKey());
      if (els.keyForm.driveApiKey && !els.keyForm.driveApiKey.value) {
        els.keyForm.driveApiKey.value = (root.OutpostHubDrive && root.OutpostHubDrive.config().driveApiKey) || "";
      }
    }
    setStatus("Anonymous", "");
  }

  function saveKey(event) {
    event.preventDefault();
    var cfg = root.OutpostHubDrive.config();
    root.OutpostHubDrive.saveConfig({
      driveClientId: cfg.driveClientId,
      pickerApiKey: cfg.pickerApiKey,
      pickerAppId: cfg.pickerAppId,
      driveApiKey: els.keyForm.driveApiKey.value,
    });
    anonymousUi();
    return refreshPublication();
  }

  function start() {
    var params = query();
    fileId = String(params.get("id") || "").trim();
    resourceKey = String(params.get("resourcekey") || params.get("resourceKey") || "").trim();
    anonymousUi();
    if (els.refresh) {
      els.refresh.addEventListener("click", function () {
        refreshPublication();
      });
    }
    if (els.keyForm) {
      els.keyForm.addEventListener("submit", saveKey);
    }
    return refreshPublication().then(function () {
      startPolling();
    });
  }

  function probeIsolation(parentId, siblingIds) {
    var ids = [fileId].concat(parentId ? [parentId] : []).concat(Array.isArray(siblingIds) ? siblingIds : []);
    return Promise.all(ids.map(function (id) {
      return anonymousFetch(id, id === fileId ? resourceKey : "").then(function (result) {
        return { id: id, ok: true, status: result.status };
      }).catch(function (error) {
        return { id: id, ok: false, status: error.status || 0, code: error.code || "", message: error.message || "" };
      });
    }));
  }

  root.OutpostHubAnonymous = {
    isRequested: isRequested,
    start: start,
    refresh: refreshPublication,
    probeIsolation: probeIsolation,
    gisLoaded: gisLoaded,
    requestCount: function () { return requestCount; },
  };
})(window);
