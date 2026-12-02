import { createFileRoute, Link, redirect, useRouter } from "@tanstack/react-router";
import { useState } from "react";
import { byttPassord, hentInnlogging, loggUt } from "@/lib/innlogging.functions";
import { MINSTE_PASSORDLENGDE, passordfeilmelding, sjekkNyttPassord } from "@/lib/innlogging";

export const Route = createFileRoute("/bytt-passord")({
  // Denne porten sender aldri videre på grunn av maBytte; ellers ville siden
  // omdirigert til seg selv i det uendelige.
  beforeLoad: async () => {
    const innlogging = await hentInnlogging();
    if (innlogging.status === "ute") throw redirect({ to: "/logg-inn" });
    if (innlogging.status === "ingen-tilgang") {
      throw redirect({ to: "/logg-inn", search: { "ingen-tilgang": 1 } });
    }
    return { epost: innlogging.epost, tvunget: innlogging.maBytte };
  },
  headers: () => ({ "Cache-Control": "private, no-store" }),
  head: () => ({
    meta: [{ title: "Bytt passord | SmartDok → PDF" }],
  }),
  component: ByttPassord,
});

function ByttPassord() {
  const router = useRouter();
  const { epost, tvunget } = Route.useRouteContext();
  const [feil, setFeil] = useState<string | null>(null);
  const [venter, setVenter] = useState(false);
  // Passordet er byttet, men flagget ble ikke fjernet: brukeren må få vite det
  // før hen sendes tilbake hit av porten.
  const [byttetMenFlagget, setByttetMenFlagget] = useState(false);

  const sendInn = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const passord = String(data.get("passord") ?? "");
    const gjenta = String(data.get("gjenta") ?? "");
    const ugyldig = sjekkNyttPassord(passord, gjenta);
    if (ugyldig) {
      setFeil(passordfeilmelding(ugyldig));
      return;
    }
    setVenter(true);
    setFeil(null);
    try {
      const svar = await byttPassord({ data: { passord, gjenta } });
      if (!svar.ok) {
        setFeil(passordfeilmelding(svar.feil));
      } else if (!svar.flaggFjernet) {
        setByttetMenFlagget(true);
      } else {
        // Invalider først, slik at porten på «/» leser flagget på nytt.
        await router.invalidate();
        await router.navigate({ to: "/" });
        return;
      }
    } catch {
      setFeil(passordfeilmelding("ukjent"));
    }
    setVenter(false);
  };

  const loggUtNa = async () => {
    try {
      await loggUt();
    } catch (feil) {
      console.error("Utlogging feilet", feil);
    }
    await router.navigate({ to: "/logg-inn" });
  };

  return (
    <div className="min-h-screen" style={{ background: "#f0f0f0" }}>
      <header className="border-b-4 border-red-600" style={{ background: "#1a1a1a" }}>
        <div className="mx-auto flex max-w-full items-center gap-4 px-6 py-3">
          <div className="rounded-lg bg-white px-2 py-1">
            <img src="/hmLogo.png" alt="Hauge Maskin" className="h-8 w-auto" />
          </div>
          <div className="h-6 w-px bg-neutral-700" />
          <p className="text-sm font-bold tracking-tight text-white">Timeliste → PDF</p>
        </div>
      </header>

      <main className="mx-auto flex max-w-md justify-center px-6 py-16">
        {byttetMenFlagget ? (
          <div className="w-full space-y-4 rounded-xl border border-neutral-200 bg-white p-8 shadow-sm">
            <h1 className="text-lg font-bold text-neutral-900">Passordet er byttet</h1>
            <p role="alert" className="text-sm text-amber-700">
              Det nye passordet ditt gjelder nå, men appen fikk ikke registrert byttet. Du blir
              derfor sendt hit igjen og bedt om å bytte på nytt. Gir det seg ikke, si fra til
              Thomas.
            </p>
            <button
              type="button"
              onClick={async () => {
                // Nullstilles først: sender porten oss hit igjen, er komponenten
                // fortsatt montert, og skjemaet skal vises i stedet for denne meldingen.
                setByttetMenFlagget(false);
                await router.invalidate();
                await router.navigate({ to: "/" });
              }}
              className="w-full rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-red-700"
            >
              Gå videre
            </button>
          </div>
        ) : (
          <form
            onSubmit={sendInn}
            className="w-full space-y-4 rounded-xl border border-neutral-200 bg-white p-8 shadow-sm"
          >
            <h1 className="text-lg font-bold text-neutral-900">
              {tvunget ? "Lag ditt eget passord" : "Bytt passord"}
            </h1>
            {tvunget && (
              <p className="text-sm text-neutral-600">
                Du logget inn med et midlertidig passord som den som laget det, kjenner. Lag ditt
                eget før du går videre. Det gjelder også i Brøytesystemet og Kalenderen.
              </p>
            )}

            {/* Lar passordbehandleren knytte det nye passordet til riktig konto. */}
            <input
              type="email"
              name="epost"
              autoComplete="username"
              value={epost}
              readOnly
              hidden
            />

            <div className="space-y-1">
              <label htmlFor="passord" className="text-sm font-medium text-neutral-700">
                Nytt passord
              </label>
              <input
                id="passord"
                name="passord"
                type="password"
                autoComplete="new-password"
                minLength={MINSTE_PASSORDLENGDE}
                required
                className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm outline-none focus:border-red-500"
              />
              <p className="text-xs text-neutral-500">Minst {MINSTE_PASSORDLENGDE} tegn.</p>
            </div>

            <div className="space-y-1">
              <label htmlFor="gjenta" className="text-sm font-medium text-neutral-700">
                Gjenta nytt passord
              </label>
              <input
                id="gjenta"
                name="gjenta"
                type="password"
                autoComplete="new-password"
                minLength={MINSTE_PASSORDLENGDE}
                required
                className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm outline-none focus:border-red-500"
              />
            </div>

            {feil && (
              <p role="alert" className="text-sm text-red-600">
                {feil}
              </p>
            )}

            <button
              type="submit"
              disabled={venter}
              className="w-full rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-red-700 disabled:opacity-60"
            >
              {venter ? "Lagrer…" : "Lagre nytt passord"}
            </button>

            <div className="text-center text-sm">
              {tvunget ? (
                <button
                  type="button"
                  onClick={loggUtNa}
                  className="text-neutral-600 underline underline-offset-2 hover:text-neutral-900"
                >
                  Logg ut
                </button>
              ) : (
                <Link
                  to="/"
                  className="text-neutral-600 underline underline-offset-2 hover:text-neutral-900"
                >
                  Tilbake
                </Link>
              )}
            </div>
          </form>
        )}
      </main>
    </div>
  );
}
