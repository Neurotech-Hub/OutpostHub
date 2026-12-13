/* Outpost Hub page behavior. Google scripts load only after Connect. */
(function () {
  var FOLDER_KEY = "outpost-hub.folderId";
  var FOLDER_NAME_KEY = "outpost-hub.folderName";
  var tokenState = { accessToken: "", expiresAt: 0 };
  var selectedFiles = null;

  var els = {
    statusDot: document.querySelector("[data-status-dot]"),
    statusLabel: document.querySelector("[data-status-label]"),
    destination: document.querySelector("[data-destination]"),
    connect: document.querySelector("[data-connect]"),
    pickFolder: document.querySelector("[data-pick-folder]"),
    pickFiles: document.querySelector("[data-pick-files]"),
    refresh: document.querySelector("[data-refresh]"),
    disconnect: document.querySelector("[data-disconnect]"),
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
  }

  function connectedUi() {
    var bookmark = folderBookmark();
    els.connect.hidden = true;
    els.pickFolder.hidden = !window.OutpostHubDrive.pickerConfigured();
    els.pickFiles.hidden = !window.OutpostHubDrive.pickerConfigured();
    els.pickFiles.classList.remove("btn--primary");
    els.refresh.hidden = !(bookmark.id || selectedFiles);
    els.disconnect.hidden = false;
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

  function start() {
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
