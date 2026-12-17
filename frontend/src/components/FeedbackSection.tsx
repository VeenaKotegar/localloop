import { useState, type FormEvent } from 'react';
import { MessageSquarePlus, Star, CheckCircle2 } from 'lucide-react';
import { api, ApiError } from '../api/client';
import { useI18n } from '../i18n';
import type { FeedbackCategory, FeedbackOverview, UserRole } from '../types';

const FEEDBACK_CATEGORIES: readonly FeedbackCategory[] = [
  'Shopping Experience',
  'Delivery & Pickup',
  'Payment Gateway',
  'Retailer Tools',
  'Loyalty & Coins',
  'Chatbot & App',
  'Other',
];

interface FeedbackSectionProps {
  role: UserRole;
  overview: FeedbackOverview | null;
  onUpdated: (next: FeedbackOverview) => void;
  slim?: boolean;
}

export function FeedbackSection({
  role,
  overview,
  onUpdated,
  slim = false,
}: FeedbackSectionProps) {
  const { t, tf, regionLabel, feedbackCategoryLabel } = useI18n();
  const [rating, setRating] = useState(5);
  const [category, setCategory] = useState<FeedbackCategory>(
    role === 'retailer' ? 'Retailer Tools' : 'Shopping Experience',
  );
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setBusy(true);
    try {
      const updated = await api.submitFeedback({
        rating,
        category,
        comment: comment.trim(),
      });
      onUpdated(updated);
      setComment('');
      setSuccess(t.feedback.thankYou);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to submit feedback');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={`grid grid-cols-1 lg:grid-cols-12 ${slim ? 'gap-4' : 'gap-6'}`}>
      <div
        className={`lg:col-span-5 ${
          slim
            ? 'bg-white border border-zinc-200/90 rounded-xl p-4 shadow-sm'
            : 'bg-surface-container-lowest border border-outline-variant rounded-2xl p-6 shadow-sm'
        }`}
      >
        <div className="flex items-center gap-2.5 mb-2">
          <div
            className={`w-8 h-8 rounded-lg flex items-center justify-center ${
              slim
                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                : 'w-9 h-9 rounded-xl bg-secondary-container text-primary-container'
            }`}
          >
            <MessageSquarePlus className="w-4 h-4" />
          </div>
          <div>
            <h3 className={`font-headline font-bold ${slim ? 'text-sm text-zinc-950' : 'text-lg text-on-surface'}`}>
              {role === 'retailer' ? t.feedback.retailerTitle : t.feedback.customerTitle}
            </h3>
            <p className={`text-xs ${slim ? 'text-zinc-500' : 'text-on-surface-variant'}`}>
              {t.feedback.subtitle}
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {error && (
            <div className="p-3 rounded-xl bg-error-container text-on-error-container text-xs font-medium">
              {error}
            </div>
          )}
          {success && (
            <div className="p-3 rounded-xl bg-secondary-container text-on-secondary-fixed text-xs font-semibold flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{success}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-on-surface-variant mb-2">
              {tf(t.feedback.ratingLabel, { rating })}
            </label>
            <div className="flex items-center gap-2">
              {[1, 2, 3, 4, 5].map((value) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setRating(value)}
                  aria-label={`Rate ${value} stars`}
                  className={`p-2 rounded-xl border transition-colors ${
                    value <= rating
                      ? 'bg-amber/15 border-amber text-amber'
                      : 'bg-surface border-outline-variant text-on-surface-variant hover:bg-surface-container'
                  }`}
                >
                  <Star
                    className={`w-5 h-5 ${value <= rating ? 'fill-amber text-amber' : ''}`}
                  />
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-on-surface-variant mb-1">
              {t.feedback.areaLabel}
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as FeedbackCategory)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-outline-variant bg-surface text-sm focus:outline-none focus:ring-2 focus:ring-primary-container"
            >
              {FEEDBACK_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {t.feedbackCategories[c]}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-on-surface-variant mb-1">
              {t.feedback.commentsLabel}
            </label>
            <textarea
              required
              minLength={5}
              rows={4}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder={
                role === 'retailer'
                  ? t.feedback.placeholderRetailer
                  : t.feedback.placeholderCustomer
              }
              className="w-full px-3.5 py-2.5 rounded-xl border border-outline-variant bg-surface text-sm focus:outline-none focus:ring-2 focus:ring-primary-container"
            />
          </div>

          <button
            type="submit"
            disabled={busy}
            className={`w-full py-2.5 rounded-lg font-headline font-bold text-xs sm:text-sm transition-colors disabled:opacity-60 ${
              slim
                ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                : 'bg-primary-container hover:bg-primary text-on-primary rounded-xl py-3'
            }`}
          >
            {busy ? t.feedback.submittingBtn : t.feedback.submitBtn}
          </button>
        </form>
      </div>

      <div className="lg:col-span-7 space-y-3.5">
        <div className="grid grid-cols-2 gap-3">
          <div
            className={
              slim
                ? 'bg-white border border-zinc-200/90 rounded-xl p-4 shadow-sm'
                : 'bg-surface-container-lowest border border-outline-variant rounded-2xl p-5 shadow-sm'
            }
          >
            <p className={`text-xs font-semibold ${slim ? 'text-zinc-500' : 'text-on-surface-variant'}`}>
              {t.feedback.platformRating}
            </p>
            <div className="mt-1 flex items-center gap-2">
              <span
                className={`font-headline text-2xl sm:text-3xl font-extrabold tabular-nums ${
                  slim ? 'text-zinc-950' : 'text-primary-container'
                }`}
              >
                {overview ? overview.averageRating.toFixed(1) : '5.0'}
              </span>
              <Star className="w-5 h-5 fill-amber text-amber" />
            </div>
          </div>
          <div
            className={
              slim
                ? 'bg-white border border-zinc-200/90 rounded-xl p-4 shadow-sm'
                : 'bg-surface-container-lowest border border-outline-variant rounded-2xl p-5 shadow-sm'
            }
          >
            <p className={`text-xs font-semibold ${slim ? 'text-zinc-500' : 'text-on-surface-variant'}`}>
              {t.feedback.verifiedReviews}
            </p>
            <p
              className={`mt-1 font-headline text-2xl sm:text-3xl font-extrabold tabular-nums ${
                slim ? 'text-zinc-950' : 'text-on-surface'
              }`}
            >
              {overview?.totalCount ?? 0}
            </p>
          </div>
        </div>

        <div
          className={
            slim
              ? 'bg-white border border-zinc-200/90 rounded-xl p-4 shadow-sm'
              : 'bg-surface-container-lowest border border-outline-variant rounded-2xl p-6 shadow-sm'
          }
        >
          <h4 className="font-headline font-bold text-base text-on-surface mb-4">
            {t.feedback.communityPulse}
          </h4>
          {!overview || overview.recentFeedback.length === 0 ? (
            <p className="text-sm text-on-surface-variant">
              {t.feedback.noFeedback}
            </p>
          ) : (
            <div className="space-y-3 max-h-[26rem] overflow-y-auto pr-1">
              {overview.recentFeedback.map((entry) => (
                <div
                  key={entry.id}
                  className="p-4 rounded-xl border border-outline-variant bg-surface-container-low/60"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-sm text-on-surface">
                        {entry.authorName}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                          entry.role === 'retailer'
                            ? 'bg-tertiary-fixed text-tertiary'
                            : 'bg-secondary-container text-primary-container'
                        }`}
                      >
                        {entry.role === 'retailer' ? t.feedback.shopOwnerRole : t.feedback.customerRole}
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-surface-container text-[11px] text-on-surface-variant">
                        {regionLabel(entry.region)}
                      </span>
                    </div>
                    <div className="flex items-center gap-1 text-xs font-bold text-amber tabular-nums">
                      <Star className="w-3.5 h-3.5 fill-amber text-amber" />
                      <span>{entry.rating}.0</span>
                    </div>
                  </div>
                  <p className="text-[11px] font-semibold text-primary-container mb-1">
                    {feedbackCategoryLabel(entry.category)}
                  </p>
                  <p className="text-xs text-on-surface-variant leading-relaxed">
                    {entry.comment}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
