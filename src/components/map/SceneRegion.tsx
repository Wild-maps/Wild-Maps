"use client";

import Image from "next/image";
import type { CSSProperties, RefObject } from "react";
import { rang } from "@/components/ui/rang";
import type { Epingle, RegionContenu, ZoneTracee } from "@/data/types";
import { Cadre } from "./Cadre";
import { Camera, pieceCamera, type Glisse } from "./Camera";
import type { MoteurCamera } from "./moteurCamera";
import { placerDansCadre } from "./geometrie";
import { ImageRecadree } from "./ImageRecadree";

const epingles = {
  association: { src: "/figma/map/epingle-association-corps.svg", w: 89, h: 142, sol: 133.5, svg: { w: 99.5, h: 150, gauche: 4 } },
  habitat: { src: "/figma/map/epingle-habitat-corps.svg", w: 89, h: 140, sol: 131.5, svg: { w: 99.5, h: 148, gauche: 4 } },
};

const poussiere = Array.from(
  { length: 6 },
  (_, j) => ({ "--dx": `${(j % 2 ? 1 : -1) * (40 + ((j * 37) % 50))}%`, "--dy": `${30 + ((j * 53) % 70)}%` }) as CSSProperties,
);

function rangsDeChute(liste: Epingle[], centre: { x: number; y: number }) {
  const rangs: number[] = [];
  liste
    .map((e, i) => ({ i, d: Math.hypot(e.x - centre.x, e.y - centre.y) }))
    .sort((a, b) => a.d - b.d)
    .forEach(({ i }, k) => (rangs[i] = k));
  return rangs;
}

function nomEpingle(e: Epingle, contenu: RegionContenu) {
  if (e.type === "habitat") {
    const h = contenu.habitats.find((x) => x.slug === e.cible);
    return `Habitat : ${h ? `${h.titre.replace("\n", " ")} (${h.sousTitre})` : e.cible}`;
  }
  return `Association : ${contenu.associations.find((x) => x.slug === e.cible)?.nom ?? e.cible}`;
}

function libelleEpingle(e: Epingle, contenu: RegionContenu) {
  if (e.type === "habitat") {
    const h = contenu.habitats.find((x) => x.slug === e.cible);
    return { nom: h?.titre.replace("\n", " ") ?? e.cible, sous: h?.sousTitre ?? "Habitat" };
  }
  return { nom: contenu.associations.find((x) => x.slug === e.cible)?.nom ?? e.cible, sous: "Association" };
}

const BORD = 4;

function imageZone(z: ZoneTracee, i: number) {
  const { w, h } = z.boite;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-BORD} ${-BORD} ${w + 2 * BORD} ${h + 2 * BORD}" preserveAspectRatio="none"><style>path{fill:#ead5b3;stroke:#ead5b3;stroke-width:4;fill-opacity:${z.remplissage ?? 0.45};stroke-dasharray:1}@media (prefers-reduced-motion:no-preference){path{animation:d 1000ms cubic-bezier(0.77,0,0.175,1) ${300 + i * 140}ms backwards,r 600ms cubic-bezier(0.23,1,0.32,1) ${950 + i * 140}ms backwards}}@keyframes d{from{stroke-dashoffset:1}}@keyframes r{from{fill-opacity:0}}</style><path pathLength="1" d="${z.d}"/></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

type SceneRegionProps = {
  contenu: RegionContenu;
  actif: boolean;
  assombri: boolean;
  onEpingle: (type: Epingle["type"], slug: string) => void;
  glisse?: Glisse;
  choisi?: string | null;
  moteurRef?: RefObject<MoteurCamera | null>;
};

