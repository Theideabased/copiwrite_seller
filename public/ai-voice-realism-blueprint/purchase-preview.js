(() => {
  const { hostname, pathname, search } = window.location;
  const isLocal = ["localhost", "127.0.0.1", "[::1]"].includes(hostname);
  const isPreviewPage = pathname === "/ai-voice-realism-blueprint/preview";
  const isPreview = isLocal || isPreviewPage || new URLSearchParams(search).get("purchase-preview") === "1";
  const preview = document.getElementById("purchase-preview");
  if (!preview || preview.dataset.initialized === "true") return;
  const showSamples = isPreview || preview.dataset.showSamples === "true";

  if (!showSamples) return;
  preview.dataset.initialized = "true";

  const sampleBuyers = [
    ["Tolu", "Lagos"], ["Amaka", "Enugu"], ["Aisha", "Abuja"],
    ["Emeka", "Owerri"], ["Bisi", "Ibadan"], ["Uche", "Onitsha"],
    ["Hadiza", "Kaduna"], ["Efe", "Warri"], ["Femi", "Abeokuta"],
    ["Zainab", "Kano"], ["Kemi", "Akure"], ["Chidi", "Port Harcourt"],
    ["Idara", "Uyo"], ["Nneka", "Asaba"], ["Ife", "Ilorin"],
  ];

  const buyer = document.getElementById("purchase-preview-buyer");
  const initial = document.getElementById("purchase-preview-initial");
  const time = document.getElementById("purchase-preview-time");
  const dismiss = preview.querySelector("button");
  const sampleAges = [5, 3, 2, 4, 1];
  let index = 0;
  let hideTimer;
  let initialTimer;

  function showSample() {
    if (document.hidden || preview.contains(document.activeElement)) return;
    const [name, city] = sampleBuyers[index];
    const age = sampleAges[index % sampleAges.length];
    index = (index + 1) % sampleBuyers.length;
    initial.textContent = name[0];
    time.textContent = `${age} ${age === 1 ? "minute" : "minutes"} ago`;
    preview.hidden = false;
    buyer.textContent = `${name} from ${city} just got access`;
    hideTimer = window.setTimeout(() => {
      if (!preview.contains(document.activeElement)) preview.hidden = true;
    }, 3500);
  }

  function dismissPreview() {
    preview.hidden = true;
    window.clearTimeout(hideTimer);
    window.clearTimeout(initialTimer);
    window.clearInterval(rotation);
    document.removeEventListener("keydown", dismissOnEscape);
  }

  function dismissOnEscape(event) {
    if (event.key === "Escape" && !preview.hidden) dismissPreview();
  }

  const rotation = window.setInterval(showSample, 20000);
  initialTimer = window.setTimeout(showSample, 2000);
  dismiss.addEventListener("click", dismissPreview);
  document.addEventListener("keydown", dismissOnEscape);
})();
