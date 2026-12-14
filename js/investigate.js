/* Synthetic authorization investigation. Does not change the production viewer. */
(function () {
  var FILES_URL = "https://www.googleapis.com/drive/v3/files";
  var UPLOAD_URL = "https://www.googleapis.com/upload/drive/v3/files";
  var FOLDER_MIME = "application/vnd.google-apps.folder";
  var FOLDER_NAME = "Outpost Hub investigation";
  var ANON_FOLDER_NAME = "Outpost Hub anonymous";
  var STORE_KEY = "outpost-hub.investigation";
  var ANON_STORE_KEY = "outpost-hub.anonymous-dashboard";
  var tokenState = { accessToken: "", expiresAt: 0, issuedAt: 0 };
  var created = { folderId: "", dashboardId: "", fileIds: [], anonymousId: "" };
  var results = [];

  var els = {
    statusDot: document.querySelector("[data-status-dot]"),
    statusLabel: document.querySelector("[data-status-label]"),
    connect: document.querySelector("[data-connect]"),
    disconnect: document.querySelector("[data-disconnect]"),
    driveError: document.querySelector("[data-drive-error]"),
    driveErrorText: document.querySelector("[data-drive-error-text]"),
    driveOk: document.querySelector("[data-drive-ok]"),
    driveOkText: document.querySelector("[data-drive-ok-text]"),
    dashboardId: document.querySelector("[data-dashboard-id]"),
    create: document.querySelector("[data-create]"),
    update: document.querySelector("[data-update]"),
    readCreated: document.querySelector("[data-read-created]"),
    createAnonymous: document.querySelector("[data-create-anonymous]"),
    updateAnonymous: document.querySelector("[data-update-anonymous]"),
    created: document.querySelector("[data-created]"),
    folderId: document.querySelector("[data-folder-id]"),
    createdDashboard: document.querySelector("[data-created-dashboard]"),
    createdFiles: document.querySelector("[data-created-files]"),
    shareUrl: document.querySelector("[data-share-url]"),
    anonymousId: document.querySelector("[data-anonymous-id]"),
    anonymousUrl: document.querySelector("[data-anonymous-url]"),
    idForm: document.querySelector("[data-id-form]"),
    probe: document.querySelector("[data-probe]"),
    pickDashboard: document.querySelector("[data-pick-dashboard]"),
    pickFiles: document.querySelector("[data-pick-files]"),
    refresh: document.querySelector("[data-refresh]"),
    newToken: document.querySelector("[data-new-token]"),
    summary: document.querySelector("[data-dashboard-summary]"),
    results: document.querySelector("[data-results]"),
    grantHelp: document.querySelector("[data-grant-help]"),
  };

  function setStatus(label, tone) {
    els.statusLabel.textContent = label;
    els.statusDot.className = "status-dot" + (tone ? " status-dot--" + tone : "");
  }

  function showBanner(node, textNode, message) {
    if (!message) {
      node.hidden = true;
      textNode.textContent = "";
      return;
    }
    textNode.textContent = message;
    node.hidden = false;
  }

  function clearMessages() {
    showBanner(els.driveError, els.driveErrorText, "");
    showBanner(els.driveOk, els.driveOkText, "");
  }

  function record(step, result, detail) {
    results.push({ step: step, result: result, detail: detail || "" });
    renderResults();
  }

  function renderResults() {
    els.results.textContent = "";
    if (!results.length) {
      var empty = document.createElement("li");
      empty.textContent = "No live checks yet.";
      els.results.appendChild(empty);
      return;
    }
    for (var i = 0; i < results.length; i += 1) {
      var item = document.createElement("li");
      item.textContent = results[i].step + ": " + results[i].result + (results[i].detail ? " — " + results[i].detail : "");
      els.results.appendChild(item);
    }
  }

  function anonymousStored() {
    try {
      var saved = JSON.parse(localStorage.getItem(ANON_STORE_KEY) || "null");
      return saved && typeof saved === "object" ? saved : {};
    } catch (err) {
      return {};
    }
  }

  function saveAnonymousStore(next) {
    try {
      localStorage.setItem(ANON_STORE_KEY, JSON.stringify(next));
    } catch (err) {}
  }

  function anonymousHubUrl(fileId) {
    return window.location.origin + window.location.pathname.replace(/investigate\.html$/, "") +
      "?provider=drive&id=" + encodeURIComponent(fileId);
  }

  function stored() {
    try {
      var saved = JSON.parse(localStorage.getItem(STORE_KEY) || "null");
      return saved && typeof saved === "object" ? saved : {};
    } catch (err) {
      return {};
    }
  }

  function saveStore(next) {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(next));
    } catch (err) {}
  }

  function queryId(name) {
    return String(new URLSearchParams(window.location.search).get(name) || "").trim();
  }

  function currentDashboardId() {
    return String(els.idForm.dashboardId.value || created.dashboardId || queryId("dashboard") || stored().dashboardId || "").trim();
  }

  function currentFileIds() {
    var typed = String(els.idForm.fileIds.value || queryId("files") || "").trim();
    if (typed) {
      return typed.split(",").map(function (part) { return part.trim(); }).filter(Boolean);
    }
    if (created.fileIds.length) {
      return created.fileIds.slice();
    }
    var saved = stored().fileIds;
    return Array.isArray(saved) ? saved : [];
  }

  function shareUrl(dashboardId, fileIds) {
    var params = new URLSearchParams();
    params.set("dashboard", dashboardId);
    if (fileIds && fileIds.length) {
      params.set("files", fileIds.join(","));
    }
    return window.location.origin + window.location.pathname + "?" + params.toString();
  }

  function collaboratorHint() {
    if (!tokenState.accessToken) {
      return "Connect Google Drive first. A page refresh clears the in-memory token, so Connect again. The dashboard id can stay in the share URL.";
    }
    if (!currentDashboardId()) {
      return "Paste the dashboard file id, or open the share URL, then use Collaborator grant.";
    }
    return "Use Read dashboard by id, then Pick dashboard by id. A read before that Picker grant can fail under drive.file.";
  }

  function connectedUi() {
    els.connect.hidden = true;
    els.disconnect.hidden = false;
    els.create.disabled = false;
    els.update.disabled = !currentDashboardId();
    els.readCreated.disabled = !currentDashboardId();
    if (els.createAnonymous) {
      els.createAnonymous.disabled = false;
    }
    if (els.updateAnonymous) {
      els.updateAnonymous.disabled = !(created.anonymousId || anonymousStored().fileId);
    }
    els.probe.disabled = !currentDashboardId();
    els.pickDashboard.disabled = !currentDashboardId() || !window.OutpostHubDrive.pickerConfigured();
    els.pickFiles.disabled = currentFileIds().length < 1 || !window.OutpostHubDrive.pickerConfigured();
    els.refresh.disabled = !currentDashboardId();
    els.newToken.disabled = false;
    setStatus("Connected", "ok");
  }

  function disconnectedUi() {
    els.connect.hidden = false;
    els.disconnect.hidden = true;
    els.create.disabled = true;
    els.update.disabled = true;
    els.readCreated.disabled = true;
    if (els.createAnonymous) {
      els.createAnonymous.disabled = true;
    }
    if (els.updateAnonymous) {
      els.updateAnonymous.disabled = true;
    }
    els.probe.disabled = true;
    els.pickDashboard.disabled = true;
    els.pickFiles.disabled = true;
    els.refresh.disabled = true;
    els.newToken.disabled = true;
    setStatus("Off", "");
  }

  function showCreated() {
    var dashboardId = currentDashboardId();
    els.dashboardId.textContent = dashboardId || "None";
    if (!dashboardId && !created.folderId) {
      els.created.hidden = true;
      return;
    }
    els.created.hidden = false;
    els.folderId.textContent = created.folderId || stored().folderId || "—";
    els.createdDashboard.textContent = dashboardId || "—";
    els.createdFiles.textContent = currentFileIds().join(", ") || "—";
    els.shareUrl.textContent = dashboardId ? shareUrl(dashboardId, currentFileIds()) : "—";
    var anonymousId = created.anonymousId || anonymousStored().fileId || "";
    if (els.anonymousId) {
      els.anonymousId.textContent = anonymousId || "—";
    }
    if (els.anonymousUrl) {
      els.anonymousUrl.textContent = anonymousId ? anonymousHubUrl(anonymousId) : "—";
    }
    if (els.grantHelp) {
      els.grantHelp.textContent = collaboratorHint();
    }
  }

  function googleErrorMessage(payload, fallback) {
    if (payload && payload.error) {
      if (typeof payload.error === "string") {
        return payload.error;
      }
      if (payload.error.message) {
        return payload.error.message;
      }
    }
    return fallback;
  }

  function driveFetch(url, token, options) {
    var opts = options || {};
    var headers = { Authorization: "Bearer " + token };
    if (opts.contentType) {
      headers["Content-Type"] = opts.contentType;
    }
    return fetch(url, {
      method: opts.method || "GET",
      headers: headers,
      body: opts.body,
    }).then(function (response) {
      return response.text().then(function (text) {
        var payload = null;
        if (text) {
          try {
            payload = JSON.parse(text);
          } catch (err) {
            payload = null;
          }
        }
        if (!response.ok) {
          var error = new Error(googleErrorMessage(payload, "Drive request failed."));
          error.status = response.status;
          error.code = response.status === 401 ? "unauthorized" : response.status === 403 ? "forbidden" : response.status === 404 ? "not_found" : "request_failed";
          throw error;
        }
        return opts.raw ? text : payload;
      });
    });
  }

  function listNamed(token, parentId, name) {
    var query = "'" + String(parentId).replace(/'/g, "\\'") + "' in parents and name = '" + String(name).replace(/'/g, "\\'") + "' and trashed = false";
    var url = FILES_URL + "?" + new URLSearchParams({
      q: query,
      fields: "files(id,name,mimeType,createdTime)",
      pageSize: "20",
      orderBy: "createdTime",
    }).toString();
    return driveFetch(url, token).then(function (payload) {
      return Array.isArray(payload && payload.files) ? payload.files : [];
    });
  }

  function metadata(token, fileId) {
    var url = FILES_URL + "/" + encodeURIComponent(fileId) + "?" + new URLSearchParams({
      fields: "id,name,mimeType,modifiedTime,md5Checksum",
      supportsAllDrives: "true",
    }).toString();
    return driveFetch(url, token);
  }

  function downloadJson(token, fileId) {
    var url = FILES_URL + "/" + encodeURIComponent(fileId) + "?alt=media&supportsAllDrives=true";
    return driveFetch(url, token, { raw: true }).then(function (text) {
      return JSON.parse(text);
    });
  }

  function createFolder(token, name, parentId) {
    var body = { name: name, mimeType: FOLDER_MIME };
    if (parentId) {
      body.parents = [parentId];
    }
    return driveFetch(FILES_URL + "?fields=id,name", token, {
      method: "POST",
      contentType: "application/json",
      body: JSON.stringify(body),
    }).then(function (payload) {
      return payload.id;
    });
  }

  function uploadJson(token, name, parentId, value) {
    var boundary = "outpost-hub-investigation";
    var metadataJson = JSON.stringify({ name: name, parents: [parentId], mimeType: "application/json" });
    var body = "--" + boundary + "\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n" + metadataJson +
      "\r\n--" + boundary + "\r\nContent-Type: application/json\r\n\r\n" + JSON.stringify(value) +
      "\r\n--" + boundary + "--\r\n";
    return driveFetch(UPLOAD_URL + "?uploadType=multipart&fields=id,name", token, {
      method: "POST",
      contentType: "multipart/related; boundary=" + boundary,
      body: body,
    }).then(function (payload) {
      return payload.id;
    });
  }

  function updateJson(token, fileId, value) {
    return driveFetch(UPLOAD_URL + "/" + encodeURIComponent(fileId) + "?uploadType=media&fields=id,modifiedTime", token, {
      method: "PATCH",
      contentType: "application/json",
      body: JSON.stringify(value),
    });
  }

  function ensureFolder(token, name, parentId) {
    var lookupParent = parentId || "root";
    return listNamed(token, lookupParent, name).then(function (files) {
      for (var i = 0; i < files.length; i += 1) {
        if (files[i].mimeType === FOLDER_MIME) {
          return files[i].id;
        }
      }
      return createFolder(token, name, parentId);
    });
  }

  function ensureJson(token, name, parentId, value) {
    return listNamed(token, parentId, name).then(function (files) {
      var existing = files.filter(function (file) { return file.mimeType !== FOLDER_MIME; });
      if (!existing.length) {
        return uploadJson(token, name, parentId, value);
      }
      return updateJson(token, existing[0].id, value).then(function () {
        return existing[0].id;
      });
    });
  }

  function anonymousDashboardPayload(generation) {
    return fetch("fixtures/anonymous/dashboard.json", { cache: "no-store" }).then(function (response) {
      if (!response.ok) {
        throw new Error("The anonymous dashboard fixture could not be read.");
      }
      return response.json();
    }).then(function (payload) {
      payload.generation = generation;
      payload.published_at = new Date().toISOString();
      if (generation !== "anon-1" && payload.devices && payload.devices[0]) {
        payload.devices[0].battery = 81;
      }
      if (generation !== "anon-1" && payload.series && payload.series[0] && payload.series[0].y) {
        payload.series[0].y[payload.series[0].y.length - 1] = 21.9;
      }
      return payload;
    });
  }

  function dashboardPayload(generation) {
    return fetch("fixtures/investigation/dashboard.json", { cache: "no-store" }).then(function (response) {
      if (!response.ok) {
        throw new Error("The synthetic dashboard fixture could not be read.");
      }
      return response.json();
    }).then(function (payload) {
      payload.generation = generation;
      payload.published_at = new Date().toISOString();
      return payload;
    });
  }

  function parseDashboard(payload) {
    if (!payload || payload.schema !== 1 || !payload.status || !payload.experiments || !payload.files) {
      throw new Error("The dashboard file is missing or unreadable.");
    }
    return {
      generation: String(payload.generation || ""),
      published_at: String(payload.published_at || ""),
      gateway_name: String(payload.status.gateway_name || ""),
      experiments: Array.isArray(payload.experiments.experiments) ? payload.experiments.experiments.length : 0,
      files: Array.isArray(payload.files.files) ? payload.files.files.length : 0,
    };
  }

  function showDashboard(parsed, source) {
    els.summary.textContent = source + " Generation " + parsed.generation + ", gateway " + parsed.gateway_name + ", " + parsed.experiments + " experiment, " + parsed.files + " files.";
  }

  function loadPicker() {
    return new Promise(function (resolve, reject) {
      function ready() {
        if (!window.gapi) {
          reject(new Error("Google Picker could not be loaded."));
          return;
        }
        window.gapi.load("picker", {
          callback: function () { resolve(); },
          onerror: function () { reject(new Error("Google Picker could not be loaded.")); },
        });
      }
      if (window.gapi) {
        ready();
        return;
      }
      var script = document.createElement("script");
      script.src = "https://apis.google.com/js/api.js";
      script.async = true;
      script.onload = ready;
      script.onerror = function () { reject(new Error("Google Picker could not be loaded.")); };
      document.head.appendChild(script);
    });
  }

  function pickByIds(fileIds, title) {
    var cfg = window.OutpostHubDrive.config();
    return loadPicker().then(function () {
      return new Promise(function (resolve, reject) {
        var view = new window.google.picker.DocsView()
          .setFileIds(fileIds.join(","))
          .setMimeTypes("application/json");
        var builder = new window.google.picker.PickerBuilder()
          .addView(view)
          .enableFeature(window.google.picker.Feature.MULTISELECT_ENABLED)
          .setOAuthToken(tokenState.accessToken)
          .setDeveloperKey(cfg.pickerApiKey)
          .setTitle(title)
          .setCallback(function (data) {
            if (data.action === window.google.picker.Action.CANCEL) {
              reject(new Error("File selection was cancelled."));
              return;
            }
            if (data.action === window.google.picker.Action.PICKED) {
              resolve(data.docs || []);
            }
          });
        if (cfg.pickerAppId) {
          builder.setAppId(cfg.pickerAppId);
        }
        builder.build().setVisible(true);
      });
    });
  }

  function requestToken(prompt) {
    if (!window.OutpostHubDrive.isConfigured()) {
      return Promise.reject(new Error("The viewer Drive client id is not set."));
    }
    if (!window.OutpostHubDrive.gisReady()) {
      return window.OutpostHubDrive.loadGis().then(function () {
        throw new Error("Google sign-in is ready. Click Connect Google Drive again.");
      });
    }
    return new Promise(function (resolve, reject) {
      var settled = false;
      var client = window.google.accounts.oauth2.initTokenClient({
        client_id: window.OutpostHubDrive.config().driveClientId,
        scope: window.OutpostHubDrive.SCOPE,
        callback: function (response) {
          if (!response || response.error) {
            if (!settled) {
              settled = true;
              reject(new Error("Google sign-in did not return an access token."));
            }
            return;
          }
          if (!settled) {
            settled = true;
            resolve(response);
            return;
          }
          applyToken(response);
          showBanner(els.driveOk, els.driveOkText, collaboratorHint());
          record("Connect", "pass", "Issued an in-memory access token after the popup finished.");
        },
        error_callback: function (error) {
          if (settled) {
            return;
          }
          if (error && error.type === "popup_failed_to_open") {
            showBanner(els.driveOk, els.driveOkText, "Google opened sign-in in another tab. Finish that sign-in to continue.");
            return;
          }
          settled = true;
          var message = (error && error.message) || "Google sign-in was cancelled.";
          if (error && error.type === "popup_closed") {
            message = "Google sign-in was closed before authorization finished.";
          }
          reject(new Error(message));
        },
      });
      client.requestAccessToken({ prompt: prompt || "" });
    });
  }

  function applyToken(response) {
    tokenState.accessToken = response.access_token;
    tokenState.expiresAt = Date.now() + (Number(response.expires_in) || 3600) * 1000;
    tokenState.issuedAt = Date.now();
    connectedUi();
    showCreated();
  }

  function connect() {
    clearMessages();
    if (!window.OutpostHubDrive.gisReady()) {
      setStatus("Connecting", "warn");
      return requestToken("consent").catch(function (error) {
        disconnectedUi();
        showBanner(els.driveError, els.driveErrorText, error.message || "Google sign-in could not start.");
      });
    }
    setStatus("Connecting", "warn");
    return requestToken("consent").then(function (response) {
      applyToken(response);
      showBanner(els.driveOk, els.driveOkText, collaboratorHint());
      record("Connect", "pass", "Issued an in-memory access token.");
    }).catch(function (error) {
      disconnectedUi();
      showBanner(els.driveError, els.driveErrorText, error.message || "Google sign-in failed.");
      record("Connect", "fail", error.message || "Google sign-in failed.");
    });
  }

  function createAnonymousDashboard() {
    clearMessages();
    var token = tokenState.accessToken;
    return ensureFolder(token, ANON_FOLDER_NAME).then(function (folderId) {
      return anonymousDashboardPayload("anon-1").then(function (payload) {
        return ensureJson(token, "dashboard.json", folderId, payload).then(function (fileId) {
          created.anonymousId = fileId;
          saveAnonymousStore({
            folderId: folderId,
            fileId: fileId,
            hubUrl: anonymousHubUrl(fileId),
          });
          showCreated();
          connectedUi();
          showBanner(els.driveOk, els.driveOkText, "Anonymous dashboard.json is ready and still private. Share only that file, then open the anonymous Hub URL.");
          record("Create anonymous dashboard", "pass", "dashboard " + fileId + "; folder " + folderId);
        });
      });
    }).catch(function (error) {
      showBanner(els.driveError, els.driveErrorText, error.message || "The anonymous dashboard could not be created.");
      record("Create anonymous dashboard", "fail", error.message || "Drive write failed.");
    });
  }

  function updateAnonymousDashboard() {
    clearMessages();
    var fileId = created.anonymousId || anonymousStored().fileId || "";
    return metadata(tokenState.accessToken, fileId).then(function (before) {
      return anonymousDashboardPayload("anon-2").then(function (payload) {
        return updateJson(tokenState.accessToken, fileId, payload).then(function (updated) {
          return metadata(tokenState.accessToken, fileId).then(function (after) {
            return downloadJson(tokenState.accessToken, fileId).then(function (body) {
              var sameId = before.id === after.id && updated.id === fileId;
              if (!sameId || body.generation !== "anon-2") {
                throw new Error("The anonymous in-place update did not keep the same file id and new generation.");
              }
              showDashboard({
                generation: body.generation,
                published_at: body.published_at,
                gateway_name: body.status && body.status.gateway_name,
                experiments: Array.isArray(body.experiments && body.experiments.experiments) ? body.experiments.experiments.length : 0,
                files: Array.isArray(body.files && body.files.files) ? body.files.files.length : 0,
              }, "Updated anonymous dashboard.");
              showBanner(els.driveOk, els.driveOkText, "Anonymous dashboard.json kept file id " + after.id + " and now reads generation anon-2.");
              record("Update anonymous dashboard", "pass", "File id " + after.id + " stayed the same. Generation is anon-2.");
            });
          });
        });
      });
    }).catch(function (error) {
      showBanner(els.driveError, els.driveErrorText, error.message || "The anonymous dashboard could not be updated.");
      record("Update anonymous dashboard", "fail", error.message || "Drive update failed.");
    });
  }

  function createSynthetic() {
    clearMessages();
    var token = tokenState.accessToken;
    return ensureFolder(token, FOLDER_NAME).then(function (folderId) {
      created.folderId = folderId;
      return Promise.all([
        dashboardPayload("synth-1"),
        fetch("fixtures/sample/manifest.json", { cache: "no-store" }).then(function (response) { return response.json(); }),
        fetch("fixtures/sample/snapshots/sample-1/status.json", { cache: "no-store" }).then(function (response) { return response.json(); }),
        fetch("fixtures/sample/snapshots/sample-1/experiments.json", { cache: "no-store" }).then(function (response) { return response.json(); }),
        fetch("fixtures/sample/snapshots/sample-1/file-index.json", { cache: "no-store" }).then(function (response) { return response.json(); }),
      ]).then(function (parts) {
        return ensureJson(token, "dashboard.json", folderId, parts[0]).then(function (dashboardId) {
          return ensureFolder(token, "multi", folderId).then(function (multiId) {
            return ensureFolder(token, "snapshots", multiId).then(function (snapshotsId) {
              return ensureFolder(token, "sample-1", snapshotsId).then(function (sampleId) {
                return Promise.all([
                  ensureJson(token, "manifest.json", multiId, parts[1]),
                  ensureJson(token, "status.json", sampleId, parts[2]),
                  ensureJson(token, "experiments.json", sampleId, parts[3]),
                  ensureJson(token, "file-index.json", sampleId, parts[4]),
                ]).then(function (ids) {
                  created.dashboardId = dashboardId;
                  created.fileIds = ids;
                  els.idForm.dashboardId.value = dashboardId;
                  els.idForm.fileIds.value = ids.join(",");
                  saveStore({
                    folderId: folderId,
                    dashboardId: dashboardId,
                    fileIds: ids,
                    shareUrl: shareUrl(dashboardId, ids),
                  });
                  showCreated();
                  connectedUi();
                  showBanner(els.driveOk, els.driveOkText, "Synthetic files are ready. Share dashboard.json in Drive, then open the share URL as the invited account.");
                  record("Create synthetic files", "pass", "dashboard " + dashboardId + "; four-file ids " + ids.join(","));
                });
              });
            });
          });
        });
      });
    }).catch(function (error) {
      showBanner(els.driveError, els.driveErrorText, error.message || "Synthetic files could not be created.");
      record("Create synthetic files", "fail", error.message || "Drive write failed.");
    });
  }

  function updateDashboard() {
    clearMessages();
    var dashboardId = currentDashboardId();
    var beforeId = dashboardId;
    return metadata(tokenState.accessToken, dashboardId).then(function (before) {
      return dashboardPayload("synth-2").then(function (payload) {
        return updateJson(tokenState.accessToken, dashboardId, payload).then(function (updated) {
          return metadata(tokenState.accessToken, dashboardId).then(function (after) {
            return downloadJson(tokenState.accessToken, dashboardId).then(function (body) {
              var sameId = before.id === after.id && after.id === beforeId && updated.id === beforeId;
              var parsed = parseDashboard(body);
              showDashboard(parsed, "Updated dashboard.");
              if (!sameId || parsed.generation !== "synth-2") {
                throw new Error("The in-place update did not keep the same file id and new generation.");
              }
              showBanner(els.driveOk, els.driveOkText, "dashboard.json kept file id " + after.id + " and now reads generation synth-2.");
              record("Update dashboard in place", "pass", "File id " + after.id + " stayed the same. Generation is synth-2. Modified " + after.modifiedTime + ".");
            });
          });
        });
      });
    }).catch(function (error) {
      showBanner(els.driveError, els.driveErrorText, error.message || "The dashboard could not be updated.");
      record("Update dashboard in place", "fail", error.message || "Drive update failed.");
    });
  }

  function readCreated() {
    clearMessages();
    var token = tokenState.accessToken;
    var dashboardId = currentDashboardId();
    var ids = currentFileIds();
    return Promise.all([
      downloadJson(token, dashboardId).then(parseDashboard),
      Promise.all(ids.map(function (id) { return downloadJson(token, id); })),
    ]).then(function (parts) {
      showDashboard(parts[0], "Created files.");
      showBanner(els.driveOk, els.driveOkText, "The creating account read the synthetic dashboard and four-file publication.");
      record("Read created files", "pass", "Dashboard generation " + parts[0].generation + ". Four-file downloads: " + parts[1].length + ".");
    }).catch(function (error) {
      showBanner(els.driveError, els.driveErrorText, error.message || "Created files could not be read.");
      record("Read created files", "fail", error.message || "Drive read failed.");
    });
  }

  function probeDashboard() {
    clearMessages();
    var dashboardId = currentDashboardId();
    return downloadJson(tokenState.accessToken, dashboardId).then(function (body) {
      var parsed = parseDashboard(body);
      showDashboard(parsed, "Dashboard read by id.");
      showBanner(els.driveOk, els.driveOkText, "This account read dashboard.json by id without opening Picker.");
      record("Read dashboard by id", "pass", "Generation " + parsed.generation + ". No Picker in this step.");
    }).catch(function (error) {
      var denied = error && (error.code === "not_found" || error.code === "forbidden");
      var message = denied
        ? "Drive did not return dashboard.json for this account yet. If this is the invited account and Picker has not granted the file, that refusal is the pre-grant check. Click Pick dashboard by id next."
        : (error.message || "Drive refused the dashboard read.");
      showBanner(els.driveError, els.driveErrorText, message);
      record("Read dashboard by id", denied ? "no grant yet" : "fail", (error.code || "error") + ": " + (error.message || "Drive read failed."));
    });
  }

  function pickDashboard() {
    clearMessages();
    var dashboardId = currentDashboardId();
    return pickByIds([dashboardId], "Grant the synthetic dashboard").then(function (docs) {
      var names = docs.map(function (doc) { return doc.name || doc.id; });
      record("Pick dashboard by id", "pass", "Picker returned " + names.join(", ") + ". File ids requested: " + dashboardId + ".");
      return probeDashboard();
    }).catch(function (error) {
      if (error && /cancelled/i.test(error.message || "")) {
        record("Pick dashboard by id", "cancelled", "Picker closed without a selection.");
        return;
      }
      showBanner(els.driveError, els.driveErrorText, error.message || "Dashboard Picker failed.");
      record("Pick dashboard by id", "fail", error.message || "Picker failed.");
    });
  }

  function pickFiles() {
    clearMessages();
    var ids = currentFileIds();
    return pickByIds(ids, "Grant the synthetic publication files").then(function (docs) {
      var names = docs.map(function (doc) { return doc.name || doc.id; });
      record("Pick four files by id", docs.length ? "pass" : "fail", "Picker returned " + (names.join(", ") || "no files") + ". Requested ids: " + ids.join(",") + ".");
      showBanner(els.driveOk, els.driveOkText, "Picker returned " + docs.length + " file(s) from the known ids.");
    }).catch(function (error) {
      if (error && /cancelled/i.test(error.message || "")) {
        record("Pick four files by id", "cancelled", "Picker closed without a selection.");
        return;
      }
      showBanner(els.driveError, els.driveErrorText, error.message || "Four-file Picker failed.");
      record("Pick four files by id", "fail", error.message || "Picker failed.");
    });
  }

  function refreshGranted() {
    return probeDashboard().then(function () {
      record("Refresh granted dashboard", "checked", "Read the current dashboard without opening Picker.");
    });
  }

  function issueNewToken() {
    clearMessages();
    var previous = tokenState.accessToken;
    return requestToken("").then(function (response) {
      var changed = Boolean(response.access_token) && response.access_token !== previous;
      applyToken(response);
      record("Issue a new access token", changed ? "pass" : "same", changed ? "Google issued a different access token." : "Google returned the same access token.");
      if (currentDashboardId()) {
        return downloadJson(tokenState.accessToken, currentDashboardId()).then(function (body) {
          var parsed = parseDashboard(body);
          showDashboard(parsed, "Dashboard read with the new token.");
          record("Read dashboard with new token", "pass", "Generation " + parsed.generation + ". Picker was not opened.");
          showBanner(els.driveOk, els.driveOkText, "The new access token read the previously granted dashboard.");
        });
      }
    }).catch(function (error) {
      showBanner(els.driveError, els.driveErrorText, error.message || "A new access token could not read the dashboard.");
      record("Read dashboard with new token", "fail", error.message || "Token or Drive read failed.");
    });
  }

  function disconnect() {
    window.OutpostHubDrive.revokeToken(tokenState.accessToken);
    tokenState.accessToken = "";
    tokenState.expiresAt = 0;
    disconnectedUi();
    clearMessages();
    showCreated();
    record("Disconnect", "pass", "The in-memory token was cleared.");
  }

  function start() {
    disconnectedUi();
    renderResults();
    var saved = stored();
    var dashboardId = queryId("dashboard") || saved.dashboardId || "";
    var fileQuery = queryId("files");
    if (dashboardId) {
      els.idForm.dashboardId.value = dashboardId;
    }
    if (fileQuery) {
      els.idForm.fileIds.value = fileQuery;
    } else if (Array.isArray(saved.fileIds) && saved.fileIds.length) {
      els.idForm.fileIds.value = saved.fileIds.join(",");
    }
    created.folderId = saved.folderId || "";
    created.dashboardId = saved.dashboardId || dashboardId;
    created.fileIds = Array.isArray(saved.fileIds) ? saved.fileIds : [];
    created.anonymousId = anonymousStored().fileId || "";
    showCreated();
    if (window.OutpostHubDrive.isConfigured()) {
      window.OutpostHubDrive.loadGis().catch(function () {});
    }
    els.connect.addEventListener("click", connect);
    els.disconnect.addEventListener("click", disconnect);
    els.create.addEventListener("click", createSynthetic);
    els.update.addEventListener("click", updateDashboard);
    els.readCreated.addEventListener("click", readCreated);
    if (els.createAnonymous) {
      els.createAnonymous.addEventListener("click", createAnonymousDashboard);
    }
    if (els.updateAnonymous) {
      els.updateAnonymous.addEventListener("click", updateAnonymousDashboard);
    }
    els.probe.addEventListener("click", probeDashboard);
    els.pickDashboard.addEventListener("click", pickDashboard);
    els.pickFiles.addEventListener("click", pickFiles);
    els.refresh.addEventListener("click", refreshGranted);
    els.newToken.addEventListener("click", issueNewToken);
    els.idForm.addEventListener("submit", function (event) {
      event.preventDefault();
    });
    els.idForm.dashboardId.addEventListener("input", function () {
      showCreated();
      if (tokenState.accessToken) {
        connectedUi();
      }
    });
    els.idForm.fileIds.addEventListener("input", function () {
      showCreated();
      if (tokenState.accessToken) {
        connectedUi();
      }
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start);
  } else {
    start();
  }
})();
