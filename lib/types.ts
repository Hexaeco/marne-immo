export type BassinId = "reims" | "chalons" | "epernay" | "sud-argonne";

export const BASSINS: { id: BassinId; label: string }[] = [
  { id: "reims", label: "Reims" },
  { id: "chalons", label: "Châlons-en-Champagne" },
  { id: "epernay", label: "Épernay" },
  { id: "sud-argonne", label: "Sud / Argonne" },
];

export type TypeBien = "Maison" | "Appartement";

export interface Vente {
  id: string;
  date: string;
  prix: number | null;
  type_bien: TypeBien;
  surface: number | null;
  surface_terrain: number | null;
  pieces: number | null;
  adresse: string;
  commune: string;
  code_commune: string;
  lat: number;
  lon: number;
}

export type Annee = number;

export interface Meta {
  anneeN1: Annee;
  anneeN2: Annee;
  genereLe: string;
}

export interface VentesData {
  bassin: BassinId;
  annee: Annee;
  periode: { debut: string; fin: string };
  ventes: Vente[];
}

export interface Filters {
  types: TypeBien[];
  prixMin: number | null;
  prixMax: number | null;
  surfaceMin: number | null;
  surfaceMax: number | null;
  commune: string | null;
}

export const FILTRES_VIDES: Filters = {
  types: ["Maison", "Appartement"],
  prixMin: null,
  prixMax: null,
  surfaceMin: null,
  surfaceMax: null,
  commune: null,
};

export interface CommunesGeoJSON {
  type: "FeatureCollection";
  features: {
    type: "Feature";
    properties: { code: string; nom: string };
    geometry: GeoJSON.Polygon | GeoJSON.MultiPolygon;
  }[];
}
