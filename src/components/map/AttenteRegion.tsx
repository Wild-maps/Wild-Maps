"use client";

import { useState } from "react";
import { lirePassage } from "./passage";
import { PlanFrance } from "./Voyage";

// Pendant que la page région arrive, on garde l'image où la carte de France s'est arrêtée plutôt qu'un écran vide.
export function AttenteRegion() {
  const [passage] = useState(() => lirePassage("region"));
  return (
    <div className="relative h-dvh overflow-clip bg-foret-950">{passage && <PlanFrance src={passage.src} vue={passage.vue} slug={passage.slug} />}</div>
  );
}
