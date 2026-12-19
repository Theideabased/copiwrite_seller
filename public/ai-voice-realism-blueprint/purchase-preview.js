(() => {
  const { hostname, pathname, search } = window.location;
  const isLocal = ["localhost", "127.0.0.1", "[::1]"].includes(hostname);
  const isPreviewPage = pathname === "/ai-voice-realism-blueprint/preview";
  const isPreview = isLocal || isPreviewPage || new URLSearchParams(search).get("purchase-preview") === "1";
  const preview = document.getElementById("purchase-preview");
  if (!preview || preview.dataset.initialized === "true") return;
  const showSamples = isPreview || preview.dataset.showSamples === "true";

  preview.dataset.initialized = "true";

  const sampleBuyers = [
    ["Tolu", "Lagos"], ["Amaka", "Enugu"], ["Aisha", "Abuja"],
    ["Emeka", "Owerri"], ["Bisi", "Ibadan"], ["Uche", "Onitsha"],
    ["Hadiza", "Kaduna"], ["Efe", "Warri"], ["Femi", "Abeokuta"],
    ["Zainab", "Kano"], ["Kemi", "Akure"], ["Chidi", "Port Harcourt"],
    ["Idara", "Uyo"], ["Nneka", "Asaba"], ["Ife", "Ilorin"],
  ];

  const buyer = document.getElementById("purchase-preview-buyer");
  const label = document.getElementById("purchase-preview-label");
  const initial = document.getElementById("purchase-preview-initial");
  const time = document.getElementById("purchase-preview-time");
  const dismiss = preview.querySelector("button");
  const sampleAges = [5, 3, 2, 4, 1];
  let index = 0;
  let verifiedPurchases = [];
  let hideTimer;
  let initialTimer;
  let rotation;

  function closeAfterDelay() {
    hideTimer = window.setTimeout(() => {
      if (!preview.contains(document.activeElement)) preview.hidden = true;
    }, 3500);
  }

  function showNext() {
    if (document.hidden || preview.contains(document.activeElement)) {
      rotation = window.setTimeout(showNext, 20000);
      return;
    }
    if (showSamples) {
      const [name, city] = sampleBuyers[index];
      const age = sampleAges[index % sampleAges.length];
      index = (index + 1) % sampleBuyers.length;
      label.textContent = "Sample Purchase";
      initial.textContent = name[0];
      time.hidden = false;
      time.textContent = `${age} ${age === 1 ? "minute" : "minutes"} ago`;
      buyer.textContent = `${name} from ${city} just got access`;
    } else {
      const purchase = verifiedPurchases[index];
      if (!purchase) return;
      label.textContent = "Verified Purchase";
      initial.textContent = "✓";
      time.hidden = true;
      time.textContent = relativeTime(purchase.createdAt);
      time.hidden = false;
      buyer.textContent = "A buyer just got access";
      index += 1;
    }
    preview.hidden = false;
    closeAfterDelay();
    if (showSamples || index < verifiedPurchases.length) {
      rotation = window.setTimeout(showNext, 20000);
    }
  }

  function relativeTime(value) {
    const elapsed = Math.max(0, Date.now() - new Date(value).getTime());
    const minutes = Math.floor(elapsed / 60000);
    if (minutes < 1) return "Just now";
    if (minutes < 60) return `${minutes} ${minutes === 1 ? "minute" : "minutes"} ago`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours} ${hours === 1 ? "hour" : "hours"} ago`;
    const days = Math.floor(hours / 24);
    return `${days} ${days === 1 ? "day" : "days"} ago`;
  }

  function dismissPreview() {
    preview.hidden = true;
    window.clearTimeout(hideTimer);
    window.clearTimeout(initialTimer);
    window.clearTimeout(rotation);
    document.removeEventListener("keydown", dismissOnEscape);
  }

  function dismissOnEscape(event) {
    if (event.key === "Escape" && !preview.hidden) dismissPreview();
  }

  dismiss.addEventListener("click", dismissPreview);
  document.addEventListener("keydown", dismissOnEscape);
  if (showSamples) {
    initialTimer = window.setTimeout(showNext, 2000);
  } else {
    fetch("/api/blueprint/recent-purchases", { headers: { Accept: "application/json" } })
      .then((response) => response.ok ? response.json() : null)
      .then((result) => {
        verifiedPurchases = Array.isArray(result?.purchases) ? result.purchases : [];
        if (verifiedPurchases.length) initialTimer = window.setTimeout(showNext, 2000);
      })
      .catch(() => {});
  }
})();
