"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import { posesFrance } from "@/data/france";
import { regionsCarte } from "@/data/regions";
import type { CarteRegion } from "@/data/types";
import { interpolerZoom, zoomArrivee } from "./moteurCamera";

type Point = { x: number; y: number; z: number };
export type Etape = { slug: string; carte?: CarteRegion; points: { x: number; y: number }[] };

const APPARITION = 140;
const DISPARITION = 380;
const ATTENTE_MAX = 700;

// La vue d'arrivée d'une région (celle de la caméra quand elle s'y pose), exprimée dans le repère de la carte de France.
export function vueArrivee(e: Etape, vw: number, vh: number): Point | null {
  const R = e.carte?.region;
  if (!R) return null;
  const haut = Math.min(86, Math.max(60, vw * 0.04479)) + 12;
  const bas = vw < 720 ? 96 : 104;
  const zFit = Math.min(vw / R.w, Math.max(120, vh - haut - bas) / R.h) * 0.94;
  const x = R.x + R.w / 2;
  const y = R.y + R.h / 2 - (haut - bas) / 2 / zFit;
  const zMax = Math.max(zFit * (e.carte?.zoom.plancher ?? 3), Math.min(e.carte?.zoom.max ?? 1, zFit * 5));
  return versFrance(e.slug, { x, y, z: Math.min(zMax, zoomArrivee(zFit, { x, y, vw, vh, haut, bas }, e.points)) });
}

export function versFrance(slug: string, v: Point): Point | null {
  const p = posesFrance[slug];
  if (!p) return null;
  return { x: p.x + (v.x - p.rx) * p.echelle, y: p.y + (v.y - p.ry) * p.echelle, z: v.z / p.echelle };
}

const douceur = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const auPlusTard = (p: Promise<unknown>, ms: number) => Promise.race([p.catch(() => undefined), new Promise((r) => setTimeout(r, ms))]);

type VoyageProps = {
  de: Etape;
  vers: Etape;
  src: string;
  depart: () => Point | null;
  onCouvert: () => void;
  pret: () => Promise<unknown>;
  onFin: () => void;
  // Vue montrée à l'instant (repère de la carte de France) : un retour à la France en plein voyage repart de là.
  vueRef?: RefObject<Point | null>;
};

// Entre deux régions : on recule sur la carte de France, on la traverse, on se pose sur la suivante.
// La région d'arrivée est montée sous le voyage dès le départ ; on ne la dévoile qu'une fois son image décodée.
export function Voyage({ de, vers, src, depart, onCouvert, pret, onFin, vueRef }: VoyageProps) {
  const monde = useRef<HTMLDivElement>(null);
  const voile = useRef<SVGSVGElement>(null);
  const image = useRef<HTMLImageElement>(null);
  const [etat, setEtat] = useState<"prepare" | "entre" | "vole" | "sort">("prepare");
  const cible = regionsCarte.find((r) => r.slug === vers.slug);
  const rappels = useRef({ depart, onCouvert, pret, onFin });
  const vueCourante = useRef(vueRef);
  // Le trajet est figé au montage (le composant est remonté pour chaque voyage) : un re-rendu ne le relance pas.
  const [trajet] = useState({ de, vers });

  useEffect(() => {
    rappels.current = { depart, onCouvert, pret, onFin };
  });

  useEffect(() => {
    const el = monde.current;
    const img = image.current;
    if (!el || !img) return;
    let vivant = true;
    let boucle = 0;
    const minuteries: number[] = [];
    const attendre = (ms: number) => new Promise<void>((r) => minuteries.push(window.setTimeout(r, ms)));
    const vw = innerWidth;
    const vh = innerHeight;
    const vueA = rappels.current.depart();
    const a = (vueA && versFrance(trajet.de.slug, vueA)) ?? vueArrivee(trajet.de, vw, vh);
    const b = vueArrivee(trajet.vers, vw, vh);
    // Le voile et le contour vivent à la taille de l'écran (on déplace leur viewBox) : agrandi avec la carte,
    // le masque SVG ferait des dizaines de milliers de pixels et Safari tomberait à 10 images par seconde.
    const sortie = vueCourante.current;
    const poser = (x: number, y: number, z: number) => {
      if (sortie) sortie.current = { x, y, z };
      el.style.transform = `translate3d(${vw / 2 - x * z}px, ${vh / 2 - y * z}px, 0) scale(${z})`;
      voile.current?.setAttribute("viewBox", `${x - vw / 2 / z} ${y - vh / 2 / z} ${vw / z} ${vh / z}`);
    };

    (async () => {
      if (!a || !b) {
        rappels.current.onCouvert();
        rappels.current.onFin();
        return;
      }
      poser(a.x, a.y, a.z);
      // Pas de flash : la carte de France est décodée avant d'apparaître (préchargée par la page, en général déjà prête).
      await auPlusTard(img.decode(), 450);
      if (!vivant) return;
      setEtat("entre");
      await attendre(APPARITION);
      if (!vivant) return;
      rappels.current.onCouvert();
      setEtat("vole");
      const interp = interpolerZoom([a.x, a.y, vw / a.z], [b.x, b.y, vw / b.z]);
      const duree = Math.min(1900, Math.max(1000, interp.duree * 0.8));
      await new Promise<void>((fini) => {
        const debut = performance.now();
        const tic = (t: number) => {
          if (!vivant) return fini();
          const p = Math.min(1, (t - debut) / duree);
          const [x, y, w] = interp(douceur(p));
          poser(x, y, vw / w);
          if (p < 1) boucle = requestAnimationFrame(tic);
          else fini();
        };
        boucle = requestAnimationFrame(tic);
      });
      if (!vivant) return;
      await auPlusTard(rappels.current.pret(), ATTENTE_MAX);
      if (!vivant) return;
      setEtat("sort");
      await attendre(DISPARITION);
      if (vivant) rappels.current.onFin();
    })();

    return () => {
      vivant = false;
      cancelAnimationFrame(boucle);
      minuteries.forEach(clearTimeout);
      if (sortie) sortie.current = null;
    };
  }, [trajet]);

  return (
    <div
      aria-hidden
      data-voyage={etat}
      className={`absolute inset-0 z-10 touch-none select-none overflow-clip bg-[#0f2823] transition-opacity ease-sortie ${
        etat === "prepare" || etat === "sort" ? "pointer-events-none opacity-0" : ""
      }`}
      style={{ transitionDuration: `${etat === "sort" ? DISPARITION : APPARITION}ms` }}
    >
      <div ref={monde} className="absolute left-0 top-0 h-[1000px] w-[1920px] origin-top-left will-change-transform">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img ref={image} src={src} alt="" draggable={false} className="absolute left-[-19px] top-[-5px] h-[1092px] w-[1941px] max-w-none" />
      </div>
      {cible && (
        <svg ref={voile} viewBox="0 0 1920 1000" preserveAspectRatio="none" className="absolute inset-0 size-full">
          {/* Un seul tracé plein avec la région en trou (pair-impair) : un masque SVG coûte trop cher à Safari à chaque image. */}
          <path
            d={`M${-2000 - cible.x} ${-2000 - cible.y}h6000v5000h-6000z${cible.d}`}
            transform={`translate(${cible.x} ${cible.y})`}
            fillRule="evenodd"
            className={`fill-[#151515] transition-opacity duration-500 ${etat === "vole" ? "opacity-45" : "opacity-0"}`}
          />
          {(etat === "vole" || etat === "sort") && (
            <path
              d={cible.d}
              transform={`translate(${cible.x} ${cible.y})`}
              pathLength={1}
              vectorEffect="non-scaling-stroke"
              className="dessine fill-none stroke-creme [stroke-dasharray:1] [stroke-linejoin:round] [stroke-width:3]"
            />
          )}
        </svg>
      )}
    </div>
  );
}

