// made by mhb/reader.py of tamnd/math3-agent: the pages of a chapter with no new request. A page that
// the Worker gives from the pack of its chapter (site/pack.py) has <meta name="mhb-pack">. When the browser is idle,
// this script loads that pack (one static file), and a link to a page of the same chapter then shows that page from
// the pack: the same bytes as the page at its URL. Any other link, and any fault, loads the page as usual.
(function () {
  "use strict";
  var meta = document.querySelector('meta[name="mhb-pack"]');
  if (!meta || !window.fetch || !window.DOMParser || !window.TextDecoder || !window.URL || !history.pushState) return;
  var net = navigator.connection;
  if (net && (net.saveData || /(^|-)2g$/.test(net.effectiveType || ""))) return;
  var packUrl = new URL(meta.getAttribute("content"), location.href);
  var base = packUrl.pathname.replace(/[^/]*$/, "");
  var pack = null;      // {key: {bytes, start, e}} of the pages loaded so far
  var here = location.pathname;

  // one file of the pack: its head, and its pages into `pack`
  function part(href) {
    return fetch(href).then(function (r) {
      if (!r.ok) throw new Error("pack " + r.status);
      return r.arrayBuffer();
    }).then(function (buf) {
      var bytes = new Uint8Array(buf);
      var nl = bytes.indexOf(10);
      var line = new TextDecoder().decode(bytes.subarray(0, nl));
      var m = /^MHBPACK 1 (\d+)$/.exec(line);
      if (!m) throw new Error("not a pack");
      var n = +m[1];
      var head = JSON.parse(new TextDecoder().decode(bytes.subarray(nl + 1, nl + 1 + n)));
      var pages = head.pages || {};
      pack = pack || {};
      for (var k in pages) {
        if (Object.prototype.hasOwnProperty.call(pages, k)) pack[k] = {bytes: bytes, start: nl + 1 + n, e: pages[k]};
      }
      return head;
    });
  }

  // pack.txt, then the other parts of a large chapter (pack-2.txt, ...), each one file
  function load() {
    part(packUrl.href).then(function (head) {
      var files = {};
      for (var k in head.parts || {}) {
        var f = head.parts[k];
        if (/^pack-\d+\.txt$/.test(f)) files[f] = 1;
      }
      Object.keys(files).forEach(function (f) {
        part(new URL(f, packUrl.href).href).catch(function () {});
      });
    }).catch(function () { pack = null; });
  }

  // the key of a URL in the pack ("" for the chapter, else the folder of the section), or null
  function key(url) {
    if (url.origin !== location.origin || url.pathname.indexOf(base) !== 0) return null;
    var rest = url.pathname.slice(base.length);
    if (rest === "") return "";
    var m = /^([^/]+)\/$/.exec(rest);
    return m ? decodeURIComponent(m[1]) : null;
  }

  function page(k) {
    if (!pack || !Object.prototype.hasOwnProperty.call(pack, k)) return null;
    var p = pack[k], e = p.e;
    if (e[3]) return null;
    var at = p.start + e[0];
    return new DOMParser().parseFromString(new TextDecoder().decode(p.bytes.subarray(at, at + e[1])), "text/html");
  }

  // the files of the site that a page loads: a page that loads others is loaded as a whole page
  function loads(doc) {
    var out = [];
    doc.querySelectorAll('link[rel="stylesheet"], script').forEach(function (el) {
      var src = el.getAttribute("href") || el.getAttribute("src");
      if (src === null) out.push("inline " + el.textContent);
      else if (src.charAt(0) === "/" && src.charAt(1) !== "/" && src.indexOf("/cdn-cgi/") !== 0) out.push(src);
    });
    return out.join("\n");
  }

  function same(sel, doc) {
    return document.querySelectorAll(sel).length === doc.querySelectorAll(sel).length;
  }

  var PARTS = [".masthead-in > .wordmark", ".masthead-in > nav", "body > .wrap.page"];

  // the page k of the pack, when it can take the place of this one; else null (the browser loads it)
  function ready(k) {
    var doc;
    try {
      doc = page(k);
    } catch (e) {
      return null;
    }
    if (!doc || loads(doc) !== loads(document) || !doc.querySelector("body > .wrap.page")) return null;
    var old = document.querySelector("[data-built]"), neu = doc.querySelector("[data-built]");
    if ((old && old.getAttribute("data-built")) !== (neu && neu.getAttribute("data-built"))) return null;
    for (var i = 0; i < PARTS.length; i++) if (!same(PARTS[i], doc)) return null;
    return doc;
  }

  function setHead(doc) {
    document.title = doc.title;
    var a = document.querySelector('meta[name="description"]'), b = doc.querySelector('meta[name="description"]');
    if (a && b) a.setAttribute("content", b.getAttribute("content"));
    var canon = document.querySelector('link[rel="canonical"]'), nc = doc.querySelector('link[rel="canonical"]');
    if (canon && nc) canon.setAttribute("href", nc.getAttribute("href"));
    document.querySelectorAll('link[rel="alternate"][hreflang], meta[name="math3-build"]').forEach(function (el) {
      el.remove();
    });
    var at = canon && canon.parentNode === document.head ? canon : null;
    doc.querySelectorAll('link[rel="alternate"][hreflang], meta[name="math3-build"]').forEach(function (el) {
      var copy = document.importNode(el, true);
      if (at) at.after(copy);
      else document.head.appendChild(copy);
      if (at) at = copy;
    });
    var lang = doc.documentElement.getAttribute("lang");
    if (lang) document.documentElement.setAttribute("lang", lang);
  }

  // put the parts of doc in place of the parts of this page
  function show(doc, k) {
    setHead(doc);
    PARTS.forEach(function (sel) {
      var olds = document.querySelectorAll(sel), news = doc.querySelectorAll(sel);
      for (var i = 0; i < olds.length; i++) olds[i].replaceWith(document.adoptNode(news[i]));
    });
    document.body.className = doc.body.className;
    var main = document.getElementById("main");
    if (main) {
      if (!main.hasAttribute("tabindex")) main.setAttribute("tabindex", "-1");
      main.style.outline = "none";          // the focus is for screen readers, not a ring around the page
      main.focus({preventScroll: true});
    }
    here = location.pathname;
    document.dispatchEvent(new CustomEvent("mhb:page", {detail: {key: k}}));
  }

  // as a new page does: a jump, not the smooth scroll of the CSS
  function goTo(hash, y) {
    var id = hash ? decodeURIComponent(hash.slice(1)) : "";
    var target = id && document.getElementById(id);
    if (target) target.scrollIntoView({behavior: "instant"});
    else window.scrollTo({top: y || 0, left: 0, behavior: "instant"});
  }

  function remember() {
    var state = history.state && typeof history.state === "object" ? history.state : {};
    var copy = {};
    for (var p in state) copy[p] = state[p];
    copy.mhbY = window.scrollY;
    try { history.replaceState(copy, ""); } catch (e) { /* the state is not kept: the scroll starts at the top */ }
  }

  document.addEventListener("click", function (ev) {
    if (ev.defaultPrevented || ev.button !== 0 || ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey) return;
    var a = ev.target.closest && ev.target.closest("a[href]");
    if (!a || (a.target && a.target !== "_self") || a.hasAttribute("download")) return;
    var url = new URL(a.href, location.href);
    if (url.pathname === location.pathname && url.search === location.search) return;   // a place on this page
    var k = key(url);
    if (k === null || url.search || !pack) return;
    var doc = ready(k);
    if (!doc) return;                          // the browser loads the page
    ev.preventDefault();
    remember();
    history.pushState({mhbY: 0}, "", url.href);
    show(doc, k);
    goTo(url.hash, 0);
  });

  window.addEventListener("popstate", function (ev) {
    if (location.pathname === here) return;    // a place on the same page
    var k = key(new URL(location.href));
    var doc = k === null ? null : ready(k);
    if (!doc) {
      location.reload();
      return;
    }
    show(doc, k);
    var y = ev.state && ev.state.mhbY;
    goTo(y ? "" : location.hash, y);
  });

  window.addEventListener("pagehide", remember);
  if (window.requestIdleCallback) requestIdleCallback(load, {timeout: 4000});
  else setTimeout(load, 1500);
})();
