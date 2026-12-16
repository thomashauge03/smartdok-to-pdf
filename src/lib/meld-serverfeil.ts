/*
 * Melder en serverfeil til adminbordet (siden Feil der), med appens egen
 * nøkkel. Hvorfor og hvordan: docs/FEILSPORING.md i hauge-maskin-adminbord.
 *
 * Nøkkelen leses først når en feil skjer, på serveren. Mangler den (lokalt),
 * gjør funksjonen ingenting. Den kaster aldri: feilsporingen skal ikke selv
 * bli grunnen til at en side feiler, og den venter høyst tre sekunder.
 */
export async function meldServerfeil(feil: unknown, request?: Request): Promise<void> {
  const nokkel = typeof process !== "undefined" ? process.env.FEIL_NOKKEL : undefined;
  if (!nokkel) return;
  try {
    const melding =
      feil instanceof Error
        ? feil.message
        : feil && typeof feil === "object" && "message" in feil
          ? String((feil as { message: unknown }).message)
          : String(feil);
    const sti = request ? new URL(request.url).pathname : undefined;
    await fetch("https://hauge-maskin-adminbord.vercel.app/api/feil/server", {
      method: "POST",
      headers: { Authorization: `Bearer ${nokkel}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        melding: melding || "Ukjent feil",
        kilde: feil instanceof Error ? feil.name : typeof feil,
        stakk: feil instanceof Error ? feil.stack : undefined,
        sti,
      }),
      signal: AbortSignal.timeout(3000),
    });
  } catch {
    // Se over.
  }
}

/** Det rammeverket kaster med vilje (omdirigering, 404), og som ikke er feil. */
export function erVanligKast(feil: unknown): boolean {
  return (
    feil != null &&
    typeof feil === "object" &&
    ("statusCode" in feil || "isRedirect" in feil || "isNotFound" in feil || feil instanceof Response)
  );
}
