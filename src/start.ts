import { createCsrfMiddleware, createStart, createMiddleware } from "@tanstack/react-start";

import { renderErrorPage } from "./lib/error-page";
import { erVanligKast, meldServerfeil } from "./lib/meld-serverfeil";

const errorMiddleware = createMiddleware().server(async ({ next, request }) => {
  try {
    return await next();
  } catch (error) {
    if (error != null && typeof error === "object" && "statusCode" in error) {
      throw error;
    }
    console.error(error);
    await meldServerfeil(error, request);
    return new Response(renderErrorPage(), {
      status: 500,
      headers: { "content-type": "text/html; charset=utf-8" },
    });
  }
});

// Feil i serverfunksjonene går ikke gjennom errorMiddleware: de sendes
// tilbake til nettleseren som svar. Her meldes de til adminbordet først.
const feilmeldingMiddleware = createMiddleware({ type: "function" }).server(async ({ next }) => {
  try {
    return await next();
  } catch (error) {
    if (!erVanligKast(error)) await meldServerfeil(error);
    throw error;
  }
});

export const startInstance = createStart(() => ({
  functionMiddleware: [feilmeldingMiddleware],
  // Egen requestMiddleware gjør at start-server-core dropper sin standard CSRF-beskyttelse,
  // så den legges inn her igjen for server-funksjonene (innlogging bruker cookies).
  requestMiddleware: [
    createCsrfMiddleware({ filter: (ctx) => ctx.handlerType === "serverFn" }),
    errorMiddleware,
  ],
}));
