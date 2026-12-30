import { checkChange, Rating, readRating, SITES, writeRating } from "../../../../lib/evaluation.ts";

export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!SITES.some((site) => site.id === id)) return Response.json({ error: "Unbekannte Seite." }, { status: 404 });
  if (!request.headers.get("content-type")?.startsWith("application/json")) {
    return Response.json({ error: "Nur JSON ist erlaubt." }, { status: 415 });
  }
  const rating = Rating.safeParse(await request.json().catch(() => null));
  if (!rating.success) return Response.json({ error: "Die Bewertung ist unvollständig." }, { status: 400 });
  const problem = checkChange(readRating(id), rating.data);
  if (problem) return Response.json({ error: problem }, { status: 409 });
  writeRating(id, rating.data);
  return Response.json({ ok: true });
}
