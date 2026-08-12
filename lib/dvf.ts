import type { Filters, Vente } from "./types";

export function filterVentes(ventes: Vente[], filters: Filters): Vente[] {
  return ventes.filter((v) => {
    if (!filters.types.includes(v.type_bien)) return false;
    if (filters.commune && v.commune !== filters.commune) return false;
    if (filters.prixMin != null && (v.prix == null || v.prix < filters.prixMin)) return false;
    if (filters.prixMax != null && (v.prix == null || v.prix > filters.prixMax)) return false;
    if (filters.surfaceMin != null && (v.surface == null || v.surface < filters.surfaceMin)) return false;
    if (filters.surfaceMax != null && (v.surface == null || v.surface > filters.surfaceMax)) return false;
    return true;
  });
}

export function communesDisponibles(ventes: Vente[]): string[] {
  return Array.from(new Set(ventes.map((v) => v.commune))).sort((a, b) =>
    a.localeCompare(b, "fr")
  );
}

export function ventesToGeoJSON(ventes: Vente[]) {
  return {
    type: "FeatureCollection" as const,
    features: ventes
      .filter((v) => v.lat != null && v.lon != null)
      .map((v) => ({
        type: "Feature" as const,
        geometry: { type: "Point" as const, coordinates: [v.lon, v.lat] },
        properties: v as unknown as Record<string, unknown>,
      })),
  };
}
