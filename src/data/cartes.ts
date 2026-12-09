import type { CarteRegion, RegionContenu } from "./types";

type CarteEtEpingles = { carte: CarteRegion; epingles: Record<string, { x: number; y: number }> };

const dossier = "/figma/map/occitanie";

const cartes: Record<string, CarteEtEpingles> = {
  occitanie: {
    carte: {
      src: `${dossier}/carte-4k.webp`,
      apercu: `${dossier}/carte-1920.webp`,
      mini: `${dossier}/carte-mini.webp`,
      largeur: 3840,
      hauteur: 2160,
      region: { x: 702, y: 56, w: 2518, h: 1834 },
      fond: "#22312c",
    },
    epingles: {
      "habitat-milieux-montagneux": { x: 1770, y: 1470 },
      "habitat-milieux-forestiers": { x: 2480, y: 470 },
      "association-endemic-amis": { x: 1530, y: 1060 },
      "association-cepec": { x: 2410, y: 905 },
    },
  },
};

export function avecCarte(contenu: RegionContenu): RegionContenu {
  const donnees = cartes[contenu.slug];
  if (!donnees) return contenu;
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
