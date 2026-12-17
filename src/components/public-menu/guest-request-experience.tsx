'use client';

import {
  createContext,
  useContext,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from 'react';
import type { PublicMenuItem } from '@/modules/menu/public-menu-service';

type Language = 'en' | 'am';
type RequestType = 'ORDER' | 'ASSISTANCE';

const copy = {
  en: {
    add: 'Add to order',
    added: 'Added',
    panelTitle: 'Order or ask for help',
    orderType: 'Order request',
    helpType: 'Ask staff for assistance',
    emptyCart: 'Add available items from the menu to request an order.',
    quantity: 'Quantity',
    remove: 'Remove',
    guestName: 'Name (optional)',
    table: 'Table (optional)',
    room: 'Room (optional)',
    notes: 'Note for staff (optional)',
    notesPlaceholder: 'Add a preference or tell staff what you need.',
    submitOrder: 'Send order request',
    submitHelp: 'Request staff assistance',
    submitting: 'Sending…',
    successOrder: 'Your order request was sent to the team. Please wait for confirmation.',
    successHelp: 'Your request was sent to the team.',
    rateLimit: 'Too many requests. Please wait a little and try again.',
    invalid: 'Please review your selections and try again.',
    unavailable: 'This menu is temporarily unavailable for requests.',
    genericError: 'We could not send your request. Please try again.',
    choices: 'Choose options',
    required: 'Required',
    submit: 'Send request',
    honeypot: 'Leave this field empty',
  },
  am: {
    add: 'ወደ ትዕዛዝ ጨምር',
    added: 'ተጨምሯል',
    panelTitle: 'ትዕዛዝ ወይም እርዳታ ይጠይቁ',
    orderType: 'የትዕዛዝ ጥያቄ',
    helpType: 'የሰራተኛ እርዳታ ይጠይቁ',
    emptyCart: 'ትዕዛዝ ለመጠየቅ ከምናሌው የሚገኙ ምግቦችን ይጨምሩ።',
    quantity: 'ብዛት',
    remove: 'አስወግድ',
    guestName: 'ስም (አማራጭ)',
    table: 'ጠረጴዛ (አማራጭ)',
    room: 'ክፍል (አማራጭ)',
    notes: 'ለሰራተኞች መልዕክት (አማራጭ)',
    notesPlaceholder: 'ምርጫዎን ወይም ጥያቄዎን ይጻፉ።',
    submitOrder: 'የትዕዛዝ ጥያቄ ይላኩ',
    submitHelp: 'የሰራተኛ እርዳታ ይጠይቁ',
    submitting: 'በመላክ ላይ…',
    successOrder: 'የትዕዛዝ ጥያቄዎ ለሰራተኞች ተልኳል። ማረጋገጫ እስኪደርስ ይጠብቁ።',
    successHelp: 'ጥያቄዎ ለሰራተኞች ተልኳል።',
    rateLimit: 'ብዙ ጥያቄዎች ተልከዋል። እባክዎ ቆይተው እንደገና ይሞክሩ።',
    invalid: 'እባክዎ ምርጫዎችዎን ያረጋግጡና እንደገና ይሞክሩ።',
    unavailable: 'ይህ ምናሌ ለጥያቄ በጊዜያዊነት አይገኝም።',
    genericError: 'ጥያቄዎን መላክ አልተቻለም። እባክዎ እንደገና ይሞክሩ።',
    choices: 'ምርጫዎችን ይምረጡ',
    required: 'አስፈላጊ',
    submit: 'ጥያቄ ይላኩ',
    honeypot: 'ይህን ቦታ ባዶ ይተዉት',
  },
} as const;

interface CartLine {
  item: PublicMenuItem;
  quantity: number;
  selectedOptionIds: string[];
}

interface RequestContextValue {
  addItem: (item: PublicMenuItem) => void;
  isAdded: (itemId: string) => boolean;
}

const RequestContext = createContext<RequestContextValue | null>(null);

function useRequestContext() {
  const context = useContext(RequestContext);
  if (!context) throw new Error('Guest request controls must be inside their provider.');
  return context;
}

export function AddToOrderButton({
  item,
  language,
}: {
  item: PublicMenuItem;
  language: Language;
}) {
  const { addItem, isAdded } = useRequestContext();
  const text = copy[language];
  const added = isAdded(item.id);
  const requiredChoicesUnavailable = item.optionGroups.some(
    (group) => group.isRequired && group.options.length < Math.max(group.minSelections, 1)
  );
  const disabled = !item.isAvailable || requiredChoicesUnavailable;

  return (
    <button
      type="button"
      disabled={disabled}
      onClick={() => addItem(item)}
      aria-label={`${added ? text.added : text.add}: ${language === 'am' ? item.nameAm || item.nameEn : item.nameEn}`}
      className="mt-3 min-h-10 rounded-full border border-[#183d32] px-4 text-sm font-semibold text-[#183d32] transition hover:bg-[#183d32] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#183d32] disabled:cursor-not-allowed disabled:border-stone-300 disabled:text-stone-400 disabled:hover:bg-transparent disabled:hover:text-stone-400"
    >
      {added ? text.added : text.add}
    </button>
  );
}

export function GuestRequestProvider({
  businessSlug,
  menuSlug,
  currency,
  language,
  children,
}: {
  businessSlug: string;
  menuSlug: string;
  currency: string;
  language: Language;
  children: ReactNode;
}) {
  const text = copy[language];
  const [lines, setLines] = useState<CartLine[]>([]);
  const [requestType, setRequestType] = useState<RequestType>('ASSISTANCE');
  const [guestName, setGuestName] = useState('');
  const [tableReference, setTableReference] = useState('');
  const [roomReference, setRoomReference] = useState('');
  const [notes, setNotes] = useState('');
  const [honeypot, setHoneypot] = useState('');
  const [status, setStatus] = useState<'idle' | 'submitting' | 'success' | 'error'>('idle');
  const [message, setMessage] = useState('');
  const submitting = useRef(false);
  const submissionKey = useRef<string | null>(null);
  const panelRef = useRef<HTMLDetailsElement>(null);

  function addItem(item: PublicMenuItem) {
    setRequestType('ORDER');
    setStatus('idle');
    setLines((current) => {
      const existing = current.find((line) => line.item.id === item.id);
      if (existing) {
        return current.map((line) =>
          line.item.id === item.id
            ? { ...line, quantity: Math.min(20, line.quantity + 1) }
            : line
        );
      }
      return [...current, { item, quantity: 1, selectedOptionIds: [] }];
    });
    panelRef.current?.setAttribute('open', '');
  }

  function isAdded(itemId: string) {
    return lines.some((line) => line.item.id === itemId);
  }

  function updateLine(itemId: string, update: (line: CartLine) => CartLine) {
    setLines((current) => current.map((line) => (line.item.id === itemId ? update(line) : line)));
    setStatus('idle');
  }

  function updateSingleChoice(itemId: string, groupId: string, optionId: string) {
    updateLine(itemId, (line) => {
      const groupOptionIds = new Set(
        line.item.optionGroups
          .find((group) => group.id === groupId)
          ?.options.map((option) => option.id) ?? []
      );
      return {
        ...line,
        selectedOptionIds: [
          ...line.selectedOptionIds.filter((id) => !groupOptionIds.has(id)),
          optionId,
        ],
      };
    });
  }

  function updateMultipleChoice(
    itemId: string,
    groupId: string,
    optionId: string,
    checked: boolean
  ) {
    updateLine(itemId, (line) => {
      const group = line.item.optionGroups.find((candidate) => candidate.id === groupId);
      if (!group) return line;
      const groupOptionIds = new Set(group.options.map((option) => option.id));
      const selectedInGroup = line.selectedOptionIds.filter((id) => groupOptionIds.has(id));
      if (checked && selectedInGroup.length >= group.maxSelections) return line;
      return {
        ...line,
        selectedOptionIds: checked
          ? [...line.selectedOptionIds, optionId]
          : line.selectedOptionIds.filter((id) => id !== optionId),
      };
    });
  }

  function validateChoices() {
    for (const line of lines) {
      for (const group of line.item.optionGroups) {
        const groupOptionIds = new Set(group.options.map((option) => option.id));
        const count = line.selectedOptionIds.filter((id) => groupOptionIds.has(id)).length;
        const minimum = group.isRequired ? Math.max(group.minSelections, 1) : group.minSelections;
        const maximum = group.selection === 'SINGLE' ? 1 : group.maxSelections;
        if (count < minimum || count > maximum) {
          setMessage(text.invalid);
          setStatus('error');
          return false;
        }
      }
    }
    return true;
  }

  async function submitRequest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current) return;
    if (requestType === 'ORDER' && (lines.length === 0 || !validateChoices())) return;

    submitting.current = true;
    setStatus('submitting');
    setMessage('');
    try {
      submissionKey.current ??= crypto.randomUUID();
      const response = await fetch(
        `/api/public/menus/${encodeURIComponent(businessSlug)}/requests`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            menuSlug,
            submissionKey: submissionKey.current,
            type: requestType,
            guestName,
            tableReference,
            roomReference,
            notes,
            ...(requestType === 'ORDER'
              ? {
                  items: lines.map((line) => ({
                    menuItemId: line.item.id,
                    quantity: line.quantity,
                    selectedOptionIds: line.selectedOptionIds,
                  })),
                }
              : { items: [] }),
            website: honeypot,
          }),
        }
      );
      const result = (await response.json()) as { error?: { code?: string } };
      if (!response.ok) {
        const nextMessage =
          result.error?.code === 'RATE_LIMITED'
            ? text.rateLimit
            : result.error?.code === 'MENU_NOT_AVAILABLE'
              ? text.unavailable
              : result.error?.code === 'INVALID_REQUEST'
                ? text.invalid
                : text.genericError;
        setMessage(nextMessage);
        setStatus('error');
        return;
      }

      setLines([]);
      setGuestName('');
      setTableReference('');
      setRoomReference('');
      setNotes('');
      setHoneypot('');
      submissionKey.current = null;
      setRequestType('ASSISTANCE');
      setMessage(requestType === 'ORDER' ? text.successOrder : text.successHelp);
      setStatus('success');
    } catch {
      setMessage(text.genericError);
      setStatus('error');
    } finally {
      submitting.current = false;
    }
  }

  return (
    <RequestContext.Provider value={{ addItem, isAdded }}>
      {children}
      <details
        ref={panelRef}
        className="fixed bottom-4 right-4 z-30 w-[min(26rem,calc(100vw-2rem))] overflow-hidden rounded-2xl border border-stone-300 bg-white shadow-2xl sm:bottom-6 sm:right-6"
      >
        <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 bg-[#183d32] px-4 py-3 text-sm font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400 [&::-webkit-details-marker]:hidden">
          <span>{text.panelTitle}</span>
          <span className="rounded-full bg-white/15 px-2.5 py-1 text-xs">{lines.length}</span>
        </summary>
        <div className="max-h-[min(75vh,42rem)] overflow-y-auto p-4">
          <form onSubmit={submitRequest} className="space-y-4">
            <label className="block text-sm font-medium text-stone-800">
              {text.submit}
              <select
                value={requestType}
                onChange={(event) => {
                  setRequestType(event.target.value as RequestType);
                  setStatus('idle');
                }}
                className="mt-1.5 min-h-11 w-full rounded-lg border border-stone-300 bg-white px-3 text-sm"
              >
                <option value="ORDER">{text.orderType}</option>
                <option value="ASSISTANCE">{text.helpType}</option>
              </select>
            </label>

            {requestType === 'ORDER' &&
              (lines.length === 0 ? (
                <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">{text.emptyCart}</p>
              ) : (
                <div className="space-y-3">
                  {lines.map((line) => (
                    <fieldset key={line.item.id} className="space-y-2 rounded-xl border border-stone-200 p-3">
                      <legend className="px-1 text-sm font-semibold text-stone-900">
                        {language === 'am' ? line.item.nameAm || line.item.nameEn : line.item.nameEn}
                      </legend>
                      <div className="flex items-center justify-between gap-3">
                        <label className="text-xs text-stone-600">
                          {text.quantity}
                          <input
                            type="number"
                            min={1}
                            max={20}
                            value={line.quantity}
                            onChange={(event) =>
                              updateLine(line.item.id, (current) => ({
                                ...current,
                                quantity: Math.min(20, Math.max(1, Number(event.target.value) || 1)),
                              }))
                            }
                            className="ml-2 min-h-9 w-16 rounded-lg border border-stone-300 px-2 text-sm text-stone-900"
                          />
                        </label>
                        <button
                          type="button"
                          onClick={() => setLines((current) => current.filter((entry) => entry.item.id !== line.item.id))}
                          className="min-h-9 px-2 text-xs font-medium text-rose-700 underline underline-offset-2"
                        >
                          {text.remove}
                        </button>
                      </div>
                      {line.item.optionGroups.map((group) => (
                        <fieldset key={group.id} className="space-y-1">
                          <legend className="text-xs font-medium text-stone-700">
                            {language === 'am' ? group.nameAm || group.nameEn : group.nameEn}
                            {group.isRequired && <span className="ml-1 text-rose-700">({text.required})</span>}
                          </legend>
                          {group.selection === 'SINGLE' ? (
                            <select
                              value={
                                line.selectedOptionIds.find((id) =>
                                  group.options.some((option) => option.id === id)
                                ) ?? ''
                              }
                              required={group.isRequired}
                              onChange={(event) => {
                                if (event.target.value) {
                                  updateSingleChoice(line.item.id, group.id, event.target.value);
                                } else {
                                  updateLine(line.item.id, (current) => ({
                                    ...current,
                                    selectedOptionIds: current.selectedOptionIds.filter(
                                      (id) => !group.options.some((option) => option.id === id)
                                    ),
                                  }));
                                }
                              }}
                              className="min-h-10 w-full rounded-lg border border-stone-300 bg-white px-2 text-sm"
                            >
                              <option value="">—</option>
                              {group.options.map((option) => (
                                <option key={option.id} value={option.id}>
                                  {language === 'am' ? option.nameAm || option.nameEn : option.nameEn}
                                  {Number(option.priceDelta) > 0
                                    ? ` (+${new Intl.NumberFormat(language, { style: 'currency', currency }).format(Number(option.priceDelta))})`
                                    : ''}
                                </option>
                              ))}
                            </select>
                          ) : (
                            group.options.map((option) => {
                              const checked = line.selectedOptionIds.includes(option.id);
                              const selectedCount = line.selectedOptionIds.filter((id) =>
                                group.options.some((candidate) => candidate.id === id)
                              ).length;
                              return (
                                <label key={option.id} className="flex min-h-8 items-center gap-2 text-xs text-stone-700">
                                  <input
                                    type="checkbox"
                                    checked={checked}
                                    disabled={!checked && selectedCount >= group.maxSelections}
                                    onChange={(event) =>
                                      updateMultipleChoice(line.item.id, group.id, option.id, event.target.checked)
                                    }
                                    className="size-4 rounded border-stone-300 accent-[#183d32]"
                                  />
                                  <span>
                                    {language === 'am' ? option.nameAm || option.nameEn : option.nameEn}
                                    {Number(option.priceDelta) > 0
                                      ? ` (+${new Intl.NumberFormat(language, { style: 'currency', currency }).format(Number(option.priceDelta))})`
                                      : ''}
                                  </span>
                                </label>
                              );
                            })
                          )}
                        </fieldset>
                      ))}
                    </fieldset>
                  ))}
                </div>
              ))}

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="text-xs font-medium text-stone-700">
                {text.guestName}
                <input
                  maxLength={120}
                  value={guestName}
                  onChange={(event) => setGuestName(event.target.value)}
                  className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
                />
              </label>
              <label className="text-xs font-medium text-stone-700">
                {text.table}
                <input
                  maxLength={40}
                  value={tableReference}
                  onChange={(event) => setTableReference(event.target.value)}
                  className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
                />
              </label>
              <label className="text-xs font-medium text-stone-700 sm:col-span-2">
                {text.room}
                <input
                  maxLength={40}
                  value={roomReference}
                  onChange={(event) => setRoomReference(event.target.value)}
                  className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
                />
              </label>
            </div>
            <label className="block text-xs font-medium text-stone-700">
              {text.notes}
              <textarea
                maxLength={1000}
                rows={3}
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
                placeholder={text.notesPlaceholder}
                className="mt-1 w-full resize-y rounded-lg border border-stone-300 px-3 py-2 text-sm"
              />
            </label>

            <div aria-hidden="true" className="absolute -left-[10000px] top-auto size-px overflow-hidden">
              <label>
                {text.honeypot}
                <input
                  type="text"
                  tabIndex={-1}
                  autoComplete="off"
                  value={honeypot}
                  onChange={(event) => setHoneypot(event.target.value)}
                />
              </label>
            </div>

            <button
              type="submit"
              disabled={status === 'submitting' || (requestType === 'ORDER' && lines.length === 0)}
              className="min-h-11 w-full rounded-full bg-[#183d32] px-4 text-sm font-semibold text-white hover:bg-[#245443] disabled:cursor-wait disabled:opacity-60"
            >
              {status === 'submitting'
                ? text.submitting
                : requestType === 'ORDER'
                  ? text.submitOrder
                  : text.submitHelp}
            </button>
            <div aria-live="polite">
              {status === 'success' && <p role="status" className="text-sm text-emerald-700">{message}</p>}
              {status === 'error' && <p role="alert" className="text-sm text-rose-700">{message}</p>}
            </div>
          </form>
        </div>
      </details>
    </RequestContext.Provider>
  );
}
