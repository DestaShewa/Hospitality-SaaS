'use client';

import { useState, type ChangeEvent } from 'react';
import { useRouter } from 'next/navigation';
import { MessageSquareText, Star } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

type FeedbackStatus = 'OPEN' | 'IN_PROGRESS' | 'RESOLVED';
type FeedbackRecord = {
  id: string;
  rating: number | null;
  message: string;
  locale: 'EN' | 'AM' | null;
  status: FeedbackStatus;
  createdAt: Date;
  updatedAt: Date;
};

interface FeedbackManagerProps {
  businessId: string;
  feedback: FeedbackRecord[];
  userRole: 'OWNER' | 'MANAGER' | 'STAFF';
  summary: { total: number; open: number; inProgress: number; resolved: number };
  filter: 'ALL' | FeedbackStatus;
  page: number;
  totalPages: number;
}

const statusLabels: Record<FeedbackStatus, string> = {
  OPEN: 'Open',
  IN_PROGRESS: 'In progress',
  RESOLVED: 'Resolved',
};

const statusClasses: Record<FeedbackStatus, string> = {
  OPEN: 'bg-amber-50 text-amber-800 border-amber-200',
  IN_PROGRESS: 'bg-blue-50 text-blue-800 border-blue-200',
  RESOLVED: 'bg-emerald-50 text-emerald-800 border-emerald-200',
};

