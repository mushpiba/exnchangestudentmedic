import L from "leaflet";
import { markerIconUrl, type FacilitySymbol } from "../content/facility-symbols";
import "leaflet/dist/leaflet.css";

type Point = { lat: number; lng: number };
type Pin = Point & { radius: number; color: string; border: string; weight: number; symbol?: FacilitySymbol; count?: number; label?: string; onSelect?: () => void };

type Canvas = {
  provider: "naver" | "osm";
  setView(point: Point, zoom: number): void;
  fit(points: Point[]): void;
  draw(pins: Pin[]): void;
  destroy(): void;
};

// Only the parts of the Web Dynamic Map SDK used by the patient map.
type NaverMap = {
  setCenter(point: Point): void;
  setZoom(zoom: number): void;
  fitBounds(points: Point[], options: { top: number; right: number; bottom: number; left: number; maxZoom: number }): void;
  destroy(): void;
};
type NaverMarker = { setMap(map: NaverMap | null): void };
type NaverEvent = object;
type NaverMaps = {
  Map: new (container: HTMLElement, options: Record<string, unknown>) => NaverMap;
  Marker: new (options: Record<string, unknown>) => NaverMarker;
  Point: new (x: number, y: number) => object;
  Size: new (width: number, height: number) => object;
  Event: {
    addListener(target: NaverMap | NaverMarker, name: string, listener: () => void): NaverEvent;
    removeListener(listener: NaverEvent): void;
  };
};

type MapWindow = Window & { naver?: { maps: NaverMaps }; naruNaverMapReady?: () => void };
let sdk: Promise<NaverMaps> | undefined;

function loadNaver(clientId: string) {
  const host = window as MapWindow;
  return sdk ??= new Promise<NaverMaps>((resolve, reject) => {
    const script = document.createElement("script");
    const finish = (maps?: NaverMaps, reason = "sdk-unavailable") => {
      clearTimeout(timeout);
      delete host.naruNaverMapReady;
      if (maps) {
        resolve(maps);
      } else {
        script.remove();
        reject(new Error(reason));
      }
    };
    const timeout = window.setTimeout(() => finish(undefined, "sdk-timeout"), 6000);
    script.onerror = () => finish(undefined, "sdk-load-error");
    // The SDK can call back before its script publishes window.naver.maps.
    host.naruNaverMapReady = () => queueMicrotask(() => finish(host.naver?.maps));
    const params = new URLSearchParams({ ncpKeyId: clientId, callback: "naruNaverMapReady" });
    script.src = "https://oapi.map.naver.com/openapi/v3/maps.js?" + params;
    script.async = true;
    document.head.append(script);
  });
}

function waitForNaverTiles(maps: NaverMaps, map: NaverMap, signal: AbortSignal) {
  return new Promise<boolean>((resolve) => {
    const finish = (loaded: boolean) => {
      window.clearTimeout(timeout);
      maps.Event.removeListener(listener);
      signal.removeEventListener("abort", onAbort);
      resolve(loaded);
    };
    const onAbort = () => finish(false);
    const listener = maps.Event.addListener(map, "tilesloaded", () => finish(true));
    const timeout = window.setTimeout(() => finish(false), 6000);
    signal.addEventListener("abort", onAbort, { once: true });
  });
}

