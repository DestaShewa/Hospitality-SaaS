'use client';

import { useRef, useState, type FormEvent } from 'react';

type FeedbackLanguage = 'en' | 'am';

const copy = {
  en: {
    title: 'Share feedback',
    description: 'Help us make your next visit even better.',
    anonymous: 'Your message is anonymous. We do not ask for your name or contact details.',
    rating: 'Rating (optional)',
    message: 'Your feedback',
    placeholder: 'Tell us about your experience…',
    submit: 'Send feedback',
    submitting: 'Sending…',
    success: 'Thank you. Your feedback was sent privately to the business.',
    genericError: 'We couldn’t send your feedback. Please try again.',
    rateLimitError: 'Too many submissions. Please wait a little before trying again.',
    validationError: 'Please check your message and try again.',
    unavailableError: 'Feedback is currently unavailable for this menu.',
    ratingLabel: (rating: number) => `Rate ${rating} out of 5`,
    clearRating: 'Clear rating',
    anonymousField: 'Leave this field empty',
  },
  am: {
    title: 'አስተያየት ይስጡ',
    description: 'ቀጣዩን ጉብኝትዎን የበለጠ ጥሩ እንድናደርግ ይርዱን።',
    anonymous: 'መልዕክትዎ ስም-አልባ ነው። ስምዎን ወይም የመገኛ መረጃዎን አንጠይቅም።',
    rating: 'ደረጃ (አማራጭ)',
    message: 'አስተያየትዎ',
    placeholder: 'ስለ ተሞክሮዎ ይንገሩን…',
    submit: 'አስተያየት ይላኩ',
    submitting: 'በመላክ ላይ…',
    success: 'እናመሰግናለን። አስተያየትዎ ለንግዱ በግል ተልኳል።',
    genericError: 'አስተያየትዎን መላክ አልተቻለም። እባክዎ እንደገና ይሞክሩ።',
    rateLimitError: 'ብዙ ጊዜ ሞክረዋል። እባክዎ ቆይተው እንደገና ይሞክሩ።',
    validationError: 'እባክዎ መልዕክትዎን ያረጋግጡና እንደገና ይሞክሩ።',
    unavailableError: 'ለዚህ ምናሌ አስተያየት መላክ አሁን አይቻልም።',
    ratingLabel: (rating: number) => `ከ5 ደረጃ ${rating}`,
    clearRating: 'ደረጃውን ያጽዱ',
    anonymousField: 'ይህን ቦታ ባዶ ይተዉት',
  },
} as const;

interface PublicFeedbackFormProps {
  slug: string;
  language: FeedbackLanguage;
}