export function FeedbackManager({
  businessId,
  feedback,
  userRole,
  summary,
  filter,
  page,
  totalPages,
}: FeedbackManagerProps) {
  const router = useRouter();
  const [records, setRecords] = useState(feedback);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [message, setMessage] = useState('');
  const canUpdate = userRole === 'OWNER' || userRole === 'MANAGER';

  function updateFilter(event: ChangeEvent<HTMLSelectElement>) {
    const nextFilter = event.target.value;
    router.push(`/dashboard/${businessId}/feedback?status=${nextFilter}&page=1`);
  }

  async function updateStatus(feedbackId: string, status: FeedbackStatus) {
    if (!canUpdate) return;
    setUpdatingId(feedbackId);
    setMessage('');

    try {
      const response = await fetch(
        `/api/dashboard/${encodeURIComponent(businessId)}/feedback/${encodeURIComponent(feedbackId)}`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status }),
        }
      );
      const result = (await response.json()) as { error?: string; feedback?: { status: FeedbackStatus } };
      if (!response.ok) throw new Error(result.error ?? 'Unable to update feedback.');

      setRecords((current) =>
        current.map((item) =>
          item.id === feedbackId
            ? { ...item, status: result.feedback?.status ?? status, updatedAt: new Date() }
            : item
        )
      );
      setMessage('Feedback status updated.');
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Unable to update feedback.');
    } finally {
      setUpdatingId(null);
    }
  }

  const selected = records.find((item) => item.id === selectedId) ?? null;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          ['Total', summary.total],
          ['Open', summary.open],
          ['In progress', summary.inProgress],
          ['Resolved', summary.resolved],
        ].map(([label, value]) => (
          <Card key={String(label)} className="border-stone-200 bg-white">
            <CardContent className="p-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-stone-500">{label}</p>
              <p className="mt-2 text-2xl font-semibold text-stone-900">{value}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <label className="flex items-center gap-2 text-sm text-stone-700">
          <span className="font-medium">Filter</span>
          <select
            value={filter}
            onChange={updateFilter}
            className="min-h-10 rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm"
          >
            <option value="ALL">All feedback</option>
            <option value="OPEN">Open</option>
            <option value="IN_PROGRESS">In progress</option>
            <option value="RESOLVED">Resolved</option>
          </select>
        </label>
        <p className="text-xs text-stone-500">Newest submissions first</p>
      </div>

      {message && (
        <p
          aria-live="polite"
          className={`text-sm ${message === 'Feedback status updated.' ? 'text-emerald-700' : 'text-rose-700'}`}
        >
          {message}
        </p>
      )}

      {records.length === 0 ? (
        <Card className="border-dashed border-stone-300 bg-white">
          <CardContent className="flex min-h-48 flex-col items-center justify-center text-center">
            <MessageSquareText className="size-8 text-stone-400" />
            <p className="mt-3 font-medium text-stone-900">No feedback in this view</p>
            <p className="mt-1 text-sm text-stone-500">
              New anonymous submissions will appear here.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
          <div className="space-y-3">
            {records.map((item) => (
              <Card
                key={item.id}
                className={`border transition ${selectedId === item.id ? 'border-stone-500 shadow-sm' : 'border-stone-200'}`}
              >
                <CardContent className="p-4 sm:p-5">
                  <div className="flex items-start justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => setSelectedId(item.id)}
                      className="min-w-0 flex-1 text-left"
                    >
                      <p className="line-clamp-3 text-sm leading-6 text-stone-800">{item.message}</p>
                    </button>
                    <span className={`shrink-0 rounded-full border px-2.5 py-1 text-xs font-semibold ${statusClasses[item.status]}`}>
                      {statusLabels[item.status]}
                    </span>
                  </div>
                  <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-stone-500">
                    {item.rating ? (
                      <span className="inline-flex items-center gap-1">
                        <Star className="size-3.5 fill-amber-400 text-amber-400" />
                        {item.rating}/5
                      </span>
                    ) : (
                      <span>No rating</span>
                    )}
                    <time dateTime={item.createdAt.toISOString()}>
                      {item.createdAt.toLocaleString()}
                    </time>
                  </div>
                  {canUpdate ? (
                    <div className="mt-4">
                      <label className="text-xs font-medium text-stone-600">
                        Status
                        <select
                          value={item.status}
                          disabled={updatingId === item.id}
                          onChange={(event) => updateStatus(item.id, event.target.value as FeedbackStatus)}
                          className="ml-2 min-h-9 rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-sm text-stone-900"
                        >
                          <option value="OPEN">Open</option>
                          <option value="IN_PROGRESS">In progress</option>
                          <option value="RESOLVED">Resolved</option>
                        </select>
                      </label>
                    </div>
                  ) : (
                    <p className="mt-4 text-xs text-stone-500">Staff members have read-only feedback access.</p>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>

          {selected && (
            <Card className="h-fit border-stone-200 bg-white lg:sticky lg:top-24">
              <CardHeader>
                <CardTitle className="text-base">Feedback details</CardTitle>
                <CardDescription>Anonymous submission</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4 text-sm">
                <p className="whitespace-pre-wrap leading-7 text-stone-800">{selected.message}</p>
                <div className="border-t border-stone-200 pt-4 space-y-2 text-xs text-stone-600">
                  <p><strong>Rating:</strong> {selected.rating ? `${selected.rating}/5` : 'Not provided'}</p>
                  <p><strong>Status:</strong> {statusLabels[selected.status]}</p>
                  <p><strong>Submitted:</strong> {selected.createdAt.toLocaleString()}</p>
                  <p><strong>Feedback ID:</strong> <span className="break-all">{selected.id}</span></p>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      )}

      {totalPages > 1 && (
        <nav aria-label="Feedback pagination" className="flex items-center justify-between">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => router.push(`/dashboard/${businessId}/feedback?status=${filter}&page=${page - 1}`)}
            className="min-h-10 rounded-lg border border-stone-300 bg-white px-3 text-sm disabled:opacity-40"
          >
            Previous
          </button>
          <span className="text-sm text-stone-500">Page {page} of {totalPages}</span>
          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => router.push(`/dashboard/${businessId}/feedback?status=${filter}&page=${page + 1}`)}
            className="min-h-10 rounded-lg border border-stone-300 bg-white px-3 text-sm disabled:opacity-40"
          >
            Next
          </button>
        </nav>
      )}
    </div>
  );
}
