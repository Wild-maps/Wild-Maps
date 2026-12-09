import type { CarteRegion, Epingle, RegionContenu } from "./types";

const occitanie = "/figma/map/occitanie";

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
};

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
