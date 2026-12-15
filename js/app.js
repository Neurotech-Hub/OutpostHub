/* Outpost Hub page behavior. Google scripts load only after Connect. */
(function () {
  var FOLDER_KEY = "outpost-hub.folderId";
  var FOLDER_NAME_KEY = "outpost-hub.folderName";
  var ANON_STORE_KEY = "outpost-hub.anonymous-dashboard";
  var tokenState = { accessToken: "", expiresAt: 0 };
  var selectedFiles = null;
  var anonymousId = "";

  var els = {
    statusDot: document.querySelector("[data-status-dot]"),
    statusLabel: document.querySelector("[data-status-label]"),
    destination: document.querySelector("[data-destination]"),
    connect: document.querySelector("[data-connect]"),
    pickFolder: document.querySelector("[data-pick-folder]"),
    pickFiles: document.querySelector("[data-pick-files]"),
    refresh: document.querySelector("[data-refresh]"),
    disconnect: document.querySelector("[data-disconnect]"),
    createAnonymous: document.querySelector("[data-create-anonymous]"),
    updateAnonymous: document.querySelector("[data-update-anonymous]"),
    shareAnonymous: document.querySelector("[data-share-anonymous]"),
    restrictAnonymous: document.querySelector("[data-restrict-anonymous]"),
    anonymousIdLabel: document.querySelector("[data-anonymous-id-label]"),
    anonymousId: document.querySelector("[data-anonymous-id]"),
    anonymousUrlLabel: document.querySelector("[data-anonymous-url-label]"),
    anonymousUrl: document.querySelector("[data-anonymous-url]"),
    connectHelp: document.querySelector("[data-connect-help]"),
    setup: document.querySelector("[data-setup]"),
    driveError: document.querySelector("[data-drive-error]"),
    driveErrorText: document.querySelector("[data-drive-error-text]"),
    driveOk: document.querySelector("[data-drive-ok]"),
    driveOkText: document.querySelector("[data-drive-ok-text]"),
    setupForm: document.querySelector("[data-setup-form]"),
    setupOrigin: document.querySelector("[data-setup-origin]"),
    setupRedirect: document.querySelector("[data-setup-redirect]"),
    folderForm: document.querySelector("[data-folder-form]"),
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
    extra: document.querySelector("[data-dashboard-extra]"),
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

  function clearDriveMessages() {
    showBanner(els.driveError, els.driveErrorText, "");
    showBanner(els.driveOk, els.driveOkText, "");
  }

  function folderBookmark() {
    try {
      return {
        id: localStorage.getItem(FOLDER_KEY) || "",
        name: localStorage.getItem(FOLDER_NAME_KEY) || "",
      };
    } catch (err) {
      return { id: "", name: "" };
    }
  }

  function saveFolderBookmark(id, name) {
    try {
      if (id) {
        localStorage.setItem(FOLDER_KEY, id);
        localStorage.setItem(FOLDER_NAME_KEY, name || id);
      }
    } catch (err) {}
  }

  function renderList(node, rows, format) {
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
      els.missing.textContent = (publication && publication.error) || "The publication is missing or unreadable.";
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
    renderList(els.experiments, publication.experiments, function (row) {
      return row.name + " · " + row.status + " · " + row.devices;
    });
    renderList(els.files, publication.files, function (row) {
      var bytes = row.bytes == null || row.bytes === "" ? "" : " · " + row.bytes + " bytes";
      return row.path + bytes;
    });
    if (els.extra) {
      els.extra.hidden = !(publication.batteries || publication.series);
    }
  }

  function anonymousStore() {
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
    return window.location.origin + window.location.pathname + "?provider=drive&id=" + encodeURIComponent(fileId);
  }

  function showAnonymousOwner() {
    anonymousId = anonymousId || anonymousStore().fileId || "";
    var ready = Boolean(tokenState.accessToken);
    if (els.createAnonymous) {
      els.createAnonymous.hidden = !ready;
    }
    if (els.updateAnonymous) {
      els.updateAnonymous.hidden = !ready || !anonymousId;
    }
    if (els.shareAnonymous) {
      els.shareAnonymous.hidden = !ready || !anonymousId;
    }
    if (els.restrictAnonymous) {
      els.restrictAnonymous.hidden = !ready || !anonymousId;
    }
    if (els.anonymousIdLabel) {
      els.anonymousIdLabel.hidden = !anonymousId;
    }
    if (els.anonymousId) {
      els.anonymousId.hidden = !anonymousId;
      els.anonymousId.textContent = anonymousId || "None";
    }
    if (els.anonymousUrlLabel) {
      els.anonymousUrlLabel.hidden = !anonymousId;
    }
    if (els.anonymousUrl) {
      els.anonymousUrl.hidden = !anonymousId;
      els.anonymousUrl.textContent = anonymousId ? anonymousHubUrl(anonymousId) : "—";
    }
  }

  function driveJson(url, options) {
    var opts = options || {};
    var headers = { Authorization: "Bearer " + tokenState.accessToken };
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
          throw new Error((payload && payload.error && payload.error.message) || "Drive request failed.");
        }
        return opts.raw ? text : payload;
      });
    });
  }

  function listNamed(parentId, name) {
    var query = "'" + String(parentId).replace(/'/g, "\\'") + "' in parents and name = '" + String(name).replace(/'/g, "\\'") + "' and trashed = false";
    var url = "https://www.googleapis.com/drive/v3/files?" + new URLSearchParams({
      q: query,
      fields: "files(id,name,mimeType,createdTime)",
      pageSize: "20",
      orderBy: "createdTime",
    }).toString();
    return driveJson(url).then(function (payload) {
      return Array.isArray(payload && payload.files) ? payload.files : [];
    });
  }

  function createFolder(name) {
    return driveJson("https://www.googleapis.com/drive/v3/files?fields=id,name", {
      method: "POST",
      contentType: "application/json",
      body: JSON.stringify({ name: name, mimeType: "application/vnd.google-apps.folder" }),
    }).then(function (payload) {
      return payload.id;
    });
  }

  function uploadJson(name, parentId, value) {
    var boundary = "outpost-hub-anonymous";
    var metadataJson = JSON.stringify({ name: name, parents: [parentId], mimeType: "application/json" });
    var body = "--" + boundary + "\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n" + metadataJson +
      "\r\n--" + boundary + "\r\nContent-Type: application/json\r\n\r\n" + JSON.stringify(value) +
      "\r\n--" + boundary + "--\r\n";
    return driveJson("https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name", {
      method: "POST",
      contentType: "multipart/related; boundary=" + boundary,
      body: body,
    }).then(function (payload) {
      return payload.id;
    });
  }

  function updateJson(fileId, value) {
    return driveJson("https://www.googleapis.com/upload/drive/v3/files/" + encodeURIComponent(fileId) + "?uploadType=media&fields=id,modifiedTime", {
      method: "PATCH",
      contentType: "application/json",
      body: JSON.stringify(value),
    });
  }

  function anonymousPayload(generation) {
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

  function createAnonymousDashboard() {
    clearDriveMessages();
    return listNamed("root", "Outpost Hub anonymous").then(function (files) {
      var folder = files.filter(function (file) { return file.mimeType === "application/vnd.google-apps.folder"; })[0];
      return folder ? folder.id : createFolder("Outpost Hub anonymous");
    }).then(function (folderId) {
      return anonymousPayload("anon-1").then(function (payload) {
        return listNamed(folderId, "dashboard.json").then(function (existing) {
          var files = existing.filter(function (file) { return file.mimeType !== "application/vnd.google-apps.folder"; });
          if (files.length) {
            return updateJson(files[0].id, payload).then(function () {
              return { folderId: folderId, fileId: files[0].id };
            });
          }
          return uploadJson("dashboard.json", folderId, payload).then(function (fileId) {
            return { folderId: folderId, fileId: fileId };
          });
        });
      });
    }).then(function (created) {
      anonymousId = created.fileId;
      saveAnonymousStore({
        folderId: created.folderId,
        fileId: created.fileId,
        hubUrl: anonymousHubUrl(created.fileId),
      });
      showAnonymousOwner();
      showBanner(els.driveOk, els.driveOkText, "Anonymous dashboard.json is ready and still private. Share only that file, then open " + anonymousHubUrl(created.fileId));
    }).catch(function (error) {
      driveFailure(error, true);
    });
  }

  function updateAnonymousDashboard() {
    clearDriveMessages();
    anonymousId = anonymousId || anonymousStore().fileId || "";
    if (!anonymousId) {
      driveFailure({ message: "Create the anonymous dashboard first." }, true);
      return Promise.resolve();
    }
    return anonymousPayload("anon-2").then(function (payload) {
      return updateJson(anonymousId, payload).then(function (updated) {
        if (updated.id !== anonymousId) {
          throw new Error("The anonymous in-place update did not keep the same file id.");
        }
        showBanner(els.driveOk, els.driveOkText, "Anonymous dashboard.json kept file id " + anonymousId + " and now reads generation anon-2.");
      });
    }).catch(function (error) {
      driveFailure(error, true);
    });
  }

  function listPermissions(fileId) {
    return driveJson("https://www.googleapis.com/drive/v3/files/" + encodeURIComponent(fileId) + "/permissions?fields=permissions(id,type,role)");
  }

  function shareAnonymousAnyone() {
    clearDriveMessages();
    anonymousId = anonymousId || anonymousStore().fileId || "";
    return driveJson("https://www.googleapis.com/drive/v3/files/" + encodeURIComponent(anonymousId) + "/permissions?fields=id,type,role", {
      method: "POST",
      contentType: "application/json",
      body: JSON.stringify({ role: "reader", type: "anyone" }),
    }).then(function () {
      showBanner(els.driveOk, els.driveOkText, "Anonymous dashboard.json is now Anyone with the link, Viewer. Parent folder was not shared.");
    }).catch(function (error) {
      driveFailure(error, true);
    });
  }

  function restrictAnonymous() {
    clearDriveMessages();
    anonymousId = anonymousId || anonymousStore().fileId || "";
    return listPermissions(anonymousId).then(function (payload) {
      var permissions = Array.isArray(payload && payload.permissions) ? payload.permissions : [];
      var anyone = permissions.filter(function (item) { return item.type === "anyone"; });
      return Promise.all(anyone.map(function (item) {
        return driveJson("https://www.googleapis.com/drive/v3/files/" + encodeURIComponent(anonymousId) + "/permissions/" + encodeURIComponent(item.id), {
          method: "DELETE",
        });
      }));
    }).then(function () {
      showBanner(els.driveOk, els.driveOkText, "Anonymous dashboard.json is Restricted again.");
    }).catch(function (error) {
      driveFailure(error, true);
    });
  }

  function connectedUi() {
    var bookmark = folderBookmark();
    els.connect.hidden = true;
    els.pickFolder.hidden = !window.OutpostHubDrive.pickerConfigured();
    els.pickFiles.hidden = !window.OutpostHubDrive.pickerConfigured();
    els.pickFiles.classList.remove("btn--primary");
    els.refresh.hidden = !(bookmark.id || selectedFiles);
    els.disconnect.hidden = false;
    showAnonymousOwner();
    if (els.folderForm) {
      els.folderForm.hidden = false;
      if (bookmark.id) {
        els.folderForm.folderId.value = bookmark.id;
      }
    }
    els.destination.textContent = bookmark.name || bookmark.id || (selectedFiles ? "Selected files" : "None");
    setStatus("Connected", "ok");
  }

  function disconnectedUi() {
    els.connect.hidden = false;
    els.pickFolder.hidden = true;
    els.pickFiles.hidden = true;
    els.refresh.hidden = true;
    els.disconnect.hidden = true;
    if (els.createAnonymous) {
      els.createAnonymous.hidden = true;
    }
    if (els.updateAnonymous) {
      els.updateAnonymous.hidden = true;
    }
    if (els.shareAnonymous) {
      els.shareAnonymous.hidden = true;
    }
    if (els.restrictAnonymous) {
      els.restrictAnonymous.hidden = true;
    }
    if (els.folderForm) {
      els.folderForm.hidden = true;
    }
    els.destination.textContent = "None";
    setStatus("Off", "");
  }

  function driveFailure(error, signedIn) {
    var message = error && error.message ? error.message : "Drive could not read the publication.";
    if (error && error.code === "drive_file_children") {
      if (window.OutpostHubDrive.pickerConfigured()) {
        message = "This account can open the folder, but Drive did not list the Gateway-created files under drive.file. Click Select published files. Picker can only multi-select files in one folder, so choose the three snapshot JSON files first, then choose manifest.json from Outpost sample.";
        if (els.pickFiles) {
          els.pickFiles.classList.add("btn--primary");
        }
      } else {
        message += " This invited account can open the folder, but drive.file did not list the Gateway-created files. Native Drive sharing can still open those files. Add a Picker API key, then select the published JSON files. Do not widen the scope without a product decision.";
        if (els.setup) {
          els.setup.hidden = false;
        }
      }
    }
    if (error && error.code === "forbidden") {
      message += " This is the application-authorization check. Native Drive sharing can still work.";
    }
    showBanner(els.driveError, els.driveErrorText, message);
    showBanner(els.driveOk, els.driveOkText, "");
    if (signedIn) {
      setStatus("Connected", "warn");
    } else {
      setStatus("Off", "error");
    }
  }

  function loadDrivePublication() {
    clearDriveMessages();
    if (selectedFiles) {
      return window.OutpostHubDrive.loadFromFiles(selectedFiles, tokenState).then(function (publication) {
        renderPublication(publication, "Drive publication from the selected files.");
        showBanner(els.driveOk, els.driveOkText, "The viewer read the selected Drive files.");
        setStatus("Connected", "ok");
      }).catch(function (error) {
        driveFailure(error, true);
      });
    }
    var bookmark = folderBookmark();
    if (!bookmark.id) {
      showBanner(els.driveError, els.driveErrorText, "Select the Outpost sample folder, or select the published JSON files.");
      return Promise.resolve();
    }
    return window.OutpostHubDrive.loadFromFolder(bookmark.id, tokenState).then(function (publication) {
      renderPublication(publication, "Drive publication from the selected folder.");
      showBanner(els.driveOk, els.driveOkText, "The viewer read the published Drive sample.");
      setStatus("Connected", "ok");
    }).catch(function (error) {
      driveFailure(error, true);
    });
  }

  function applyToken(response) {
    tokenState.accessToken = response.access_token;
    tokenState.expiresAt = Date.now() + (Number(response.expires_in) || 3600) * 1000;
    connectedUi();
  }

  function afterSignIn() {
    var bookmark = folderBookmark();
    if (bookmark.id) {
      return loadDrivePublication();
    }
    showBanner(els.driveOk, els.driveOkText, "Signed in. Open the Outpost sample folder to read the publication.");
    return Promise.resolve();
  }

  function refreshSetup() {
    var cfg = window.OutpostHubDrive.config();
    if (els.setupOrigin) {
      els.setupOrigin.textContent = window.location.origin;
    }
    if (els.setupRedirect) {
      els.setupRedirect.textContent = window.OutpostHubDrive.pageRedirectUri();
    }
    if (els.setupForm) {
      els.setupForm.driveClientId.value = cfg.driveClientId;
      els.setupForm.pickerApiKey.value = cfg.pickerApiKey;
      els.setupForm.pickerAppId.value = cfg.pickerAppId;
      if (els.setupForm.driveApiKey) {
        els.setupForm.driveApiKey.value = cfg.driveApiKey;
      }
    }
    if (!window.OutpostHubDrive.isConfigured()) {
      els.connect.disabled = true;
      els.setup.hidden = false;
      els.connectHelp.textContent = "Connect stays off until the viewer client id is set.";
      return;
    }
    els.connect.disabled = false;
    els.setup.hidden = true;
    els.connectHelp.textContent = "Opening this page does not contact Google. Connect starts sign-in. The access token stays in this browser session.";
    window.OutpostHubDrive.loadGis().catch(function () {});
  }

  function saveSetup(event) {
    event.preventDefault();
    window.OutpostHubDrive.saveConfig({
      driveClientId: els.setupForm.driveClientId.value,
      pickerApiKey: els.setupForm.pickerApiKey.value,
      pickerAppId: els.setupForm.pickerAppId.value,
      driveApiKey: els.setupForm.driveApiKey ? els.setupForm.driveApiKey.value : window.OutpostHubDrive.config().driveApiKey,
    });
    clearDriveMessages();
    refreshSetup();
    if (tokenState.accessToken) {
      connectedUi();
      showBanner(els.driveOk, els.driveOkText, "Viewer identifiers saved. Select the published JSON files to grant this viewer access.");
      return;
    }
    disconnectedUi();
    if (window.OutpostHubDrive.isConfigured()) {
      showBanner(els.driveOk, els.driveOkText, "Viewer identifiers saved in this browser. Click Connect Google Drive.");
    }
  }

  function connect() {
    clearDriveMessages();
    if (!window.OutpostHubDrive.gisReady()) {
      setStatus("Connecting", "warn");
      els.connect.disabled = true;
      return window.OutpostHubDrive.requestAccessToken("consent").then(function () {}, function (error) {
        els.connect.disabled = false;
        if (error && error.code === "gis_ready") {
          setStatus("Off", "");
          showBanner(els.driveOk, els.driveOkText, error.message);
          return;
        }
        disconnectedUi();
        driveFailure(error, false);
      });
    }
    setStatus("Connecting", "warn");
    els.connect.disabled = true;
    return window.OutpostHubDrive.requestAccessToken("consent").then(function (response) {
      applyToken(response);
      return afterSignIn();
    }).catch(function (error) {
      disconnectedUi();
      driveFailure(error, false);
    }).then(function () {
      els.connect.disabled = !window.OutpostHubDrive.isConfigured();
    });
  }

  function openFolderId(event) {
    if (event) {
      event.preventDefault();
    }
    var folderId = els.folderForm && els.folderForm.folderId.value.trim();
    if (!folderId) {
      driveFailure({ message: "Enter the Outpost sample folder id." }, true);
      return Promise.resolve();
    }
    saveFolderBookmark(folderId, "Outpost sample");
    selectedFiles = null;
    connectedUi();
    return loadDrivePublication();
  }

  function pickFolder() {
    clearDriveMessages();
    if (!window.OutpostHubDrive.pickerConfigured()) {
      showBanner(els.driveOk, els.driveOkText, "Picker is not configured. Open the Outpost sample folder by id.");
      return Promise.resolve();
    }
    return window.OutpostHubDrive.pickFolder(tokenState.accessToken).then(function (folder) {
      saveFolderBookmark(folder.id, folder.name);
      selectedFiles = null;
      connectedUi();
      return loadDrivePublication();
    }).catch(function (error) {
      if (error && error.code !== "cancelled") {
        driveFailure(error, true);
      }
    });
  }

  function missingPublicationFiles(fileMap) {
    var needed = ["manifest.json", "status.json", "experiments.json", "file-index.json"];
    var missing = [];
    for (var i = 0; i < needed.length; i += 1) {
      if (!fileMap || !fileMap[needed[i]]) {
        missing.push(needed[i]);
      }
    }
    return missing;
  }

  function pickFiles() {
    clearDriveMessages();
    return window.OutpostHubDrive.pickFiles(tokenState.accessToken).then(function (files) {
      selectedFiles = Object.assign({}, selectedFiles || {}, files || {});
      connectedUi();
      var missing = missingPublicationFiles(selectedFiles);
      if (missing.length) {
        showBanner(
          els.driveOk,
          els.driveOkText,
          "Selected " + Object.keys(selectedFiles).join(", ") + ". Click Select published files again and choose " + missing.join(", ") + "."
        );
        return;
      }
      return loadDrivePublication();
    }).catch(function (error) {
      if (error && error.code !== "cancelled") {
        driveFailure(error, true);
      }
    });
  }

  function disconnect() {
    window.OutpostHubDrive.revokeToken(tokenState.accessToken);
    tokenState.accessToken = "";
    tokenState.expiresAt = 0;
    selectedFiles = null;
    disconnectedUi();
    clearDriveMessages();
    window.OutpostHubPublication.loadSample().then(function (publication) {
      renderPublication(publication, "Bundled sample. This is local test data, not a Drive copy.");
    });
  }

  function showDashboard() {
    if (window.OutpostHubPreview) {
      window.OutpostHubPreview.setPreview(false);
    }
  }

  function start() {
    var reference = window.OutpostHubReferences ? window.OutpostHubReferences.parse(window.location.search) : { requested: false };
    if (reference.requested && reference.ok && window.OutpostHubOpen) {
      window.OutpostHubOpen.remember(window.location.search);
    }
    if (window.OutpostHubAnonymous && window.OutpostHubAnonymous.isRequested()) {
      showDashboard();
      window.OutpostHubAnonymous.start();
      return;
    }
    if (window.OutpostHubPublic && window.OutpostHubPublic.isRequested()) {
      showDashboard();
      window.OutpostHubPublic.start();
      return;
    }
    if (reference.requested) {
      showDashboard();
      window.OutpostHubView.render({ available: false, error: reference.error || "This dashboard link is not supported." }, "Dashboard link.");
      setStatus("Unavailable", "error");
      showBanner(els.driveError, els.driveErrorText, reference.error || "This dashboard link is not supported.");
      return;
    }
    if (window.OutpostHubOpen) {
      window.OutpostHubOpen.start();
    }
    if (window.OutpostHubPreview) {
      window.OutpostHubPreview.start();
    }
    return;
    disconnectedUi();
    refreshSetup();
    var redirected = window.OutpostHubDrive.readRedirectResult();
    if (redirected && redirected.access_token) {
      applyToken(redirected);
      afterSignIn();
    } else if (redirected && redirected.error) {
      driveFailure({ message: redirected.message }, false);
    }
    window.OutpostHubPublication.loadSample().then(function (publication) {
      renderPublication(publication, "Bundled sample. This is local test data, not a Drive copy.");
    });
    els.connect.addEventListener("click", connect);
    els.pickFolder.addEventListener("click", pickFolder);
    els.pickFiles.addEventListener("click", pickFiles);
    els.refresh.addEventListener("click", loadDrivePublication);
    els.disconnect.addEventListener("click", disconnect);
    if (els.createAnonymous) {
      els.createAnonymous.addEventListener("click", createAnonymousDashboard);
    }
    if (els.updateAnonymous) {
      els.updateAnonymous.addEventListener("click", updateAnonymousDashboard);
    }
    if (els.shareAnonymous) {
      els.shareAnonymous.addEventListener("click", shareAnonymousAnyone);
    }
    if (els.restrictAnonymous) {
      els.restrictAnonymous.addEventListener("click", restrictAnonymous);
    }
    if (els.setupForm) {
      els.setupForm.addEventListener("submit", saveSetup);
    }
    if (els.folderForm) {
      els.folderForm.addEventListener("submit", openFolderId);
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start);
  } else {
    start();
  }
})();
