"use client";

import Image from "next/image";
import { useSearchParams } from "next/navigation";

const raisons = [
  {
    chemin: "/carte",
    titre: "La carte vous attend !",
    texte: "Elle est réservée aux explorateurs connectés. Connectez-vous ou créez un compte gratuit : vous arriverez directement sur la carte.",
  },
  {
    chemin: "/profil",
    titre: "Votre profil vous attend",
    texte: "Connectez-vous pour retrouver votre compte.",
  },
];

export function RaisonConnexion() {
  const demande = useSearchParams().get("redirect") ?? "";
  const raison = raisons.find((r) => demande === r.chemin || demande.startsWith(`${r.chemin}/`));
  if (!raison) return null;

  return (
    <div role="status" className="mt-[clamp(10px,0.833vw,16px)] flex items-start gap-[clamp(12px,0.833vw,16px)] rounded-[16px] border-2 border-ciel/70 bg-foret-950 px-[clamp(14px,1.042vw,20px)] py-[clamp(12px,0.833vw,16px)]">
      <span aria-hidden className="mt-0.5 grid size-[clamp(38px,2.292vw,44px)] shrink-0 place-items-center rounded-full bg-foret-700">
        <Image src="/figma/map/icone-patte.svg" alt="" width={34} height={33} className="h-[58%] w-auto" />
      </span>
      <div>
        <p className="font-display text-[clamp(22px,1.354vw,26px)] leading-none tracking-[0.02em] text-sable">{raison.titre}</p>
        <p className="mt-1.5 text-[clamp(14px,0.833vw,16px)] leading-snug text-creme">{raison.texte}</p>
      </div>
    </div>
  );
}
