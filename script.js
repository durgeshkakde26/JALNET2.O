// JALNET interactive prototype.
// All displayed records are local demonstration data.

const zones = [
  {
    id: 1,
    name: "Butibori Central",
    lat: 20.940,
    lng: 79.000,
    demand: 85000,
    supply: 76000,
    status: "High"
  },
  {
    id: 2,
    name: "Butibori East",
    lat: 20.948,
    lng: 79.015,
    demand: 95000,
    supply: 58000,
    status: "High"
  },
  {
    id: 3,
    name: "Butibori West",
    lat: 20.932,
    lng: 78.985,
    demand: 60000,
    supply: 65000,
    status: "Normal"
  },
  {
    id: 4,
    name: "Butibori South",
    lat: 20.925,
    lng: 79.005,
    demand: 70000,
    supply: 55000,
    status: "Moderate"
  }
];

const defaultReports = [
  {
    id: "JAL-10001",
    name: "Demo Citizen",
    type: "Water leakage",
    description: "Illustrative demo report for a water leakage.",
    lat: 20.944,
    lng: 79.009,
    status: "Pending",
    date: new Date().toLocaleDateString("en-IN"),
    photo: ""
  }
];

const tankerStatuses = [
  "Submitted",
  "Under Review",
  "Verified",
  "Tanker Assigned",
  "Out for Delivery",
  "Completed"
];

const defaultTankers = [
  {
    id: "JAL-TK-1024",
    name: "Demo Resident",
    phone: "",
    people: 5,
    quantity: "1,000 litres",
    urgency: "High",
    area: "Butibori East",
    landmark: "Near community centre",
    notes: "Illustrative sample request",
    lat: 20.947,
    lng: 79.014,
    status: "Tanker Assigned",
    date: new Date().toLocaleDateString("en-IN")
  }
];

// DOM shortcut
const $ = id => document.getElementById(id);

// Read saved records
function readStore(key, fallback) {
  try {
    const v = JSON.parse(localStorage.getItem(key));
    return Array.isArray(v) ? v : fallback;
  } catch {
    return fallback;
  }
}

let reports = readStore("jalnet_reports", defaultReports);
let tankerRequests = readStore("jalnet_tankers", defaultTankers);

let selectedLocation = null;
let selectedPhoto = "";
let selectionMode = null;
let selectedMarker = null;

const reportModal = $("reportModal");
const tankerModal = $("tankerModal");

// Save records locally
function persist() {
  try {
    localStorage.setItem("jalnet_reports", JSON.stringify(reports));
    localStorage.setItem("jalnet_tankers", JSON.stringify(tankerRequests));
    return true;
  } catch (e) {
    console.warn("Local storage unavailable", e);
    return false;
  }
}

