"""
Génère les fichiers de données statiques pour l'app Marne Immo.

Source des ventes : geo-dvf (Etalab/Cerema), DVF déjà géolocalisé, par département.
Source des contours : france-geojson (IGN ADMIN EXPRESS), communes du département 51.
Source du rattachement commune -> EPCI : API découpage administratif (geo.api.gouv.fr).

Deux années civiles complètes sont générées séparément (N-1 et N-2) pour permettre
un sélecteur d'année côté UI, plutôt qu'une fenêtre glissante de 12 mois qui
mélangerait les deux années sur la carte.

Sortie :
  public/data/ventes-{bassin}-{annee}.json   pour bassin x annee (N-1, N-2)
  public/data/communes-{bassin}.geojson
  public/data/bassin-par-commune.json
"""
import csv
import gzip
import io
import json
import urllib.request
from collections import defaultdict
from datetime import date
from pathlib import Path

DEPARTEMENT = "51"
ROOT = Path(__file__).resolve().parent.parent
OUT_DIR = ROOT / "public" / "data"

GEO_DVF_URL = "https://files.data.gouv.fr/geo-dvf/latest/csv/{year}/departements/{dept}.csv.gz"
COMMUNES_GEOJSON_URL = "https://raw.githubusercontent.com/gregoiredavid/france-geojson/master/departements/51-marne/communes-51-marne.geojson"
COMMUNES_EPCI_URL = "https://geo.api.gouv.fr/departements/{dept}/communes?fields=nom,code,codeEpci&format=json"

# Regroupement des 15 EPCI touchant la Marne en 4 bassins (validé avec l'utilisateur).
EPCI_TO_BASSIN = {
    "200067213": "reims",        # CU du Grand Reims
    "200042620": "reims",        # CC de la Région de Suippes
    "200066876": "chalons",      # CA de Châlons-en-Champagne
    "200043438": "chalons",      # CC de la Moivre à la Coole
    "200067379": "chalons",      # CC Côtes de Champagne et Val de Saulx
    "200034718": "chalons",      # CC de Vitry, Champagne et Der
    "200042992": "chalons",      # CC Perthois-Bocage et Der
    "200068666": "chalons",      # CA du Grand Saint-Dizier Der et Vallées
    "200067684": "epernay",      # CA Épernay, Coteaux et Plaine de Champagne
    "245100615": "epernay",      # CC de la Grande Vallée de la Marne
    "200066850": "epernay",      # CC des Paysages de la Champagne
    "245100888": "epernay",      # CC de la Brie Champenoise
    "245100979": "epernay",      # CC du Sud Marnais
    "200042703": "sud-argonne",  # CC de l'Argonne Champenoise
    "200066835": "sud-argonne",  # CC de Sézanne-Sud Ouest Marnais
}
BASSINS = ["reims", "chalons", "epernay", "sud-argonne"]

TYPES_RETENUS = {"Maison", "Appartement"}


def fetch(url: str) -> bytes:
    req = urllib.request.Request(url, headers={"User-Agent": "marne-immo-build/1.0"})
    with urllib.request.urlopen(req) as resp:
        return resp.read()


def fetch_json(url: str):
    return json.loads(fetch(url).decode("utf-8"))


def build_commune_to_bassin() -> dict[str, str]:
    communes = fetch_json(COMMUNES_EPCI_URL.format(dept=DEPARTEMENT))
    mapping = {}
    unmatched = []
    for c in communes:
        epci = c.get("codeEpci")
        bassin = EPCI_TO_BASSIN.get(epci)
        if bassin:
            mapping[c["code"]] = bassin
        else:
            unmatched.append((c["code"], c["nom"], epci))
    if unmatched:
        print(f"⚠️  {len(unmatched)} commune(s) sans bassin (EPCI non mappée), ignorée(s) :")
        for code, nom, epci in unmatched:
            print(f"    {code} {nom} (EPCI {epci})")
    return mapping


def latest_available_year() -> int:
    year = date.today().year
    while year > 2015:
        try:
            urllib.request.urlopen(GEO_DVF_URL.format(year=year, dept=DEPARTEMENT), timeout=15)
            return year
        except Exception:
            year -= 1
    raise RuntimeError("Aucun fichier DVF disponible")


def load_dvf_rows(year: int):
    raw = fetch(GEO_DVF_URL.format(year=year, dept=DEPARTEMENT))
    with gzip.open(io.BytesIO(raw), mode="rt", encoding="utf-8") as f:
        yield from csv.DictReader(f)


def parse_float(value: str):
    if not value:
        return None
    try:
        return float(value.replace(",", "."))
    except ValueError:
        return None


def parse_int(value: str):
    if not value:
        return None
    try:
        return int(float(value))
    except ValueError:
        return None


