'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { BellRing, ConciergeBell, Utensils } from 'lucide-react';

type RequestStatus = 'NEW' | 'ACKNOWLEDGED' | 'COMPLETED' | 'CANCELLED';
type RequestType = 'ORDER' | 'ASSISTANCE';

interface RequestRecord {
  id: string;
  type: RequestType;
  status: RequestStatus;
  guestName: string | null;
  tableReference: string | null;
  roomReference: string | null;
  notes: string | null;
  currency: string;
  totalAmount: string | null;
  createdAt: string;
  updatedAt: string;
  menu: { nameEn: string };
  items: Array<{
    id: string;
    name: string;
    quantity: number;
    selectedOptions: string[];
    unitPrice: string;
    lineTotal: string;
  }>;
}

interface GuestRequestManagerProps {
  businessId: string;
  timeZone: string;
  requests: RequestRecord[];
  summary: { total: number; new: number; acknowledged: number; completed: number; cancelled: number };
  filter: 'ALL' | RequestStatus;
  page: number;
  totalPages: number;
}

const statusLabels: Record<RequestStatus, string> = {
  NEW: 'New',
  ACKNOWLEDGED: 'Acknowledged',
  COMPLETED: 'Completed',
  CANCELLED: 'Cancelled',
};

const statusClasses: Record<RequestStatus, string> = {
  NEW: 'border-amber-200 bg-amber-50 text-amber-800',
  ACKNOWLEDGED: 'border-blue-200 bg-blue-50 text-blue-800',
  COMPLETED: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  CANCELLED: 'border-stone-200 bg-stone-100 text-stone-700',
};

const nextStatuses: Record<RequestStatus, RequestStatus[]> = {
  NEW: ['ACKNOWLEDGED', 'CANCELLED'],
  ACKNOWLEDGED: ['COMPLETED', 'CANCELLED'],
  COMPLETED: [],
  CANCELLED: [],
};

function formatCurrency(value: string, currency: string) {
  return new Intl.NumberFormat('en', { style: 'currency', currency }).format(Number(value));
}

function formatDate(value: string, timeZone: string) {
  return new Intl.DateTimeFormat('en', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone,
  }).format(new Date(value));
}

