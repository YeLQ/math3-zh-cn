/* Math 3.0: keep the giscus comment frame in step with the reader's light/dark theme.
   theme.js sets data-theme on <html>; we forward it to the giscus iframe. */
(function () {
  "use strict";
  var root = document.documentElement;

  function theme() {
    return root.getAttribute("data-theme") === "dark" ? "dark" : "light";
  }

  function send() {
    var frame = document.querySelector("iframe.giscus-frame");
    if (!frame || !frame.contentWindow) return;
    frame.contentWindow.postMessage({ giscus: { setConfig: { theme: theme() } } }, "https://giscus.app");
  }

  if (window.MutationObserver) {
    new MutationObserver(send).observe(root, { attributes: true, attributeFilter: ["data-theme"] });
  }
  window.addEventListener("load", function () { send(); setTimeout(send, 1200); });
  document.addEventListener("DOMContentLoaded", function () { setTimeout(send, 800); });
})();
