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
    var host = w.location.hostname;
    var domain = /(^|\.)copiwrite\.com$/.test(host) ? "; domain=.copiwrite.com" : "";
    var current = (d.cookie.match(/(?:^|;\s*)_fbc=([^;]+)/) || [])[1];
    // Real click IDs are long. Remove placeholders left over from testing.
    if (current && (current.split(".")[3] || "").length < 20) {
      d.cookie = "_fbc=; path=/; max-age=0" + domain;
      try { w.localStorage.removeItem("copiwrite_fbc"); } catch (e) {}
      current = "";
    }
    if (fbclid && fbclid.length >= 20) {
      if (!current || current.split(".")[3] !== fbclid) {
        var fbc = "fb.1." + Date.now() + "." + fbclid;
        d.cookie = "_fbc=" + fbc + "; path=/; max-age=7776000; SameSite=Lax" + domain + (w.location.protocol === "https:" ? "; Secure" : "");
        try { w.localStorage.setItem("copiwrite_fbc", fbc); } catch (e) {}
      }
    }
  } catch (e) {}
  w.fbq("init", "1186546504070945");
  var pageViewId = "bpv_" + (w.crypto && w.crypto.randomUUID ? w.crypto.randomUUID() : Date.now().toString(36) + "-" + Math.random().toString(36).slice(2));
  w.fbq("trackSingle", "1186546504070945", "PageView", {}, { eventID: pageViewId });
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
    w.fbq("trackSingle", "1186546504070945", "ViewContent", viewContentData, { eventID: viewContentId });
    fetch("/api/meta/event", {
      method: "POST", credentials: "same-origin", keepalive: true,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ eventName: "ViewContent", eventId: viewContentId, eventSourceUrl: w.location.origin + w.location.pathname })
    }).catch(function () {});
  }
})(window, document);
