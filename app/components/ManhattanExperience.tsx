"use client";

import {
  Crosshair,
  LocateFixed,
  MapPin,
  Navigation,
  Search,
  Sparkles,
  Sun,
} from "lucide-react";
import {
  type CustomLayerInterface,
  type Map as MapLibreMap,
  type MapMouseEvent,
  MercatorCoordinate,
} from "maplibre-gl";
import * as maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import {
  formatManhattanTime,
  getManhattanMinutesNow,
  getSolarPosition,
} from "../lib/solar";

type DataManifest = {
  featureCount: number;
  tileCount: number;
  tileBytes: number;
  generatedAt: string;
};

type Origin = { longitude: number; latitude: number };

const MANHATTAN_BOUNDS: [[number, number], [number, number]] = [
  [-74.0479, 40.6829],
  [-73.9067, 40.882],
];
const DEFAULT_ORIGIN: Origin = { longitude: -73.9946, latitude: 40.7359 };
const intents = ["Dinner", "Cocktails", "Coffee", "Rooftop", "Quiet", "Lively"];

const formatCount = (value: number) =>
  new Intl.NumberFormat("en-US", { notation: "compact" }).format(value);

const getLightPalette = (elevation: number) => {
  if (elevation <= -6) {
    return { building: "#253047", top: "#303c56", shadow: "#020713", sky: "#050812" };
  }
  if (elevation <= 6) {
    return { building: "#c9855f", top: "#ffbe7a", shadow: "#070914", sky: "#171329" };
  }
  if (elevation <= 22) {
    return { building: "#d9a16e", top: "#ffd596", shadow: "#111525", sky: "#17233a" };
  }
  return { building: "#aeb7b6", top: "#e7dfc7", shadow: "#16202c", sky: "#12202a" };
};

const createSelectionLayer = (
  map: MapLibreMap,
  originRef: React.MutableRefObject<Origin>,
): CustomLayerInterface => {
  let camera: THREE.Camera;
  let scene: THREE.Scene;
  let renderer: THREE.WebGLRenderer;
  let halo: THREE.Mesh;

  return {
    id: "sighted-selection-halo",
    type: "custom",
    renderingMode: "3d",
    onAdd(_, gl) {
      camera = new THREE.Camera();
      scene = new THREE.Scene();
      const geometry = new THREE.RingGeometry(18, 26, 64);
      const material = new THREE.MeshBasicMaterial({
        color: 0xffc566,
        transparent: true,
        opacity: 0.88,
        side: THREE.DoubleSide,
        depthTest: false,
      });
      halo = new THREE.Mesh(geometry, material);
      halo.rotation.x = Math.PI / 2;
      scene.add(halo);
      renderer = new THREE.WebGLRenderer({
        canvas: map.getCanvas(),
        context: gl,
        antialias: true,
      });
      renderer.autoClear = false;
    },
    render(_gl, options) {
      const origin = MercatorCoordinate.fromLngLat(
        [originRef.current.longitude, originRef.current.latitude],
        1,
      );
      const mercatorScale = origin.meterInMercatorCoordinateUnits();
      const model = new THREE.Matrix4()
        .makeTranslation(origin.x, origin.y, origin.z)
        .scale(new THREE.Vector3(mercatorScale, -mercatorScale, mercatorScale));
      const projection = new THREE.Matrix4().fromArray(
        options.modelViewProjectionMatrix as unknown as number[],
      );
      camera.projectionMatrix = projection.multiply(model);
      halo.scale.setScalar(1 + Math.sin(performance.now() / 430) * 0.12);
      renderer.resetState();
      renderer.render(scene, camera);
      map.triggerRepaint();
    },
    onRemove() {
      renderer?.dispose();
      halo?.geometry.dispose();
      (halo?.material as THREE.Material | undefined)?.dispose();
    },
  };
};