// La carte de France figée sur une vue, avec la région visée éclairée comme au survol : c'est l'image exacte
// sur laquelle la carte de France s'est arrêtée, reprise telle quelle par la page région.
export function PlanFrance({ src, vue, slug }: { src: string; vue: Point; slug: string }) {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const cible = regionsCarte.find((r) => r.slug === slug);
  return (
    <>
      <div
        className="absolute left-0 top-0 h-[1000px] w-[1920px] origin-top-left"
        style={{ transform: `translate3d(${vw / 2 - vue.x * vue.z}px, ${vh / 2 - vue.y * vue.z}px, 0) scale(${vue.z})` }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} alt="" decoding="sync" draggable={false} className="absolute left-[-19px] top-[-5px] h-[1092px] w-[1941px] max-w-none" />
      </div>
      {cible && (
        <svg
          viewBox={`${vue.x - vw / 2 / vue.z} ${vue.y - vh / 2 / vue.z} ${vw / vue.z} ${vh / vue.z}`}
          preserveAspectRatio="none"
          className="absolute inset-0 size-full"
        >
          <path
            d={`M${-2000 - cible.x} ${-2000 - cible.y}h6000v5000h-6000z${cible.d}`}
            transform={`translate(${cible.x} ${cible.y})`}
            fillRule="evenodd"
            className="fill-[#151515]/40"
          />
          <path
            d={cible.d}
            transform={`translate(${cible.x} ${cible.y})`}
            className="fill-none stroke-creme/70 [stroke-linejoin:round] [stroke-width:1.6]"
          />
        </svg>
      )}
    </>
  );
}

type AtterrissageProps = { src: string; vue: Point; slug: string; pret: () => Promise<unknown>; onFin: () => void };

// Arrivée depuis la carte de France : la page région s'ouvre sur l'image où la France s'est arrêtée,
// puis la carte de la région (même cadrage) apparaît en fondu dès que son image est décodée.
export function Atterrissage({ src, vue, slug, pret, onFin }: AtterrissageProps) {
  const [sort, setSort] = useState(false);
  const rappels = useRef({ pret, onFin });

  useEffect(() => {
    rappels.current = { pret, onFin };
  });

  useEffect(() => {
    let vivant = true;
    let minuterie = 0;
    auPlusTard(rappels.current.pret(), 900).then(() => {
      if (!vivant) return;
      setSort(true);
      minuterie = window.setTimeout(() => vivant && rappels.current.onFin(), DISPARITION);
    });
    return () => {
      vivant = false;
      clearTimeout(minuterie);
    };
  }, []);

  return (
    <div
      aria-hidden
      data-voyage={sort ? "sort" : "pose"}
      className={`absolute inset-0 z-10 touch-none select-none overflow-clip bg-[#0f2823] transition-opacity ease-sortie ${sort ? "pointer-events-none opacity-0" : ""}`}
      style={{ transitionDuration: `${DISPARITION}ms` }}
    >
      <PlanFrance src={src} vue={vue} slug={slug} />
    </div>
  );
}

