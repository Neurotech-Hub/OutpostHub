/* Outpost Hub start.
     no link       the landing page: open a link, remembered gateways
     ?sample       the bundled sample dashboard
     ?provider=…   read that dashboard now and every minute, show it, and
                   remember the gateway once a read succeeds.
   The head script adds html.hub-dashboard for the last two, so the landing
   page or the dashboard frame is hidden before first paint. */
(function (root) {
  function goLanding() {
    root.location.assign("./");
  }

  function start() {
    var params = new URLSearchParams(root.location.search);
    var reference = root.OutpostHubReferences.parse(root.location.search);
    root.OutpostHubPreview.startBar();
    if (params.has("sample") && !reference.requested) {
      root.OutpostHubPreview.sample();
      return;
    }
    if (!reference.requested) {
      var skip = document.querySelector(".skip-link");
      if (skip) {
        skip.setAttribute("href", "#main-landing");
      }
      root.OutpostHubOpen.start();
      return;
    }
    var opts = {
      provider: reference.provider,
      onOpen: goLanding,
    };
    if (!reference.ok) {
      root.OutpostHubView.show({ state: "unavailable", publication: null, error: reference.error, readAt: 0 }, opts);
      return;
    }
    var href = root.OutpostHubReferences.canonical(reference);
    var source = root.OutpostHubSource.create(reference, {
      onUpdate: function (update) {
        // Each current read refreshes that gateway's card on the landing page.
        if (update.state === "current" && update.publication) {
          root.OutpostHubOpen.remember(update.publication, href, reference.provider);
        }
        root.OutpostHubView.show(update, opts);
      },
    });
    opts.onRefresh = source.refresh;
    source.start();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start);
  } else {
    start();
  }
})(window);
