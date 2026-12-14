/* Browser Drive adapter. Calls Drive API with an in-memory access token.
   Never stores a refresh token and never contacts the Gateway. */
(function (root) {
  var FILES_URL = "https://www.googleapis.com/drive/v3/files";
  var FOLDER_MIME = "application/vnd.google-apps.folder";
  var SCOPE = "https://www.googleapis.com/auth/drive.file";

  function DriveError(code, message, status) {
    this.name = "DriveError";
    this.code = code;
    this.message = message;
    this.status = status || 0;
  }
  DriveError.prototype = Object.create(Error.prototype);
  DriveError.prototype.constructor = DriveError;

  var CONFIG_KEY = "outpost-hub.config";

  function readSavedConfig() {
    try {
      var saved = JSON.parse(localStorage.getItem(CONFIG_KEY) || "null");
      return saved && typeof saved === "object" ? saved : {};
    } catch (err) {
      return {};
    }
  }

  function config() {
    var base = root.OutpostHubConfig || {};
    var saved = readSavedConfig();
    return {
      driveClientId: String(saved.driveClientId || base.driveClientId || "").trim(),
      pickerApiKey: String(saved.pickerApiKey || base.pickerApiKey || "").trim(),
      pickerAppId: String(saved.pickerAppId || base.pickerAppId || "").trim(),
      driveApiKey: String(saved.driveApiKey || base.driveApiKey || "").trim(),
    };
  }

  function saveConfig(next) {
    var cfg = {
      driveClientId: String((next && next.driveClientId) || "").trim(),
      pickerApiKey: String((next && next.pickerApiKey) || "").trim(),
      pickerAppId: String((next && next.pickerAppId) || "").trim(),
      driveApiKey: String((next && next.driveApiKey) || "").trim(),
    };
    localStorage.setItem(CONFIG_KEY, JSON.stringify(cfg));
    return cfg;
  }

  function isConfigured() {
    return Boolean(config().driveClientId);
  }

  function pickerConfigured() {
    return Boolean(config().pickerApiKey);
  }

  function gisReady() {
    return Boolean(root.google && root.google.accounts && root.google.accounts.oauth2);
  }

  function pageRedirectUri() {
    return root.location.origin + root.location.pathname;
  }

  function loadScript(src) {
    return new Promise(function (resolve, reject) {
      var existing = document.querySelector('script[src="' + src + '"]');
      if (existing) {
        if (existing.getAttribute("data-loaded") === "true") {
          resolve();
          return;
        }
        existing.addEventListener("load", function () { resolve(); });
        existing.addEventListener("error", function () {
          reject(new DriveError("script", "A Google sign-in script could not be loaded."));
        });
        return;
      }
      var script = document.createElement("script");
      script.src = src;
      script.async = true;
      script.onload = function () {
        script.setAttribute("data-loaded", "true");
        resolve();
      };
      script.onerror = function () {
        reject(new DriveError("script", "A Google sign-in script could not be loaded."));
      };
      document.head.appendChild(script);
    });
  }

  function loadGis() {
    return loadScript("https://accounts.google.com/gsi/client");
  }

  function loadPicker() {
    return loadScript("https://apis.google.com/js/api.js").then(function () {
      return new Promise(function (resolve, reject) {
        if (!root.gapi) {
          reject(new DriveError("picker", "Google Picker could not be loaded."));
          return;
        }
        root.gapi.load("picker", {
          callback: function () { resolve(); },
          onerror: function () {
            reject(new DriveError("picker", "Google Picker could not be loaded."));
          },
        });
      });
    });
  }

  function startRedirectSignIn(prompt) {
    var cfg = config();
    var params = new URLSearchParams({
      client_id: cfg.driveClientId,
      redirect_uri: pageRedirectUri(),
      response_type: "token",
      scope: SCOPE,
      include_granted_scopes: "true",
      prompt: prompt || "consent",
    });
    root.location.assign("https://accounts.google.com/o/oauth2/v2/auth?" + params.toString());
  }

  function readRedirectResult() {
    var raw = String(root.location.hash || "").replace(/^#/, "");
    if (!raw) {
      return null;
    }
    var params = new URLSearchParams(raw);
    if (!params.get("access_token") && !params.get("error")) {
      return null;
    }
    if (root.history && root.history.replaceState) {
      root.history.replaceState(null, "", root.location.pathname + root.location.search);
    }
    if (params.get("error")) {
      return {
        error: params.get("error"),
        message: params.get("error_description") || "Google sign-in did not return an access token.",
      };
    }
    return {
      access_token: params.get("access_token"),
      expires_in: params.get("expires_in") || "3600",
      token_type: params.get("token_type") || "Bearer",
      scope: params.get("scope") || SCOPE,
    };
  }

  function requestAccessToken(prompt) {
    var cfg = config();
    if (!cfg.driveClientId) {
      return Promise.reject(new DriveError("unconfigured", "The viewer Drive client id is not set."));
    }
    if (!gisReady()) {
      return loadGis().then(function () {
        throw new DriveError("gis_ready", "Google sign-in is ready. Click Connect Google Drive again.");
      });
    }
    return new Promise(function (resolve, reject) {
      var client = root.google.accounts.oauth2.initTokenClient({
        client_id: cfg.driveClientId,
        scope: SCOPE,
        callback: function (response) {
          if (!response || response.error) {
            var code = response && response.error ? response.error : "access_denied";
            reject(new DriveError(code, "Google sign-in did not return an access token."));
            return;
          }
          resolve(response);
        },
        error_callback: function (error) {
          if (error && error.type === "popup_failed_to_open") {
            startRedirectSignIn(prompt);
            return;
          }
          var message = (error && error.message) || "Google sign-in was cancelled.";
          if (error && error.type === "popup_closed") {
            message = "Google sign-in was closed before authorization finished.";
          }
          reject(new DriveError("gis", message));
        },
      });
      client.requestAccessToken({ prompt: prompt || "" });
    });
  }

  function revokeToken(token) {
    if (!token || !root.google || !root.google.accounts || !root.google.accounts.oauth2) {
      return;
    }
    root.google.accounts.oauth2.revoke(token, function () {});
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

  function driveRequest(url, token, asJson) {
    return fetch(url, {
      method: "GET",
      headers: { Authorization: "Bearer " + token },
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
        if (response.status === 401) {
          throw new DriveError("unauthorized", "Drive rejected the access token.", 401);
        }
        if (response.status === 403) {
          throw new DriveError(
            "forbidden",
            googleErrorMessage(payload, "Drive refused this request under drive.file."),
            403
          );
        }
        if (response.status === 404) {
          throw new DriveError("not_found", "Drive could not find that file.", 404);
        }
        if (!response.ok) {
          throw new DriveError(
            "request_failed",
            googleErrorMessage(payload, "Drive request failed."),
            response.status
          );
        }
        if (asJson) {
          if (!payload || typeof payload !== "object") {
            throw new DriveError("invalid_json", "Drive returned unreadable JSON.");
          }
          return payload;
        }
        return text;
      });
    });
  }

  function withRefresh(tokenState, run) {
    return run(tokenState.accessToken).catch(function (error) {
      if (!(error instanceof DriveError) || error.code !== "unauthorized") {
        throw error;
      }
      return requestAccessToken("").then(function (response) {
        tokenState.accessToken = response.access_token;
        tokenState.expiresAt = Date.now() + (Number(response.expires_in) || 3600) * 1000;
        return run(tokenState.accessToken);
      });
    });
  }

  function listChildren(folderId, token) {
    var query = "'" + String(folderId).replace(/'/g, "\\'") + "' in parents and trashed = false";
    var url = FILES_URL + "?" + new URLSearchParams({
      q: query,
      fields: "files(id,name,mimeType)",
      pageSize: "100",
      supportsAllDrives: "true",
      includeItemsFromAllDrives: "true",
    }).toString();
    return driveRequest(url, token, true).then(function (payload) {
      return Array.isArray(payload.files) ? payload.files : [];
    });
  }

  function findNamed(files, name) {
    for (var i = 0; i < files.length; i += 1) {
      if (files[i] && files[i].name === name && files[i].id) {
        return files[i];
      }
    }
    return null;
  }

  function downloadJson(fileId, token) {
    var url = FILES_URL + "/" + encodeURIComponent(fileId) + "?alt=media&supportsAllDrives=true";
    return driveRequest(url, token, true);
  }

  function resolvePath(folderId, relativePath, token) {
    var parts = relativePath.split("/");
    var currentId = folderId;
    var index = 0;

    function next() {
      if (index >= parts.length) {
        return Promise.resolve(currentId);
      }
      var name = parts[index];
      var last = index === parts.length - 1;
      return listChildren(currentId, token).then(function (files) {
        var match = findNamed(files, name);
        if (!match) {
          throw new DriveError(
            "missing_file",
            "Drive did not list " + relativePath + " in the selected folder."
          );
        }
        if (!last && match.mimeType !== FOLDER_MIME) {
          throw new DriveError("missing_file", relativePath + " is not a folder path.");
        }
        currentId = match.id;
        index += 1;
        return next();
      });
    }

    return next();
  }

  function loadFromFolder(folderId, tokenState) {
    return withRefresh(tokenState, function (token) {
      return listChildren(folderId, token).then(function (files) {
        var manifestFile = findNamed(files, "manifest.json");
        if (!manifestFile) {
          if (!files.length) {
            throw new DriveError(
              "drive_file_children",
              "Drive returned no children for the selected folder. drive.file can grant the folder itself without listing Gateway-created files."
            );
          }
          throw new DriveError("missing_manifest", "The selected folder has no manifest.json.");
        }
        return downloadJson(manifestFile.id, token).then(function (manifest) {
          var snapshots = manifest && manifest.snapshots ? manifest.snapshots : {};
          var publication = root.OutpostHubPublication;
          var statusPath = publication.safeRelativePath(snapshots.status);
          var experimentsPath = publication.safeRelativePath(snapshots.experiments);
          var filesPath = publication.safeRelativePath(snapshots.files);
          if (!statusPath || !experimentsPath || !filesPath) {
            throw new DriveError("invalid_publication", "The Drive manifest snapshot paths are missing or invalid.");
          }
          return Promise.all([
            resolvePath(folderId, statusPath, token).then(function (id) { return downloadJson(id, token); }),
            resolvePath(folderId, experimentsPath, token).then(function (id) { return downloadJson(id, token); }),
            resolvePath(folderId, filesPath, token).then(function (id) { return downloadJson(id, token); }),
          ]).then(function (parts) {
            var parsed = publication.parsePublication(manifest, parts[0], parts[1], parts[2]);
            if (!parsed.available) {
              throw new DriveError("invalid_publication", parsed.error);
            }
            return parsed;
          });
        });
      });
    });
  }

  function loadFromFiles(fileMap, tokenState) {
    var needed = ["manifest.json"];
    return withRefresh(tokenState, function (token) {
      return downloadJson(fileMap["manifest.json"], token).then(function (manifest) {
        var snapshots = manifest && manifest.snapshots ? manifest.snapshots : {};
        var publication = root.OutpostHubPublication;
        var statusPath = publication.safeRelativePath(snapshots.status);
        var experimentsPath = publication.safeRelativePath(snapshots.experiments);
        var filesPath = publication.safeRelativePath(snapshots.files);
        if (!statusPath || !experimentsPath || !filesPath) {
          throw new DriveError("invalid_publication", "The Drive manifest snapshot paths are missing or invalid.");
        }
        var statusId = fileMap[statusPath] || fileMap[statusPath.split("/").pop()];
        var experimentsId = fileMap[experimentsPath] || fileMap[experimentsPath.split("/").pop()];
        var filesId = fileMap[filesPath] || fileMap[filesPath.split("/").pop()];
        if (!statusId || !experimentsId || !filesId) {
          throw new DriveError(
            "missing_file",
            "Select manifest.json, status.json, experiments.json, and file-index.json."
          );
        }
        return Promise.all([
          downloadJson(statusId, token),
          downloadJson(experimentsId, token),
          downloadJson(filesId, token),
        ]).then(function (parts) {
          var parsed = publication.parsePublication(manifest, parts[0], parts[1], parts[2]);
          if (!parsed.available) {
            throw new DriveError("invalid_publication", parsed.error);
          }
          return parsed;
        });
      });
    });
  }

  function pickFolder(token) {
    var cfg = config();
    if (!cfg.pickerApiKey) {
      return Promise.reject(new DriveError("picker_unconfigured", "Google Picker needs an API key. Open the Outpost sample folder by id instead."));
    }
    return loadPicker().then(function () {
      return new Promise(function (resolve, reject) {
        if (!root.google || !root.google.picker) {
          reject(new DriveError("picker", "Google Picker did not load."));
          return;
        }
        var view = new root.google.picker.DocsView()
          .setIncludeFolders(true)
          .setMimeTypes(FOLDER_MIME)
          .setSelectFolderEnabled(true);
        var builder = new root.google.picker.PickerBuilder()
          .addView(view)
          .setOAuthToken(token)
          .setDeveloperKey(cfg.pickerApiKey)
          .setCallback(function (data) {
            if (data.action === root.google.picker.Action.CANCEL) {
              reject(new DriveError("cancelled", "Folder selection was cancelled."));
              return;
            }
            if (data.action === root.google.picker.Action.PICKED) {
              var doc = data.docs && data.docs[0];
              if (!doc || !doc.id) {
                reject(new DriveError("picker", "The folder selection was incomplete."));
                return;
              }
              resolve({ id: doc.id, name: doc.name || "Selected folder" });
            }
          });
        if (cfg.pickerAppId) {
          builder.setAppId(cfg.pickerAppId);
        }
        builder.build().setVisible(true);
      });
    });
  }

  function pickFiles(token) {
    var cfg = config();
    if (!cfg.pickerApiKey) {
      return Promise.reject(new DriveError("picker_unconfigured", "Google Picker needs an API key. Open the Outpost sample folder by id instead."));
    }
    return loadPicker().then(function () {
      return new Promise(function (resolve, reject) {
        if (!root.google || !root.google.picker) {
          reject(new DriveError("picker", "Google Picker did not load."));
          return;
        }
        var view = new root.google.picker.DocsView()
          .setIncludeFolders(true)
          .setMimeTypes("application/json");
        var builder = new root.google.picker.PickerBuilder()
          .addView(view)
          .enableFeature(root.google.picker.Feature.MULTISELECT_ENABLED)
          .setOAuthToken(token)
          .setDeveloperKey(cfg.pickerApiKey)
          .setTitle("Select the published JSON files")
          .setCallback(function (data) {
            if (data.action === root.google.picker.Action.CANCEL) {
              reject(new DriveError("cancelled", "File selection was cancelled."));
              return;
            }
            if (data.action === root.google.picker.Action.PICKED) {
              var docs = data.docs || [];
              var map = {};
              for (var i = 0; i < docs.length; i += 1) {
                if (docs[i] && docs[i].id && docs[i].name) {
                  map[docs[i].name] = docs[i].id;
                }
              }
              resolve(map);
            }
          });
        if (cfg.pickerAppId) {
          builder.setAppId(cfg.pickerAppId);
        }
        builder.build().setVisible(true);
      });
    });
  }

  root.OutpostHubDrive = {
    SCOPE: SCOPE,
    DriveError: DriveError,
    config: config,
    saveConfig: saveConfig,
    isConfigured: isConfigured,
    pickerConfigured: pickerConfigured,
    gisReady: gisReady,
    loadGis: loadGis,
    pageRedirectUri: pageRedirectUri,
    readRedirectResult: readRedirectResult,
    requestAccessToken: requestAccessToken,
    revokeToken: revokeToken,
    loadFromFolder: loadFromFolder,
    loadFromFiles: loadFromFiles,
    pickFolder: pickFolder,
    pickFiles: pickFiles,
  };
})(window);
