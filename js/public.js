/* Anonymous Dropbox and GitHub dashboard reader. No OAuth, proxy, or Worker. */
(function (root) {
  var POLL_MS = 60000;
  var lastGood = null;
  var lastGoodAt = 0;
  var requestCount = 0;
  var inFlight = false;
  var pollTimer = 0;
  var reference = null;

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

  function isRequested() {
    var parsed = root.OutpostHubReferences.parse(root.location.search);
    return parsed.requested && (parsed.provider === "dropbox" || parsed.provider === "github");
  }

  function setStatus(label, tone) {
    if (els.statusLabel) {
      els.statusLabel.textContent = label;
    }
    if (els.statusDot) {
      els.statusDot.className = "status-dot" + (tone ? " status-dot--" + tone : "");
    }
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
      if (els.publication) {
        els.publication.hidden = true;
      }
      if (els.missing) {
        els.missing.hidden = false;
        els.missing.textContent = (publication && publication.error) || "The publication is unavailable.";
      }
      if (els.source) {
        els.source.textContent = sourceLabel || "Anonymous publication.";
      }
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

  function targetUrl() {
    if (reference.provider === "dropbox") {
      return root.OutpostHubReferences.dropboxDownloadUrl(reference.link);
    }
    return reference.rawUrl;
  }

  function anonymousFetch() {
    var url = targetUrl();
    requestCount += 1;
    if (els.requestCount) {
      els.requestCount.textContent = String(requestCount);
    }
    return fetch(url, {
      method: "GET",
      credentials: "omit",
      cache: "no-store",
      redirect: "follow",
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
          var error = new Error(looksHtml ? "The provider returned HTML instead of the dashboard JSON." : "The publication is unavailable.");
          error.status = response.status;
          error.code = looksHtml ? "html" : "request_failed";
          throw error;
        }
        return { payload: payload };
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
    setStatus("Anonymous", kind === "ok" ? "ok" : "error");
  }

  function applySuccess(result) {
    var publication = root.OutpostHubPublication.parseDashboard(result.payload);
    if (!publication.available) {
      renderPublication(publication, "Anonymous publication.");
      showRefreshState("error", "Unavailable");
      showBanner(els.driveError, els.driveErrorText, publication.error);
      return;
    }
    lastGood = publication;
    lastGoodAt = Date.now();
    renderPublication(publication, "Anonymous " + reference.provider + " publication from dashboard.json.");
    if (els.lastRefresh) {
      els.lastRefresh.textContent = new Date(lastGoodAt).toISOString();
    }
    showRefreshState("ok", "Current");
    showBanner(els.driveError, els.driveErrorText, "");
    showBanner(els.driveOk, els.driveOkText, "The anonymous viewer read dashboard.json without Connect or sign-in.");
  }

  function applyFailure(error) {
    var message = (error && error.message) || "The publication is unavailable.";
    if (lastGood && error && error.code === "network") {
      renderPublication(lastGood, "Anonymous publication. Showing the last successful read.");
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
    return anonymousFetch().then(applySuccess).catch(applyFailure).then(function () {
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
    ["connect", "pickFolder", "pickFiles", "disconnect", "folderForm", "setup", "keyForm"].forEach(function (name) {
      if (els[name]) {
        els[name].hidden = true;
      }
    });
    if (els.refresh) {
      els.refresh.hidden = false;
    }
    if (els.scope) {
      els.scope.textContent = "none";
    }
    if (els.destination) {
      els.destination.textContent = reference.provider === "github" ? reference.owner + "/" + reference.repo : "Dropbox dashboard";
    }
    if (els.connectHelp) {
      els.connectHelp.textContent = reference.provider === "github"
        ? "This public GitHub repository is discoverable. History is retained. There is no secret-link guarantee."
        : "This anonymous link reads a Dropbox dashboard.json file. It does not start Dropbox sign-in.";
    }
    setStatus("Anonymous", "");
  }

  function start() {
    reference = root.OutpostHubReferences.parse(root.location.search);
    if (!reference.ok) {
      anonymousUi();
      renderPublication({ available: false, error: reference.error }, "");
      showBanner(els.driveError, els.driveErrorText, reference.error);
      return Promise.resolve();
    }
    anonymousUi();
    if (els.refresh) {
      els.refresh.addEventListener("click", function () {
        refreshPublication();
      });
    }
    return refreshPublication().then(function () {
      startPolling();
    });
  }

  root.OutpostHubPublic = {
    isRequested: isRequested,
    start: start,
    refresh: refreshPublication,
    requestCount: function () { return requestCount; },
  };
})(window);
