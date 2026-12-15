/* App shell: the sidebar drawer on narrow screens and the collapsible
 * sidebar on wide ones (every page).
 *
 * [data-shell-toggle] buttons (the sidebar edge control, and the
 * narrow-screen menu button) do both:
 *   below 1024px  opens and closes the drawer. While it is open the page
 *                 column is inert, focus moves to the first nav link, and
 *                 Escape, the backdrop or [data-shell-close] closes it and
 *                 returns focus to the button.
 *   1024px and up collapses the sidebar to the mark and icons, and back.
 *                 The choice is kept in localStorage ("outpost.sidebar");
 *                 the inline script in base.html restores it before paint.
 * aria-expanded on the button says whether the sidebar is shown in full.
 *
 *   Outpost.shell.open() / close() / toggle()
 */
(function () {
  "use strict";

  const html = document.documentElement;
  const buttons = Array.prototype.slice.call(document.querySelectorAll("[data-shell-toggle]"));
  const sidebar = document.querySelector("[data-sidebar]");
  if (!buttons.length || !sidebar) return;
  const main = document.querySelector("[data-shell-main]");
  const backdrop = document.querySelector("[data-shell-backdrop]");
  const KEY = "outpost.sidebar";
  const wide = window.matchMedia("(min-width: 1024px)");

  function drawerOpen() {
    return html.classList.contains("drawer-open");
  }

  function sync() {
    const expanded = wide.matches ? !html.classList.contains("sidebar-collapsed") : drawerOpen();
    buttons.forEach(function (button) {
      button.setAttribute("aria-expanded", expanded ? "true" : "false");
    });
    const collapse = sidebar.querySelector(".sidebar__collapse");
    if (collapse && wide.matches) {
      collapse.setAttribute("aria-label", expanded ? "Collapse sidebar" : "Expand sidebar");
    }
  }

  function setInert(on) {
    if (!main) return;
    if (on) main.setAttribute("inert", "");
    else main.removeAttribute("inert");
  }

  function open() {
    if (wide.matches || drawerOpen()) return;
    html.classList.add("drawer-open");
    if (backdrop) backdrop.hidden = false;
    setInert(true);
    sync();
    const first = sidebar.querySelector('[aria-current="page"]') || sidebar.querySelector("a, button");
    if (first) first.focus({ preventScroll: true });
  }

  function close(returnFocus) {
    if (!drawerOpen()) return;
    html.classList.remove("drawer-open");
    if (backdrop) backdrop.hidden = true;
    setInert(false);
    sync();
    if (returnFocus) {
      const visible = buttons.filter(function (button) {
        return button.offsetParent !== null;
      })[0] || buttons[0];
      visible.focus({ preventScroll: true });
    }
  }

  function collapse(on) {
    html.classList.toggle("sidebar-collapsed", on);
    try {
      if (on) localStorage.setItem(KEY, "collapsed");
      else localStorage.removeItem(KEY);
    } catch (error) {
      /* Private mode: the choice lasts for this page only. */
    }
    sync();
  }

  function toggle() {
    if (wide.matches) collapse(!html.classList.contains("sidebar-collapsed"));
    else if (drawerOpen()) close(true);
    else open();
  }

  buttons.forEach(function (button) {
    button.addEventListener("click", toggle);
  });

  document.addEventListener("click", function (event) {
    if (!drawerOpen()) return;
    const target = event.target;
    if (target === backdrop || (target.closest && target.closest("[data-shell-close]"))) close(true);
  });

  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape" && drawerOpen()) {
      event.preventDefault();
      close(true);
    }
  });

  // Keep focus inside the drawer while it is open.
  document.addEventListener("focusin", function (event) {
    if (drawerOpen() && !sidebar.contains(event.target)) {
      const first = sidebar.querySelector("a, button");
      if (first) first.focus({ preventScroll: true });
    }
  });

  function onWidth() {
    if (wide.matches) close(false);
    sync();
  }

  if (wide.addEventListener) wide.addEventListener("change", onWidth);
  else if (wide.addListener) wide.addListener(onWidth);
  sync();

  window.Outpost = window.Outpost || {};
  window.Outpost.shell = { open: open, close: close, toggle: toggle };
})();