// Prevent HTML injection in displayed user content
function escapeHTML(v) {
  return String(v ?? "").replace(/[&<>"']/g, c => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  }[c]));
}

// MAP INITIALIZATION

const map = L.map("map", {
  zoomControl: true,
  scrollWheelZoom: true
}).setView([20.940, 79.000], 14);

L.tileLayer(
  "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
  {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
  }
).addTo(map);

// Map layers

const demandLayer = L.layerGroup().addTo(map);
const complaintLayer = L.layerGroup().addTo(map);
const tankerLayer = L.layerGroup().addTo(map);

// Custom map pins

function createPin(type) {
  return L.divIcon({
    className: "",
    html: `<div class="custom-pin ${type}"></div>`,
    iconSize: [22, 22],
    iconAnchor: [11, 11]
  });
}

// DRAW WATER DEMAND ZONES

function drawZones() {
  demandLayer.clearLayers();

  zones.forEach(z => {

    const type =
      z.status === "High" ? "high" :
      z.status === "Moderate" ? "moderate" :
      "normal";

    const color =
      type === "high" ? "#e60023" :
      type === "moderate" ? "#d98218" :
      "#168653";

    L.circle([z.lat, z.lng], {
      radius: 350,
      color,
      fillColor: color,
      fillOpacity: 0.14,
      weight: 2
    }).addTo(demandLayer);

    L.marker([z.lat, z.lng], {
      icon: createPin(type)
    })
      .bindPopup(`
        <div class="popup-title">${escapeHTML(z.name)}</div>

        <div class="popup-text">
          Demand: ${z.demand.toLocaleString("en-IN")} units<br>
          Supply: ${z.supply.toLocaleString("en-IN")} units<br>
          Status: <b>${z.status}</b>
        </div>

        <button
          class="popup-action"
          onclick="selectZone(${z.id})">
          Explore this zone →
        </button>
      `)
      .addTo(demandLayer);

  });
}

// RENDER MONITORING ZONES

function renderZones() {

  $("zoneList").innerHTML = zones.map(z => {

    const pct = Math.min(
      100,
      Math.round(z.supply / z.demand * 100)
    );

    const cls = z.status.toLowerCase();

    const color =
      cls === "high" ? "#e60023" :
      cls === "moderate" ? "#d98218" :
      "#168653";

    return `
      <div class="zone-item" onclick="selectZone(${z.id})">

        <div class="zone-top">
          <span class="zone-name">${escapeHTML(z.name)}</span>

          <span class="zone-status ${cls}">
            ${z.status}
          </span>
        </div>

        <div class="zone-values">
          <span>Demand ${z.demand.toLocaleString("en-IN")}</span>
          <span>Supply ${z.supply.toLocaleString("en-IN")}</span>
        </div>

        <div class="zone-bar">
          <span style="width:${pct}%;background:${color}"></span>
        </div>

      </div>
    `;

  }).join("");

}

// SELECT ZONE

function selectZone(id) {

  const z = zones.find(x => x.id === id);

  if (!z) return;

  map.flyTo([z.lat, z.lng], 16, {
    duration: 1
  });

  demandLayer.eachLayer(l => {

    if (
      l instanceof L.Marker &&
      l.getLatLng().distanceTo([z.lat, z.lng]) < 2
    ) {
      l.openPopup();
    }

  });

}

// DRAW CITIZEN COMPLAINTS

function drawComplaints() {

  complaintLayer.clearLayers();

  reports.forEach(r => {

    if (
      typeof r.lat !== "number" ||
      typeof r.lng !== "number"
    ) return;

    L.marker([r.lat, r.lng], {
      icon: createPin("complaint")
    })
      .bindPopup(`
        <div class="popup-title">
          ${escapeHTML(r.type)}
        </div>

        <div class="popup-text">
          Report ID: ${escapeHTML(r.id)}<br>
          Status: ${escapeHTML(r.status)}
        </div>

        <button
          class="popup-action"
          onclick="focusReport('${escapeHTML(r.id)}')">
          View report →
        </button>
      `)
      .addTo(complaintLayer);

  });

}

// DRAW TANKER REQUESTS

function drawTankers() {

  tankerLayer.clearLayers();

  tankerRequests.forEach(r => {

    if (
      typeof r.lat !== "number" ||
      typeof r.lng !== "number"
    ) return;

    L.marker([r.lat, r.lng], {
      icon: createPin("tanker")
    })
      .bindPopup(`
        <div class="popup-title">
          Water tanker request
        </div>

        <div class="popup-text">
          <b>${escapeHTML(r.id)}</b><br>
          ${escapeHTML(r.area)}<br>
          Need: ${escapeHTML(r.quantity)}<br>
          Status: ${escapeHTML(r.status)}
        </div>

        <button
          class="popup-action"
          onclick="focusTanker('${escapeHTML(r.id)}')">
          View request →
        </button>
      `)
      .addTo(tankerLayer);

  });

}

// FOCUS MAP ON REPORT

function focusReport(id) {

  const r = reports.find(x => x.id === id);

  if (!r) return;

  map.flyTo([r.lat, r.lng], 17);

  $("reports-section").scrollIntoView({
    behavior: "smooth"
  });

}

// FOCUS MAP ON TANKER

function focusTanker(id) {

  const r = tankerRequests.find(x => x.id === id);

  if (!r) return;

  map.flyTo([r.lat, r.lng], 17);

  $("assistance-section").scrollIntoView({
    behavior: "smooth"
  });

}

window.selectZone = selectZone;
window.focusReport = focusReport;
window.focusTanker = focusTanker;

// LOCATION SELECTION

function setSelectedLocation(latlng) {

  selectedLocation = {
    lat: latlng.lat,
    lng: latlng.lng
  };

  const text =
    `${latlng.lat.toFixed(5)}, ${latlng.lng.toFixed(5)}`;

  const target =
    selectionMode === "tanker"
      ? $("tankerLocationText")
      : $("locationText");

  target.textContent = text;
  target.classList.add("selected");

  if (selectedMarker) {
    map.removeLayer(selectedMarker);
  }

  selectedMarker = L.marker(latlng, {
    draggable: true
  })
    .addTo(map)
    .bindPopup("Selected delivery/report location")
    .openPopup();

  selectedMarker.on("dragend", () => {

    const p = selectedMarker.getLatLng();

    selectedLocation = {
      lat: p.lat,
      lng: p.lng
    };

    target.textContent =
      `${p.lat.toFixed(5)}, ${p.lng.toFixed(5)}`;

  });

}

// MAP CLICK EVENT

map.on("click", e => {

  if (!selectionMode) return;

  setSelectedLocation(e.latlng);

  if (selectionMode === "report") {
    $("locationText").scrollIntoView({
      behavior: "smooth",
      block: "nearest"
    });
  }

  if (selectionMode === "tanker") {
    $("tankerLocationText").scrollIntoView({
      behavior: "smooth",
      block: "nearest"
    });
  }

});

// CLEAR SELECTED LOCATION

function clearSelection() {

  selectedLocation = null;

  if (selectedMarker) {
    map.removeLayer(selectedMarker);
    selectedMarker = null;
  }

}

// MODAL CONTROLS

function openModal(modal) {

  modal.classList.add("show");

  setTimeout(() => {
    map.invalidateSize();
  }, 160);

}

function closeModal(modal) {
  modal.classList.remove("show");
}

// START LOCATION PICKING

function startLocationPick(type) {

  selectionMode = type;

  closeModal(
    type === "tanker"
      ? tankerModal
      : reportModal
  );

  $("map-section").scrollIntoView({
    behavior: "smooth"
  });

  alert(
    "Click the map to pin the location. You can drag the pin to adjust it."
  );

  setTimeout(() => {
    map.invalidateSize();
  }, 350);

}

// OPEN REPORT MODAL

$("topReportBtn").onclick =
$("mapReportBtn").onclick =
$("sidebarReport").onclick = () => {

  selectionMode = null;
  openModal(reportModal);

};

// OPEN TANKER MODAL

$("requestTankerBtn").onclick =
$("sidebarTanker").onclick = () => {

  selectionMode = null;
  openModal(tankerModal);

};

// LOCATION BUTTONS

$("chooseLocation").onclick = () => {
  startLocationPick("report");
};

$("chooseTankerLocation").onclick = () => {
  startLocationPick("tanker");
};

// CLOSE MODALS

$("closeModal").onclick =
$("cancelReport").onclick = () => {
  closeModal(reportModal);
};

$("closeTankerModal").onclick =
$("cancelTanker").onclick = () => {
  closeModal(tankerModal);
};

[reportModal, tankerModal].forEach(m => {

  m.addEventListener("click", e => {

    if (e.target === m) {
      closeModal(m);
    }

  });

});

// MAP CONTROLS

$("resetMap").onclick = () => {

  map.flyTo([20.940, 79.000], 14);

};

$("demandToggle").onchange = e => {

  e.target.checked
    ? map.addLayer(demandLayer)
    : map.removeLayer(demandLayer);

};

$("complaintToggle").onchange = e => {

  e.target.checked
    ? map.addLayer(complaintLayer)
    : map.removeLayer(complaintLayer);

};

$("tankerToggle").onchange = e => {

  e.target.checked
    ? map.addLayer(tankerLayer)
    : map.removeLayer(tankerLayer);

};

// SIDEBAR NAVIGATION

document.querySelectorAll("[data-scroll]").forEach(b => {

  b.onclick = () => {

    $(b.dataset.scroll).scrollIntoView({
      behavior: "smooth"
    });

  };

});

// PHOTO UPLOAD

$("issuePhoto").addEventListener("change", e => {

  const f = e.target.files[0];

  selectedPhoto = "";
  $("photoPreview").innerHTML = "";
  $("formError").textContent = "";

  if (!f) return;

  if (!f.type.startsWith("image/")) {

    $("formError").textContent =
      "Choose a valid image.";

    e.target.value = "";
    return;

  }

  if (f.size > 1024 * 1024) {

    $("formError").textContent =
      "Image must be smaller than 1 MB.";

    e.target.value = "";
    return;

  }

  const reader = new FileReader();

  reader.onload = () => {

    selectedPhoto = reader.result;

    const img = document.createElement("img");

    img.src = selectedPhoto;
    img.alt = "Issue photo preview";

    $("photoPreview").replaceChildren(img);

  };

  reader.onerror = () => {
    $("formError").textContent =
      "Could not read image.";
  };

  reader.readAsDataURL(f);

});

// SUBMIT WATER PROBLEM REPORT

$("reportForm").onsubmit = e => {

  e.preventDefault();

  const name = $("reporterName").value.trim();
  const phone = $("reporterPhone").value.trim();
  const type = $("issueType").value;
  const description = $("issueDescription").value.trim();
  const err = $("formError");

  err.textContent = "";

  if (!name || !type || !description) {

    err.textContent =
      "Complete all required fields.";

    return;

  }

  if (!selectedLocation) {

    err.textContent =
      "Select a location on the map first.";

    return;

  }

  if (
    phone &&
    !/^[0-9+\-\s()]{7,15}$/.test(phone)
  ) {

    err.textContent =
      "Enter a valid contact number.";

    return;

  }

  const id =
    "JAL-" + Date.now().toString().slice(-7);

  reports.unshift({

    id,
    name,
    phone,
    type,
    description,

    lat: selectedLocation.lat,
    lng: selectedLocation.lng,

    status: "Pending",

    date: new Date().toLocaleDateString("en-IN"),

    photo: selectedPhoto

  });

  persist();
  renderAll();

  closeModal(reportModal);

  $("successId").textContent = id;

  openModal($("successModal"));

  $("reportForm").reset();

  selectedPhoto = "";
  $("photoPreview").innerHTML = "";

  clearSelection();
  selectionMode = null;

};

// REPORT SUCCESS BUTTON

$("successDone").onclick = () => {

  closeModal($("successModal"));

  $("reports-section").scrollIntoView({
    behavior: "smooth"
  });

};

// SUBMIT TANKER REQUEST

$("tankerForm").onsubmit = e => {

  e.preventDefault();

  const err = $("tankerError");

  err.textContent = "";

  const name = $("tankerName").value.trim();
  const phone = $("tankerPhone").value.trim();

  const people = Number(
    $("householdSize").value
  );

  const quantity = $("waterQuantity").value;
  const urgency = $("urgency").value;
  const area = $("tankerArea").value.trim();
  const landmark = $("tankerLandmark").value.trim();
  const notes = $("tankerNotes").value.trim();

  if (
    !name ||
    !phone ||
    !people ||
    !quantity ||
    !urgency ||
    !area ||
    !landmark
  ) {

    err.textContent =
      "Complete all required fields.";

    return;

  }

  if (!/^[0-9+\-\s()]{7,15}$/.test(phone)) {

    err.textContent =
      "Enter a valid contact number.";

    return;

  }

  if (!selectedLocation) {

    err.textContent =
      "Select the delivery location on the map first.";

    return;

  }

  const id =
    "JAL-TK-" + Date.now().toString().slice(-4);

  tankerRequests.unshift({

    id,
    name,
    phone,
    people,
    quantity,
    urgency,
    area,
    landmark,
    notes,

    lat: selectedLocation.lat,
    lng: selectedLocation.lng,

    status: "Submitted",

    date: new Date().toLocaleDateString("en-IN")

  });

  persist();
  renderAll();

  closeModal(tankerModal);

  $("tankerSuccessId").textContent = id;

  openModal($("tankerSuccessModal"));

  $("tankerForm").reset();

  clearSelection();
  selectionMode = null;

};

// TANKER SUCCESS BUTTON

$("tankerSuccessDone").onclick = () => {

  closeModal($("tankerSuccessModal"));

  $("assistance-section").scrollIntoView({
    behavior: "smooth"
  });

};

// RENDER REPORT HISTORY

function renderReports() {

  $("reportList").innerHTML = reports.length

    ? reports.map(r => `

      <div class="report-row">

        <div>
          <span class="report-title">
            ${escapeHTML(r.type)}
          </span>

          <span class="report-description">
            ${escapeHTML(r.description)}
          </span>
        </div>

        <span class="report-location">
          ${Number(r.lat).toFixed(4)},
          ${Number(r.lng).toFixed(4)}
        </span>

        <span>
          <span class="pending-badge">
            ${escapeHTML(r.status)}
          </span>
        </span>

        <span class="report-id">
          ${escapeHTML(r.id)}
        </span>

      </div>

    `).join("")

    : `
      <div class="report-row">
        <span>No reports submitted yet.</span>
      </div>
    `;

  $("reportTotal").textContent =
    `${String(reports.length).padStart(2, "0")} REPORTS`;

}

// RENDER TANKER REQUEST HISTORY

function renderTankers() {

  $("tankerList").innerHTML = tankerRequests.length

    ? tankerRequests.map(r => `

      <div class="report-row tanker-row">

        <div>

          <span class="tanker-requester">
            ${escapeHTML(r.name)} ·
            ${escapeHTML(r.urgency)} priority
          </span>

          <span class="tanker-meta">
            ${escapeHTML(r.quantity)}
            for ${escapeHTML(r.people)} people
          </span>

          <span class="tanker-meta">
            ${escapeHTML(r.landmark)}
          </span>

        </div>

        <span class="report-location">
          ${escapeHTML(r.area)}<br>
          ${Number(r.lat).toFixed(4)},
          ${Number(r.lng).toFixed(4)}
        </span>

        <span>

          <select
            class="status-control"
            aria-label="Update status for ${escapeHTML(r.id)}"
            data-request-id="${escapeHTML(r.id)}">

            ${tankerStatuses.map(s => `
              <option ${s === r.status ? "selected" : ""}>
                ${s}
              </option>
            `).join("")}

          </select>

        </span>

        <span class="report-id">
          ${escapeHTML(r.id)}
        </span>

      </div>

    `).join("")

    : `
      <div class="report-row">
        <span>No tanker requests yet.</span>
      </div>
    `;

  // ADMIN STATUS UPDATE SIMULATION

  document.querySelectorAll(".status-control").forEach(select => {

    select.onchange = e => {

      const r = tankerRequests.find(
        x => x.id === e.target.dataset.requestId
      );

      if (!r) return;

      r.status = e.target.value;

      persist();
      renderTankers();
      updateStats();
      drawTankers();

    };

  });

  $("tankerReportTotal").textContent =
    `${String(tankerRequests.length).padStart(2, "0")} REQUESTS`;

}

// UPDATE DASHBOARD STATISTICS

function updateStats() {

  $("zoneCount").textContent =
    String(zones.length).padStart(2, "0");

  $("issueCount").textContent =
    String(reports.length).padStart(2, "0");

  $("highCount").textContent =
    String(
      zones.filter(z => z.status === "High").length
    ).padStart(2, "0");

  $("tankerTotal").textContent =
    String(tankerRequests.length).padStart(2, "0");

  $("tankerCompleted").textContent =
    String(
      tankerRequests.filter(
        r => r.status === "Completed"
      ).length
    ).padStart(2, "0");

  $("tankerProgress").textContent =
    String(
      tankerRequests.filter(
        r => r.status !== "Completed" &&
             r.status !== "Rejected"
      ).length
    ).padStart(2, "0");

}

// REFRESH EVERYTHING

function renderAll() {

  renderReports();
  renderTankers();
  updateStats();
  drawComplaints();
  drawTankers();

}

// INITIALIZE DASHBOARD

drawZones();
renderZones();
renderAll();

setTimeout(() => {
  map.invalidateSize();
}, 300);
