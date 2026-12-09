"use client";

import { useEffect, useRef, useState } from "react";
import { posesFrance } from "@/data/france";
import { regionsCarte } from "@/data/regions";
import type { CarteRegion } from "@/data/types";
import { interpolerZoom } from "./moteurCamera";

type Point = { x: number; y: number; z: number };
export type Etape = { slug: string; carte?: CarteRegion };

const APPARITION = 160;
const DISPARITION = 340;

// La vue d'ensemble d'une région (celle de la caméra à son arrivée), exprimée dans le repère de la carte de France.
function vueEnsemble(e: Etape, vw: number, vh: number): Point | null {
  const p = posesFrance[e.slug];
  const R = e.carte?.region;
  if (!p || !R) return null;
  const haut = Math.min(86, Math.max(60, vw * 0.04479)) + 12;
  const bas = vw < 720 ? 96 : 104;
  const zFit = Math.min(vw / R.w, Math.max(120, vh - haut - bas) / R.h) * 0.94;
  const z = vh > vw * 1.2 ? zFit * 1.9 : zFit;
  return versFrance(e.slug, { x: R.x + R.w / 2, y: R.y + R.h / 2 - (haut - bas) / 2 / zFit, z });
}

function versFrance(slug: string, v: Point): Point | null {
  const p = posesFrance[slug];
  if (!p) return null;
  return { x: p.x + (v.x - p.rx) * p.echelle, y: p.y + (v.y - p.ry) * p.echelle, z: v.z / p.echelle };
}

const douceur = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

type VoyageProps = {
  de: Etape;
  vers: Etape;
  src: string;
  depart: () => Point | null;
  onCouvert: () => void;
  onFin: () => void;
};

// Entre deux régions : on recule sur la carte de France, on la traverse, on se pose sur la suivante.
export function Voyage({ de, vers, src, depart, onCouvert, onFin }: VoyageProps) {
  const monde = useRef<HTMLDivElement>(null);
  const [etat, setEtat] = useState<"entre" | "vole" | "sort">("entre");
  const cible = regionsCarte.find((r) => r.slug === vers.slug);
  const rappels = useRef({ depart, onCouvert, onFin });

  useEffect(() => {
    rappels.current = { depart, onCouvert, onFin };
  });

  useEffect(() => {
    const el = monde.current;
    if (!el) return;
    const vw = innerWidth;
    const vh = innerHeight;
    const vueA = rappels.current.depart();
    const a = (vueA && versFrance(de.slug, vueA)) ?? vueEnsemble(de, vw, vh);
    const b = vueEnsemble(vers, vw, vh);
    if (!a || !b) {
      rappels.current.onCouvert();
      rappels.current.onFin();
      return;
    }
    const poser = (x: number, y: number, z: number) => {
      el.style.transform = `translate3d(${vw / 2 - x * z}px, ${vh / 2 - y * z}px, 0) scale(${z})`;
    };
    poser(a.x, a.y, a.z);
    const interp = interpolerZoom([a.x, a.y, vw / a.z], [b.x, b.y, vw / b.z]);
    const duree = Math.min(2100, Math.max(1100, interp.duree * 0.9));
    let image = 0;
    const minuteries: number[] = [];
    minuteries.push(
      window.setTimeout(() => {
        rappels.current.onCouvert();
        setEtat("vole");
        const debut = performance.now();
        const tic = (t: number) => {
          const p = Math.min(1, (t - debut) / duree);
          const [x, y, w] = interp(douceur(p));
          poser(x, y, vw / w);
          if (p < 1) image = requestAnimationFrame(tic);
          else {
            setEtat("sort");
            minuteries.push(window.setTimeout(() => rappels.current.onFin(), DISPARITION));
          }
        };
        image = requestAnimationFrame(tic);
      }, APPARITION),
    );
    return () => {
      cancelAnimationFrame(image);
      minuteries.forEach(clearTimeout);
    };
  }, [de, vers]);

  return (
    <div
      aria-hidden
      className={`pointer-events-none absolute inset-0 z-10 overflow-clip bg-[#0f2823] transition-opacity ease-sortie ${
        etat === "sort" ? "opacity-0" : "voyage-entre"
      }`}
      style={{ transitionDuration: `${DISPARITION}ms` }}
    >
      <div ref={monde} className="absolute left-0 top-0 h-[1000px] w-[1920px] origin-top-left">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} alt="" draggable={false} className="absolute left-[-19px] top-[-5px] h-[1092px] w-[1941px] max-w-none" />
        {cible && (
          <svg viewBox="0 0 1920 1000" className="absolute inset-0 size-full overflow-visible">
            <defs>
              <mask id="voyage-trou" maskUnits="userSpaceOnUse" x="-2000" y="-2000" width="6000" height="5000">
                <rect x="-2000" y="-2000" width="6000" height="5000" fill="#fff" />
                <path d={cible.d} transform={`translate(${cible.x} ${cible.y})`} fill="#000" />
              </mask>
            </defs>
            <rect
              x="-2000"
              y="-2000"
              width="6000"
              height="5000"
              mask="url(#voyage-trou)"
              className={`fill-[#151515] transition-opacity duration-500 ${etat === "vole" ? "opacity-45" : "opacity-0"}`}
            />
            {etat !== "entre" && (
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
    </div>
  );
}
