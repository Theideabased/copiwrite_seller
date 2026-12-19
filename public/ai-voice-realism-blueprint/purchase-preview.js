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
  const label = document.getElementById("purchase-preview-label");
  const cover = document.getElementById("purchase-preview-cover");
  const cta = document.getElementById("purchase-preview-cta");
  const time = document.getElementById("purchase-preview-time");
  const dismiss = preview.querySelector("button");
  const sampleAges = [5, 3, 2, 4, 1];
  let index = 0;
  let hideTimer;
  let initialTimer;

  function showSample() {
    if (document.hidden || preview.contains(document.activeElement)) return;
    if (showSamples) {
      const [name, city] = sampleBuyers[index];
      const age = sampleAges[index % sampleAges.length];
      index = (index + 1) % sampleBuyers.length;
      label.textContent = "Sample Purchase";
      cover.hidden = true;
      cta.hidden = true;
      time.hidden = false;
      time.textContent = `${age} ${age === 1 ? "minute" : "minutes"} ago`;
      buyer.textContent = `${name} from ${city} just got access`;
    } else {
      label.textContent = "The Blueprint";
      cover.hidden = false;
      cta.hidden = false;
      time.hidden = true;
      buyer.textContent = "Make AI voices sound more natural with 100 ready-to-use prompts and 3 bonuses.";
    }
    preview.hidden = false;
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
