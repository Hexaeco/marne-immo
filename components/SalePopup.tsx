import type { Vente } from "@/lib/types";

export function formatPrix(prix: number | null): string {
  if (prix == null) return "—";
  return new Intl.NumberFormat("fr-FR", {
    style: "currency",
    currency: "EUR",
    maximumFractionDigits: 0,
  }).format(prix);
}

export function formatDate(date: string): string {
  return new Date(date).toLocaleDateString("fr-FR", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

export function renderSalePopupHtml(vente: Vente): string {
  const prixM2 =
    vente.prix != null && vente.surface
      ? Math.round(vente.prix / vente.surface)
      : null;

  return `
    <div style="font-family: system-ui, sans-serif; font-size: 13px; line-height: 1.5; min-width: 190px;">
      <div style="font-weight: 600; font-size: 15px; margin-bottom: 4px;">
        ${formatPrix(vente.prix)}
      </div>
      <div>${vente.type_bien}${vente.surface ? ` · ${vente.surface} m²` : ""}${
        vente.pieces ? ` · ${vente.pieces} pièce${vente.pieces > 1 ? "s" : ""}` : ""
      }</div>
      ${vente.surface_terrain ? `<div style="color: #666;">Terrain : ${vente.surface_terrain.toLocaleString("fr-FR")} m²</div>` : ""}
      ${prixM2 ? `<div style="color: #666;">${prixM2.toLocaleString("fr-FR")} €/m²</div>` : ""}
      <div style="margin-top: 6px;">${vente.adresse || ""}</div>
      <div style="color: #666;">${vente.commune}</div>
      <div style="margin-top: 4px; color: #666;">Vendu le ${formatDate(vente.date)}</div>
    </div>
  `;
}
