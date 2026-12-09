import { posesFrance } from "./france";

export type Cote = "gauche" | "droite" | "haut" | "bas";

// Régions qui se touchent (la Corse est reliée par la mer à ses deux voisines du continent).
const frontieres: Record<string, string[]> = {
  "hauts-de-france": ["normandie", "ile-de-france", "grand-est"],
  normandie: ["hauts-de-france", "ile-de-france", "centre-val-de-loire", "pays-de-la-loire", "bretagne"],
  "ile-de-france": ["hauts-de-france", "normandie", "centre-val-de-loire", "bourgogne-franche-comte", "grand-est"],
  "grand-est": ["hauts-de-france", "ile-de-france", "bourgogne-franche-comte"],
  bretagne: ["normandie", "pays-de-la-loire"],
  "pays-de-la-loire": ["bretagne", "normandie", "centre-val-de-loire", "nouvelle-aquitaine"],
  "centre-val-de-loire": ["normandie", "ile-de-france", "bourgogne-franche-comte", "auvergne-rhone-alpes", "nouvelle-aquitaine", "pays-de-la-loire"],
  "bourgogne-franche-comte": ["ile-de-france", "grand-est", "auvergne-rhone-alpes", "centre-val-de-loire"],
  "nouvelle-aquitaine": ["pays-de-la-loire", "centre-val-de-loire", "auvergne-rhone-alpes", "occitanie"],
  "auvergne-rhone-alpes": ["bourgogne-franche-comte", "centre-val-de-loire", "nouvelle-aquitaine", "occitanie", "paca"],
  occitanie: ["nouvelle-aquitaine", "auvergne-rhone-alpes", "paca", "corse"],
  paca: ["auvergne-rhone-alpes", "occitanie", "corse"],
  corse: ["paca", "occitanie"],
};

const directions: Record<Cote, [number, number]> = { gauche: [-1, 0], droite: [1, 0], haut: [0, -1], bas: [0, 1] };
const cotes = Object.keys(directions) as Cote[];
// Au-delà, la voisine n'est plus vraiment dans cette direction : pas de flèche plutôt qu'une flèche qui ment.
const ECART_MAX = 62;

function ecart(de: string, vers: string, cote: Cote) {
  const a = posesFrance[de];
  const b = posesFrance[vers];
  if (!a || !b) return Infinity;
  const [dx, dy] = [b.x - a.x, b.y - a.y];
  const [ux, uy] = directions[cote];
  const cos = (dx * ux + dy * uy) / Math.hypot(dx, dy);
  return (Math.acos(Math.max(-1, Math.min(1, cos))) * 180) / Math.PI;
}

// Une flèche par côté au plus, chacune vers une voisine qui se trouve vraiment de ce côté sur la carte de France.
// On essaie toutes les répartitions (quatre côtés, six voisines au plus) : le plus de flèches, puis les mieux alignées.
export function voisinesParCote(slug: string, disponibles: string[]): Partial<Record<Cote, string>> {
  const voisines = (frontieres[slug] ?? []).filter((v) => disponibles.includes(v));
  let meilleur: { choix: (string | null)[]; nombre: number; somme: number } = { choix: [], nombre: 0, somme: 0 };
  const essayer = (i: number, choix: (string | null)[], nombre: number, somme: number) => {
    if (i === cotes.length) {
      if (nombre > meilleur.nombre || (nombre === meilleur.nombre && somme < meilleur.somme)) meilleur = { choix: [...choix], nombre, somme };
      return;
    }
    essayer(i + 1, [...choix, null], nombre, somme);
    for (const v of voisines) {
      if (choix.includes(v)) continue;
      const e = ecart(slug, v, cotes[i]);
      if (e <= ECART_MAX) essayer(i + 1, [...choix, v], nombre + 1, somme + e);
    }
  };
  essayer(0, [], 0, 0);
  const resultat: Partial<Record<Cote, string>> = {};
  meilleur.choix.forEach((v, i) => v && (resultat[cotes[i]] = v));
  return resultat;
}
