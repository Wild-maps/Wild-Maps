export const DESTINATION_PAR_DEFAUT = "/carte";

export function destinationSure(valeur: string | null | undefined) {
  return valeur && /^\/(?!\/)[\w\-/]*$/.test(valeur) ? valeur : DESTINATION_PAR_DEFAUT;
}

export function destinationDemandee() {
  return destinationSure(new URLSearchParams(window.location.search).get("redirect"));
}
