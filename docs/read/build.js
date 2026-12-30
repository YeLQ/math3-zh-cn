// made by mhb/reader.py of tamnd/math3-agent: the commit and the date of the build in the footer
(function () {
  "use strict";
  var el = document.querySelector("[data-built]");
  if (!el || !window.fetch) return;
  fetch("/version.json", {cache: "no-cache"}).then(function (r) {
    return r.ok ? r.json() : null;
  }).then(function (v) {
    var sha = v && typeof v.handbook === "string" ? v.handbook : "";
    if (!/^[0-9a-f]{7,40}$/.test(sha)) return;
    var date = typeof v.built === "string" ? v.built.slice(0, 10) : "";
    var parts = el.getAttribute("data-built").split(/(\{commit\}|\{date\})/);
    el.textContent = "";
    parts.forEach(function (p) {
      if (p === "{commit}") {
        var a = document.createElement("a");
        a.href = "https://github.com/tamnd/math3-handbook/tree/" + sha;
        a.textContent = sha.slice(0, 7);
        el.appendChild(a);
      } else {
        el.appendChild(document.createTextNode(p === "{date}" ? date : p));
      }
    });
  }).catch(function () {});
})();
