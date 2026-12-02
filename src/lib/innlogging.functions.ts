import type { SupabaseClient } from "@supabase/supabase-js";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { sjekkNyttPassord, vurderTilgang } from "./innlogging";
import type { Innloggingsfeil, Innloggingsstatus, Passordfeil } from "./innlogging";

// Importene fra .server.ts-filer skjer inne i handlerne så de aldri havner i
// klientpakken.

// En rpc-feil gir null, og vurderTilgang slipper da ikke inn (fail closed).
async function harTilgang(
  supabase: SupabaseClient,
): Promise<boolean | null> {
  const { data, error } = await supabase.rpc("smartdok_pdf_har_tilgang");
  return error ? null : (data as boolean | null);
}

// RPC og ikke user.app_metadata: JWT-en ble utstedt før adminbordet satte
// flagget, og oppdateres ikke når hm_passord_byttet fjerner det.
// Et kast eller en feil gir null, og vurderTilgang tolker det som «nei».
async function maByttePassord(supabase: SupabaseClient): Promise<boolean | null> {
  try {
    const { data, error } = await supabase.rpc("hm_ma_bytte_passord");
    return error ? null : (data as boolean | null);
  } catch {
    return null;
  }
}

export const hentInnlogging = createServerFn({ method: "GET" }).handler(
  async (): Promise<Innloggingsstatus> => {
    const { lagServerKlient } = await import("./supabase.server");
    const supabase = lagServerKlient();
    // getUser validerer JWT-en mot Supabase; getSession ville bare stolt på cookien.
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) return vurderTilgang(null, null);
    const [tilgang, maBytte] = await Promise.all([harTilgang(supabase), maByttePassord(supabase)]);
    return vurderTilgang(data.user, tilgang, maBytte);
  },
);

export type Passordbyttesvar =
  | { ok: true; flaggFjernet: boolean }
  | { ok: false; feil: Passordfeil };

export const byttPassord = createServerFn({ method: "POST" })
  .inputValidator(z.object({ passord: z.string(), gjenta: z.string() }))
  .handler(async ({ data }): Promise<Passordbyttesvar> => {
    const ugyldig = sjekkNyttPassord(data.passord, data.gjenta);
    if (ugyldig) return { ok: false, feil: ugyldig };
    try {
      const { lagServerKlient } = await import("./supabase.server");
      const supabase = lagServerKlient();
      // Det gamle passordet kreves ikke: brukeren er nettopp logget inn med det,
      // og updateUser virker bare med brukerens egen gyldige økt.
      const { error } = await supabase.auth.updateUser({ password: data.passord });
      if (error) {
        if (error.code === "same_password") return { ok: false, feil: "samme-som-for" };
        if (error.code === "weak_password") return { ok: false, feil: "for-svakt" };
        console.error("Passordbytte avvist av Supabase:", error.message);
        return { ok: false, feil: "ukjent" };
      }
      // Passordet er byttet selv om dette feiler; siden må da si at brukeren
      // blir bedt om å bytte igjen, i stedet for å late som alt gikk bra.
      const { error: flaggfeil } = await supabase.rpc("hm_passord_byttet");
      if (flaggfeil) console.error("hm_passord_byttet feilet:", flaggfeil.message);
      return { ok: true, flaggFjernet: !flaggfeil };
    } catch (e) {
      console.error("Passordbytte feilet uventet:", e instanceof Error ? e.message : "ukjent feil");
      return { ok: false, feil: "ukjent" };
    }
  });

export const loggInn = createServerFn({ method: "POST" })
  .inputValidator(z.object({ epost: z.string().email(), passord: z.string().min(1) }))
  .handler(
    async ({ data }): Promise<{ ok: true } | { ok: false; feil: Innloggingsfeil }> => {
      try {
        const { lagServerKlient } = await import("./supabase.server");
        const supabase = lagServerKlient();
        const { error } = await supabase.auth.signInWithPassword({
          email: data.epost,
          password: data.passord,
        });
        if (error) {
          // Bare ugyldig innlogging skal se ut som feil passord; 429, nettverks- og
          // 5xx-feil er ikke brukerens feil. Status 400 brukes bare når koden mangler.
          const ugyldig = error.code === "invalid_credentials" || (error.code === undefined && error.status === 400);
          if (!ugyldig) {
            console.error("Innlogging avvist av Supabase:", error.message);
            return { ok: false, feil: "ukjent" };
          }
          return { ok: false, feil: "feil-passord" };
        }

        if ((await harTilgang(supabase)) !== true) {
          // Lokalt omfang fjerner cookien før nettverkskallet, så den ikke blir
          // liggende igjen hos en bruker uten tilgang hvis tilbakekallingen feiler.
          await supabase.auth.signOut({ scope: "local" });
          return { ok: false, feil: "ingen-tilgang" };
        }
        return { ok: true };
      } catch (e) {
        console.error("Innlogging feilet uventet:", e instanceof Error ? e.message : "ukjent feil");
        return { ok: false, feil: "ukjent" };
      }
    },
  );

export const loggUt = createServerFn({ method: "POST" }).handler(async (): Promise<void> => {
  const { lagServerKlient } = await import("./supabase.server");
  await lagServerKlient().auth.signOut({ scope: "local" });
});
