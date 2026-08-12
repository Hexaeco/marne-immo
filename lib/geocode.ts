export interface AdresseSuggestion {
  label: string;
  lat: number;
  lon: number;
  codeCommune: string;
}

export async function rechercherAdresse(
  query: string,
  signal?: AbortSignal
): Promise<AdresseSuggestion[]> {
  if (query.trim().length < 3) return [];

  const url = new URL("https://api-adresse.data.gouv.fr/search/");
  url.searchParams.set("q", query);
  url.searchParams.set("limit", "5");
  url.searchParams.set("citycode", "");

  const res = await fetch(url.toString(), { signal });
  if (!res.ok) return [];

  const data = await res.json();
  return (data.features ?? []).map(
    (f: {
      properties: { label: string; citycode: string };
      geometry: { coordinates: [number, number] };
    }) => ({
      label: f.properties.label,
      lon: f.geometry.coordinates[0],
      lat: f.geometry.coordinates[1],
      codeCommune: f.properties.citycode,
    })
  );
}
