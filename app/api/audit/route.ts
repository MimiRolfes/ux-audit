import { BlockedAddressError } from "../../../lib/address.ts";
import { audit, AuditError } from "../../../lib/audit.ts";
import { createVisitorLimit, LimitError } from "../../../lib/limits.ts";

const enter = createVisitorLimit();

export async function POST(request: Request) {
  // Fremde Webseiten können ohne Erlaubnis kein JSON hierher schicken (CORS), einfache Formulare schon.
  if (!request.headers.get("content-type")?.startsWith("application/json")) {
    return Response.json({ error: "Nur JSON ist erlaubt." }, { status: 415 });
  }
  const body: unknown = await request.json().catch(() => null);
  const url = body && typeof body === "object" && "url" in body ? body.url : null;
  if (typeof url !== "string" || url.length > 2_000) {
    return Response.json({ error: "Bitte gib eine URL ein." }, { status: 400 });
  }
  // Next.js trägt hier die IP der Verbindung ein, wenn der Header fehlt. Hinter einem öffentlichen Server
  // muss der vorgeschaltete Proxy den Header überschreiben, sonst kann ihn jeder fälschen.
  const ip = request.headers.get("x-forwarded-for") ?? "unbekannt";
  let leave: (() => void) | undefined;
  try {
    leave = enter(ip);
    return Response.json(await audit(url));
  } catch (error) {
    if (error instanceof LimitError) return Response.json({ error: error.message }, { status: 429 });
    if (error instanceof BlockedAddressError) return Response.json({ error: error.message }, { status: 400 });
    if (error instanceof AuditError) return Response.json({ error: error.message }, { status: 502 });
    console.error(error);
    return Response.json({ error: "Unerwarteter Fehler." }, { status: 500 });
  } finally {
    leave?.();
  }
}
