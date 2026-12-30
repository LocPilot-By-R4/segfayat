import { Viewer } from "@photo-sphere-viewer/core";
import { DualFisheyeAdapter } from "@photo-sphere-viewer/dual-fisheye-adapter";
import { MarkersPlugin } from "@photo-sphere-viewer/markers-plugin";

const $ = selector => document.querySelector(selector);
const state = {
  data: null, tour: null, scene: null, viewer: null, markers: null,
  adapter: null, ready: null, loading: false, loaded: false, queued: null,
  viewerUnavailable: false,
  remembered: new Map(),
};
const dateLabel = value => new Intl.DateTimeFormat("fr-FR", {
  day: "numeric", month: "long", year: "numeric",
}).format(new Date(`${value}T12:00:00`));
const escapeHTML = value => String(value).replace(/[&<>"']/g, char => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
}[char]));
const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function showError(show) {
  $("#viewer-shell").classList.toggle("has-error", show);
  $("#viewer-fallback").hidden = !show;
}

function panoEntry(scene = state.scene) {
  return scene ? { type: "panorama", src: scene.panorama, date: scene.date } : null;
}

function updateSelection() {
  const entry = panoEntry();
  const selected = entry && window.segMedia?.isSelected(entry);
  $("#pano-select-current").textContent = selected ? "✓ Panorama sélectionné" : "Sélectionner ce panorama";
  $("#pano-select-current").setAttribute("aria-pressed", String(Boolean(selected)));
}

function setBusy(busy) {
  state.loading = busy;
  $("#viewer").setAttribute("aria-busy", String(busy));
  $("#viewer-shell").classList.toggle("is-loading", busy);
  for (const id of ["pano-select-current", "pano-download-current", "pano-prev", "pano-next"]) {
    $("#" + id).disabled = busy || !state.loaded;
  }
  if (!busy && state.loaded) {
    const index = state.tour.scenes.indexOf(state.scene);
    $("#pano-prev").disabled = index === 0;
    $("#pano-next").disabled = index === state.tour.scenes.length - 1;
  }
}

function renderTours() {
  const group = $("#tour-selector");
  group.replaceChildren();
  state.data.tours.forEach(tour => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "tour-choice";
    button.dataset.tourId = tour.id;
    button.setAttribute("aria-pressed", "false");
    button.innerHTML = `<span class="tour-choice-kicker">${escapeHTML(tour.title)}</span><strong>${escapeHTML(tour.dateLabel)}</strong><span>${tour.scenes.length} panoramas · hotspots interactifs</span>`;
    button.addEventListener("click", () => goToScene(tour.id, state.remembered.get(tour.id) || tour.startScene));
    group.append(button);
  });
}

function renderPlaces() {
  const list = $("#pano-place-list");
  list.replaceChildren();
  state.tour.scenes.forEach((scene, index) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "pano-choice";
    button.dataset.sceneId = scene.id;
    button.innerHTML = `<img class="thumb" src="${scene.thumbnail || scene.panorama}" alt="" loading="lazy" decoding="async"><span><small>${String(index + 1).padStart(2, "0")} · ${escapeHTML(dateLabel(scene.date))}</small>${escapeHTML(scene.label)}</span>`;
    button.addEventListener("click", () => goToScene(state.tour.id, scene.id));
    list.append(button);
  });
}

function infoContent(info) {
  return `<div class="tour-info-panel"><p class="eyebrow">Repère · ${escapeHTML(dateLabel(state.scene.date))}</p><h3>${escapeHTML(info.title)}</h3><p>${escapeHTML(info.text)}</p></div>`;
}

function showInfo(info) {
  if (state.loading || !state.loaded) return;
  if (state.viewerUnavailable) {
    const panel = $("#tour-static-info");
    panel.innerHTML = infoContent(info);
    panel.hidden = false;
    panel.focus({ preventScroll: true });
  } else {
    state.viewer.rotate(info.position);
    state.viewer.panel.show({ id: "tour-info", content: infoContent(info) });
  }
}

function activateMarker(marker, keyboard = false) {
  if (state.loading || !state.loaded) return;
  if (marker.data.target) {
    goToScene(state.tour.id, marker.data.target, { focus: true });
  } else if (keyboard) {
    state.viewer.panel.show({ id: "tour-info", content: infoContent(marker.data.info) });
  }
}

