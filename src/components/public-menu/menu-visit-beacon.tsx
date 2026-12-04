'use client';

import { useEffect, useRef } from 'react';

export function MenuVisitBeacon({ slug }: { slug: string }) {
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;

    const today = new Date().toISOString().slice(0, 10);
    const key = `hospitality-menu-visit:${slug}:${today}`;
    if (sessionStorage.getItem(key) === '1') return;

    sessionStorage.setItem(key, '1');
    void fetch(`/api/public/menus/${encodeURIComponent(slug)}/visit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      keepalive: true,
    }).catch(() => {
      sessionStorage.removeItem(key);
    });
  }, [slug]);

  return null;
}