export function SceneRegion({ contenu, actif, assombri, onEpingle, glisse, choisi = null, moteurRef }: SceneRegionProps) {
  const carte = contenu.carte;
  const rangs = rangsDeChute(
    contenu.epingles,
    carte ? { x: carte.region.x + carte.region.w / 2, y: carte.region.y + carte.region.h / 2 } : { x: 960 - 44.5, y: 500 - 132 },
  );
  const decorVisible = !assombri;

  const boutons = contenu.epingles.map((e, i) => {
    const modele = epingles[e.type];
    const sol = (modele.sol / modele.h) * 100;
    const position: CSSProperties = carte
      ? ({ "--x": e.x, "--y": e.y, "--sol": modele.sol / modele.w, aspectRatio: `${modele.w} / ${modele.h}` } as CSSProperties)
      : placerDansCadre({ x: e.x, y: e.y, w: modele.w, h: modele.h });
    return (
      <button
        key={`${e.type}-${e.cible}-${e.x}`}
        type="button"
        data-cle={`${e.type}-${e.cible}`}
        aria-label={nomEpingle(e, contenu)}
        onClick={carte ? undefined : () => onEpingle(e.type, e.cible)}
        className={`group absolute cursor-pointer rounded-full focus-visible:outline-3 focus-visible:outline-offset-4 focus-visible:outline-ciel ${carte ? "epingle-carte transition-opacity duration-300 motion-reduce:transition-none" : ""} ${
          carte && assombri && choisi !== `${e.type}-${e.cible}` ? "invisible opacity-0" : ""
        }`}
        style={{ ...position, ...rang(rangs[i]) }}
      >
        <span
          aria-hidden
          className="epingle-sol absolute left-[10%] h-[14%] w-[80%] rounded-[50%] border-2 border-creme/80 opacity-0"
          style={{ top: `${sol - 7}%` }}
        />
        <span
          aria-hidden
          className="epingle-ombre absolute left-[25.85%] h-[12%] w-[48.3%] rounded-[50%] bg-ecorce shadow-[0_2px_4px_rgba(0,0,0,0.25)] transition-[scale] duration-200 ease-sortie group-hover:scale-90 motion-reduce:transition-none"
          style={{ top: `${sol - 6}%` }}
        />
        {poussiere.map((p, j) => (
          <span
            key={j}
            aria-hidden
            className="epingle-poussiere absolute left-1/2 -ml-[2.5%] aspect-square w-[5%] rounded-full bg-sable opacity-0"
            style={{ ...p, top: `${sol - 3}%` }}
          />
        ))}
        <span
          className="epingle-corps absolute top-0"
          style={{
            left: `${(-modele.svg.gauche / modele.w) * 100}%`,
            width: `${(modele.svg.w / modele.w) * 100}%`,
            height: `${(modele.svg.h / modele.h) * 100}%`,
            transformOrigin: `50% ${(132.4 / modele.svg.h) * 100}%`,
          }}
        >
          <Image
            src={modele.src}
            alt=""
            width={Math.round(modele.svg.w)}
            height={Math.round(modele.svg.h)}
            className="size-full max-w-none origin-bottom transition-transform duration-200 ease-sortie group-hover:-translate-y-[4%] group-hover:scale-105 group-active:scale-95 motion-reduce:transition-none"
          />
        </span>
        {carte && (
          <span aria-hidden className="epingle-etiquette">
            {libelleEpingle(e, contenu).nom}
            <small>{libelleEpingle(e, contenu).sous}</small>
          </span>
        )}
      </button>
    );
  });

  return (
    <>
      {carte ? (
        <Camera
          carte={carte}
          actif={actif}
          assombri={assombri}
          glisse={glisse}
          vol={!glisse}
          moteurRef={moteurRef}
          choisi={choisi}
          onPoint={(cle) => {
            const e = contenu.epingles.find((x) => `${x.type}-${x.cible}` === cle);
            if (e) onEpingle(e.type, e.cible);
          }}
          points={contenu.epingles.map((e) => ({ cle: `${e.type}-${e.cible}`, x: e.x, y: e.y }))}
          decor={contenu.zones.map((z, i) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              key={z.d.slice(0, 24)}
              src={imageZone(z, i)}
              alt=""
              draggable={false}
              className="camera-piece"
              style={pieceCamera({ x: z.boite.x - BORD, y: z.boite.y - BORD, w: z.boite.w + 2 * BORD, h: z.boite.h + 2 * BORD })}
            />
          ))}
        >
          {boutons}
        </Camera>
      ) : (
        <div
          className={`absolute inset-0 ${glisse?.classe ?? ""}`}
          style={glisse?.style}
          onAnimationEnd={(e) => e.target === e.currentTarget && glisse?.fin()}
        >
          <Cadre>
            <ImageRecadree
              src={contenu.paysage.src}
              recadrage={contenu.paysage.recadrage}
              largeur={contenu.paysage.boite.w}
              priority
              className={`arrivee ${decorVisible ? "" : "blur-[5px]"}`}
              style={placerDansCadre(contenu.paysage.boite)}
            />
            <div aria-hidden className="absolute inset-0 bg-[#151515]/45" />

            <div
              className={`absolute inset-0 transition-opacity duration-300 motion-reduce:transition-none ${decorVisible ? "" : "invisible opacity-0"}`}
            >
              {contenu.zones.map((z, i) => (
                <svg
                  key={z.d.slice(0, 24)}
                  aria-hidden
                  viewBox={`0 0 ${z.boite.w} ${z.boite.h}`}
                  preserveAspectRatio="none"
                  overflow="visible"
                  className="pointer-events-none absolute"
                  style={{ ...placerDansCadre(z.boite), ...rang(i) }}
                >
                  <path d={z.d} pathLength={1} className="zone-tracee fill-sable stroke-sable [stroke-width:4]" style={{ fillOpacity: z.remplissage ?? 0.45 }} />
                </svg>
              ))}
              {boutons}
            </div>
          </Cadre>
        </div>
      )}
    </>
  );
}
