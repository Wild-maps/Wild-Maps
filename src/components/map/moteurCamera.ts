import type { Boite } from "@/data/types";

export type PointCamera = { cle: string; x: number; y: number };

type Elements = {
  vue: HTMLElement;
  monde: HTMLElement;
  calque: HTMLElement;
  mini: HTMLElement;
  miniCadre: HTMLElement;
};

type Options = {
  region: Boite;
  ajustement: "contenir" | "couvrir";
  zoom: { max: number; plancher: number };
  marges: () => { haut: number; bas: number };
  reduit: () => boolean;
  actif: () => boolean;
  auPoint: (cle: string | null) => void;
  auFinVisite: () => void;
  auPret: () => void;
  auGeste?: () => void;
  vol?: boolean;
  points?: PointCamera[];
  // Vue de départ (par exemple la région qu'on vient de quitter) : la caméra en part et recule jusqu'à la vue d'ensemble.
  depart?: { x: number; y: number; z: number };
};

type Vol = { interp: Interpolation; debut: number; duree: number; fin?: () => void };
type Interpolation = ((t: number) => [number, number, number]) & { duree: number };

const LARGEUR_MINI = 200;
const borne = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const elastique = (v: number, a: number, b: number) => (v < a ? a - (a - v) * 0.35 : v > b ? b + (v - b) * 0.35 : v);

export function interpolerZoom(p0: [number, number, number], p1: [number, number, number]): Interpolation {
  const rho = Math.SQRT2;
  const [ux0, uy0, w0] = p0;
  const [ux1, uy1, w1] = p1;
  const dx = ux1 - ux0;
  const dy = uy1 - uy0;
  const d2 = dx * dx + dy * dy;
  let f: (t: number) => [number, number, number];
  let S: number;
  if (d2 < 1e-6) {
    S = Math.log(w1 / w0) / rho;
    f = (t) => [ux0 + t * dx, uy0 + t * dy, w0 * Math.exp(rho * t * S)];
  } else {
    const d1 = Math.sqrt(d2);
    const b0 = (w1 * w1 - w0 * w0 + 4 * d2) / (2 * w0 * 2 * d1);
    const b1 = (w1 * w1 - w0 * w0 - 4 * d2) / (2 * w1 * 2 * d1);
    const r0 = Math.log(Math.sqrt(b0 * b0 + 1) - b0);
    const r1 = Math.log(Math.sqrt(b1 * b1 + 1) - b1);
    S = (r1 - r0) / rho;
    f = (t) => {
      const s = t * S;
      const c = Math.cosh(r0);
      const u = (w0 / (2 * d1)) * (c * Math.tanh(rho * s + r0) - Math.sinh(r0));
      return [ux0 + u * dx, uy0 + u * dy, (w0 * c) / Math.cosh(rho * s + r0)];
    };
  }
  return Object.assign(f, { duree: Math.abs(S) * 1000 });
}

// Zoom d'arrivée sur une région (« contenir ») : un peu plus près que la vue d'ensemble, bien plus en portrait.
// À l'horizontale, il reste assez large pour garder chaque épingle entière à l'écran.
export function zoomArrivee(
  zFit: number,
  vue: { x: number; y: number; vw: number; vh: number; haut: number; bas: number },
  points: { x: number; y: number }[],
) {
  const { x, y, vw, vh, haut, bas } = vue;
  const portrait = vh > vw * 1.2;
  const epingle = Math.max(56, vw * 0.05);
  let z = zFit * (portrait ? 1.9 : 1.15);
  for (const p of points) {
    if (p.x !== x) z = Math.min(z, (vw / 2 - (portrait ? 78 : 40)) / Math.abs(p.x - x));
    if (portrait) continue;
    if (p.y < y) z = Math.min(z, (vh / 2 - haut - epingle) / (y - p.y));
    if (p.y > y) z = Math.min(z, (vh / 2 - bas - 12) / (p.y - y));
  }
  return Math.max(zFit, z);
}

