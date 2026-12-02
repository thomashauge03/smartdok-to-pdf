import { test } from "node:test";
import assert from "node:assert/strict";
import { vurderTilgang, feilmelding, sjekkNyttPassord, passordfeilmelding } from "./innlogging.ts";

test("ingen bruker gir ute", () => {
  assert.deepEqual(vurderTilgang(null, null), { status: "ute" });
});

test("innlogget bruker uten tilgang gir ingen-tilgang", () => {
  assert.deepEqual(vurderTilgang({ email: "a@b.no" }, false), {
    status: "ingen-tilgang",
  });
});

test("feil i tilgangssjekken slipper aldri inn", () => {
  assert.deepEqual(vurderTilgang({ email: "a@b.no" }, null), {
    status: "ingen-tilgang",
  });
});

test("innlogget bruker med tilgang gir inne med e-post", () => {
  assert.deepEqual(vurderTilgang({ email: "a@b.no" }, true), {
    status: "inne",
    epost: "a@b.no",
    maBytte: false,
  });
});

test("bare et uttrykkelig ja tvinger passordbytte", () => {
  const inne = (maBytte: boolean | null) => vurderTilgang({ email: "a@b.no" }, true, maBytte);
  assert.deepEqual(inne(true), { status: "inne", epost: "a@b.no", maBytte: true });
  assert.deepEqual(inne(false), { status: "inne", epost: "a@b.no", maBytte: false });
  // Feilet oppslag skal ikke låse noen ute.
  assert.deepEqual(inne(null), { status: "inne", epost: "a@b.no", maBytte: false });
});

test("passordbyttekravet overstyrer aldri manglende tilgang", () => {
  assert.deepEqual(vurderTilgang({ email: "a@b.no" }, false, true), {
    status: "ingen-tilgang",
  });
});

test("nytt passord må ha minst 8 tegn og være likt to ganger", () => {
  assert.equal(sjekkNyttPassord("1234567", "1234567"), "for-kort");
  assert.equal(sjekkNyttPassord("12345678", "12345679"), "ulike");
  assert.equal(sjekkNyttPassord("12345678", "12345678"), null);
  assert.equal(passordfeilmelding("for-kort"), "Passordet må ha minst 8 tegn.");
});

test("feilmeldinger er faste norske tekster", () => {
  assert.equal(feilmelding("feil-passord"), "Feil e-post eller passord.");
  assert.equal(
    feilmelding("ingen-tilgang"),
    "Du har ikke tilgang til denne siden. Spør Thomas.",
  );
  assert.equal(feilmelding("ukjent"), "Noe gikk galt. Prøv igjen.");
});
