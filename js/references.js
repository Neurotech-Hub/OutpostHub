/* Validated anonymous publication references. Arbitrary URLs are rejected. */
(function (root) {
  var DROPBOX_HOSTS = {
    "www.dropbox.com": true,
    "dropbox.com": true,
    "dl.dropboxusercontent.com": true,
  };
  var SAFE = /^[A-Za-z0-9._-]+$/;

  function paramsOf(search) {
    return new URLSearchParams(search || "");
  }

  function parse(search) {
    var params = paramsOf(search);
    var provider = String(params.get("provider") || "").toLowerCase();
    if (!provider) {
      return { ok: false, requested: false, error: "" };
    }
    if (provider === "drive") {
      var id = String(params.get("id") || "").trim();
      if (!id || /[^A-Za-z0-9_-]/.test(id)) {
        return { ok: false, requested: true, provider: "drive", error: "The Drive file reference is missing or invalid." };
      }
      return {
        ok: true,
        requested: true,
        provider: "drive",
        id: id,
        resourceKey: String(params.get("resourcekey") || params.get("resourceKey") || "").trim(),
      };
    }
    if (provider === "dropbox") {
      return parseDropbox(params);
    }
    if (provider === "github") {
      return parseGithub(params);
    }
    return { ok: false, requested: true, provider: provider, error: "This anonymous provider is not supported." };
  }

  function parseDropbox(params) {
    var link = String(params.get("link") || "").trim();
    try {
      var url = new URL(link);
      if (url.protocol !== "https:" || !DROPBOX_HOSTS[url.hostname] || url.username || url.password) {
        throw new Error("bad");
      }
      return { ok: true, requested: true, provider: "dropbox", link: url.toString() };
    } catch (err) {
      return { ok: false, requested: true, provider: "dropbox", error: "The Dropbox shared link is not an approved https reference." };
    }
  }

  function parseGithub(params) {
    var owner = String(params.get("owner") || "").trim();
    var repo = String(params.get("repo") || "").trim();
    var branch = String(params.get("branch") || "").trim();
    var path = String(params.get("path") || "dashboard.json").trim();
    if (!SAFE.test(owner) || !SAFE.test(repo) || !SAFE.test(branch) || path !== "dashboard.json") {
      return { ok: false, requested: true, provider: "github", error: "The GitHub repository reference is missing or invalid." };
    }
    return {
      ok: true,
      requested: true,
      provider: "github",
      owner: owner,
      repo: repo,
      branch: branch,
      path: path,
      rawUrl: "https://raw.githubusercontent.com/" + owner + "/" + repo + "/" + branch + "/" + path,
    };
  }

  function dropboxDownloadUrl(link) {
    var parsed = parse("?provider=dropbox&link=" + encodeURIComponent(link));
    if (!parsed.ok) {
      throw new Error(parsed.error);
    }
    var url = new URL(parsed.link);
    url.hostname = "dl.dropboxusercontent.com";
    url.searchParams.delete("dl");
    return url.toString();
  }

  root.OutpostHubReferences = {
    parse: parse,
    dropboxDownloadUrl: dropboxDownloadUrl,
  };
})(window);
