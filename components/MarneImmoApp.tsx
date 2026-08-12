"use client";

import { useEffect, useMemo, useState } from "react";
import BassinSelector from "./BassinSelector";
import AnneeSelector from "./AnneeSelector";
import Sidebar from "./Sidebar";
import SearchBar from "./SearchBar";
import Map from "./Map";
import { filterVentes, communesDisponibles } from "@/lib/dvf";
import { computeStats } from "@/lib/stats";
import {
  FILTRES_VIDES,
  type Annee,
  type BassinId,
  type CommunesGeoJSON,
  type Filters,
  type Meta,
  type VentesData,
} from "@/lib/types";
import type { AdresseSuggestion } from "@/lib/geocode";

export default function MarneImmoApp() {
  const [bassinId, setBassinId] = useState<BassinId>("reims");
  const [annee, setAnnee] = useState<Annee | null>(null);
  const [meta, setMeta] = useState<Meta | null>(null);
  const [filters, setFilters] = useState<Filters>(FILTRES_VIDES);
  const [ventesData, setVentesData] = useState<VentesData | null>(null);
  const [communesGeoJSON, setCommunesGeoJSON] = useState<CommunesGeoJSON | null>(null);
  const [bassinParCommune, setBassinParCommune] = useState<Record<string, BassinId> | null>(null);
  const [flyTo, setFlyTo] = useState<{ lat: number; lon: number } | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/data/bassin-par-commune.json")
      .then((r) => r.json())
      .then(setBassinParCommune);

    fetch("/data/meta.json")
      .then((r) => r.json())
      .then((m: Meta) => {
        setMeta(m);
        setAnnee(m.anneeN1);
      });
  }, []);

  useEffect(() => {
    if (annee == null) return;
    setLoading(true);
    setFilters((f) => ({ ...f, commune: null }));

    Promise.all([
      fetch(`/data/ventes-${bassinId}-${annee}.json`).then((r) => r.json()),
      fetch(`/data/communes-${bassinId}.geojson`).then((r) => r.json()),
    ]).then(([ventes, communes]) => {
      setVentesData(ventes);
      setCommunesGeoJSON(communes);
      setLoading(false);
    });
  }, [bassinId, annee]);

  const anneeOptions = useMemo(
    () =>
      meta
        ? [
            { id: meta.anneeN1, label: `${meta.anneeN1} (N-1)` },
            { id: meta.anneeN2, label: `${meta.anneeN2} (N-2)` },
          ]
        : [],
    [meta]
  );

  const ventesFiltrees = useMemo(
    () => (ventesData ? filterVentes(ventesData.ventes, filters) : []),
    [ventesData, filters]
  );
  const communes = useMemo(
    () => (ventesData ? communesDisponibles(ventesData.ventes) : []),
    [ventesData]
  );
  const stats = useMemo(() => computeStats(ventesFiltrees), [ventesFiltrees]);

  function handleAdresseSelect(suggestion: AdresseSuggestion) {
    const bassinCible = bassinParCommune?.[suggestion.codeCommune];
    if (bassinCible && bassinCible !== bassinId) {
      setBassinId(bassinCible);
    }
    setFlyTo({ lat: suggestion.lat, lon: suggestion.lon });
  }

  return (
    <div className="flex h-full flex-col">
      <header className="border-b border-zinc-200 px-4 py-3 dark:border-zinc-800">
        <h1 className="text-lg font-semibold">Marne Immo</h1>
        <p className="text-xs text-zinc-500">
          Ventes immobilières de la Marne — données DVF (data.gouv.fr)
        </p>
      </header>

      <div className="flex flex-1 overflow-hidden">
        <aside className="flex w-[340px] shrink-0 flex-col border-r border-zinc-200 dark:border-zinc-800">
          <div className="space-y-3 border-b border-zinc-200 p-4 dark:border-zinc-800">
            <BassinSelector value={bassinId} onChange={setBassinId} />
            {annee != null && anneeOptions.length > 0 && (
              <AnneeSelector value={annee} options={anneeOptions} onChange={setAnnee} />
            )}
            <SearchBar onSelect={handleAdresseSelect} />
          </div>
          {loading || !ventesData ? (
            <div className="p-4 text-sm text-zinc-500">Chargement des données...</div>
          ) : (
            <Sidebar
              filters={filters}
              onFiltersChange={setFilters}
              communes={communes}
              stats={stats}
              periode={ventesData.periode}
            />
          )}
        </aside>

        <main className="flex-1">
          <Map
            bassinId={bassinId}
            ventes={ventesFiltrees}
            communesGeoJSON={communesGeoJSON}
            flyTo={flyTo}
          />
        </main>
      </div>
    </div>
  );
}
