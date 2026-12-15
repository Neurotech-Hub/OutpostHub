/* Default Hub page: open a pasted dashboard link and remember it locally. */
(function (root) {
  var STORE_KEY = "outpost-hub.gateways";
  var LIMIT = 12;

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

  function canonical(search) {
    var parsed = root.OutpostHubReferences.parse(search);
    if (!parsed.ok) {
      return null;
    }
    var params = new URLSearchParams();
    params.set("provider", parsed.provider);
    if (parsed.provider === "drive") {
      params.set("id", parsed.id);
      if (parsed.resourceKey) {
        params.set("resourcekey", parsed.resourceKey);
      }
    } else if (parsed.provider === "dropbox") {
      params.set("link", parsed.link);
    } else if (parsed.provider === "github") {
      params.set("owner", parsed.owner);
      params.set("repo", parsed.repo);
      params.set("branch", parsed.branch);
      params.set("path", parsed.path);
    }
    return {
      href: "?" + params.toString(),
      provider: parsed.provider,
      label: labelOf(parsed),
    };
  }

  function labelOf(parsed) {
    if (parsed.provider === "github") {
      return parsed.owner + "/" + parsed.repo;
    }
    if (parsed.provider === "dropbox") {
      return "Dropbox dashboard";
    }
    return "Drive dashboard";
  }

  function read() {
    try {
      var raw = root.localStorage.getItem(STORE_KEY);
      var rows = raw ? JSON.parse(raw) : [];
      return Array.isArray(rows) ? rows.filter(validRow) : [];
    } catch (err) {
      return [];
    }
  }

  function validRow(row) {
    return row && typeof row.href === "string" && canonical(row.href);
  }

  function write(rows) {
    try {
      root.localStorage.setItem(STORE_KEY, JSON.stringify(rows.slice(0, LIMIT)));
    } catch (err) {
      return;
    }
  }

  function remember(search) {
    var entry = canonical(searchOf(search) || search);
    if (!entry) {
      return read();
    }
    var rows = read().filter(function (row) {
      return row.href !== entry.href;
    });
    rows.unshift({
      href: entry.href,
      provider: entry.provider,
      label: entry.label,
    });
    write(rows);
    return rows;
  }

  function forget(href) {
    var rows = read().filter(function (row) {
      return row.href !== href;
    });
    write(rows);
    return rows;
  }

  function clear() {
    write([]);
    renderRemembered();
  }

  function showError(message) {
    var banner = document.querySelector("[data-open-error]");
    var text = document.querySelector("[data-open-error-text]");
    if (!banner || !text) {
      return;
    }
    text.textContent = message || "";
    banner.hidden = !message;
  }

  function renderRemembered() {
    var list = document.querySelector("[data-remembered]");
    var empty = document.querySelector("[data-remembered-empty]");
    if (!list) {
      return;
    }
    list.textContent = "";
    var rows = read();
    if (empty) {
      empty.hidden = rows.length > 0;
    }
    rows.forEach(function (row) {
      var item = document.createElement("li");
      item.className = "remembered__item";
      var link = document.createElement("a");
      link.href = row.href;
      link.textContent = row.label;
      var meta = document.createElement("span");
      meta.className = "small muted";
      meta.textContent = row.provider === "github" ? "GitHub" : row.provider === "dropbox" ? "Dropbox" : "Google Drive";
      var remove = document.createElement("button");
      remove.className = "btn";
      remove.type = "button";
      remove.textContent = "Remove";
      remove.addEventListener("click", function () {
        forget(row.href);
        renderRemembered();
      });
      item.appendChild(link);
      item.appendChild(meta);
      item.appendChild(remove);
      list.appendChild(item);
    });
  }

  function openLink(raw) {
    var entry = canonical(searchOf(raw));
    if (!entry) {
      showError("Paste an Outpost Hub link for Google Drive, Dropbox, or GitHub.");
      return false;
    }
    remember(entry.href);
    root.location.assign(entry.href);
    return true;
  }

  function start() {
    var form = document.querySelector("[data-open-form]");
    if (!form) {
      return;
    }
    renderRemembered();
    form.addEventListener("submit", function (event) {
      event.preventDefault();
      var input = form.querySelector("[name=dashboardLink]");
      openLink(input ? input.value : "");
    });
  }

  root.OutpostHubOpen = {
    canonical: canonical,
    remember: remember,
    forget: forget,
    clear: clear,
    read: read,
    openLink: openLink,
    start: start,
  };
})(window);
