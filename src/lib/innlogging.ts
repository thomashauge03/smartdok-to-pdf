export type Innloggingsstatus =
  | { status: "ute" }
  | { status: "ingen-tilgang" }
  | { status: "inne"; epost: string; maBytte: boolean };

export type Innloggingsfeil = "feil-passord" | "ingen-tilgang" | "ukjent";

/**
 * Tilgangssjekken er bevisst strikt: bare et uttrykkelig `true` slipper inn.
 * `null` betyr at sjekken feilet, og da skal brukeren ikke få tilgang.
 *
 * Passordbyttet er motsatt: bare et uttrykkelig `true` tvinger fram bytte, så
 * en nettverksglipp i den sjekken aldri låser noen ute av appen.
 */
export function vurderTilgang(
  bruker: { email?: string | null } | null,
  harTilgang: boolean | null,
  maBytte: boolean | null = null,
): Innloggingsstatus {
  if (!bruker) return { status: "ute" };
  if (harTilgang !== true) return { status: "ingen-tilgang" };
  return { status: "inne", epost: bruker.email ?? "", maBytte: maBytte === true };
}

const FEILMELDINGER: Record<Innloggingsfeil, string> = {
  "feil-passord": "Feil e-post eller passord.",
  "ingen-tilgang": "Du har ikke tilgang til denne siden. Spør Thomas.",
  ukjent: "Noe gikk galt. Prøv igjen.",
};

export function feilmelding(kode: Innloggingsfeil): string {
  return FEILMELDINGER[kode];
}

// Samme grense som i de andre appene, slik at ett felles passord virker overalt.
export const MINSTE_PASSORDLENGDE = 8;

export type Passordfeil = "for-kort" | "ulike" | "samme-som-for" | "for-svakt" | "ukjent";

/** Sjekkes både i skjemaet og på serveren; serveren stoler ikke på nettleseren. */
export function sjekkNyttPassord(passord: string, gjenta: string): Passordfeil | null {
  if (passord.length < MINSTE_PASSORDLENGDE) return "for-kort";
  if (passord !== gjenta) return "ulike";
  return null;
}

const PASSORDFEILMELDINGER: Record<Passordfeil, string> = {
  "for-kort": `Passordet må ha minst ${MINSTE_PASSORDLENGDE} tegn.`,
  ulike: "Passordene er ikke like.",
  "samme-som-for": "Det nye passordet må være et annet enn det du har nå.",
  "for-svakt": "Passordet er for svakt. Velg et lengre eller mindre vanlig passord.",
  ukjent: "Passordet ble ikke byttet. Prøv igjen.",
};

export function passordfeilmelding(kode: Passordfeil): string {
  return PASSORDFEILMELDINGER[kode];
}