function createViewer(adapter) {
  state.viewer?.destroy();
  state.viewer = null;
  state.markers = null;
  state.adapter = null;
  const options = {
    container: $("#viewer"),
    navbar: ["zoomOut", "zoomIn", "markers", "fullscreen"],
    plugins: [[MarkersPlugin, { markers: [] }]],
    touchmoveTwoFingers: false,
    mousewheel: false,
    mousewheelCtrlKey: false,
    defaultZoomLvl: 30,
    lang: { zoom: "Zoom", zoomOut: "Dézoomer", zoomIn: "Zoomer", fullscreen: "Plein écran", markers: "Afficher ou masquer les hotspots", close: "Fermer", loadError: "Cette vue ne peut pas être chargée.", loading: "Chargement de la vue…" },
  };
  if (adapter === "dual-fisheye") options.adapter = DualFisheyeAdapter;
  const viewer = new Viewer(options);
  const markers = viewer.getPlugin(MarkersPlugin);
  // PSV returns a partial instance, rather than throwing, when WebGL is unavailable.
  if (!viewer.renderer || !markers) {
    viewer.destroy();
    state.viewerUnavailable = true;
    return;
  }
  state.viewer = viewer;
  state.adapter = adapter;
  state.ready = new Promise(resolve => viewer.addEventListener("ready", resolve, { once: true }));
  state.markers = markers;
  state.markers.addEventListener("select-marker", ({ marker, rightClick }) => {
    if (!rightClick) activateMarker(marker);
  });
  state.markers.addEventListener("set-markers", ({ markers }) => {
    markers.forEach(marker => {
      const element = marker.domElement;
      if (!element) return;
      element.setAttribute("role", "button");
      element.setAttribute("aria-label", marker.data.label);
      const visible = element.classList.contains("psv-marker--visible");
      element.tabIndex = visible ? 0 : -1;
      element.setAttribute("aria-hidden", String(!visible));
      element.addEventListener("keydown", event => {
        if (event.key !== "Enter" && event.key !== " ") return;
        event.preventDefault();
        event.stopPropagation();
        activateMarker(marker, true);
      });
    });
  });
  state.markers.addEventListener("marker-visibility", ({ marker, visible }) => {
    if (!marker.domElement) return;
    marker.domElement.tabIndex = visible ? 0 : -1;
    marker.domElement.setAttribute("aria-hidden", String(!visible));
  });
}

function renderHotspots() {
  const scene = state.scene;
  const navigation = scene.links.map((link, index) => ({
    id: `${scene.id}-link-${index}`,
    position: link.position,
    html: `<span class="tour-hotspot-symbol" aria-hidden="true">${link.kind === "temporal" ? "◷" : link.kind === "view" ? "↔" : "↑"}</span><span class="tour-hotspot-label">${escapeHTML(link.label)}</span>`,
    className: `tour-hotspot tour-hotspot-nav${link.kind === "temporal" ? " tour-hotspot-time" : ""}`,
    size: { width: 48, height: 48 },
    tooltip: escapeHTML(link.label),
    data: { target: link.target, label: link.label },
  }));
  const information = scene.infos.map((info, index) => ({
    id: `${scene.id}-info-${index}`,
    position: info.position,
    html: '<span class="tour-hotspot-symbol" aria-hidden="true">i</span>',
    className: "tour-hotspot tour-hotspot-info",
    size: { width: 42, height: 42 },
    tooltip: escapeHTML(info.title),
    content: infoContent(info),
    data: { info, label: `Information : ${info.title}` },
  }));
  state.markers?.setMarkers([...navigation, ...information]);
  state.markers?.showAllMarkers();

  const links = $("#tour-scene-links");
  links.replaceChildren();
  scene.links.forEach(link => {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = `${link.kind === "temporal" ? "◷" : "→"} ${link.label}`;
    button.addEventListener("click", () => goToScene(state.tour.id, link.target, { focus: true }));
    links.append(button);
  });
  scene.infos.forEach(info => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "tour-info-link";
    button.textContent = `ⓘ ${info.title}`;
    button.addEventListener("click", () => showInfo(info));
    links.append(button);
  });
}

function updateSceneUI() {
  const { tour, scene } = state;
  $("#tour-description").textContent = tour.description;
  $("#viewer-place-label").textContent = scene.label;
  $("#viewer-date").textContent = dateLabel(scene.date);
  $("#tour-scene-description").textContent = scene.description;
  $("#pano-counter").textContent = `${tour.scenes.indexOf(scene) + 1} / ${tour.scenes.length}`;
  $("#pano-select-all").textContent = `Sélectionner les ${tour.scenes.length} panoramas de cette visite`;
  document.querySelectorAll("[data-tour-id]").forEach(button => {
    const active = button.dataset.tourId === tour.id;
    button.classList.toggle("active", active);
    button.setAttribute("aria-pressed", String(active));
  });
  document.querySelectorAll("[data-scene-id]").forEach(button => {
    const active = button.dataset.sceneId === scene.id;
    button.classList.toggle("active", active);
    button.setAttribute("aria-current", active ? "true" : "false");
  });
  updateSelection();
}

async function loadStaticScene(scene) {
  $("#viewer").hidden = true;
  $("#tour-drag-hint").textContent = "Aperçu fixe · utilisez les boutons sous l’image pour poursuivre la visite";
  const image = $("#tour-static-image");
  image.alt = `${scene.label} · ${dateLabel(scene.date)}`;
  image.src = state.tour.adapter === "dual-fisheye" ? (scene.thumbnail || scene.panorama) : scene.panorama;
  await image.decode();
  $("#tour-static-view").hidden = false;
}

