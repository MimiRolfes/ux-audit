import { BlockedAddressError } from "../../../lib/address.ts";
import { audit, AuditError } from "../../../lib/audit.ts";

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
  try {
    return Response.json(await audit(url));
  } catch (error) {
    if (error instanceof BlockedAddressError) return Response.json({ error: error.message }, { status: 400 });
    if (error instanceof AuditError) return Response.json({ error: error.message }, { status: 502 });
    console.error(error);
    return Response.json({ error: "Unerwarteter Fehler." }, { status: 500 });
  }
}
