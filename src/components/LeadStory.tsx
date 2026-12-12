import { useState } from "react";
import type { Lead } from "../api/client";
import { timeAgo } from "../lib/format";

/**
 * The section's biggest story, laid out like a newspaper lead: picture, large headline, the full ingress
 * and the same story from other sources. The backend picks it from the AI importance rating plus coverage.
 */
export function LeadStory({ lead }: { lead: Lead }) {
  const a = lead.article;
  // A hotlinked picture can disappear (moved, blocked); then the lead simply goes without it.
  const [imageFailed, setImageFailed] = useState(false);
  const image = a.image_url && !imageFailed ? a.image_url : null;
  const watched = a.watched ?? [];
  const related = lead.related ?? [];

  return (
    <article className={image ? "lead" : "lead no-image"} aria-label="Huvudnyhet">
      {image && (
        <a href={a.url} target="_blank" rel="noreferrer" className="lead-image" tabIndex={-1} aria-hidden="true">
          {/* no-referrer: the news site doesn't learn which page the reader came from */}
          <img src={image} alt="" referrerPolicy="no-referrer" onError={() => setImageFailed(true)} />
        </a>
      )}
      <div className="lead-body">
        <p className="lead-kicker">
          Huvudnyhet
          {watched.map((w) => (
            <span key={w} className="chip">
              {w}
            </span>
          ))}
        </p>
        <h2 className="lead-title">
          <a href={a.url} target="_blank" rel="noreferrer">
            {a.title}
          </a>
        </h2>
        {a.summary && <p className="lead-summary">{a.summary}</p>}
        <p className="article-meta">
          {a.source && <span>{a.source}</span>}
          <time dateTime={a.published_at}>{timeAgo(a.published_at)}</time>
          {a.importance != null && (
            <span className={a.importance >= 7 ? "importance high" : "importance"} title={a.importance_reason ?? ""}>
              {a.importance}/10
            </span>
          )}
        </p>
        <a href={a.url} target="_blank" rel="noreferrer" className="lead-more">
          Läs hela artikeln{a.source ? ` hos ${a.source}` : ""} →
        </a>
        {related.length > 0 && (
          <div className="lead-related">
            <h3>Mer om detta</h3>
            <ul>
              {related.map((r) => (
                <li key={r.url}>
                  <a href={r.url} target="_blank" rel="noreferrer">
                    {r.title}
                  </a>
                  {r.source && <span className="muted"> · {r.source}</span>}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </article>
  );
}
