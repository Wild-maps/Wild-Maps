export function effacerEncre() {
  const encre = document.querySelector<HTMLElement>("[data-encre]");
  if (!encre) return;
  const fondu = encre.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300, easing: "ease", fill: "forwards" });
  fondu.finished.then(
    () => encre.remove(),
    () => encre.remove(),
  );
}
