import type { CarteRegion, Epingle, RegionContenu } from "./types";

const occitanie = "/figma/map/occitanie";

function carte4k(slug: string, region: CarteRegion["region"], fond: string): CarteRegion {
  const dossier = `/figma/map/${slug}`;
  return {
    src: `${dossier}/carte-4k.webp`,
    apercu: `${dossier}/carte-1920.webp`,
    mini: `${dossier}/carte-mini.webp`,
    image: { x: 0, y: 0, w: 3840, h: 2160 },
    region,
    fond,
    ajustement: "contenir",
    zoom: { max: 1.25, plancher: 3 },
  };
}

const cartes4k: Record<string, { carte: CarteRegion; epingles: Record<string, { x: number; y: number }> }> = {
  occitanie: {
    carte: {
      src: `${occitanie}/carte-4k.webp`,
      apercu: `${occitanie}/carte-1920.webp`,
      mini: `${occitanie}/carte-mini.webp`,
      image: { x: 0, y: 0, w: 3840, h: 2160 },
      region: { x: 702, y: 56, w: 2518, h: 1834 },
      fond: "#22312c",
      ajustement: "contenir",
      zoom: { max: 1.25, plancher: 3 },
    },
    epingles: {
      "habitat-milieux-montagneux": { x: 1770, y: 1470 },
      "habitat-milieux-forestiers": { x: 2480, y: 470 },
      "association-endemic-amis": { x: 1530, y: 1060 },
      "association-cepec": { x: 2410, y: 905 },
    },
  },
  paca: {
    carte: carte4k("paca", { x: 702, y: 174, w: 2434, h: 1872 }, "#25332d"),
    epingles: {
      "habitat-milieux-forestiers": { x: 2260, y: 1640 },
      "association-refuge-des-pattes-abandonnees": { x: 1400, y: 1240 },
    },
  },
  "hauts-de-france": {
    carte: carte4k("hauts-de-france", { x: 1152, y: 172, w: 1536, h: 1814 }, "#25332d"),
    epingles: {
      "association-safe-lille": { x: 2080, y: 520 },
      "association-takoda": { x: 2330, y: 1480 },
      "habitat-milieux-ouverts-semi-ouverts": { x: 1640, y: 760 },
    },
  },
};

// Régions sans contenu : une carte illustrée en 4K, au même format que l'Occitanie, sans épingles.
const cartesBientot: Record<string, { fond: string; region: CarteRegion["region"] }> = {
  bretagne: { fond: "#26332e", region: { x: 644, y: 278, w: 2548, h: 1598 } },
  "nouvelle-aquitaine": { fond: "#26342e", region: { x: 1240, y: 168, w: 1358, h: 1826 } },
  normandie: { fond: "#26342e", region: { x: 752, y: 174, w: 2332, h: 1816 } },
  "pays-de-la-loire": { fond: "#25332d", region: { x: 1002, y: 172, w: 1832, h: 1814 } },
  "ile-de-france": { fond: "#26342e", region: { x: 798, y: 180, w: 2244, h: 1806 } },
  "grand-est": { fond: "#25322d", region: { x: 838, y: 170, w: 2160, h: 1814 } },
  "bourgogne-franche-comte": { fond: "#25332d", region: { x: 750, y: 174, w: 2344, h: 1806 } },
  "centre-val-de-loire": { fond: "#25332e", region: { x: 1190, y: 176, w: 1460, h: 1810 } },
  "auvergne-rhone-alpes": { fond: "#26332e", region: { x: 660, y: 180, w: 2528, h: 1800 } },
  corse: { fond: "#26342f", region: { x: 1448, y: 172, w: 900, h: 1820 } },
};

function carteBientot(slug: string): CarteRegion | undefined {
  const c = cartesBientot[slug];
  if (!c) return undefined;
  return carte4k(slug, c.region, c.fond);
}

// Une région vide, survolable comme les autres : sa carte, aucun animal, aucune épingle.
export function regionBientot(slug: string, nom: string): RegionContenu | null {
  const carte = carteBientot(slug);
  if (!carte) return null;
  return {
    slug,
    nom,
    paysage: { src: carte.apercu, width: 1920, height: 1080, boite: { x: 0, y: 0, w: 1920, h: 1080 } },
    carte,
    zones: [],
    epingles: [],
    animaux: [],
    habitats: [],
    associations: [],
    bientot: true,
  };
}

const sols: Record<Epingle["type"], { demi: number; sol: number }> = {
  association: { demi: 44.5, sol: 133.5 },
  habitat: { demi: 44.5, sol: 131.5 },
};

export function avecCarte(contenu: RegionContenu): RegionContenu {
  const donnees = cartes4k[contenu.slug];
  if (donnees) {
    return {
      ...contenu,
      carte: donnees.carte,
      zones: [],
      epingles: contenu.epingles.flatMap((e) => {
        const p = donnees.epingles[`${e.type}-${e.cible}`];
        return p ? [{ ...e, ...p }] : [];
      }),
    };
  }
  const { paysage } = contenu;
  if (paysage.recadrage) return contenu;
  return {
    ...contenu,
    carte: {
      src: paysage.src,
      apercu: paysage.src,
      mini: paysage.src,
      image: paysage.boite,
      region: { x: 0, y: 0, w: 1920, h: 1000 },
      fond: "#0f2823",
      ajustement: "couvrir",
      zoom: { max: 1.3, plancher: 1.4 },
      voile: true,
    },
    epingles: contenu.epingles.map((e) => ({ ...e, x: e.x + sols[e.type].demi, y: e.y + sols[e.type].sol })),
  };
}
