import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { apiGetReviewLink } from "../lib/engagementApi";
import { businessName, businessSlug } from "../lib/scope";

/**
 * Public, unguarded route (/preview/review-link) that simulates what a
 * customer sees after scanning the QR code:
 *   Experience page → (positive) Review page / (negative) Contact page → Thank You
 */
type Stage = "experience" | "review" | "contact" | "thanks-public" | "thanks-private";

const STEPS: { id: Stage; title: string }[] = [
  { id: "experience", title: "stepExperience" },
  { id: "review", title: "stepReview" },
  { id: "contact", title: "stepContact" },
  { id: "thanks-public", title: "stepThanksPublic" },
  { id: "thanks-private", title: "stepThanksPrivate" },
];

export default function ReviewLinkPreview() {
  const { t } = useTranslation();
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
        <a className="fl__close" href="/" >{t("link.closePreview")}</a>
      </div>

      <div className="fl__stage">
        <div className="fl__dots">
          {STEPS.map((s, i) => (
            <span key={s.id} className={`fl__dot ${i === stepIdx ? "is-active" : ""}`} title={t(`link.${s.title}`)} />
          ))}
        </div>

        {stage === "experience" && (
          <div className="fl__card">
            <div className="fl__logo">☀️ {businessName()}</div>
            <h1>{t("link.expTitle")}</h1>
            <p className="muted">{t("link.expBody")}</p>
            <div className="fl__stars">
              {[1, 2, 3, 4, 5].map((s) => (
                <button
                  key={s}
                  className={`fl__star ${(hover || rating) >= s ? "is-on" : ""}`}
                  onMouseEnter={() => setHover(s)}
                  onMouseLeave={() => setHover(0)}
                  onClick={() => chooseRating(s)}
                  aria-label={t("link.starsAria", { n: s })}
                >
                  ★
                </button>
              ))}
            </div>
            <p className="small muted">{t("link.tapStar")}</p>
          </div>
        )}

        {stage === "review" && (
          <div className="fl__card">
            <div className="fl__logo">☀️ {businessName()}</div>
            <h1>{t("link.reviewTitle")}</h1>
            <p className="muted">
              {t("link.reviewBody", { n: rating })}
            </p>
            <div className="fl__ratingRow">
              {[1, 2, 3, 4, 5].map((s) => (
                <button key={s} className={`fl__star ${rating >= s ? "is-on" : ""}`} onClick={() => setRating(s)}>★</button>
              ))}
            </div>
            <textarea
              className="textarea"
              rows={4}
              placeholder={t("link.reviewPlaceholder")}
              value={reviewText}
              onChange={(e) => setReviewText(e.target.value)}
            />
            <div className="row">
              <button className="btn btn--brand" disabled={reviewText.trim().length < 5} onClick={() => setStage("thanks-public")}>
                {t("link.postOnGoogle")}
              </button>
              <button className="btn btn--ghost" onClick={restart}>{t("link.startOver")}</button>
            </div>
            <p className="small muted">{t("link.demoNote")}</p>
          </div>
        )}

        {stage === "contact" && (
          <div className="fl__card fl__card--private">
            <div className="fl__logo">☀️ {businessName()}</div>
            <h1>{t("link.sorryTitle")}</h1>
            <p className="muted">
              {rating > 0 ? t("link.ratedPrefix", { n: rating }) : ""}{t("link.sorryBody")}
            </p>
            <textarea
              className="textarea"
              rows={4}
              placeholder={t("link.whatWrong")}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
            />
            <div className="row">
              <button className="btn btn--brand" disabled={message.trim().length < 5} onClick={() => setStage("thanks-private")}>
                {t("link.sendPrivately")}
              </button>
              <button className="btn btn--ghost" onClick={restart}>{t("link.startOver")}</button>
            </div>
          </div>
        )}

        {stage === "thanks-public" && (
          <div className="fl__card">
            <div className="fl__big">🎉</div>
            <h1>{t("link.thanksPublicTitle", { name: rating >= 4 ? t("link.friend") : "" })}</h1>
            <p className="muted">{t("link.thanksPublicBody", { n: rating })}</p>
            <button className="btn btn--ghost" onClick={restart}>{t("link.restartPreview")}</button>
          </div>
        )}

        {stage === "thanks-private" && (
          <div className="fl__card">
            <div className="fl__big">💌</div>
            <h1>{t("link.thanksPrivateTitle")}</h1>
            <p className="muted">{t("link.thanksPrivateBody")}</p>
            <button className="btn btn--ghost" onClick={restart}>{t("link.restartPreview")}</button>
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