async function naverCanvas(container: HTMLElement, center: Point, preview: boolean, clientId: string, signal: AbortSignal): Promise<Canvas | null> {
  const maps = await loadNaver(clientId);
  if (signal.aborted) return null;
  const map = new maps.Map(container, {
    center, zoom: 15, zoomControl: !preview,
    draggable: !preview, pinchZoom: !preview, scrollWheel: !preview, keyboardShortcuts: !preview,
    disableDoubleClickZoom: preview, disableDoubleTapZoom: preview, disableTwoFingerTapZoom: preview,
  });
  if (!await waitForNaverTiles(maps, map, signal)) {
    map.destroy();
    if (signal.aborted) return null;
    throw new Error("tiles-timeout");
  }
  let markers: { marker: NaverMarker; listener?: NaverEvent }[] = [];
  const clear = () => {
    for (const { marker, listener } of markers) {
      if (listener) maps.Event.removeListener(listener);
      marker.setMap(null);
    }
    markers = [];
  };
  return {
    provider: "naver",
    setView(point, zoom) {
      map.setCenter(point);
      map.setZoom(zoom);
    },
    fit(points) {
      map.fitBounds(points, { top: 24, right: 24, bottom: 24, left: 24, maxZoom: 16 });
    },
    draw(pins) {
      clear();
      for (const pin of pins) {
        const diameter = pin.radius * 2;
        const marker = new maps.Marker({
          map,
          position: { lat: pin.lat, lng: pin.lng },
          clickable: !!pin.onSelect,
          title: pin.label,
          zIndex: pin.symbol === "er" ? 1000 : undefined,
          icon: {
            ...(pin.symbol ? { url: markerIconUrl(pin.symbol), scaledSize: new maps.Size(diameter, diameter) } : {
              content: pin.count ? `<span class="ux-pin">${pin.count}</span>` : `<span aria-hidden="true" style="display:block;box-sizing:border-box;width:${diameter}px;height:${diameter}px;border-radius:50%;background:${pin.color};border:${pin.weight}px solid ${pin.border}"></span>`,
            }),
            size: new maps.Size(diameter, diameter),
            anchor: new maps.Point(pin.radius, pin.radius),
          },
        });
        markers.push({ marker, listener: pin.onSelect && maps.Event.addListener(marker, "click", pin.onSelect) });
      }
    },
    destroy() {
      clear();
      map.destroy();
    },
  };
}

function osmCanvas(container: HTMLElement, center: Point, preview: boolean): Canvas {
  const still = { dragging: false, touchZoom: false, scrollWheelZoom: false, doubleClickZoom: false, boxZoom: false, keyboard: false };
  const map = L.map(container, { zoomControl: !preview, ...(preview ? still : {}) }).setView(center, 15);
  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
  }).addTo(map);
  const layer = L.layerGroup().addTo(map);
  return {
    provider: "osm",
    setView: (point, zoom) => { map.setView(point, zoom, { animate: false }); },
    fit: (points) => { map.fitBounds(L.latLngBounds(points), { padding: [24, 24], maxZoom: 16, animate: false }); },
    draw(pins) {
      layer.clearLayers();
      for (const pin of pins) {
        const marker = pin.count ? L.marker(pin, {
          icon: L.divIcon({ html: String(pin.count), className: "ux-pin", iconSize: [32, 32] }),
          title: pin.label,
        }) : pin.symbol ? L.marker(pin, {
          icon: L.icon({ iconUrl: markerIconUrl(pin.symbol), iconSize: [pin.radius * 2, pin.radius * 2], iconAnchor: [pin.radius, pin.radius] }),
          alt: pin.label ?? "", interactive: !!pin.onSelect, keyboard: false,
          zIndexOffset: pin.symbol === "er" ? 1000 : 0,
        }) : L.circleMarker(pin, {
          radius: pin.radius, color: pin.border, weight: pin.weight,
          fillColor: pin.color, fillOpacity: 1, interactive: !!pin.onSelect,
        });
        if (pin.onSelect) marker.on("click", pin.onSelect);
        marker.addTo(layer);
      }
    },
    destroy: () => { map.remove(); },
  };
}

export async function createMapCanvas(container: HTMLElement, center: Point, preview: boolean, signal: AbortSignal): Promise<Canvas | null> {
  // React can clean up and start an effect again before the first mount paints.
  await Promise.resolve();
  if (signal.aborted) return null;
  const clientId = import.meta.env.VITE_NAVER_MAP_CLIENT_ID?.trim();
  if (clientId) {
    try {
      const canvas = await naverCanvas(container, center, preview, clientId, signal);
      if (!signal.aborted) return canvas;
      canvas?.destroy();
    } catch (error) {
      if (!signal.aborted) {
        const reason = error instanceof Error ? error.message : "";
        const knownReasons = ["sdk-timeout", "sdk-load-error", "sdk-unavailable", "tiles-timeout"];
        container.dataset.naverFallback = knownReasons.includes(reason) ? reason : "map-initialization";
        container.replaceChildren();
      }
    }
  }
  return signal.aborted ? null : osmCanvas(container, center, preview);
}
