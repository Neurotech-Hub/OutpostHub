/* ?sample: the bundled fixtures/dashboard.json in the dashboard frame.
   ?sample&embed is the same sample inside the landing preview, with
   connection controls left off. On localhost and 127.0.0.1 a Local preview
   bar switches between states without contacting a provider: Landing,
   Sample, Stale, Unavailable, and Clear remembered. The bar never appears
   on any other host, or inside the embedded sample. */
(function (root) {
  var SAMPLE_URL = "fixtures/dashboard.json";
  var EMBED_SRC = "?sample&embed";
  var LOCAL_HOSTS = { "localhost": true, "127.0.0.1": true, "[::1]": true };
  var sample = null;
  var landingBound = false;

  function embedded() {
    return document.documentElement.classList.contains("hub-embed");
  }

  function reducedMotion() {
    return Boolean(root.matchMedia && root.matchMedia("(prefers-reduced-motion: reduce)").matches);
  }

  function narrowSample() {
    return Boolean(root.matchMedia && root.matchMedia("(max-width: 47.99rem)").matches);
  }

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
      onOpen: function () {
        if (embedded()) {
          return;
        }
        root.location.assign("./");
      },
    });
  }

  function lockEmbed() {
    if (!embedded()) {
      return;
    }
    document.addEventListener("click", function (event) {
      var link = event.target && event.target.closest && event.target.closest(".hub-brand, [data-open-another]");
      if (link) {
        event.preventDefault();
      }
    });
    var brand = document.querySelectorAll(".hub-brand");
    for (var i = 0; i < brand.length; i += 1) {
      brand[i].setAttribute("tabindex", "-1");
      brand[i].setAttribute("aria-disabled", "true");
    }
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

  function setSampleToggle(toggle, open) {
    if (!toggle) {
      return;
    }
    if (narrowSample()) {
      toggle.removeAttribute("aria-expanded");
      toggle.removeAttribute("aria-controls");
      return;
    }
    toggle.setAttribute("aria-controls", "sample-preview");
    toggle.setAttribute("aria-expanded", open ? "true" : "false");
  }

  function setExpanded(section, frame, open) {
    var toggle = section.querySelector("[data-sample-toggle]") || document.querySelector("[data-sample-toggle]");
    var label = document.querySelector("[data-sample-label]");
    section.classList.toggle("is-expanded", open);
    setSampleToggle(toggle, open);
    if (label) {
      label.textContent = open ? "Hide sample" : "View sample";
    }
    if (frame) {
      if (open) {
        frame.removeAttribute("inert");
        frame.removeAttribute("aria-hidden");
        frame.removeAttribute("tabindex");
      } else {
        frame.setAttribute("inert", "");
        frame.setAttribute("aria-hidden", "true");
        frame.setAttribute("tabindex", "-1");
        if (document.activeElement === frame) {
          frame.blur();
        }
      }
    }
  }

  function loadFrame(section, frame, status) {
    if (!frame || frame.getAttribute("src")) {
      return;
    }
    frame.addEventListener("load", function () {
      section.classList.add("is-ready");
      if (status) {
        status.hidden = true;
      }
    });
    frame.src = EMBED_SRC;
  }

  function startLanding() {
    var section = document.querySelector("[data-sample-preview]");
    var frame = section && section.querySelector("[data-sample-frame]");
    var status = section && section.querySelector("[data-sample-status]");
    var toggle = document.querySelector("[data-sample-toggle]");
    if (!section || !frame || !toggle || landingBound) {
      return;
    }
    landingBound = true;
    setExpanded(section, frame, false);
    function expand(open) {
      setExpanded(section, frame, open);
      if (open) {
        loadFrame(section, frame, status);
        section.scrollIntoView({
          behavior: reducedMotion() ? "auto" : "smooth",
          block: "start",
        });
      }
    }
    toggle.addEventListener("click", function () {
      if (narrowSample()) {
        root.location.assign("?sample");
        return;
      }
      expand(!section.classList.contains("is-expanded"));
    });
    var startLoad = function () {
      if (narrowSample()) {
        return;
      }
      loadFrame(section, frame, status);
    };
    function armPreview() {
      if (narrowSample()) {
        setExpanded(section, frame, false);
        return;
      }
      setSampleToggle(toggle, section.classList.contains("is-expanded"));
      if (root.requestIdleCallback) {
        root.requestIdleCallback(startLoad, { timeout: 1200 });
      } else if (root.requestAnimationFrame) {
        root.requestAnimationFrame(startLoad);
      } else {
        startLoad();
      }
    }
    var media = root.matchMedia && root.matchMedia("(max-width: 47.99rem)");
    if (media) {
      if (media.addEventListener) {
        media.addEventListener("change", armPreview);
      } else if (media.addListener) {
        media.addListener(armPreview);
      }
    }
    armPreview();
  }

  function startBar() {
    var bar = document.querySelector("[data-preview-bar]");
    if (!bar || embedded() || !isLocal(root.location.hostname)) {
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
      lockEmbed();
      return renderSample("current");
    },
    startBar: startBar,
    startLanding: startLanding,
  };
})(window);
