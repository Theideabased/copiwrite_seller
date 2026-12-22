(() => {
  const preview = document.getElementById("purchase-preview");
  if (!preview || preview.dataset.initialized === "true") return;
  preview.dataset.initialized = "true";

  const sampleBuyers = [
    ["Zanele", "Johannesburg"], ["Thabo", "Cape Town"], ["Naledi", "Durban"],
    ["Anele", "Pretoria"], ["Mpho", "Bloemfontein"], ["Sipho", "Soweto"],
    ["Lerato", "Gqeberha"], ["Ayanda", "Polokwane"], ["Kagiso", "Kimberley"],
    ["Nomsa", "East London"], ["Karabo", "Sandton"], ["Lindiwe", "Midrand"],
    ["Bongani", "Stellenbosch"], ["Kea", "Randburg"], ["Sibusiso", "Mbombela"],
  ];
  const sampleAges = [5, 3, 2, 4, 1];
  const buyer = document.getElementById("purchase-preview-buyer");
  const initial = document.getElementById("purchase-preview-initial");
  const time = document.getElementById("purchase-preview-time");
  const dismiss = preview.querySelector("button");
  let index = 0;
  let hideTimer;
  let initialTimer;
  let rotation;

  function showSample() {
    if (document.hidden || preview.contains(document.activeElement)) {
      rotation = window.setTimeout(showSample, 40000);
      return;
    }
    const [name, city] = sampleBuyers[index];
    const age = sampleAges[index % sampleAges.length];
    index = (index + 1) % sampleBuyers.length;
    initial.textContent = name[0];
    time.textContent = `${age} ${age === 1 ? "minute" : "minutes"} ago`;
    buyer.textContent = `${name} from ${city} just got access`;
    preview.hidden = false;
    hideTimer = window.setTimeout(() => {
      if (!preview.contains(document.activeElement)) preview.hidden = true;
    }, 3000);
    rotation = window.setTimeout(showSample, 40000);
  }

  function dismissPreview() {
    preview.hidden = true;
    window.clearTimeout(hideTimer);
    window.clearTimeout(initialTimer);
    window.clearTimeout(rotation);
  }

  dismiss.addEventListener("click", dismissPreview);
  initialTimer = window.setTimeout(showSample, 2000);
})();