export function ManhattanExperience() {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const markerRef = useRef<maplibregl.Marker | null>(null);
  const originRef = useRef<Origin>(DEFAULT_ORIGIN);
  const [origin, setOrigin] = useState<Origin>(DEFAULT_ORIGIN);
  const [selectedIntent, setSelectedIntent] = useState("Dinner");
  const [walkMinutes, setWalkMinutes] = useState(15);
  const [timeMinutes, setTimeMinutes] = useState(() => {
    const now = getManhattanMinutesNow();
    return now >= 360 && now <= 1260 ? now : 1080;
  });
  const [manifest, setManifest] = useState<DataManifest | null>(null);
  const [mapReady, setMapReady] = useState(false);
  const [locationMessage, setLocationMessage] = useState(
    "Tap the map to move your origin",
  );
  const [fps, setFps] = useState(0);

  const solar = useMemo(
    () => getSolarPosition(new Date(), timeMinutes),
    [timeMinutes],
  );
  const palette = useMemo(
    () => getLightPalette(solar.elevation),
    [solar.elevation],
  );

  const updateOrigin = useCallback((next: Origin, message: string) => {
    originRef.current = next;
    setOrigin(next);
    setLocationMessage(message);
    markerRef.current?.setLngLat([next.longitude, next.latitude]);
  }, []);

  useEffect(() => {
    fetch("/data/manhattan-buildings/manifest.json")
      .then((response) => (response.ok ? response.json() : null))
      .then((data) => setManifest(data as DataManifest | null))
      .catch(() => setManifest(null));
  }, []);

  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const map = new maplibregl.Map({
      container: mapContainerRef.current,
      style: "https://tiles.openfreemap.org/styles/dark",
      center: [-73.9752, 40.7573],
      zoom: 11.25,
      pitch: 51,
      bearing: -28,
      minZoom: 10.3,
      maxZoom: 18,
      maxBounds: [
        [-74.12, 40.62],
        [-73.83, 40.93],
      ],
      attributionControl: false,
      cooperativeGestures: true,
    });
    mapRef.current = map;
    map.addControl(
      new maplibregl.AttributionControl({ compact: true }),
      "bottom-right",
    );
    map.addControl(
      new maplibregl.NavigationControl({ visualizePitch: true }),
      "top-right",
    );

    map.on("load", () => {
      for (const layer of map.getStyle().layers ?? []) {
        if (layer.type === "fill-extrusion") {
          map.setLayoutProperty(layer.id, "visibility", "none");
        }
      }

      map.addSource("nyc-buildings", {
        type: "vector",
        tiles: ["/data/manhattan-buildings/{z}/{x}/{y}.pbf"],
        minzoom: 11,
        maxzoom: 16,
        bounds: MANHATTAN_BOUNDS.flat() as [number, number, number, number],
        attribution: "NYC OTI Building Footprints",
      });

      for (let index = 7; index >= 1; index -= 1) {
        map.addLayer({
          id: `building-shadow-${index}`,
          type: "fill",
          source: "nyc-buildings",
          "source-layer": "buildings",
          minzoom: 12.4,
          paint: {
            "fill-color": "#070b12",
            "fill-opacity": 0.035 + index * 0.012,
            "fill-translate-anchor": "map",
            "fill-translate": [index * 2.2, index * 1.1],
          },
        });
      }

      map.addLayer({
        id: "manhattan-building-footprints",
        type: "fill",
        source: "nyc-buildings",
        "source-layer": "buildings",
        minzoom: 10.8,
        maxzoom: 13.25,
        paint: {
          "fill-color": [
            "interpolate",
            ["linear"],
            ["get", "height_ft"],
            8,
            "#66716f",
            250,
            "#c0a471",
            900,
            "#ffca77",
          ],
          "fill-opacity": 0.72,
          "fill-outline-color": "rgba(255, 222, 169, 0.12)",
        },
      });

      map.addLayer({
        id: "manhattan-buildings-3d",
        type: "fill-extrusion",
        source: "nyc-buildings",
        "source-layer": "buildings",
        minzoom: 13.1,
        paint: {
          "fill-extrusion-height": [
            "*",
            ["coalesce", ["get", "height_ft"], 24],
            0.3048,
          ],
          "fill-extrusion-base": 0,
          "fill-extrusion-color": [
            "interpolate",
            ["linear"],
            ["get", "height_ft"],
            8,
            "#8b9290",
            250,
            "#c4ab7c",
            900,
            "#ffd188",
          ],
          "fill-extrusion-opacity": 0.94,
          "fill-extrusion-vertical-gradient": true,
        },
      });

      map.addLayer(createSelectionLayer(map, originRef));
      setMapReady(true);
    });

    map.on("click", (event: MapMouseEvent) => {
      updateOrigin(
        { longitude: event.lngLat.lng, latitude: event.lngLat.lat },
        "Origin placed on the map",
      );
    });

    markerRef.current = new maplibregl.Marker({
      color: "#ffbd59",
      scale: 0.72,
    })
      .setLngLat([DEFAULT_ORIGIN.longitude, DEFAULT_ORIGIN.latitude])
      .addTo(map);

    return () => {
      markerRef.current?.remove();
      markerRef.current = null;
      map.remove();
      mapRef.current = null;
    };
  }, [updateOrigin]);

  useEffect(() => {
    const map = mapRef.current;
    if (!mapReady || !map) return;

    const oppositeAzimuth = ((solar.azimuth + 180) * Math.PI) / 180;
    const length = Math.min(
      28,
      Math.max(
        2,
        18 / Math.tan((Math.max(3, solar.elevation) * Math.PI) / 180),
      ),
    );
    for (let index = 1; index <= 7; index += 1) {
      const ratio = index / 7;
      map.setPaintProperty(`building-shadow-${index}`, "fill-color", palette.shadow);
      map.setPaintProperty(`building-shadow-${index}`, "fill-translate", [
        Math.sin(oppositeAzimuth) * length * ratio,
        -Math.cos(oppositeAzimuth) * length * ratio,
      ]);
      map.setPaintProperty(
        `building-shadow-${index}`,
        "fill-opacity",
        solar.elevation > -2 ? 0.04 + ratio * 0.055 : 0,
      );
    }
    map.setPaintProperty(
      "manhattan-buildings-3d",
      "fill-extrusion-color",
      palette.building,
    );
    map.setPaintProperty(
      "manhattan-building-footprints",
      "fill-color",
      palette.top,
    );
  }, [mapReady, palette, solar.azimuth, solar.elevation]);

  useEffect(() => {
    let frameCount = 0;
    let lastTime = performance.now();
    let frameId = 0;
    const measure = (time: number) => {
      frameCount += 1;
      if (time - lastTime >= 1000) {
        setFps(Math.round((frameCount * 1000) / (time - lastTime)));
        frameCount = 0;
        lastTime = time;
      }
      frameId = requestAnimationFrame(measure);
    };
    frameId = requestAnimationFrame(measure);
    return () => cancelAnimationFrame(frameId);
  }, []);

  const locate = () => {
    if (!navigator.geolocation) {
      setLocationMessage("Geolocation is not supported on this device");
      return;
    }
    setLocationMessage("Finding your position…");
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        const next = {
          longitude: coords.longitude,
          latitude: coords.latitude,
        };
        const isManhattan =
          next.longitude >= MANHATTAN_BOUNDS[0][0] &&
          next.longitude <= MANHATTAN_BOUNDS[1][0] &&
          next.latitude >= MANHATTAN_BOUNDS[0][1] &&
          next.latitude <= MANHATTAN_BOUNDS[1][1];
        if (!isManhattan) {
          setLocationMessage("You’re outside Manhattan — try the demo origin");
          return;
        }
        updateOrigin(next, "Using your current position");
        mapRef.current?.flyTo({
          center: [next.longitude, next.latitude],
          zoom: 15.2,
          pitch: 58,
          duration: 1600,
        });
      },
      () => setLocationMessage("Location was unavailable — tap the map instead"),
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 30_000 },
    );
  };

  return (
    <main
      className="experience"
      style={{ "--sky": palette.sky } as React.CSSProperties}
    >
      <header className="topbar">
        <a className="brand" href="#" aria-label="Sighted home">
          <span className="brand-mark">
            <Sun size={16} strokeWidth={2.4} />
          </span>
          <span>Sighted</span>
        </a>
        <div className="prototype-status">
          <span className="status-dot" />
          Manhattan feasibility build
        </div>
        <button className="ghost-button" type="button">
          <Sparkles size={15} />
          How it works
        </button>
      </header>

      <section className="map-stage" aria-label="Interactive 3D map of Manhattan">
        <div ref={mapContainerRef} className="map-canvas" />
        <div className="map-vignette" aria-hidden="true" />

        <aside className="control-panel" aria-label="Discovery controls">
          <div className="eyebrow">Explore by atmosphere</div>
          <h1>
            Find your place
            <br />
            in the light.
          </h1>
          <p className="lede">
            Drop into Manhattan and discover what will feel right when you arrive.
          </p>

          <label className="search-control">
            <Search size={17} />
            <input
              aria-label="Search a Manhattan address"
              placeholder="Search a Manhattan address"
            />
            <span className="keycap">⌘K</span>
          </label>

          <div className="origin-actions">
            <button className="primary-action" type="button" onClick={locate}>
              <LocateFixed size={17} />
              Use my location
            </button>
            <button
              className="icon-action"
              type="button"
              aria-label="Return to demo origin"
              onClick={() => {
                updateOrigin(DEFAULT_ORIGIN, "Demo origin: Greenwich Village");
                mapRef.current?.flyTo({
                  center: [DEFAULT_ORIGIN.longitude, DEFAULT_ORIGIN.latitude],
                  zoom: 14.6,
                  pitch: 58,
                  duration: 1400,
                });
              }}
            >
              <Crosshair size={18} />
            </button>
          </div>
          <div className="location-note">
            <MapPin size={13} />
            {locationMessage}
          </div>

          <div className="section-rule" />
          <div className="field-header">
            <span>What are you in the mood for?</span>
            <span className="step-index">01</span>
          </div>
          <div className="chip-grid">
            {intents.map((intent) => (
              <button
                className={
                  selectedIntent === intent ? "intent-chip active" : "intent-chip"
                }
                type="button"
                key={intent}
                onClick={() => setSelectedIntent(intent)}
                aria-pressed={selectedIntent === intent}
              >
                {intent}
              </button>
            ))}
          </div>

          <div className="field-header walk-header">
            <span>How far would you walk?</span>
            <strong>{walkMinutes} min</strong>
          </div>
          <input
            className="walk-slider"
            type="range"
            min="5"
            max="30"
            step="5"
            value={walkMinutes}
            onChange={(event) => setWalkMinutes(Number(event.target.value))}
            aria-label="Walking time"
          />
          <div className="range-labels">
            <span>5 min</span>
            <span>30 min</span>
          </div>

          <button className="discover-button" type="button">
            Show places in the light
            <Navigation size={17} fill="currentColor" />
          </button>
        </aside>

        <div className="telemetry" aria-label="Prototype performance">
          <div>
            <span>Render</span>
            <strong>{fps || "—"} FPS</strong>
          </div>
          <div>
            <span>Buildings</span>
            <strong>{manifest ? formatCount(manifest.featureCount) : "Loading"}</strong>
          </div>
          <div>
            <span>Engine</span>
            <strong>WebGL 2</strong>
          </div>
        </div>

        <section className="sun-console" aria-label="Sunlight time controls">
          <div className="sun-readout">
            <span className="sun-icon">
              <Sun size={18} />
            </span>
            <div>
              <span>Manhattan sunlight</span>
              <strong>{formatManhattanTime(solar.date)}</strong>
            </div>
          </div>
          <div className="timeline">
            <div className="timeline-labels">
              <span>6 AM</span>
              <span className="solar-detail">
                {solar.elevation > 0
                  ? `${Math.round(solar.elevation)}° above horizon · ${Math.round(
                      solar.azimuth,
                    )}° azimuth`
                  : "Sun below the horizon"}
              </span>
              <span>10 PM</span>
            </div>
            <input
              type="range"
              min="360"
              max="1320"
              step="5"
              value={timeMinutes}
              onChange={(event) => setTimeMinutes(Number(event.target.value))}
              aria-label="Simulated Manhattan time"
            />
            <div className="timeline-track" aria-hidden="true">
              <span className="dawn" />
              <span className="day" />
              <span className="dusk" />
            </div>
          </div>
          <button
            className="now-button"
            type="button"
            onClick={() => setTimeMinutes(getManhattanMinutesNow())}
          >
            Now
          </button>
        </section>

        <div className="coordinate-readout" aria-live="polite">
          {origin.latitude.toFixed(4)}° N&nbsp;&nbsp;{" "}
          {Math.abs(origin.longitude).toFixed(4)}° W
        </div>
      </section>
    </main>
  );
}
