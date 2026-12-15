/* Outpost Hub links. Each names one published dashboard.json on Google Drive,
   Dropbox, or GitHub; arbitrary URLs are refused. The Gateway builds these
   links (outpost/cloud/urls.py); the query shapes are:
     ?provider=drive&id=<file id>[&resourcekey=<key>]
     ?provider=dropbox&link=<https Dropbox shared link>
     ?provider=github&owner=<o>&repo=<r>&branch=<b>&path=Outpost/<folder>/dashboard.json */
(function (root) {
  var DROPBOX_HOSTS = {
    "www.dropbox.com": true,
    "dropbox.com": true,
    "dl.dropboxusercontent.com": true,
  };
  var SAFE = /^[A-Za-z0-9._-]+$/;
  var DRIVE_ID = /^[A-Za-z0-9_-]+$/;
  // The Gateway's folder rule (outpost/cloud/dashboard.py folder_name).
  var FOLDER = /^[A-Za-z0-9_][A-Za-z0-9._ -]{0,63}$/;

  function parse(search) {
    var params = new URLSearchParams(search || "");
    var provider = String(params.get("provider") || "").toLowerCase();
    if (!provider) {
      return { ok: false, requested: false, error: "" };
    }
    if (provider === "drive") {
      return parseDrive(params);
    }
    if (provider === "dropbox") {
      return parseDropbox(params);
    }
    if (provider === "github") {
      return parseGithub(params);
    }
    return { ok: false, requested: true, provider: provider, error: "This link names a service Outpost Hub does not read." };
  }

  function parseDrive(params) {
    var id = String(params.get("id") || "").trim();
    var resourceKey = String(params.get("resourcekey") || params.get("resourceKey") || "").trim();
    if (!id || !DRIVE_ID.test(id) || (resourceKey && !DRIVE_ID.test(resourceKey))) {
      return { ok: false, requested: true, provider: "drive", error: "The Google Drive file in this link is missing or invalid." };
    }
    return { ok: true, requested: true, provider: "drive", id: id, resourceKey: resourceKey };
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
      return { ok: false, requested: true, provider: "dropbox", error: "The Dropbox shared link in this link is missing or invalid." };
    }
  }

  function githubPath(path) {
    var parts = String(path || "").split("/");
    if (parts.length !== 3 || parts[0] !== "Outpost" || parts[2] !== "dashboard.json") {
      return null;
    }
    if (!FOLDER.test(parts[1]) || /[ .-]$/.test(parts[1])) {
      return null;
    }
    return parts;
  }

  function parseGithub(params) {
    var owner = String(params.get("owner") || "").trim();
    var repo = String(params.get("repo") || "").trim();
    var branch = String(params.get("branch") || "").trim();
    var path = String(params.get("path") || "").trim();
    var parts = githubPath(path);
    if (!SAFE.test(owner) || !SAFE.test(repo) || !SAFE.test(branch) || !parts) {
      return { ok: false, requested: true, provider: "github", error: "The GitHub file in this link is missing or invalid." };
    }
    return {
      ok: true,
      requested: true,
      provider: "github",
      owner: owner,
      repo: repo,
      branch: branch,
      path: path,
      folder: parts[1],
      rawUrl: "https://raw.githubusercontent.com/" + owner + "/" + repo + "/" + branch + "/" + parts.map(encodeURIComponent).join("/"),
    };
  }

  // The same link with only the fields above, in a fixed order.
  function canonical(parsed) {
    var params = new URLSearchParams();
    params.set("provider", parsed.provider);
    if (parsed.provider === "drive") {
      params.set("id", parsed.id);
      if (parsed.resourceKey) {
        params.set("resourcekey", parsed.resourceKey);
      }
    } else if (parsed.provider === "dropbox") {
      params.set("link", parsed.link);
    } else {
      params.set("owner", parsed.owner);
      params.set("repo", parsed.repo);
      params.set("branch", parsed.branch);
      params.set("path", parsed.path);
    }
    return "?" + params.toString();
  }

  function dropboxDownloadUrl(link) {
    var url = new URL(link);
    url.hostname = "dl.dropboxusercontent.com";
    url.searchParams.delete("dl");
    return url.toString();
  }

  root.OutpostHubReferences = {
    parse: parse,
    canonical: canonical,
    dropboxDownloadUrl: dropboxDownloadUrl,
  };
})(window);
