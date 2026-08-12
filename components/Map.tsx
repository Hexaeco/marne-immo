"use client";

import { useEffect, useRef, useState } from "react";
import {
  Map as MapLibreMap,
  NavigationControl,
  Popup,
  type GeoJSONSource,
  type LngLatBoundsLike,
  type StyleSpecification,
} from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import type { Vente, BassinId, CommunesGeoJSON } from "@/lib/types";
import { ventesToGeoJSON } from "@/lib/dvf";
import { renderSalePopupHtml } from "./SalePopup";

interface MapProps {
  bassinId: BassinId;
  ventes: Vente[];
  communesGeoJSON: CommunesGeoJSON | null;
  flyTo: { lat: number; lon: number } | null;
}

const OSM_STYLE: StyleSpecification = {
  version: 8,
  glyphs: "https://demotiles.maplibre.org/font/{fontstack}/{range}.pbf",
  sources: {
    osm: {
      type: "raster",
      tiles: ["https://tile.openstreetmap.org/{z}/{x}/{y}.png"],
      tileSize: 256,
      attribution: "© OpenStreetMap contributors",
    },
  },
  layers: [{ id: "osm", type: "raster", source: "osm" }],
};

function bboxFromGeoJSON(geojson: CommunesGeoJSON): LngLatBoundsLike | null {
  let minLon = Infinity,
    minLat = Infinity,
    maxLon = -Infinity,
    maxLat = -Infinity;

  type NestedCoords = number | NestedCoords[];

  const visit = (coords: NestedCoords[]): void => {
    if (typeof coords[0] === "number") {
      const [lon, lat] = coords as unknown as [number, number];
      minLon = Math.min(minLon, lon);
      maxLon = Math.max(maxLon, lon);
      minLat = Math.min(minLat, lat);
      maxLat = Math.max(maxLat, lat);
    } else {
      (coords as NestedCoords[][]).forEach(visit);
    }
  };

  geojson.features.forEach((f) => visit(f.geometry.coordinates as unknown as NestedCoords[]));

  if (!isFinite(minLon)) return null;
  return [
    [minLon, minLat],
    [maxLon, maxLat],
  ];
}

export default function Map({ bassinId, ventes, communesGeoJSON, flyTo }: MapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const popupRef = useRef<Popup | null>(null);
  const [mapReady, setMapReady] = useState(false);

  // Initialisation de la carte (une seule fois)
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = new MapLibreMap({
      container: containerRef.current,
      style: OSM_STYLE,
      center: [4.35, 49.0],
      zoom: 8,
    });
    map.addControl(new NavigationControl(), "top-right");
    mapRef.current = map;

    map.on("error", (e) => {
      console.error("[MarneImmo] Erreur MapLibre:", e.error?.message ?? e);
    });

    map.on("load", () => {
      map.addSource("communes", {
        type: "geojson",
        data: { type: "FeatureCollection", features: [] },
      });
      map.addLayer({
        id: "communes-fill",
        type: "fill",
        source: "communes",
        paint: { "fill-color": "#2563eb", "fill-opacity": 0.03 },
      });
      map.addLayer({
        id: "communes-line",
        type: "line",
        source: "communes",
        paint: { "line-color": "#2563eb", "line-width": 1, "line-opacity": 0.5 },
      });

      map.addSource("ventes", {
        type: "geojson",
        data: { type: "FeatureCollection", features: [] },
        cluster: true,
        clusterRadius: 45,
        clusterMaxZoom: 15,
      });

      map.addLayer({
        id: "clusters",
        type: "circle",
        source: "ventes",
        filter: ["has", "point_count"],
        paint: {
          "circle-color": "#dc2626",
          "circle-opacity": 0.75,
          "circle-radius": [
            "step",
            ["get", "point_count"],
            16,
            25,
            22,
            100,
            28,
          ],
        },
      });
      map.addLayer({
        id: "unclustered-point",
        type: "circle",
        source: "ventes",
        filter: ["!", ["has", "point_count"]],
        paint: {
          "circle-color": "#dc2626",
          "circle-radius": 6,
          "circle-stroke-width": 1.5,
          "circle-stroke-color": "#ffffff",
        },
      });
      map.addLayer({
        id: "cluster-count",
        type: "symbol",
        source: "ventes",
        filter: ["has", "point_count"],
        layout: {
          "text-field": ["get", "point_count_abbreviated"],
          "text-size": 12,
        },
        paint: { "text-color": "#ffffff" },
      });

      map.on("click", "clusters", (e) => {
        const features = map.queryRenderedFeatures(e.point, { layers: ["clusters"] });
        const clusterId = features[0]?.properties?.cluster_id;
        const source = map.getSource("ventes") as GeoJSONSource;
        if (clusterId == null) return;
        source.getClusterExpansionZoom(clusterId).then((zoom) => {
          const coords = (features[0].geometry as GeoJSON.Point).coordinates as [
            number,
            number
          ];
          map.easeTo({ center: coords, zoom });
        });
      });

      map.on("click", "unclustered-point", (e) => {
        const feature = e.features?.[0];
        if (!feature) return;
        const coords = (feature.geometry as GeoJSON.Point).coordinates.slice() as [
          number,
          number
        ];
        const vente = feature.properties as unknown as Vente;

        popupRef.current?.remove();
        popupRef.current = new Popup({ offset: 12 })
          .setLngLat(coords)
          .setHTML(renderSalePopupHtml(vente))
          .addTo(map);
      });

      map.on("mouseenter", "clusters", () => (map.getCanvas().style.cursor = "pointer"));
      map.on("mouseleave", "clusters", () => (map.getCanvas().style.cursor = ""));
      map.on("mouseenter", "unclustered-point", () => (map.getCanvas().style.cursor = "pointer"));
      map.on("mouseleave", "unclustered-point", () => (map.getCanvas().style.cursor = ""));

      setMapReady(true);
    });

    return () => {
      map.remove();
      mapRef.current = null;
      setMapReady(false);
    };
  }, []);

  // Mise à jour des points de vente affichés
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    const source = map.getSource("ventes") as GeoJSONSource | undefined;
    source?.setData(ventesToGeoJSON(ventes) as unknown as GeoJSON.FeatureCollection);
  }, [ventes, mapReady]);

  // Mise à jour des contours communaux + recentrage sur le bassin
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady || !communesGeoJSON) return;

    const source = map.getSource("communes") as GeoJSONSource | undefined;
    source?.setData(communesGeoJSON as unknown as GeoJSON.FeatureCollection);

    const bounds = bboxFromGeoJSON(communesGeoJSON);
    if (bounds) {
      map.fitBounds(bounds, { padding: 30, duration: 600 });
    }
    // bassinId volontairement dans les dépendances pour forcer le recadrage
    // même si le contenu du geojson pouvait sembler identique
  }, [communesGeoJSON, bassinId, mapReady]);

  // Recentrage suite à une recherche d'adresse
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady || !flyTo) return;
    map.flyTo({ center: [flyTo.lon, flyTo.lat], zoom: 15, duration: 800 });

    popupRef.current?.remove();
    popupRef.current = new Popup({ offset: 12 })
      .setLngLat([flyTo.lon, flyTo.lat])
      .setHTML('<div style="font-size:13px;">📍 Adresse recherchée</div>')
      .addTo(map);
  }, [flyTo, mapReady]);

  return <div ref={containerRef} className="h-full w-full" />;
}
