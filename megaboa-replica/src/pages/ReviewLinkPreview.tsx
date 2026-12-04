import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { apiGetReviewLink } from "../lib/engagementApi";
import { businessName, businessSlug } from "../lib/scope";

/**
 * Public, unguarded route (/preview/review-link) that simulates what a
 * customer sees after scanning the QR code:
 *   Experience page → (positive) Review page / (negative) Contact page → Thank You
 */
type Stage = "experience" | "review" | "contact" | "thanks-public" | "thanks-private";

const STEPS: { id: Stage; title: string }[] = [
  { id: "experience", title: "Experience Page" },
  { id: "review", title: "Review Page" },
  { id: "contact", title: "Contact Page" },
  { id: "thanks-public", title: "Thank You (public)" },
  { id: "thanks-private", title: "Thank You (private)" },
];

export default function ReviewLinkPreview() {
  const { data: link } = useQuery({ queryKey: ["review-link"], queryFn: apiGetReviewLink });
  const shortUrl = link?.shortUrl ?? `review.${businessSlug()}.co/r/${businessSlug()}`;
  const [stage, setStage] = useState<Stage>("experience");
  const [rating, setRating] = useState(0);
  const [hover, setHover] = useState(0);
  const [reviewText, setReviewText] = useState("");
  const [message, setMessage] = useState("");

  function chooseRating(r: number) {
    setRating(r);
    setStage(r >= 4 ? "review" : "contact");
  }

  function restart() {
    setStage("experience");
    setRating(0);
    setReviewText("");
    setMessage("");
  }

  const stepIdx = STEPS.findIndex((s) => s.id === stage);

  return (
    <div className="fl">
      <div className="fl__chrome">
        <span className="fl__url">{shortUrl}</span>
        <a className="fl__close" href="/" >✕ close preview</a>
      </div>

      <div className="fl__stage">
        <div className="fl__dots">
          {STEPS.map((s, i) => (
            <span key={s.id} className={`fl__dot ${i === stepIdx ? "is-active" : ""}`} title={s.title} />
          ))}
        </div>

        {stage === "experience" && (
          <div className="fl__card">
            <div className="fl__logo">☀️ {businessName()}</div>
            <h1>How was your experience?</h1>
            <p className="muted">Your feedback helps us get better — it only takes a second.</p>
            <div className="fl__stars">
              {[1, 2, 3, 4, 5].map((s) => (
                <button
                  key={s}
                  className={`fl__star ${(hover || rating) >= s ? "is-on" : ""}`}
                  onMouseEnter={() => setHover(s)}
                  onMouseLeave={() => setHover(0)}
                  onClick={() => chooseRating(s)}
                  aria-label={`${s} stars`}
                >
                  ★
                </button>
              ))}
            </div>
            <p className="small muted">Tap a star to continue</p>
          </div>
        )}

        {stage === "review" && (
          <div className="fl__card">
            <div className="fl__logo">☀️ {businessName()}</div>
            <h1>Wonderful! Tell the world 🌟</h1>
            <p className="muted">
              You rated us {rating}★ — would you share that on Google? AI can help you draft it.
            </p>
            <div className="fl__ratingRow">
              {[1, 2, 3, 4, 5].map((s) => (
                <button key={s} className={`fl__star ${rating >= s ? "is-on" : ""}`} onClick={() => setRating(s)}>★</button>
              ))}
            </div>
            <textarea
              className="textarea"
              rows={4}
              placeholder="Write your review… (the AI Review Suggestion would pre-fill this)"
              value={reviewText}
              onChange={(e) => setReviewText(e.target.value)}
            />
            <div className="row">
              <button className="btn btn--brand" disabled={reviewText.trim().length < 5} onClick={() => setStage("thanks-public")}>
                Post review on Google →
              </button>
              <button className="btn btn--ghost" onClick={restart}>Start over</button>
            </div>
            <p className="small muted">Demo — no review is actually published.</p>
          </div>
        )}

        {stage === "contact" && (
          <div className="fl__card fl__card--private">
            <div className="fl__logo">☀️ {businessName()}</div>
            <h1>We're sorry we missed the mark</h1>
            <p className="muted">
              {rating > 0 ? `You rated us ${rating}★. ` : ""}Tell us what happened and management will reach out directly — this stays private.
            </p>
            <textarea
              className="textarea"
              rows={4}
              placeholder="What went wrong?"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
            />
            <div className="row">
              <button className="btn btn--brand" disabled={message.trim().length < 5} onClick={() => setStage("thanks-private")}>
                Send privately →
              </button>
              <button className="btn btn--ghost" onClick={restart}>Start over</button>
            </div>
          </div>
        )}

        {stage === "thanks-public" && (
          <div className="fl__card">
            <div className="fl__big">🎉</div>
            <h1>Thank you, {rating >= 4 ? "friend" : ""}!</h1>
            <p className="muted">Your {rating}★ review would now be live on Google. You're helping other customers discover us.</p>
            <button className="btn btn--ghost" onClick={restart}>Restart preview</button>
          </div>
        )}

        {stage === "thanks-private" && (
          <div className="fl__card">
            <div className="fl__big">💌</div>
            <h1>Message received</h1>
            <p className="muted">Your feedback went straight to management — we'll reply by email within 24 hours.</p>
            <button className="btn btn--ghost" onClick={restart}>Restart preview</button>
          </div>
        )}
      </div>

      <style>{`
        .fl { min-height: 100vh; background: #f2f4ee; font-family: var(--font-sans); }
        .fl__chrome { background: #fff; border-bottom: 1px solid var(--ds-main-border); display: flex; align-items: center; justify-content: space-between; padding: .55rem 1rem; }
        .fl__url { font-size: 12px; color: var(--ds-primary-50); background: var(--ds-primary-5); border-radius: 99px; padding: .2rem .8rem; }
        .fl__close { font-size: 12.5px; color: var(--ds-primary-50); }
        .fl__stage { display: flex; flex-direction: column; align-items: center; padding: 3rem 1rem; }
        .fl__dots { display: flex; gap: .4rem; margin-bottom: 1.4rem; }
        .fl__dot { width: 8px; height: 8px; border-radius: 50%; background: var(--ds-primary-10); }
        .fl__dot.is-active { background: var(--brand); transform: scale(1.35); }
        .fl__card { background: #fff; border-radius: 20px; box-shadow: var(--shadow-md); padding: 2.2rem 2rem; width: min(480px, 94vw); display: flex; flex-direction: column; gap: .9rem; text-align: center; align-items: center; }
        .fl__card--private { border-top: 4px solid var(--ds-info); }
        .fl__card h1 { font-size: 24px; }
        .fl__logo { font-weight: 800; color: var(--brand-dark); letter-spacing: .04em; }
        .fl__big { font-size: 46px; }
        .fl__stars, .fl__ratingRow { display: flex; gap: .3rem; }
        .fl__star { background: none; border: none; font-size: 40px; line-height: 1; color: var(--ds-primary-10); cursor: pointer; transition: color .1s, transform .1s; padding: .1rem; }
        .fl__star.is-on { color: #f5b400; }
        .fl__star:hover { transform: scale(1.15); }
        .fl__ratingRow .fl__star { font-size: 30px; }
        .fl__card .textarea { text-align: left; }
      `}</style>
    </div>
  );
}
