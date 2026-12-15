/* Reads the dashboard a Hub link names, without sign-in, and reads it again
   every minute. Requests omit credentials and skip the HTTP cache.
     Drive    files.get alt=media with the public API key in config.js, plus
              the resource key header when the link has one
     Dropbox  the shared link's file from dl.dropboxusercontent.com
     GitHub   raw.githubusercontent.com, which GitHub caches for a few minutes

   OutpostHubSource.create(reference, { fetch, onUpdate, interval })
     -> { refresh(), start(), stop() }
   onUpdate receives { state, publication, error, readAt }:
     loading      first read in progress
     current      the last read succeeded; publication is that read
     stale        a network or server error after a good read; the last
                  publication stays on screen
     unavailable  nothing to show (not shared, removed, not a dashboard) */
(function (root) {
  var DRIVE_FILES = "https://www.googleapis.com/drive/v3/files/";
  var INTERVAL_MS = 60000;

  function failure(message, kind, status) {
    var error = new Error(message);
    error.kind = kind;
    error.status = status || 0;
    return error;
  }

  function request(reference) {
    if (reference.provider === "drive") {
      var key = (root.OutpostHubConfig && root.OutpostHubConfig.driveApiKey) || "";
      if (!key) {
        return { error: failure("This Hub has no Google Drive API key in config.js.", "unavailable") };
      }
      var headers = {};
      if (reference.resourceKey) {
        headers["X-Goog-Drive-Resource-Keys"] = reference.id + "/" + reference.resourceKey;
      }
      return {
        url: DRIVE_FILES + encodeURIComponent(reference.id) + "?" + new URLSearchParams({ alt: "media", key: key }).toString(),
        headers: headers,
      };
    }
    if (reference.provider === "dropbox") {
      return { url: root.OutpostHubReferences.dropboxDownloadUrl(reference.link), headers: {} };
    }
    return { url: reference.rawUrl, headers: {} };
  }

  function statusMessage(status) {
    if (status === 401 || status === 403) {
      return "The file is not shared for viewing by link.";
    }
    if (status === 404) {
      return "The file was not found. It may have been removed or unshared.";
    }
    return "The service answered with an error (" + status + ").";
  }

  function read(fetchImpl, reference) {
    var target = request(reference);
    if (target.error) {
      return Promise.reject(target.error);
    }
    return fetchImpl(target.url, {
      method: "GET",
      credentials: "omit",
      cache: "no-store",
      redirect: "follow",
      headers: target.headers,
    }).then(function (response) {
      return response.text().then(function (body) {
        if (!response.ok) {
          var retry = response.status === 429 || response.status >= 500;
          throw failure(statusMessage(response.status), retry ? "network" : "unavailable", response.status);
        }
        var type = String((response.headers && response.headers.get && response.headers.get("content-type")) || "");
        if (/text\/html/i.test(type) || /^\s*</.test(body)) {
          throw failure("The link opened a web page, not the dashboard file.", "unavailable", response.status);
        }
        try {
          return JSON.parse(body);
        } catch (err) {
          throw failure("The file is not valid JSON.", "unavailable", response.status);
        }
      });
    }, function () {
      throw failure("The service could not be reached.", "network");
    });
  }

  function create(reference, options) {
    var opts = options || {};
    var fetchImpl = opts.fetch || root.fetch.bind(root);
    var interval = opts.interval || INTERVAL_MS;
    var onUpdate = opts.onUpdate || function () {};
    var last = null;
    var lastAt = 0;
    var inFlight = null;
    var timer = 0;

    function report(state, error) {
      onUpdate({ state: state, publication: last, error: error || "", readAt: lastAt });
    }

    function keepOrDrop(error) {
      if (last && error.kind === "network") {
        report("stale", error.message);
        return;
      }
      last = null;
      lastAt = 0;
      report("unavailable", error.message);
    }

    function refresh() {
      if (inFlight) {
        return inFlight;
      }
      if (!last) {
        report("loading");
      }
      inFlight = read(fetchImpl, reference).then(function (payload) {
        var parsed = root.OutpostHubPublication.parse(payload);
        if (!parsed.available) {
          keepOrDrop(failure(parsed.error, last ? "network" : "unavailable"));
          return;
        }
        last = parsed;
        lastAt = Date.now();
        report("current");
      }, keepOrDrop).then(function () {
        inFlight = null;
      });
      return inFlight;
    }

    function start() {
      stop();
      timer = root.setInterval(refresh, interval);
      return refresh();
    }

    function stop() {
      if (timer) {
        root.clearInterval(timer);
        timer = 0;
      }
    }

    return { refresh: refresh, start: start, stop: stop };
  }

  root.OutpostHubSource = { create: create, read: read };
})(window);
