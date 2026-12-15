/* ?sample: the bundled fixtures/dashboard.json in the dashboard frame, linked
   from the landing page. On localhost and 127.0.0.1 a Local preview bar
   switches between states without contacting a provider: Landing, Sample,
   Stale, Unavailable, and Clear remembered. The bar never appears on any
   other host. */
(function (root) {
  var SAMPLE_URL = "fixtures/dashboard.json";
  var LOCAL_HOSTS = { "localhost": true, "127.0.0.1": true, "[::1]": true };
  var sample = null;

  function isLocal(hostname) {
    return Boolean(LOCAL_HOSTS[String(hostname || "").toLowerCase()]);
  }

  function setDashboard(on) {
    document.documentElement.classList.toggle("hub-dashboard", Boolean(on));
  }

  function loadSample() {
    if (sample) {
      return Promise.resolve(sample);
    }
    return root.fetch(SAMPLE_URL, { cache: "no-store" }).then(function (response) {
      if (!response.ok) {
        throw new Error("missing");
      }
      return response.json();
    }).then(function (payload) {
      sample = root.OutpostHubPublication.parse(payload);
      return sample;
    }).catch(function () {
      return { available: false, error: "The sample dashboard could not be read." };
    });
  }

  function view(update) {
    setDashboard(true);
    root.OutpostHubView.show(update, {
      provider: "drive",
      sample: true,
      onRefresh: function () {},
      onOpen: function () { root.location.assign("./"); },
    });
  }

  function renderSample(state, error) {
    return loadSample().then(function (publication) {
      if (!publication.available) {
        view({ state: "unavailable", publication: null, error: publication.error, readAt: 0 });
        return;
      }
      view({ state: state, publication: publication, error: error || "", readAt: Date.now() - 5 * 60000 });
    });
  }

  var ACTIONS = {
    landing: function () {
      root.location.assign("./");
    },
    sample: function () {
      return renderSample("current");
    },
    stale: function () {
      return renderSample("stale", "The service could not be reached.");
    },
    missing: function () {
      view({ state: "unavailable", publication: null, error: "The file was not found. It may have been removed or unshared.", readAt: 0 });
    },
    clear: function () {
      root.OutpostHubOpen.clear();
    },
  };

  function startBar() {
    var bar = document.querySelector("[data-preview-bar]");
    if (!bar || !isLocal(root.location.hostname)) {
      return;
    }
    bar.hidden = false;
    var buttons = bar.querySelectorAll("[data-preview-action]");
    for (var i = 0; i < buttons.length; i += 1) {
      buttons[i].addEventListener("click", function (event) {
        var action = ACTIONS[event.currentTarget.getAttribute("data-preview-action")];
        if (action) {
          action();
        }
      });
    }
  }

  root.OutpostHubPreview = {
    isLocal: isLocal,
    sample: function () {
      return renderSample("current");
    },
    startBar: startBar,
  };
})(window);