def build_sale_record(row: dict) -> dict:
    adresse = " ".join(
        part for part in [
            row.get("adresse_numero", ""),
            row.get("adresse_nom_voie", ""),
        ] if part
    ).strip()
    return {
        "id": row["id_mutation"],
        "date": row["date_mutation"],
        "prix": parse_float(row["valeur_fonciere"]),
        "type_bien": row["type_local"],
        "surface": parse_float(row["surface_reelle_bati"]),
        "surface_terrain": parse_float(row["surface_terrain"]),
        "pieces": parse_int(row["nombre_pieces_principales"]),
        "adresse": adresse,
        "commune": row["nom_commune"],
        "code_commune": row["code_commune"],
        "lat": parse_float(row["latitude"]),
        "lon": parse_float(row["longitude"]),
    }


def ventes_par_bassin_pour_annee(year: int, commune_to_bassin: dict[str, str]):
    rows = load_dvf_rows(year)
    ventes_par_bassin: dict[str, list[dict]] = defaultdict(list)
    ignorees_sans_bassin = 0
    total = 0
    for row in rows:
        total += 1
        if row["nature_mutation"] != "Vente":
            continue
        if row["type_local"] not in TYPES_RETENUS:
            continue
        if not row["latitude"] or not row["longitude"]:
            continue
        bassin = commune_to_bassin.get(row["code_commune"])
        if not bassin:
            ignorees_sans_bassin += 1
            continue
        ventes_par_bassin[bassin].append(build_sale_record(row))
    return ventes_par_bassin, total, ignorees_sans_bassin


def main():
    OUT_DIR.mkdir(parents=True, exist_ok=True)

    print("→ Récupération du rattachement commune → EPCI → bassin...")
    commune_to_bassin = build_commune_to_bassin()

    annee_n1 = latest_available_year()
    annee_n2 = annee_n1 - 1
    annees = [annee_n1, annee_n2]
    print(f"→ Années retenues : N-1 = {annee_n1}, N-2 = {annee_n2}")

    print("→ Téléchargement des contours communaux (IGN/INSEE via france-geojson)...")
    communes_geojson = fetch_json(COMMUNES_GEOJSON_URL)
    communes_par_bassin: dict[str, list[dict]] = defaultdict(list)
    for feature in communes_geojson["features"]:
        code = feature["properties"]["code"]
        bassin = commune_to_bassin.get(code)
        if bassin:
            communes_par_bassin[bassin].append(feature)

    for bassin in BASSINS:
        communes_path = OUT_DIR / f"communes-{bassin}.geojson"
        communes_geo = {"type": "FeatureCollection", "features": communes_par_bassin[bassin]}
        communes_path.write_text(
            json.dumps(communes_geo, ensure_ascii=False, separators=(",", ":")),
            encoding="utf-8",
        )

    print(f"\n{'Annee':<8}{'Bassin':<14}{'Ventes':>8}{'ventes.json':>14}")
    for annee in annees:
        print(f"→ Téléchargement des ventes DVF {annee} (département 51)...")
        ventes_par_bassin, total, ignorees = ventes_par_bassin_pour_annee(annee, commune_to_bassin)
        print(f"  {total} mutations brutes, {ignorees} vente(s) ignorée(s) (commune sans bassin)")

        for bassin in BASSINS:
            ventes = ventes_par_bassin[bassin]
            ventes_path = OUT_DIR / f"ventes-{bassin}-{annee}.json"
            ventes_json = json.dumps(
                {
                    "bassin": bassin,
                    "annee": annee,
                    "periode": {"debut": f"{annee}-01-01", "fin": f"{annee}-12-31"},
                    "ventes": ventes,
                },
                ensure_ascii=False,
                separators=(",", ":"),
            )
            ventes_path.write_text(ventes_json, encoding="utf-8")
            print(
                f"{annee:<8}{bassin:<14}{len(ventes):>8}"
                f"{ventes_path.stat().st_size / 1024:>11.0f} Ko"
            )

    # Métadonnées consommées par l'UI : quelles années sont disponibles (N-1, N-2).
    # Regénéré à chaque exécution du script, donc toujours à jour (ex: en 2027 ->
    # {"anneeN1": 2026, "anneeN2": 2025}) sans jamais coder les années en dur côté site.
    meta_path = OUT_DIR / "meta.json"
    meta_path.write_text(
        json.dumps(
            {"anneeN1": annee_n1, "anneeN2": annee_n2, "genereLe": str(date.today())},
            ensure_ascii=False,
        ),
        encoding="utf-8",
    )
    print(f"{meta_path.name} : anneeN1={annee_n1}, anneeN2={annee_n2}")

    # Petite table de correspondance commune -> bassin, utilisée côté client pour
    # basculer automatiquement de bassin quand une recherche d'adresse tombe ailleurs.
    bassin_par_commune_path = OUT_DIR / "bassin-par-commune.json"
    bassin_par_commune_path.write_text(
        json.dumps(commune_to_bassin, ensure_ascii=False, separators=(",", ":")),
        encoding="utf-8",
    )
    print(
        f"\n{bassin_par_commune_path.name} : "
        f"{bassin_par_commune_path.stat().st_size / 1024:.0f} Ko"
    )

    print(f"\n✅ Données générées dans {OUT_DIR}")


if __name__ == "__main__":
    main()
