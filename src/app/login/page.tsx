"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import {
  Loader2,
  Lock,
  Mail,
  ShieldCheck,
  Database,
  ArrowRight,
  MessageCircle,
  BookOpen,
  Filter,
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

function formatLoginError(err: unknown): string {
  if (err instanceof TypeError && /fetch/i.test(err.message)) {
    return "Cannot reach the server right now. Check that the app is running and try again.";
  }
  if (err instanceof Error && err.message.trim()) {
    return err.message;
  }
  return "Sign in failed. Please check your credentials and try again.";
}

function LoginFormContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = searchParams.get("next") || "/";

  const [status, setStatus] = useState<AuthStatus | null>(null);
  const [statusCheckError, setStatusCheckError] = useState<string | null>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("/api/auth/status", { cache: "no-store" })
      .then((res) => res.json())
      .then((data: AuthStatus) => {
        if (active) {
          setStatus(data);
          setStatusCheckError(null);
        }
      })
      .catch(() => {
        if (active) {
          setStatus(null);
          setStatusCheckError(
            "Unable to verify server and database status. Please make sure the app server is running."
          );
        }
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    setSubmitting(true);
    try {
      const res = await apiFetch<{ user: AuthUser }>("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });
      if (!res?.user?.id) {
        throw new Error("Sign in response was incomplete. Please try again.");
      }
      toast.success("Welcome back to Anshu Medical Store");
      router.push(nextPath.startsWith("/") ? nextPath : "/");
      router.refresh();
    } catch (err) {
      const message = formatLoginError(err);
      setFormError(message);
      toast.error(message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-canvas flex flex-col lg:flex-row">
      {/* Left Pharmacy Brand Panel (Desktop) */}
      <div className="hidden lg:flex lg:w-[46%] xl:w-[44%] flex-col justify-between bg-[#0c3f3b] text-white p-12 relative overflow-hidden">
        <div
          className="absolute inset-0 opacity-[0.07]"
          style={{
            backgroundImage:
              "radial-gradient(circle at 20% 20%, #5eead4 0%, transparent 45%), radial-gradient(circle at 80% 80%, #2dd4bf 0%, transparent 40%)",
          }}
        />
        <div className="relative z-10">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/15 backdrop-blur-sm border border-white/20">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path d="M10 3h4v7h7v4h-7v7h-4v-7H3v-4h7V3Z" fill="white" />
                <circle cx="19" cy="5" r="2.2" fill="#5eead4" />
              </svg>
            </div>
            <div>
              <div className="text-lg font-bold tracking-tight">Anshu Medical Store</div>
              <div className="text-xs text-teal-200/80">Digital Credit &amp; Customer Ledger</div>
            </div>
          </div>

          <h2 className="mt-12 text-3xl xl:text-4xl font-bold tracking-tight leading-[1.15]">
            Clear, accurate credit accounts for every customer.
          </h2>
          <p className="mt-4 text-sm xl:text-base text-teal-100/80 leading-relaxed max-w-md">
            Track itemized medicine credit sales, partial payments, and instant account
            statements — built for fast counter work on desktop and mobile.
          </p>

          <div className="mt-10 space-y-4">
            {[
              {
                icon: BookOpen,
                title: "Itemized Credit & Payment Ledger",
                desc: "Automatic running balances powered by NeonDB PostgreSQL.",
              },
              {
                icon: MessageCircle,
                title: "One-Click Statement Sharing",
                desc: "Send formatted statements via WhatsApp, SMS, Email, or printable PDF.",
              },
              {
                icon: Filter,
                title: "Smart Filters & Search",
                desc: "Filter by due amount, payment mode, date range, or customer details.",
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.title} className="flex items-start gap-3.5">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white/10 border border-white/15">
                    <Icon className="h-4 w-4 text-teal-200" />
                  </div>
                  <div>
                    <div className="text-sm font-semibold">{item.title}</div>
                    <div className="text-xs text-teal-100/70 mt-0.5">{item.desc}</div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="relative z-10 flex items-center gap-2 text-xs text-teal-200/75">
          <ShieldCheck className="h-4 w-4" />
          Protected owner session — your customer records stay private.
        </div>
      </div>

      {/* Right Sign-In Form */}
      <div className="flex-1 flex flex-col items-center justify-center p-5 sm:p-10">
        <div className="w-full max-w-md">
          <div className="lg:hidden mb-8 flex justify-center">
            <BrandMark subtitle="Owner Sign In" />
          </div>

          <div className="rounded-2xl border border-line bg-surface p-6 sm:p-8 shadow-sm">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-ink">
              Sign in to your store
            </h1>
            <p className="mt-1.5 text-sm text-ink-muted">
              Enter your owner credentials to manage customers and credit sales.
            </p>

            {/* Status Check Failure */}
            {statusCheckError && (
              <div
                role="alert"
                className="mt-5 rounded-xl border border-due-border bg-due-soft p-3.5 text-xs text-due"
              >
                <div className="flex items-center gap-2 font-semibold mb-1">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  Server Status Unavailable
                </div>
                <p className="leading-relaxed">{statusCheckError}</p>
              </div>
            )}

            {/* Database / Setup Notices */}
            {status && !status.databaseConfigured && (
              <div className="mt-5 rounded-xl border border-warn-border bg-warn-soft p-3.5 text-xs text-ink-secondary">
                <div className="flex items-center gap-2 font-semibold text-warn mb-1">
                  <Database className="h-4 w-4 shrink-0" />
                  NeonDB Not Configured Yet
                </div>
                <p className="leading-relaxed">
                  Add <code className="font-mono bg-white px-1 py-0.5 rounded">DATABASE_URL</code> in{" "}
                  <code className="font-mono bg-white px-1 py-0.5 rounded">.env.local</code> and run{" "}
                  <code className="font-mono bg-white px-1 py-0.5 rounded">npm run db:push</code>.{" "}
                  <Link href="/setup" className="font-semibold text-brand hover:underline">
                    View setup guide →
                  </Link>
                </p>
              </div>
            )}

            {status && status.databaseConfigured && status.connectionError && (
              <div
                role="alert"
                className="mt-5 rounded-xl border border-due-border bg-due-soft p-3.5 text-xs text-due"
              >
                <div className="flex items-center gap-2 font-semibold mb-1">
                  <Database className="h-4 w-4 shrink-0" />
                  Cannot Reach NeonDB
                </div>
                <p className="leading-relaxed">
                  {status.error ||
                    "Check your DATABASE_URL, SSL settings, and network connection, then refresh."}
                </p>
              </div>
            )}

            {status && status.databaseConfigured && status.schemaMissing && (
              <div className="mt-5 rounded-xl border border-warn-border bg-warn-soft p-3.5 text-xs text-ink-secondary">
                <div className="font-semibold text-warn mb-1">Database tables pending</div>
                <p>
                  Run <code className="font-mono bg-white px-1 py-0.5 rounded">npm run db:push</code>{" "}
                  to create tables in NeonDB.{" "}
                  <Link href="/setup" className="font-semibold text-brand hover:underline">
                    Open setup →
                  </Link>
                </p>
              </div>
            )}

            {status &&
              status.databaseConfigured &&
              !status.schemaMissing &&
              !status.connectionError &&
              !status.hasOwner && (
                <div className="mt-5 rounded-xl border border-brand/25 bg-brand-soft p-3.5 text-xs text-ink">
                  <div className="font-semibold text-brand mb-1">First-time setup</div>
                  <p className="text-ink-secondary">
                    No owner account exists yet. Create your owner login to start using the store ledger.
                  </p>
                  <Link
                    href="/setup"
                    className="mt-2 inline-flex items-center gap-1 font-semibold text-brand hover:underline"
                  >
                    Create owner account
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              )}

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <div>
                <label
                  htmlFor="login-email"
                  className="block text-xs font-semibold uppercase tracking-wide text-ink-secondary mb-1.5"
                >
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-ink-muted" />
                  <input
                    id="login-email"
                    type="email"
                    required
                    autoComplete="email"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (formError) setFormError(null);
                    }}
                    placeholder="admin@anshumedical.local"
                    className="w-full rounded-xl border border-line bg-white pl-10 pr-4 py-2.5 text-sm text-ink placeholder:text-ink-muted/70 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/15"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="login-password"
                  className="block text-xs font-semibold uppercase tracking-wide text-ink-secondary mb-1.5"
                >
                  Password
                </label>
                <PasswordInput
                  id="login-password"
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (formError) setFormError(null);
                  }}
                  placeholder="Enter your password"
                  leftIcon={<Lock className="h-4 w-4" />}
                />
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
                disabled={submitting}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-brand px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-brand-hover disabled:opacity-60 transition-colors"
              >
                {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                Sign In
              </button>
            </form>

            <div className="mt-6 pt-5 border-t border-line flex items-center justify-between text-xs text-ink-muted">
              <span>First time deploying?</span>
              <Link href="/setup" className="font-semibold text-brand hover:underline">
                Owner &amp; DB Setup
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-canvas">
          <Loader2 className="h-6 w-6 animate-spin text-brand" />
        </div>
      }
    >
      <LoginFormContent />
    </Suspense>
  );
}
