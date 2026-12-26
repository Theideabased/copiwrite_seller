(function (w, d) {
  if (!w.fbq) {
    var n = w.fbq = function () {
      if (n.callMethod) n.callMethod.apply(n, arguments);
      else n.queue.push(arguments);
    };
    if (!w._fbq) w._fbq = n;
    n.push = n;
    n.loaded = true;
    n.version = "2.0";
    n.queue = [];
    var t = d.createElement("script");
    t.async = true;
    t.src = "https://connect.facebook.net/en_US/fbevents.js";
    var s = d.getElementsByTagName("script")[0];
    s.parentNode.insertBefore(t, s);
  }
  // Save the ad click ID (fbclid) as the _fbc cookie right away, so checkout and
  // the server Purchase event can tie the sale back to the ad.
  try {
    var fbclid = new URLSearchParams(w.location.search).get("fbclid");
    if (fbclid) {
      var current = (d.cookie.match(/(?:^|;\s*)_fbc=([^;]+)/) || [])[1];
      if (!current || current.split(".").slice(3).join(".") !== fbclid) {
        var fbc = "fb.1." + Date.now() + "." + fbclid;
        var host = w.location.hostname;
        var domain = /(^|\.)copiwrite\.com$/.test(host) ? "; domain=.copiwrite.com" : "";
        d.cookie = "_fbc=" + fbc + "; path=/; max-age=7776000; SameSite=Lax" + domain + (w.location.protocol === "https:" ? "; Secure" : "");
        try { w.localStorage.setItem("copiwrite_fbc", fbc); } catch (e) {}
      }
    }
  } catch (e) {}
  w.fbq("init", "5017256391853401");
  var pageViewId = "bpv_" + (w.crypto && w.crypto.randomUUID ? w.crypto.randomUUID() : Date.now().toString(36) + "-" + Math.random().toString(36).slice(2));
  w.fbq("trackSingle", "5017256391853401", "PageView", {}, { eventID: pageViewId });
  fetch("/api/meta/pageview", {
    method: "POST",
    credentials: "same-origin",
    keepalive: true,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ eventId: pageViewId, eventSourceUrl: w.location.origin + w.location.pathname })
  }).catch(function () {});
  if (w.location.pathname === "/ai-voice-realism-blueprint-south-africa" || w.location.pathname === "/ai-voice-realism-blueprint-south-africa/" || w.location.pathname === "/ai-voice-realism-blueprint-south-africa/preview") {
    var viewContentId = "bpe_" + (w.crypto && w.crypto.randomUUID ? w.crypto.randomUUID() : Date.now().toString(36) + "-" + Math.random().toString(36).slice(2));
    var viewContentData = { content_name: "The AI Voice Realism Blueprint", content_ids: ["ai-voice-realism-blueprint-za"], content_type: "product" };
    w.fbq("trackSingle", "5017256391853401", "ViewContent", viewContentData, { eventID: viewContentId });
    fetch("/api/meta/event", {
      method: "POST", credentials: "same-origin", keepalive: true,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ eventName: "ViewContent", eventId: viewContentId, eventSourceUrl: w.location.origin + w.location.pathname })
    }).catch(function () {});
  }
})(window, document);