async function goToScene(tourId, sceneId, { focus = false } = {}) {
  if (state.loading) {
    state.queued = { tourId, sceneId, focus };
    return;
  }
  const tour = state.data.tours.find(item => item.id === tourId);
  const scene = tour?.scenes.find(item => item.id === sceneId);
  if (!scene || (state.loaded && state.scene === scene)) return;
  const changedTour = state.tour !== tour;
  state.tour = tour;
  state.scene = scene;
  state.loaded = false;
  setBusy(true);
  showError(false);
  $("#tour-static-view").hidden = true;
  $("#tour-static-info").hidden = true;
  $("#tour-scene-links").replaceChildren();
  $("#tour-live-status").textContent = `Chargement : ${scene.label}…`;
  if (changedTour) renderPlaces();
  updateSceneUI();
  try {
    if (!state.viewerUnavailable && (!state.viewer || state.adapter !== tour.adapter)) createViewer(tour.adapter);
    if (state.viewerUnavailable) {
      await loadStaticScene(scene);
    } else {
      state.markers.clearMarkers();
      state.viewer.panel.hide();
      const loaded = await state.viewer.setPanorama(scene.panorama, {
        caption: `${scene.label} · ${dateLabel(scene.date)}`,
        description: scene.description,
        position: scene.defaultPosition,
        zoom: 30,
        transition: reducedMotion() ? false : { speed: 450, rotation: false, effect: "fade" },
        showLoader: true,
      });
      if (!loaded) throw new Error("Chargement du panorama interrompu.");
      await state.ready;
    }
    state.loaded = true;
    state.remembered.set(tour.id, scene.id);
    renderHotspots();
    $("#tour-live-status").textContent = `${scene.label} · ${dateLabel(scene.date)} · ${tour.scenes.indexOf(scene) + 1} sur ${tour.scenes.length}.`;
    const url = new URL(location.href);
    url.searchParams.set("visite", tour.id);
    url.searchParams.set("vue", scene.id);
    history.replaceState(null, "", url);
    if (focus) $(state.viewerUnavailable ? "#tour-scene-description" : "#viewer").focus({ preventScroll: true });
  } catch (error) {
    state.loaded = false;
    console.error("Chargement 360° impossible :", error);
    showError(true);
    $("#tour-live-status").textContent = "Cette vue ne peut pas être affichée. Réessayez ou choisissez un autre point de vue.";
  } finally {
    setBusy(false);
    const queued = state.queued;
    state.queued = null;
    if (queued) goToScene(queued.tourId, queued.sceneId, { focus: queued.focus });
  }
}

function setupActions() {
  $("#pano-select-current").addEventListener("click", () => {
    const entry = panoEntry();
    if (entry && state.loaded) window.segMedia?.toggleExtra(entry);
  });
  $("#pano-select-all").addEventListener("click", () => {
    state.tour.scenes.forEach(scene => window.segMedia?.selectExtra(panoEntry(scene)));
  });
  $("#pano-download-current").addEventListener("click", () => {
    if (!state.loaded) return;
    const a = document.createElement("a");
    a.href = state.scene.panorama;
    a.download = state.scene.panorama.split("/").pop();
    document.body.append(a);
    a.click();
    a.remove();
  });
  window.addEventListener("seg-media-selection-change", updateSelection);
  window.addEventListener("seg-select-all-media", () => {
    state.data.tours.forEach(tour => tour.scenes.forEach(scene => window.segMedia?.selectExtra(panoEntry(scene))));
  });
  for (const [id, delta] of [["pano-prev", -1], ["pano-next", 1]]) {
    $("#" + id).addEventListener("click", () => {
      const index = state.tour.scenes.indexOf(state.scene);
      const next = state.tour.scenes[index + delta];
      if (next) goToScene(state.tour.id, next.id);
    });
  }
  $("#viewer-retry").addEventListener("click", () => {
    if (state.scene) goToScene(state.tour.id, state.scene.id);
    else location.reload();
  });
}

async function init() {
  $("#viewer-retry").addEventListener("click", () => {
    if (!state.data) location.reload();
  });
  try {
    const response = await fetch("data/panoramas.json?v=25.11", { cache: "no-store" });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    state.data = await response.json();
    const total = state.data.tours.reduce((count, tour) => count + tour.scenes.length, 0);
    $("#stat-phase").textContent = `${total} vues · ${state.data.tours.length} visites`;
    $("#hero-tour-count").textContent = `${state.data.tours.length} visites · ${total} panoramas`;
    renderTours();
    setupActions();
    const params = new URL(location.href).searchParams;
    const tour = state.data.tours.find(item => item.id === params.get("visite"))
      || state.data.tours.find(item => item.id === state.data.defaultTour)
      || state.data.tours[0];
    const scene = tour.scenes.find(item => item.id === params.get("vue"))
      || tour.scenes.find(item => item.id === tour.startScene) || tour.scenes[0];
    await goToScene(tour.id, scene.id);
  } catch (error) {
    console.error("Initialisation 360° impossible :", error);
    showError(true);
    $("#tour-live-status").textContent = "La visite ne peut pas être chargée pour le moment.";
  }
}

init();
