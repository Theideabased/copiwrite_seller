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
  w.fbq("init", "5017256391853401");
  w.fbq("trackSingle", "5017256391853401", "PageView");
  w.fbq("trackSingle", "5017256391853401", "ViewContent", {
  content_name:"The AI Voice Realism Blueprint",
  content_ids:["ai-voice-realism-blueprint"],
  content_type:"product",
  value:7000,
  currency:"NGN"
});
})(window, document);
