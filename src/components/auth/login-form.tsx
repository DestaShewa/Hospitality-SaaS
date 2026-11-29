'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { AlertCircle, Loader2, LockKeyhole } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { signIn } from '@/modules/auth/client';
import { loginSchema } from '@/modules/auth/schemas';

interface LoginFormProps {
  redirectTo?: string;
}

export function LoginForm({ redirectTo = '/dashboard' }: LoginFormProps) {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string }>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSubmitting) {
      return;
    }

    setFieldErrors({});
    setFormError(null);

    const parsed = loginSchema.safeParse({ email, password });
    if (!parsed.success) {
      const nextErrors: { email?: string; password?: string } = {};
      for (const issue of parsed.error.issues) {
        if (issue.path[0] === 'email' && !nextErrors.email) {
          nextErrors.email = issue.message;
        }
        if (issue.path[0] === 'password' && !nextErrors.password) {
          nextErrors.password = issue.message;
        }
      }
      setFieldErrors(nextErrors);
      return;
    }

    setIsSubmitting(true);

    try {
      const result = await signIn.email({
        email: parsed.data.email,
        password: parsed.data.password,
      });

      if (result.error) {
        if (result.error.status === 429) {
          setFormError('Too many sign-in attempts. Please wait a moment and try again.');
        } else {
          setFormError('Invalid email or password.');
        }
        return;
      }

      router.push(redirectTo);
      router.refresh();
    } catch {
      setFormError('Unable to sign in right now. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Card className="w-full border border-stone-200 bg-white shadow-sm">
      <CardHeader className="space-y-1.5 px-6 pt-6">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-amber-700">
          <LockKeyhole className="size-3.5" aria-hidden="true" />
          <span>Workspace Access</span>
        </div>
        <CardTitle className="text-xl font-semibold tracking-tight text-stone-900">
          Sign in to Hospitality SaaS
        </CardTitle>
        <CardDescription className="text-sm text-stone-600">
          Enter your account email and password to continue.
        </CardDescription>
      </CardHeader>

      <CardContent className="px-6 pb-6 pt-2">
        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          {formError ? (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-800"
            >
              <AlertCircle className="mt-0.5 size-4 shrink-0 text-rose-600" aria-hidden="true" />
              <span>{formError}</span>
            </div>
          ) : null}

          <div className="space-y-1.5">
            <Label htmlFor="email" className="text-stone-800">
              Email address
            </Label>
            <Input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              required
              disabled={isSubmitting}
              value={email}
              onChange={(event) => {
                setEmail(event.target.value);
                if (fieldErrors.email || formError) {
                  setFieldErrors((prev) => ({ ...prev, email: undefined }));
                  setFormError(null);
                }
              }}
              aria-invalid={Boolean(fieldErrors.email)}
              aria-describedby={fieldErrors.email ? 'email-error' : undefined}
              placeholder="owner@restaurant.example"
              className="h-10 border-stone-300 bg-white px-3 text-stone-900 placeholder:text-stone-400 focus-visible:border-stone-900 focus-visible:ring-stone-900/15"
            />
            {fieldErrors.email ? (
              <p id="email-error" className="text-xs text-rose-700">
                {fieldErrors.email}
              </p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="password" className="text-stone-800">
              Password
            </Label>
            <Input
              id="password"
              name="password"
              type="password"
              autoComplete="current-password"
              required
              disabled={isSubmitting}
              value={password}
              onChange={(event) => {
                setPassword(event.target.value);
                if (fieldErrors.password || formError) {
                  setFieldErrors((prev) => ({ ...prev, password: undefined }));
                  setFormError(null);
                }
              }}
              aria-invalid={Boolean(fieldErrors.password)}
              aria-describedby={fieldErrors.password ? 'password-error' : undefined}
              placeholder="Enter your password"
              className="h-10 border-stone-300 bg-white px-3 text-stone-900 placeholder:text-stone-400 focus-visible:border-stone-900 focus-visible:ring-stone-900/15"
            />
            {fieldErrors.password ? (
              <p id="password-error" className="text-xs text-rose-700">
                {fieldErrors.password}
              </p>
            ) : null}
          </div>

          <Button
            type="submit"
            disabled={isSubmitting}
            className="mt-2 h-10 w-full bg-stone-900 text-white hover:bg-stone-800"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                <span>Signing in...</span>
              </>
            ) : (
              <span>Sign in</span>
            )}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
