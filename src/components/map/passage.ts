// Passage entre la carte de France et une région : la page qu'on quitte laisse la vue exacte où elle s'arrête
// (dans le repère de la carte de France), la page suivante démarre sur cette même image au lieu d'un écran vide.
type Vue = { x: number; y: number; z: number };
export type Passage = { vers: "region" | "france"; slug: string; vue: Vue; src: string; t: number };

let courant: Passage | null = null;

export function poserPassage(p: Omit<Passage, "t">) {
  courant = { ...p, t: performance.now() };
}

export function lirePassage(vers: Passage["vers"], slug?: string) {
  if (typeof window === "undefined" || !courant) return null;
  const p = courant;
  if (p.vers !== vers || (slug && p.slug !== slug) || performance.now() - p.t > 10_000) return null;
  return p;
}

export function finirPassage() {
  courant = null;
}
