import type { Vente } from "./types";

export interface Stats {
  nombreVentes: number;
  prixMoyen: number | null;
  prixMedian: number | null;
  prixM2Moyen: number | null;
  evolutionPct: number | null;
}

function moyenne(valeurs: number[]): number | null {
  if (valeurs.length === 0) return null;
  return valeurs.reduce((a, b) => a + b, 0) / valeurs.length;
}

function mediane(valeurs: number[]): number | null {
  if (valeurs.length === 0) return null;
  const triees = [...valeurs].sort((a, b) => a - b);
  const milieu = Math.floor(triees.length / 2);
  return triees.length % 2 === 0
    ? (triees[milieu - 1] + triees[milieu]) / 2
    : triees[milieu];
}

export function computeStats(ventes: Vente[]): Stats {
  const prix = ventes.map((v) => v.prix).filter((p): p is number => p != null && p > 0);
  const prixM2 = ventes
    .filter((v) => v.prix != null && v.surface != null && v.surface > 0)
    .map((v) => (v.prix as number) / (v.surface as number));

  const datesTriees = [...ventes]
    .filter((v) => v.prix != null && v.prix > 0)
    .sort((a, b) => a.date.localeCompare(b.date));

  let evolutionPct: number | null = null;
  if (datesTriees.length >= 10) {
    const milieu = Math.floor(datesTriees.length / 2);
    const premiereMoitie = moyenne(
      datesTriees.slice(0, milieu).map((v) => v.prix as number)
    );
    const secondeMoitie = moyenne(
      datesTriees.slice(milieu).map((v) => v.prix as number)
    );
    if (premiereMoitie && secondeMoitie) {
      evolutionPct = ((secondeMoitie - premiereMoitie) / premiereMoitie) * 100;
    }
  }

  return {
    nombreVentes: ventes.length,
    prixMoyen: moyenne(prix),
    prixMedian: mediane(prix),
    prixM2Moyen: moyenne(prixM2),
    evolutionPct,
  };
}
