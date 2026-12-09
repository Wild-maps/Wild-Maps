import type { CarteRegion } from "./types";

// Carte de France HD : les 13 cartes régionales posées dans leurs tracés (scripts/carte-france.mjs).
// Repère de la carte de France : 1920 × 1000 unités, comme les tracés de regions.ts.
const dossier = "/figma/map/france";

export const carteFrance: CarteRegion = {
  src: `${dossier}/france-8k.webp`,
  apercu: `${dossier}/france-1920.webp`,
  mini: `${dossier}/france-mini.webp`,
  image: { x: -19, y: -5, w: 1941, h: 1092 },
  region: { x: 0, y: 0, w: 1920, h: 1000 },
  fond: "#0f2823",
  ajustement: "couvrir",
  zoom: { max: 4, plancher: 5 },
};

// Version 4K pour les téléphones et tablettes : l'image 8K décodée pèse environ 135 Mo en mémoire.
export const franceLegere = `${dossier}/france-4k.webp`;

export function carteFranceAdaptee(): CarteRegion {
  return matchMedia("(pointer: coarse)").matches ? { ...carteFrance, src: franceLegere } : carteFrance;
}

// Où tombe chaque carte régionale 4K sur la carte de France :
// le point (px, py) de la carte régionale est en (x + (px - rx) * echelle, y + (py - ry) * echelle).
export const posesFrance: Record<string, { x: number; y: number; rx: number; ry: number; echelle: number }> = {
  occitanie: { x: 937.75, y: 821.13, rx: 1962, ry: 974, echelle: 0.16269 },
  "nouvelle-aquitaine": { x: 789.13, y: 676.13, rx: 1920, ry: 1082, echelle: 0.26002 },
  normandie: { x: 777, y: 226.5, rx: 1919.5, ry: 1081.5, echelle: 0.11211 },
  "pays-de-la-loire": { x: 713.75, y: 415.38, rx: 1919.5, ry: 1080, echelle: 0.13757 },
  "hauts-de-france": { x: 980.13, y: 137.38, rx: 1920.5, ry: 1079.5, echelle: 0.13427 },
  "ile-de-france": { x: 958, y: 279.88, rx: 1920, ry: 1083.5, echelle: 0.06604 },
  "grand-est": { x: 1198, y: 261.13, rx: 1918.5, ry: 1077.5, echelle: 0.16463 },
  "bourgogne-franche-comte": { x: 1141.88, y: 425.75, rx: 1922, ry: 1077, echelle: 0.13317 },
  "centre-val-de-loire": { x: 891.88, y: 389.38, rx: 1919.5, ry: 1081.5, echelle: 0.15164 },
  "auvergne-rhone-alpes": { x: 1123.38, y: 621.25, rx: 1923.5, ry: 1080.5, echelle: 0.1566 },
  paca: { x: 1229, y: 762.75, rx: 1919, ry: 1110, echelle: 0.11819 },
  corse: { x: 1485, y: 951.63, rx: 1898, ry: 1083, echelle: 0.09587 },
  bretagne: { x: 569.38, y: 328.13, rx: 1919, ry: 1077, echelle: 0.10622 },
};
