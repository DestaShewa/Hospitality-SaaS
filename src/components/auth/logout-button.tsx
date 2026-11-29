'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2, LogOut } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { signOut } from '@/modules/auth/client';

export function LogoutButton() {
  const router = useRouter();
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleLogout() {
    if (isSigningOut) {
      return;
    }

    setIsSigningOut(true);
    setError(null);

    try {
      const result = await signOut();
      if (result?.error) {
        setError('Could not complete sign out. Please try again.');
        return;
      }

      router.push('/login');
      router.refresh();
    } catch {
      setError('Could not complete sign out. Please try again.');
    } finally {
      setIsSigningOut(false);
    }
  }

  return (
    <div className="flex flex-col items-end gap-2">
      <Button
        type="button"
        variant="outline"
        onClick={handleLogout}
        disabled={isSigningOut}
        className="h-9 border-stone-300 bg-white px-3.5 text-stone-900 hover:bg-stone-100"
      >
        {isSigningOut ? (
          <>
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            <span>Signing out...</span>
          </>
        ) : (
          <>
            <LogOut className="size-4" aria-hidden="true" />
            <span>Sign out</span>
          </>
        )}
      </Button>
      {error ? (
        <p role="alert" className="text-xs text-rose-700">
          {error}
        </p>
      ) : null}
    </div>
  );
}