export function GuestRequestManager({
  businessId,
  timeZone,
  requests,
  summary,
  filter,
  page,
  totalPages,
}: GuestRequestManagerProps) {
  const router = useRouter();
  const [records, setRecords] = useState(requests);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [message, setMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  async function updateStatus(requestId: string, status: RequestStatus) {
    setUpdatingId(requestId);
    setMessage('');
    setErrorMessage('');
    try {
      const response = await fetch(
        `/api/dashboard/${encodeURIComponent(businessId)}/requests/${encodeURIComponent(requestId)}`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status }),
        }
      );
      const result = (await response.json()) as {
        error?: string;
        request?: { status: RequestStatus };
      };
      if (!response.ok) throw new Error(result.error ?? 'Unable to update this request.');

      setRecords((current) =>
        current.map((request) =>
          request.id === requestId
            ? { ...request, status: result.request?.status ?? status, updatedAt: new Date().toISOString() }
            : request
        )
      );
      setMessage('Request status updated.');
      router.refresh();
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Unable to update this request.');
    } finally {
      setUpdatingId(null);
    }
  }

  function navigate(nextPage: number, nextFilter = filter) {
    router.push(`/dashboard/${businessId}/requests?status=${nextFilter}&page=${nextPage}`);
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        {[
          ['Total', summary.total],
          ['New', summary.new],
          ['Acknowledged', summary.acknowledged],
          ['Completed', summary.completed],
          ['Cancelled', summary.cancelled],
        ].map(([label, value]) => (
          <div key={String(label)} className="rounded-xl border border-stone-200 bg-white p-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-stone-500">{label}</p>
            <p className="mt-2 text-2xl font-semibold text-stone-900">{value}</p>
          </div>
        ))}
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <label className="flex items-center gap-2 text-sm text-stone-700">
          <span className="font-medium">Filter requests</span>
          <select
            value={filter}
            onChange={(event) => navigate(1, event.target.value as typeof filter)}
            className="min-h-10 rounded-lg border border-stone-300 bg-white px-3"
          >
            <option value="ALL">All requests</option>
            <option value="NEW">New</option>
            <option value="ACKNOWLEDGED">Acknowledged</option>
            <option value="COMPLETED">Completed</option>
            <option value="CANCELLED">Cancelled</option>
          </select>
        </label>
        <p className="text-xs text-stone-500">Newest requests first · prices are captured when submitted</p>
      </div>

      {(message || errorMessage) && (
        <p role={errorMessage ? 'alert' : 'status'} className={`text-sm ${errorMessage ? 'text-rose-700' : 'text-emerald-700'}`}>
          {errorMessage || message}
        </p>
      )}

      {records.length === 0 ? (
        <section className="flex min-h-48 flex-col items-center justify-center rounded-xl border border-dashed border-stone-300 bg-white p-6 text-center">
          <ConciergeBell className="size-8 text-stone-400" aria-hidden="true" />
          <h3 className="mt-3 font-medium text-stone-900">No guest requests in this view</h3>
          <p className="mt-1 text-sm text-stone-500">New orders and assistance requests will appear here.</p>
        </section>
      ) : (
        <div className="space-y-4">
          {records.map((request) => (
            <article key={request.id} className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm sm:p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex min-w-0 items-start gap-3">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-stone-100 text-stone-700">
                    {request.type === 'ORDER' ? (
                      <Utensils className="size-5" aria-hidden="true" />
                    ) : (
                      <BellRing className="size-5" aria-hidden="true" />
                    )}
                  </span>
                  <div className="min-w-0">
                    <h2 className="font-semibold text-stone-900">
                      {request.type === 'ORDER' ? 'Order request' : 'Staff assistance'}
                      {request.guestName ? ` · ${request.guestName}` : ''}
                    </h2>
                    <p className="mt-1 text-sm text-stone-600">
                      {request.menu.nameEn}
                    </p>
                    <p className="mt-1 text-xs text-stone-500">
                      {[
                        request.tableReference ? `Table ${request.tableReference}` : null,
                        request.roomReference ? `Room ${request.roomReference}` : null,
                        formatDate(request.createdAt, timeZone),
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </p>
                  </div>
                </div>
                <span className={`rounded-full border px-3 py-1 text-xs font-semibold ${statusClasses[request.status]}`}>
                  {statusLabels[request.status]}
                </span>
              </div>

              {request.items.length > 0 && (
                <div className="mt-4 rounded-xl bg-stone-50 p-3 sm:p-4">
                  <ul className="space-y-3">
                    {request.items.map((item) => (
                      <li key={item.id} className="flex items-start justify-between gap-4 text-sm">
                        <div>
                          <p className="font-medium text-stone-900">{item.quantity} × {item.name}</p>
                          {item.selectedOptions.length > 0 && (
                            <p className="mt-1 text-xs text-stone-600">{item.selectedOptions.join(' · ')}</p>
                          )}
                        </div>
                        <span className="shrink-0 text-stone-700">
                          {formatCurrency(item.lineTotal, request.currency)}
                        </span>
                      </li>
                    ))}
                  </ul>
                  {request.totalAmount !== null && (
                    <p className="mt-3 border-t border-stone-200 pt-3 text-right text-sm font-semibold text-stone-900">
                      Request total: {formatCurrency(request.totalAmount, request.currency)}
                    </p>
                  )}
                  <p className="mt-2 text-xs text-stone-500">This is a request only; it is not a payment or confirmed POS order.</p>
                </div>
              )}

              {request.notes && (
                <p className="mt-4 whitespace-pre-wrap rounded-xl border border-stone-200 p-3 text-sm leading-6 text-stone-700">
                  {request.notes}
                </p>
              )}

              {nextStatuses[request.status].length > 0 && (
                <div className="mt-4 flex flex-wrap gap-2">
                  {nextStatuses[request.status].map((status) => (
                    <button
                      key={status}
                      type="button"
                      disabled={updatingId === request.id}
                      onClick={() => updateStatus(request.id, status)}
                      className={`min-h-10 rounded-lg px-4 text-sm font-semibold transition disabled:opacity-50 ${
                        status === 'CANCELLED'
                          ? 'border border-stone-300 text-stone-700 hover:bg-stone-50'
                          : 'bg-[#183d32] text-white hover:bg-[#245443]'
                      }`}
                    >
                      {updatingId === request.id
                        ? 'Updating…'
                        : status === 'ACKNOWLEDGED'
                          ? 'Acknowledge'
                          : status === 'COMPLETED'
                            ? 'Mark completed'
                            : 'Cancel'}
                    </button>
                  ))}
                </div>
              )}
            </article>
          ))}
        </div>
      )}

      {totalPages > 1 && (
        <nav aria-label="Guest request pagination" className="flex items-center justify-between">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => navigate(page - 1)}
            className="min-h-10 rounded-lg border border-stone-300 bg-white px-3 text-sm disabled:opacity-40"
          >
            Previous
          </button>
          <span className="text-sm text-stone-500">Page {page} of {totalPages}</span>
          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => navigate(page + 1)}
            className="min-h-10 rounded-lg border border-stone-300 bg-white px-3 text-sm disabled:opacity-40"
          >
            Next
          </button>
        </nav>
      )}
    </div>
  );
}
