(() => {
  const { hostname, pathname, search } = window.location;
  const isLocal = ["localhost", "127.0.0.1", "[::1]"].includes(hostname);
  const isPreviewPage = pathname === "/ai-voice-realism-blueprint/preview";
  const isPreview = isLocal || isPreviewPage || new URLSearchParams(search).get("purchase-preview") === "1";
  const preview = document.getElementById("purchase-preview");
  const showSamples = isPreview || preview.dataset.showSamples === "true";

  startCountdown(isPreview, showSamples);
  if (!showSamples) return;

  const sampleBuyers = [
    ["Thandiwe", "Johannesburg"], ["Sipho", "Durban"], ["Ayesha", "Cape Town"],
    ["Lerato", "Pretoria"], ["Bongani", "Mbombela"], ["Naledi", "Polokwane"],
    ["Johan", "Stellenbosch"], ["Nokuthula", "Pietermaritzburg"], ["Kagiso", "Rustenburg"],
    ["Leanne", "Gqeberha"], ["Sibusiso", "Soweto"], ["Nomsa", "East London"],
    ["Anika", "Bloemfontein"], ["Mpho", "Kimberley"], ["Zanele", "Richards Bay"],
  ];

  const buyer = document.getElementById("purchase-preview-buyer");
  const initial = document.getElementById("purchase-preview-initial");
  const time = document.getElementById("purchase-preview-time");
  const dismiss = preview.querySelector("button");
  const sampleAges = [5, 3, 2, 4, 1];
  let index = 0;
  let hideTimer;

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
    window.clearInterval(rotation);
    document.removeEventListener("keydown", dismissOnEscape);
  }

  function dismissOnEscape(event) {
    if (event.key === "Escape" && !preview.hidden) dismissPreview();
  }

  const rotation = window.setInterval(showSample, 10000);
  dismiss.addEventListener("click", dismissPreview);
  document.addEventListener("keydown", dismissOnEscape);
  showSample();
})();

function startCountdown(isPreview, showSamples) {
  const timer = document.getElementById("offer-countdown");
  const previewLength = (3 * 60 * 60 - 1) * 1000;
  const offerDeadline = Date.parse(timer.dataset.offerEndsAt);
  const useSampleDeadline = isPreview || (showSamples && !Number.isFinite(offerDeadline));
  const deadline = useSampleDeadline ? Date.now() + previewLength : offerDeadline;
  if (!Number.isFinite(deadline) || deadline <= Date.now()) return;

  if (useSampleDeadline) document.getElementById("offer-countdown-label").textContent = "Demo countdown";

  const hours = document.getElementById("offer-hours");
  const minutes = document.getElementById("offer-minutes");
  const seconds = document.getElementById("offer-seconds");
  const pad = value => String(value).padStart(2, "0");

  function updateCountdown() {
    const remaining = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
    hours.textContent = pad(Math.floor(remaining / 3600));
    minutes.textContent = pad(Math.floor(remaining / 60) % 60);
    seconds.textContent = pad(remaining % 60);
    if (remaining === 0) {
      timer.hidden = true;
      window.clearInterval(tick);
    }
  }

  timer.hidden = false;
  const tick = window.setInterval(updateCountdown, 1000);
  updateCountdown();
}
