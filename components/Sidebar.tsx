"use client";

import type { Filters, TypeBien } from "@/lib/types";
import type { Stats } from "@/lib/stats";
import { formatPrix } from "./SalePopup";

interface SidebarProps {
  filters: Filters;
  onFiltersChange: (filters: Filters) => void;
  communes: string[];
  stats: Stats;
  periode: { debut: string; fin: string } | null;
}

const TYPES: TypeBien[] = ["Maison", "Appartement"];

export default function Sidebar({
  filters,
  onFiltersChange,
  communes,
  stats,
  periode,
}: SidebarProps) {
  function toggleType(type: TypeBien) {
    const types = filters.types.includes(type)
      ? filters.types.filter((t) => t !== type)
      : [...filters.types, type];
    onFiltersChange({ ...filters, types: types.length > 0 ? types : TYPES });
  }

  function numberOrNull(value: string): number | null {
    if (value === "") return null;
    const n = Number(value);
    return isNaN(n) ? null : n;
  }

  return (
    <div className="flex h-full flex-col gap-5 overflow-y-auto p-4 text-sm">
      {periode && (
        <p className="text-xs text-zinc-500">
          Ventes du {new Date(periode.debut).toLocaleDateString("fr-FR")} au{" "}
          {new Date(periode.fin).toLocaleDateString("fr-FR")}
        </p>
      )}

      <section className="rounded-lg bg-zinc-50 p-3 dark:bg-zinc-800/50">
        <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-zinc-500">
          Statistiques
        </h2>
        <dl className="grid grid-cols-2 gap-y-2 gap-x-2">
          <dt className="text-zinc-500">Ventes</dt>
          <dd className="text-right font-medium">{stats.nombreVentes}</dd>
          <dt className="text-zinc-500">Prix moyen</dt>
          <dd className="text-right font-medium">{formatPrix(stats.prixMoyen)}</dd>
          <dt className="text-zinc-500">Prix médian</dt>
          <dd className="text-right font-medium">{formatPrix(stats.prixMedian)}</dd>
          <dt className="text-zinc-500">Prix / m²</dt>
          <dd className="text-right font-medium">
            {stats.prixM2Moyen ? `${Math.round(stats.prixM2Moyen).toLocaleString("fr-FR")} €` : "—"}
          </dd>
          <dt className="text-zinc-500">Évolution</dt>
          <dd
            className={`text-right font-medium ${
              stats.evolutionPct == null
                ? ""
                : stats.evolutionPct >= 0
                ? "text-green-600"
                : "text-red-600"
            }`}
          >
            {stats.evolutionPct == null
              ? "—"
              : `${stats.evolutionPct >= 0 ? "+" : ""}${stats.evolutionPct.toFixed(1)} %`}
          </dd>
        </dl>
      </section>

      <section>
        <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-zinc-500">
          Type de bien
        </h2>
        <div className="flex gap-3">
          {TYPES.map((type) => (
            <label key={type} className="flex items-center gap-1.5">
              <input
                type="checkbox"
                checked={filters.types.includes(type)}
                onChange={() => toggleType(type)}
              />
              {type}
            </label>
          ))}
        </div>
      </section>

      <section>
        <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-zinc-500">
          Prix (€)
        </h2>
        <div className="flex items-center gap-2">
          <input
            type="number"
            placeholder="Min"
            value={filters.prixMin ?? ""}
            onChange={(e) =>
              onFiltersChange({ ...filters, prixMin: numberOrNull(e.target.value) })
            }
            className="w-full rounded-md border border-zinc-300 px-2 py-1.5 dark:border-zinc-700 dark:bg-zinc-900"
          />
          <span className="text-zinc-400">–</span>
          <input
            type="number"
            placeholder="Max"
            value={filters.prixMax ?? ""}
            onChange={(e) =>
              onFiltersChange({ ...filters, prixMax: numberOrNull(e.target.value) })
            }
            className="w-full rounded-md border border-zinc-300 px-2 py-1.5 dark:border-zinc-700 dark:bg-zinc-900"
          />
        </div>
      </section>

      <section>
        <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-zinc-500">
          Surface (m²)
        </h2>
        <div className="flex items-center gap-2">
          <input
            type="number"
            placeholder="Min"
            value={filters.surfaceMin ?? ""}
            onChange={(e) =>
              onFiltersChange({ ...filters, surfaceMin: numberOrNull(e.target.value) })
            }
            className="w-full rounded-md border border-zinc-300 px-2 py-1.5 dark:border-zinc-700 dark:bg-zinc-900"
          />
          <span className="text-zinc-400">–</span>
          <input
            type="number"
            placeholder="Max"
            value={filters.surfaceMax ?? ""}
            onChange={(e) =>
              onFiltersChange({ ...filters, surfaceMax: numberOrNull(e.target.value) })
            }
            className="w-full rounded-md border border-zinc-300 px-2 py-1.5 dark:border-zinc-700 dark:bg-zinc-900"
          />
        </div>
      </section>

      <section>
        <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-zinc-500">
          Commune
        </h2>
        <select
          value={filters.commune ?? ""}
          onChange={(e) =>
            onFiltersChange({ ...filters, commune: e.target.value || null })
          }
          className="w-full rounded-md border border-zinc-300 px-2 py-1.5 dark:border-zinc-700 dark:bg-zinc-900"
        >
          <option value="">Toutes les communes</option>
          {communes.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </section>
    </div>
  );
}
