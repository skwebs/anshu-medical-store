"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  CheckCircle2,
  Database,
  Loader2,
  ShieldCheck,
  Terminal,
  ArrowLeft,
  AlertCircle,
} from "lucide-react";
import { BrandMark } from "@/components/brand-mark";
import { PasswordInput } from "@/components/ui/password-input";
import { apiFetch } from "@/lib/api-client";
import type { AuthUser } from "@/lib/types";

interface AuthStatus {
  databaseConfigured: boolean;
  hasOwner: boolean;
  schemaMissing?: boolean;
  connectionError?: boolean;
  error?: string;
}

export default function SetupPage() {
  const router = useRouter();
  const [status, setStatus] = useState<AuthStatus | null>(null);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [loadingStatus, setLoadingStatus] = useState(true);

  const [shopName, setShopName] = useState("Anshu Medical Store");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    fetch("/api/auth/status", { cache: "no-store" })
      .then((res) => res.json())
      .then((data: AuthStatus) => {
        setStatus(data);
        setStatusError(null);
      })
      .catch(() => {
        setStatus(null);
        setStatusError(
          "Unable to reach the server to check database status. Make sure the app is running."
        );
      })
      .finally(() => setLoadingStatus(false));
  }, []);

  async function handleSetup(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    if (password.length < 8) {
      const msg = "Password must be at least 8 characters.";
      setFormError(msg);
      toast.error(msg);
      return;
    }
    if (password !== confirmPassword) {
      const msg = "Passwords do not match.";
      setFormError(msg);
      toast.error(msg);
      return;
    }
    setSubmitting(true);
    try {
      const res = await apiFetch<{ user: AuthUser }>("/api/auth/setup", {
        method: "POST",
        body: JSON.stringify({ shopName, name, email, password }),
      });
      if (!res?.user?.id) {
        throw new Error("Setup response was incomplete. Please try again.");
      }
      toast.success("Owner account created! Welcome to Anshu Medical Store.");
      router.push("/");
      router.refresh();
    } catch (err) {
      const msg =
        err instanceof TypeError && /fetch/i.test(err.message)
          ? "Cannot reach the server right now. Check that the app is running and try again."
          : err instanceof Error
          ? err.message
          : "Could not complete setup";
      setFormError(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  }

  const dbReady = Boolean(
    status?.databaseConfigured && !status.schemaMissing && !status.connectionError
  );

  return (
    <div className="min-h-screen bg-canvas flex flex-col items-center justify-center p-5 sm:p-8">
      <div className="w-full max-w-2xl space-y-6">
        <div className="flex items-center justify-between">
          <BrandMark subtitle="Initial Setup & Owner Account" />
          <Link
            href="/login"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-secondary hover:text-brand"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Sign In
          </Link>
        </div>

        {/* Step 1: NeonDB Status */}
        <div className="rounded-2xl border border-line bg-surface p-6 shadow-sm">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand">
              <Database className="h-5 w-5" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-bold text-ink">1. NeonDB Connection</h2>
                {loadingStatus ? (
                  <span className="text-xs text-ink-muted">Checking...</span>
                ) : dbReady ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-paid-soft border border-paid-border px-2.5 py-0.5 text-[11px] font-semibold text-paid">
                    <CheckCircle2 className="h-3 w-3" />
                    Connected &amp; Ready
                  </span>
                ) : status?.connectionError || statusError ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-due-soft border border-due-border px-2.5 py-0.5 text-[11px] font-semibold text-due">
                    <AlertCircle className="h-3 w-3" />
                    Connection Error
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-full bg-warn-soft border border-warn-border px-2.5 py-0.5 text-[11px] font-semibold text-warn">
                    Action Needed
                  </span>
                )}
              </div>

              {(status?.connectionError || statusError) && (
                <div
                  role="alert"
                  className="mt-3 flex items-start gap-2 rounded-xl border border-due-border bg-due-soft px-3.5 py-3 text-xs text-due"
                >
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                  <p className="leading-relaxed">
                    {statusError ||
                      status?.error ||
                      "Unable to reach NeonDB. Check DATABASE_URL, SSL, and network connectivity."}
                  </p>
                </div>
              )}

              {!statusError &&
                !status?.connectionError &&
                (!status?.databaseConfigured || status?.schemaMissing) && (
                  <div className="mt-3 rounded-xl bg-ink text-teal-50 p-4 font-mono text-xs space-y-2 overflow-x-auto">
                    <div className="flex items-center gap-2 text-teal-300 text-[11px] uppercase tracking-wider mb-1">
                      <Terminal className="h-3.5 w-3.5" />
                      Run in your project directory
                    </div>
                    <p>cp .env.example .env.local</p>
                    <p className="text-teal-200/75"># Paste your NeonDB DATABASE_URL into .env.local</p>
                    <p>npm run db:push</p>
                    <p className="text-teal-200/75"># Optional: load 5 sample customers &amp; bills</p>
                    <p>npm run db:seed</p>
                  </div>
                )}
            </div>
          </div>
        </div>

        {/* Step 2: Owner Account Form */}
        <div className="rounded-2xl border border-line bg-surface p-6 sm:p-7 shadow-sm">
          <div className="flex items-center gap-3 mb-5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-ink">2. Create Owner Account</h2>
              <p className="text-xs text-ink-muted">
                This setup locks automatically after the first owner account is registered.
              </p>
            </div>
          </div>

          {status?.hasOwner ? (
            <div className="rounded-xl border border-paid-border bg-paid-soft p-4 text-sm text-paid">
              An owner account is already set up.{" "}
              <Link href="/login" className="font-semibold underline">
                Go to Sign In
              </Link>
              .
            </div>
          ) : (
            <form onSubmit={handleSetup} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="setup-shop"
                    className="block text-xs font-semibold uppercase tracking-wide text-ink-secondary mb-1.5"
                  >
                    Shop Name
                  </label>
                  <input
                    id="setup-shop"
                    type="text"
                    required
                    value={shopName}
                    onChange={(e) => {
                      setShopName(e.target.value);
                      if (formError) setFormError(null);
                    }}
                    className="w-full rounded-xl border border-line bg-white px-3.5 py-2.5 text-sm text-ink focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/15"
                  />
                </div>
                <div>
                  <label
                    htmlFor="setup-name"
                    className="block text-xs font-semibold uppercase tracking-wide text-ink-secondary mb-1.5"
                  >
                    Owner Full Name <span className="text-due">*</span>
                  </label>
                  <input
                    id="setup-name"
                    type="text"
                    required
                    value={name}
                    onChange={(e) => {
                      setName(e.target.value);
                      if (formError) setFormError(null);
                    }}
                    placeholder="e.g. Anshu Verma"
                    className="w-full rounded-xl border border-line bg-white px-3.5 py-2.5 text-sm text-ink focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/15"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="setup-email"
                  className="block text-xs font-semibold uppercase tracking-wide text-ink-secondary mb-1.5"
                >
                  Owner Email <span className="text-due">*</span>
                </label>
                <input
                  id="setup-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (formError) setFormError(null);
                  }}
                  placeholder="owner@anshumedical.in"
                  className="w-full rounded-xl border border-line bg-white px-3.5 py-2.5 text-sm text-ink focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/15"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="setup-password"
                    className="block text-xs font-semibold uppercase tracking-wide text-ink-secondary mb-1.5"
                  >
                    Password (min 8 chars) <span className="text-due">*</span>
                  </label>
                  <PasswordInput
                    id="setup-password"
                    required
                    minLength={8}
                    autoComplete="new-password"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (formError) setFormError(null);
                    }}
                    placeholder="Strong password"
                  />
                </div>
                <div>
                  <label
                    htmlFor="setup-confirm"
                    className="block text-xs font-semibold uppercase tracking-wide text-ink-secondary mb-1.5"
                  >
                    Confirm Password <span className="text-due">*</span>
                  </label>
                  <PasswordInput
                    id="setup-confirm"
                    required
                    minLength={8}
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => {
                      setConfirmPassword(e.target.value);
                      if (formError) setFormError(null);
                    }}
                    placeholder="Repeat password"
                  />
                </div>
              </div>

              {formError && (
                <div
                  role="alert"
                  aria-live="assertive"
                  className="flex items-start gap-2.5 rounded-xl border border-due-border bg-due-soft px-3.5 py-3 text-xs sm:text-sm font-medium text-due"
                >
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                  <span className="leading-snug">{formError}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting || !dbReady}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-brand px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-brand-hover disabled:opacity-50 transition-colors"
              >
                {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                Create Owner Account &amp; Open Store
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