export function PublicFeedbackForm({ slug, language }: PublicFeedbackFormProps) {
  const text = copy[language];
  const [message, setMessage] = useState('');
  const [rating, setRating] = useState<number | null>(null);
  const [honeypot, setHoneypot] = useState('');
  const [status, setStatus] = useState<'idle' | 'submitting' | 'success' | 'error'>('idle');
  const [errorMessage, setErrorMessage] = useState('');
  const submitting = useRef(false);
  const submissionKey = useRef<string | null>(null);

  async function submitFeedback(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current) return;

    submitting.current = true;
    setStatus('submitting');
    setErrorMessage('');

    try {
      submissionKey.current ??= crypto.randomUUID();
      const response = await fetch(`/api/public/menus/${encodeURIComponent(slug)}/feedback`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message,
          ...(rating === null ? {} : { rating }),
          locale: language === 'am' ? 'AM' : 'EN',
          submissionKey: submissionKey.current,
          website: honeypot,
        }),
      });

      const result = (await response.json()) as {
        error?: { code?: string; message?: string };
      };
      if (!response.ok) {
        const nextError =
          result.error?.code === 'RATE_LIMITED'
            ? text.rateLimitError
            : result.error?.code === 'INVALID_FEEDBACK'
              ? text.validationError
              : result.error?.code === 'MENU_NOT_AVAILABLE'
                ? text.unavailableError
                : text.genericError;
        setErrorMessage(nextError);
        setStatus('error');
        return;
      }

      setMessage('');
      setRating(null);
      setHoneypot('');
      submissionKey.current = null;
      setStatus('success');
    } catch {
      setErrorMessage(text.genericError);
      setStatus('error');
    } finally {
      submitting.current = false;
    }
  }

  function updateMessage(value: string) {
    setMessage(value);
    if (status === 'success' || status === 'error') setStatus('idle');
  }

  return (
    <section
      aria-labelledby="public-feedback-title"
      className="mt-10 rounded-3xl border border-stone-200 bg-white p-5 shadow-sm sm:p-7"
    >
      <div className="max-w-2xl">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-amber-700">
          {text.title}
        </p>
        <h2 id="public-feedback-title" className="mt-2 text-2xl font-semibold tracking-tight">
          {text.description}
        </h2>
        <p className="mt-2 text-sm leading-6 text-stone-600">{text.anonymous}</p>
      </div>

      <form onSubmit={submitFeedback} className="mt-6 max-w-2xl space-y-5">
        <fieldset>
          <legend className="text-sm font-semibold text-stone-800">{text.rating}</legend>
          <div className="mt-2 flex items-center gap-1">
            {[1, 2, 3, 4, 5].map((value) => (
              <button
                key={value}
                type="button"
                aria-label={text.ratingLabel(value)}
                aria-pressed={rating === value}
                onClick={() => {
                  setRating((previous) => (previous === value ? null : value));
                  if (status === 'success' || status === 'error') setStatus('idle');
                }}
                className={`inline-flex size-11 items-center justify-center rounded-full text-2xl transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-700 ${
                  rating !== null && value <= rating
                    ? 'text-amber-600'
                    : 'text-stone-300 hover:text-amber-500'
                }`}
              >
                <span aria-hidden="true">★</span>
              </button>
            ))}
            {rating !== null && (
              <button
                type="button"
                onClick={() => setRating(null)}
                className="ml-2 min-h-10 px-2 text-xs font-medium text-stone-600 underline underline-offset-2"
              >
                {text.clearRating}
              </button>
            )}
          </div>
        </fieldset>

        <div>
          <label htmlFor="public-feedback-message" className="text-sm font-semibold text-stone-800">
            {text.message}
          </label>
          <textarea
            id="public-feedback-message"
            required
            minLength={1}
            maxLength={1000}
            value={message}
            onChange={(event) => updateMessage(event.target.value)}
            placeholder={text.placeholder}
            lang={language}
            rows={5}
            className="mt-2 w-full resize-y rounded-xl border border-stone-300 bg-white px-3 py-3 text-sm leading-6 text-stone-900 outline-none placeholder:text-stone-400 focus-visible:border-amber-700 focus-visible:ring-3 focus-visible:ring-amber-700/15"
          />
          <p className="mt-1 text-right text-xs text-stone-500">{message.length}/1000</p>
        </div>

        <div
          aria-hidden="true"
          className="absolute -left-[10000px] top-auto size-px overflow-hidden"
        >
          <label htmlFor="public-feedback-website">{text.anonymousField}</label>
          <input
            id="public-feedback-website"
            name="website"
            type="text"
            tabIndex={-1}
            autoComplete="off"
            value={honeypot}
            onChange={(event) => setHoneypot(event.target.value)}
          />
        </div>

        <button
          type="submit"
          disabled={status === 'submitting'}
          className="inline-flex min-h-11 w-full items-center justify-center rounded-full bg-[#183d32] px-6 text-sm font-semibold text-white transition hover:bg-[#245443] disabled:cursor-wait disabled:opacity-60 sm:w-auto"
        >
          {status === 'submitting' ? text.submitting : text.submit}
        </button>

        <div aria-live="polite">
          {status === 'success' && (
            <p role="status" className="text-sm font-medium text-emerald-700">
              {text.success}
            </p>
          )}
          {status === 'error' && (
            <p role="alert" className="text-sm font-medium text-rose-700">
              {errorMessage}
            </p>
          )}
        </div>
      </form>
    </section>
  );
}