export function creerMoteur(el: Elements, o: Options) {
  const R = o.region;
  const couvrir = o.ajustement === "couvrir";
  let vw = 0;
  let vh = 0;
  let zFit = 1;
  let zMax = 1;
  let cx = R.x + R.w / 2;
  let cy = R.y + R.h / 2;
  let z = 1;
  let vx = 0;
  let vy = 0;
  let saisie = false;
  let vol: Vol | null = null;
  let cibleZoom: { z: number; ax: number; ay: number; ix: number; iy: number } | null = null;
  let boucle = 0;
  let dernier = 0;
  let visite: { stop: boolean; annuler?: () => void } | null = null;
  let miniVisible = false;
  let detruit = false;
  let fige = false;
  // Pendant la plongée vers une région, plus aucun geste ne peut détourner la caméra : la page change à l'arrivée.
  let verrou = false;

  function mesurer() {
    vw = el.vue.clientWidth;
    vh = el.vue.clientHeight;
    const { haut, bas } = o.marges();
    zFit = couvrir ? Math.max(vw / R.w, vh / R.h) : Math.min(vw / R.w, Math.max(120, vh - haut - bas) / R.h) * 0.94;
    zMax = Math.max(zFit * o.zoom.plancher, Math.min(o.zoom.max, zFit * 5));
  }

  function ensembleVue() {
    if (couvrir) return { x: R.x + R.w / 2, y: R.y + R.h / 2, z: zFit };
    const { haut, bas } = o.marges();
    return { x: R.x + R.w / 2, y: R.y + R.h / 2 - (haut - bas) / 2 / zFit, z: zFit };
  }

  function limites(zz: number) {
    const dx = vw / (2 * zz);
    const dy = vh / (2 * zz);
    const k = couvrir ? 1 : 0.55;
    let x0 = R.x + dx * k;
    let x1 = R.x + R.w - dx * k;
    let y0 = R.y + dy * k;
    let y1 = R.y + R.h - dy * k;
    const e = ensembleVue();
    if (x0 > x1) x0 = x1 = e.x;
    if (y0 > y1) y0 = y1 = e.y;
    return { x0, x1, y0, y1 };
  }

  function dessiner() {
    const tx = vw / 2 - cx * z;
    const ty = vh / 2 - cy * z;
    el.monde.style.transform = `translate3d(${tx}px, ${ty}px, 0) scale(${z})`;
    const t = borne((z - zFit) / (zMax - zFit), 0, 1);
    const s = el.calque.style;
    s.setProperty("--tx", `${tx}px`);
    s.setProperty("--ty", `${ty}px`);
    s.setProperty("--z", `${z}`);
    s.setProperty("--e", `${0.85 + 0.3 * t}`);
    const m = LARGEUR_MINI / R.w;
    const lw = (vw / z) * m;
    const lh = (vh / z) * m;
    el.miniCadre.style.width = `${lw}px`;
    el.miniCadre.style.height = `${lh}px`;
    el.miniCadre.style.transform = `translate(${(cx - R.x) * m - lw / 2}px, ${(cy - R.y) * m - lh / 2}px)`;
    const visible = z > zFit * 1.25;
    if (visible !== miniVisible) {
      miniVisible = visible;
      el.mini.dataset.visible = visible ? "true" : "false";
    }
  }

  function lancer() {
    if (boucle || detruit || fige) return;
    dernier = performance.now();
    boucle = requestAnimationFrame(tic);
  }

  function tic(t: number) {
    if (fige) {
      boucle = 0;
      return;
    }
    const dt = Math.min(34, t - dernier);
    dernier = t;
    let actif = false;

    if (vol) {
      const p = borne((t - vol.debut) / vol.duree, 0, 1);
      const e = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
      const [ux, uy, w] = vol.interp(e);
      cx = ux;
      cy = uy;
      z = vw / w;
      if (p >= 1) {
        const fin = vol.fin;
        vol = null;
        fin?.();
      } else actif = true;
    } else {
      if (cibleZoom) {
        const k = 1 - Math.exp(-dt / 70);
        z = Math.exp(Math.log(z) + (Math.log(cibleZoom.z) - Math.log(z)) * k);
        cx = cibleZoom.ix - (cibleZoom.ax - vw / 2) / z;
        cy = cibleZoom.iy - (cibleZoom.ay - vh / 2) / z;
        if (Math.abs(Math.log(z / cibleZoom.z)) < 0.002) cibleZoom = null;
        actif = true;
      }
      if (!saisie) {
        if (vx || vy) {
          cx += vx * dt;
          cy += vy * dt;
          const f = Math.exp(-dt / 325);
          vx *= f;
          vy *= f;
          if (Math.hypot(vx, vy) * z < 0.01) vx = vy = 0;
          actif = true;
        }
        if (!cibleZoom) {
          const zc = borne(z, zFit, zMax);
          if (Math.abs(zc - z) > 1e-4) {
            z += (zc - z) * (1 - Math.exp(-dt / 90));
            actif = true;
          }
        }
        const L = limites(z);
        const xc = borne(cx, L.x0, L.x1);
        const yc = borne(cy, L.y0, L.y1);
        if (Math.abs(xc - cx) > 0.05 || Math.abs(yc - cy) > 0.05) {
          const k = 1 - Math.exp(-dt / 110);
          cx += (xc - cx) * k;
          cy += (yc - cy) * k;
          if (xc !== cx) vx *= 0.6;
          if (yc !== cy) vy *= 0.6;
          actif = true;
        }
      }
    }

    dessiner();
    boucle = actif || saisie ? requestAnimationFrame(tic) : 0;
  }

  function voler(x: number, y: number, zz: number, fin?: () => void, dureeMax = 2600) {
    cibleZoom = null;
    vx = vy = 0;
    if (o.reduit()) {
      cx = x;
      cy = y;
      z = zz;
      dessiner();
      fin?.();
      return;
    }
    const interp = interpolerZoom([cx, cy, vw / z], [x, y, vw / zz]);
    vol = { interp, debut: performance.now(), duree: borne(interp.duree * 0.85, Math.min(650, dureeMax), dureeMax), fin };
    lancer();
  }

  function zoomer(facteur: number, ax = vw / 2, ay = vh / 2) {
    if (verrou) return;
    vol = null;
    const base = cibleZoom ? cibleZoom.z : z;
    const zz = borne(base * facteur, zFit * 0.92, zMax * 1.08);
    const ix = cx + (ax - vw / 2) / z;
    const iy = cy + (ay - vh / 2) / z;
    if (o.reduit()) {
      z = borne(zz, zFit, zMax);
      cx = ix - (ax - vw / 2) / z;
      cy = iy - (ay - vh / 2) / z;
      cibleZoom = null;
    } else cibleZoom = { z: zz, ax, ay, ix, iy };
    lancer();
  }

  function ensemble() {
    if (verrou) return;
    const e = ensembleVue();
    voler(e.x, e.y, e.z);
  }

  function arreterVisite() {
    if (!visite) return;
    visite.stop = true;
    visite.annuler?.();
    visite = null;
    vol = null;
    o.auPoint(null);
    o.auFinVisite();
  }

  async function lancerVisite(points: PointCamera[]) {
    if (verrou) return;
    const jeton: { stop: boolean; annuler?: () => void } = { stop: false };
    visite = jeton;
    const zz = Math.min(zMax, zFit * 2.6);
    for (const p of points) {
      if (jeton.stop) return;
      await new Promise<void>((ok) => voler(p.x, p.y - 40 / zz, zz, ok));
      if (jeton.stop) return;
      o.auPoint(p.cle);
      await new Promise<void>((ok) => {
        const id = setTimeout(ok, 2200);
        jeton.annuler = () => {
          clearTimeout(id);
          ok();
        };
      });
      o.auPoint(null);
    }
    if (jeton.stop) return;
    visite = null;
    o.auFinVisite();
    ensemble();
  }

  const doigts = new Map<number, { x: number; y: number }>();
  let origine = { x: 0, y: 0 };
  let glisse = false;
  const avaler = (e: MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
  };
  let echantillons: { t: number; x: number; y: number }[] = [];
  let precedent = { x: 0, y: 0, d: 0 };

  function etatDoigts() {
    const p = [...doigts.values()];
    if (p.length === 1) return { x: p[0].x, y: p[0].y, d: 0 };
    return { x: (p[0].x + p[1].x) / 2, y: (p[0].y + p[1].y) / 2, d: Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y) };
  }

  function interaction() {
    arreterVisite();
    o.auGeste?.();
  }

  function surAppui(e: PointerEvent) {
    if (verrou) {
      e.preventDefault();
      return;
    }
    if (!o.actif() || (e.pointerType === "mouse" && e.button !== 0)) return;
    if ((e.target as Element).closest("button")) return;
    interaction();
    doigts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    origine = { x: e.clientX, y: e.clientY };
    glisse = false;
    saisie = true;
    vol = null;
    cibleZoom = null;
    vx = vy = 0;
    echantillons = [];
    precedent = etatDoigts();
    el.vue.dataset.saisie = "true";
    lancer();
  }

  function surDeplacement(e: PointerEvent) {
    if (!doigts.has(e.pointerId)) return;
    doigts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (!glisse && (doigts.size > 1 || Math.hypot(e.clientX - origine.x, e.clientY - origine.y) > 6)) {
      glisse = true;
      for (const id of doigts.keys()) if (!el.vue.hasPointerCapture(id)) el.vue.setPointerCapture(id);
    }
    const now = etatDoigts();
    if (doigts.size >= 2 && precedent.d > 0) {
      const ix = cx + (precedent.x - vw / 2) / z;
      const iy = cy + (precedent.y - vh / 2) / z;
      z = borne(z * (now.d / precedent.d), zFit * 0.7, zMax * 1.25);
      cx = ix - (now.x - vw / 2) / z;
      cy = iy - (now.y - vh / 2) / z;
    } else {
      const L = limites(z);
      const nx = cx - (now.x - precedent.x) / z;
      const ny = cy - (now.y - precedent.y) / z;
      cx = cx >= L.x0 && cx <= L.x1 ? elastique(nx, L.x0, L.x1) : cx + (nx - cx) * 0.35;
      cy = cy >= L.y0 && cy <= L.y1 ? elastique(ny, L.y0, L.y1) : cy + (ny - cy) * 0.35;
    }
    precedent = now;
    const t = performance.now();
    echantillons.push({ t, x: cx, y: cy });
    while (echantillons.length && t - echantillons[0].t > 90) echantillons.shift();
  }

  function surLacher(e: PointerEvent) {
    if (!doigts.has(e.pointerId)) return;
    doigts.delete(e.pointerId);
    if (doigts.size) {
      precedent = etatDoigts();
      echantillons = [];
      return;
    }
    saisie = false;
    delete el.vue.dataset.saisie;
    if (glisse) {
      el.vue.addEventListener("click", avaler, { capture: true, once: true });
      setTimeout(() => el.vue.removeEventListener("click", avaler, { capture: true }), 0);
    }
    const t = performance.now();
    const recents = echantillons.filter((s) => t - s.t < 90);
    if (recents.length > 1 && !o.reduit()) {
      const a = recents[0];
      const b = recents[recents.length - 1];
      const d = Math.max(16, b.t - a.t);
      vx = (b.x - a.x) / d;
      vy = (b.y - a.y) / d;
    }
    lancer();
  }

  function surDoubleClic(e: MouseEvent) {
    if (verrou) {
      e.preventDefault();
      return;
    }
    if (!o.actif() || (e.target as Element).closest("button, a")) return;
    interaction();
    zoomer(e.shiftKey ? 0.5 : 2, e.clientX, e.clientY);
  }

  function surMolette(e: WheelEvent) {
    if (verrou) {
      e.preventDefault();
      return;
    }
    if (!o.actif()) return;
    e.preventDefault();
    interaction();
    const dy = e.deltaMode === 1 ? e.deltaY * 40 : e.deltaY;
    const molette = e.deltaMode === 1 || (e.deltaX === 0 && Math.abs(e.deltaY) >= 40 && Number.isInteger(e.deltaY));
    if (e.ctrlKey) zoomer(Math.exp(-dy * 0.012), e.clientX, e.clientY);
    else if (molette) zoomer(Math.exp(-dy * 0.0025), e.clientX, e.clientY);
    else {
      vol = null;
      cibleZoom = null;
      vx = vy = 0;
      const L = limites(z);
      cx = elastique(cx + e.deltaX / z, L.x0, L.x1);
      cy = elastique(cy + dy / z, L.y0, L.y1);
      lancer();
    }
  }

  function surTouche(e: KeyboardEvent) {
    if (verrou) return;
    if (!o.actif() || e.metaKey || e.ctrlKey || e.altKey) return;
    const cible = e.target as HTMLElement;
    if (cible.closest("input, textarea, select, [contenteditable], dialog")) return;
    if (e.key === "Escape") {
      arreterVisite();
      return;
    }
    const pas = 0.9 / z;
    const actions: Record<string, () => void> = {
      ArrowLeft: () => (vx -= pas),
      ArrowRight: () => (vx += pas),
      ArrowUp: () => (vy -= pas),
      ArrowDown: () => (vy += pas),
      "+": () => zoomer(1.5),
      "=": () => zoomer(1.5),
      "-": () => zoomer(1 / 1.5),
      "0": () => ensemble(),
    };
    const action = actions[e.key];
    if (!action) return;
    // Vue d'ensemble : les flèches du clavier changent de région (voisine de ce côté), elles ne déplacent pas la carte.
    if (e.key.startsWith("Arrow") && z <= zFit * 1.02 && !vol) return;
    e.preventDefault();
    interaction();
    vol = null;
    action();
    lancer();
  }

  let deplaceMini = false;
  function viserMini(e: PointerEvent) {
    const r = el.mini.getBoundingClientRect();
    const m = LARGEUR_MINI / R.w;
    vol = null;
    cibleZoom = null;
    vx = vy = 0;
    cx = R.x + (e.clientX - r.left) / m;
    cy = R.y + (e.clientY - r.top) / m;
    lancer();
  }
  function surMiniAppui(e: PointerEvent) {
    if (verrou) {
      e.preventDefault();
      return;
    }
    e.stopPropagation();
    interaction();
    deplaceMini = true;
    el.mini.setPointerCapture(e.pointerId);
    viserMini(e);
  }
  const surMiniDeplacement = (e: PointerEvent) => deplaceMini && viserMini(e);
  const surMiniLacher = () => (deplaceMini = false);

  const observateur = new ResizeObserver(() => {
    mesurer();
    dessiner();
    lancer();
  });

  el.vue.addEventListener("pointerdown", surAppui);
  el.vue.addEventListener("pointermove", surDeplacement);
  el.vue.addEventListener("pointerup", surLacher);
  el.vue.addEventListener("pointercancel", surLacher);
  el.vue.addEventListener("dblclick", surDoubleClic);
  el.vue.addEventListener("wheel", surMolette, { passive: false });
  el.mini.addEventListener("pointerdown", surMiniAppui);
  el.mini.addEventListener("pointermove", surMiniDeplacement);
  el.mini.addEventListener("pointerup", surMiniLacher);
  addEventListener("keydown", surTouche);
  observateur.observe(el.vue);

  mesurer();
  const depart = ensembleVue();
  cx = depart.x;
  cy = depart.y;
  const arrivee = couvrir ? depart.z : Math.min(zMax, zoomArrivee(zFit, { x: cx, y: cy, vw, vh, ...o.marges() }, o.points ?? []));
  const avecVol = o.vol !== false && !o.reduit();
  z = avecVol ? depart.z * 0.82 : arrivee;
  if (o.depart && !o.reduit()) {
    cx = o.depart.x;
    cy = o.depart.y;
    z = o.depart.z;
  }
  el.monde.dataset.camera = "";
  el.calque.dataset.camera = "";
  dessiner();
  if (o.depart && !o.reduit()) voler(depart.x, depart.y, arrivee, o.auPret, 1500);
  else if (avecVol || arrivee !== z) voler(depart.x, depart.y, arrivee, o.auPret);
  else o.auPret();

  // Vue d'avant le clic sur une épingle : on y revient quand sa fiche se ferme.
  let avantPoint: { x: number; y: number; z: number } | null = null;

  function allerA(x: number, y: number, fin: () => void) {
    if (verrou) return;
    arreterVisite();
    avantPoint = { x: cx, y: cy, z };
    const zz = Math.max(z, Math.min(zMax, zFit * 2.6));
    voler(x, y - 40 / zz, zz, fin);
  }

  // Plonge vers une vue (une région de la France) puis fige la caméra : la page suivante prend le relais sur cette image.
  function plonger(x: number, y: number, zz: number, fin: () => void) {
    arreterVisite();
    verrou = true;
    saisie = false;
    vx = vy = 0;
    voler(x, y, zz, () => {
      fige = true;
      fin();
    }, 950);
  }

  function revenir() {
    if (verrou) return;
    if (!avantPoint) return;
    const { x, y, z: zz } = avantPoint;
    avantPoint = null;
    voler(x, y, zz);
  }

  return {
    vue: () => ({ x: cx, y: cy, z, vw, vh }),
    zoomer,
    ensemble,
    allerA,
    revenir,
    plonger,
    lancerVisite,
    arreterVisite,
    enVisite: () => visite !== null,
    detruire() {
      detruit = true;
      if (visite) {
        visite.stop = true;
        visite.annuler?.();
      }
      cancelAnimationFrame(boucle);
      observateur.disconnect();
      el.vue.removeEventListener("pointerdown", surAppui);
      el.vue.removeEventListener("pointermove", surDeplacement);
      el.vue.removeEventListener("pointerup", surLacher);
      el.vue.removeEventListener("pointercancel", surLacher);
      el.vue.removeEventListener("dblclick", surDoubleClic);
      el.vue.removeEventListener("wheel", surMolette);
      el.mini.removeEventListener("pointerdown", surMiniAppui);
      el.mini.removeEventListener("pointermove", surMiniDeplacement);
      el.mini.removeEventListener("pointerup", surMiniLacher);
      removeEventListener("keydown", surTouche);
    },
  };
}

export type MoteurCamera = ReturnType<typeof creerMoteur>;
