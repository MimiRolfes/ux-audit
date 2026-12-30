import { notFound } from "next/navigation";
import { claims, readFrozen, readRating, SITES } from "../../../lib/evaluation.ts";
import { RatingView } from "./rating-view.tsx";

export const dynamic = "force-dynamic";

export default async function RatingPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const index = SITES.findIndex((site) => site.id === id);
  const frozen = index >= 0 ? readFrozen(id) : null;
  if (!frozen) notFound();
  const rating = readRating(id);
  return (
    <RatingView
      key={`${id}-${rating.fertig}`}
      id={id}
      host={new URL(SITES[index]!.url).hostname}
      next={SITES[index + 1]?.id ?? null}
      screenshots={frozen.report.screenshots}
      saved={rating}
      // Vor dem Abschluss verlassen die Hinweise den Server nicht. So bleibt die Bewertung blind.
      findings={rating.fertig ? claims(frozen) : []}
      kiPending={frozen.ki === null}
    />
  );
}
