/* The landing page: the form that takes a pasted Hub link, and the gateways
   this browser remembers, as cards. A gateway is remembered after its
   dashboard is read, keyed by gateway.id, so a new link for the same Gateway
   replaces the old one. Each card keeps the counts and update time from that
   read. The list stays in localStorage; nothing is sent anywhere.

     OutpostHubOpen.canonical(raw)        -> { href, provider } or null
     OutpostHubOpen.remember(publication, href, provider, now)
     OutpostHubOpen.forget(id) / read() / clear()
     OutpostHubOpen.openLink(raw)         -> false when the link is refused
     OutpostHubOpen.start() / renderRemembered() */
(function (root) {
  var STORE_KEY = "outpost-hub.remembered";
  var LIMIT = 12;
  var PROVIDERS = { drive: "Google Drive", dropbox: "Dropbox", github: "GitHub" };

  function searchOf(raw) {
    var text = String(raw || "").trim();
    if (!text) {
      return "";
    }
    if (text.charAt(0) === "?") {
      return text;
    }
    try {
      return new URL(text, root.location.href).search || "";
    } catch (err) {
      return "";
    }
  }

  function canonical(raw) {
    var parsed = root.OutpostHubReferences.parse(searchOf(raw));
    if (!parsed.ok) {
      return null;
    }
    return { href: root.OutpostHubReferences.canonical(parsed), provider: parsed.provider };
  }

  function valid(row) {
    if (!row || typeof row.id !== "string" || !row.id || typeof row.href !== "string") {
      return false;
    }
    var entry = canonical(row.href);
    return Boolean(entry && entry.href === row.href);
  }

  function read() {
    try {
      var rows = JSON.parse(root.localStorage.getItem(STORE_KEY) || "[]");
      return Array.isArray(rows) ? rows.filter(valid) : [];
    } catch (err) {
      return [];
    }
  }

  function write(rows) {
    try {
      root.localStorage.setItem(STORE_KEY, JSON.stringify(rows.slice(0, LIMIT)));
    } catch (err) {
      return;
    }
  }

  function epochOf(iso) {
    var at = Date.parse(String(iso || ""));
    return isNaN(at) ? null : Math.round(at / 1000);
  }

  function remember(publication, href, provider, now) {
    var entry = canonical(href);
    if (!entry || !publication || !publication.gateway || !publication.gateway.id) {
      return read();
    }
    var id = publication.gateway.id;
    var rows = read().filter(function (row) {
      return row.id !== id;
    });
    rows.unshift({
      id: id,
      name: publication.gateway.name || "Gateway",
      href: entry.href,
      provider: entry.provider || provider,
      openedAt: Math.round((now || Date.now()) / 1000),
      experiments: Array.isArray(publication.experiments) ? publication.experiments.length : null,
      devices: Array.isArray(publication.devices) ? publication.devices.length : null,
      checkedAt: epochOf(publication.checkedAt || publication.publishedAt),
    });
    write(rows);
    return rows;
  }

  function forget(id) {
    var rows = read().filter(function (row) {
      return row.id !== id;
    });
    write(rows);
    return rows;
  }

  function clear() {
    write([]);
    renderRemembered();
  }

  function showError(message) {
    var box = document.querySelector("[data-open-error]");
    var text = document.querySelector("[data-open-error-text]");
    if (box && text) {
      text.textContent = message || "";
      box.hidden = !message;
    }
  }

  function count(value) {
    return typeof value === "number" && isFinite(value) ? String(value) : "—";
  }

  function stat(label, value) {
    var ui = root.OutpostHubUi;
    var item = ui.el("div", "hub-gateway__stat");
    item.appendChild(ui.el("dt", "", label));
    item.appendChild(ui.el("dd", "", count(value)));
    return item;
  }

  function gatewayCard(row) {
    var ui = root.OutpostHubUi;
    var card = ui.el("article", "card hub-gateway");
    var head = ui.el("header", "hub-gateway__head");
    var chip = ui.el("span", "hub-gateway__chip");
    chip.appendChild(ui.icon("chip"));
    head.appendChild(chip);
    var title = ui.el("div", "hub-gateway__title");
    var name = ui.el("h3", "hub-gateway__name");
    var link = ui.el("a", "", row.name);
    link.href = row.href;
    name.appendChild(link);
    title.appendChild(name);
    title.appendChild(ui.el("p", "hub-gateway__service", PROVIDERS[row.provider] || row.provider));
    head.appendChild(title);
    var remove = ui.el("button", "btn btn--icon btn--ghost hub-gateway__forget");
    remove.type = "button";
    remove.setAttribute("aria-label", "Forget " + row.name);
    remove.title = "Forget this gateway";
    remove.appendChild(ui.icon("remove"));
    remove.addEventListener("click", function () {
      forget(row.id);
      renderRemembered();
    });
    head.appendChild(remove);
    card.appendChild(head);

    var stats = ui.el("dl", "hub-gateway__stats");
    stats.appendChild(stat("Active experiments", row.experiments));
    stats.appendChild(stat("Devices", row.devices));
    card.appendChild(stats);

    var foot = ui.el("footer", "hub-gateway__foot");
    var updated = ui.el("span", "hub-gateway__updated");
    updated.appendChild(ui.icon("clock"));
    var at = typeof row.checkedAt === "number" ? row.checkedAt : (typeof row.openedAt === "number" ? row.openedAt : null);
    var label = ui.el("span", "", "Updated ");
    label.appendChild(ui.time(at));
    updated.appendChild(label);
    foot.appendChild(updated);
    var open = ui.el("a", "hub-gateway__open", "Open");
    open.href = row.href;
    open.setAttribute("aria-label", "Open " + row.name);
    open.appendChild(ui.icon("arrow"));
    foot.appendChild(open);
    card.appendChild(foot);
    return card;
  }

  function renderRemembered() {
    var ui = root.OutpostHubUi;
    var section = document.querySelector("[data-remembered-section]");
    var wrap = document.querySelector("[data-remembered]");
    if (!wrap || !ui) {
      return;
    }
    wrap.textContent = "";
    var rows = read();
    var openTitle = document.getElementById("open-title");
    if (section) {
      section.hidden = rows.length === 0;
    }
    if (openTitle) {
      openTitle.textContent = rows.length ? "Open another gateway" : "Open a gateway";
    }
    rows.forEach(function (row) {
      wrap.appendChild(gatewayCard(row));
    });
  }

  function openLink(raw) {
    var entry = canonical(raw);
    if (!entry) {
      showError("Paste the Outpost Hub link from your Gateway's Cloud page. It names a Google Drive, Dropbox, or GitHub file.");
      return false;
    }
    showError("");
    root.location.assign(entry.href);
    return true;
  }

  function start() {
    var form = document.querySelector("[data-open-form]");
    if (form) {
      form.addEventListener("submit", function (event) {
        event.preventDefault();
        var input = form.querySelector("[name=dashboardLink]");
        openLink(input ? input.value : "");
      });
    }
    var startLinks = document.querySelectorAll("[data-get-started]");
    var startModal = document.querySelector("[data-get-started-modal]");
    var startPanel = startModal && startModal.querySelector(".hub-start__panel");
    var startOpener = null;
    if (startLinks.length && startModal && startPanel) {
      function startFocusable() {
        return startPanel.querySelectorAll("a[href], button:not([disabled])");
      }
      function closeStart() {
        if (startModal.hidden) {
          return;
        }
        startModal.hidden = true;
        document.documentElement.classList.remove("hub-start-open");
        if (startOpener) {
          startOpener.focus();
        }
      }
      function openStart(event) {
        startOpener = event.currentTarget;
        startModal.hidden = false;
        document.documentElement.classList.add("hub-start-open");
        startPanel.focus();
      }
      startLinks.forEach(function (startLink) {
        startLink.addEventListener("click", openStart);
      });
      startModal.querySelectorAll("[data-get-started-close]").forEach(function (control) {
        control.addEventListener("click", closeStart);
      });
      document.addEventListener("keydown", function (event) {
        if (startModal.hidden) {
          return;
        }
        if (event.key === "Escape") {
          event.preventDefault();
          closeStart();
          return;
        }
        if (event.key !== "Tab") {
          return;
        }
        var items = startFocusable();
        if (!items.length) {
          return;
        }
        var first = items[0];
        var last = items[items.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      });
    }
    renderRemembered();
  }

  root.OutpostHubOpen = {
    canonical: canonical,
    remember: remember,
    forget: forget,
    clear: clear,
    read: read,
    openLink: openLink,
    start: start,
    renderRemembered: renderRemembered,
  };
})(window);
