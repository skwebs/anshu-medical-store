"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Loader2, Save, Store, Lock, AlertCircle } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { ErrorBanner, SkeletonRows } from "@/components/ui/states";
import { PasswordInput } from "@/components/ui/password-input";
import { useShopSettings, useUpdateSettings } from "@/hooks/use-ledger";
import { apiFetch } from "@/lib/api-client";
import type { ShopSettingsData } from "@/lib/types";

function ShopProfileForm({ initial }: { initial: ShopSettingsData }) {
  const updateMutation = useUpdateSettings();

  const [shopName, setShopName] = useState(initial.shopName);
  const [tagline, setTagline] = useState(initial.tagline);
  const [phone, setPhone] = useState(initial.phone);
  const [email, setEmail] = useState(initial.email);
  const [address, setAddress] = useState(initial.address);
  const [dlNumber, setDlNumber] = useState(initial.dlNumber);
  const [gstNumber, setGstNumber] = useState(initial.gstNumber);
  const [upiId, setUpiId] = useState(initial.upiId);

  async function handleSaveShop(e: React.FormEvent) {
    e.preventDefault();
    try {
      const res = await updateMutation.mutateAsync({
        shopName,
        tagline,
        phone,
        email,
        address,
        dlNumber,
        gstNumber,
        upiId,
      });
      if (!res?.settings?.shopName) {
        throw new Error("Server did not confirm shop settings update.");
      }
      toast.success("Shop details saved — statements will use updated info.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save settings");
    }
  }

  return (
    <form onSubmit={handleSaveShop} className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wide text-ink-secondary mb-1.5">
            Shop Name <span className="text-due">*</span>
          </label>
          <input
            type="text"
            required
            value={shopName}
            onChange={(e) => setShopName(e.target.value)}
            className="w-full rounded-xl border border-line bg-white px-3.5 py-2.5 text-sm text-ink focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/15"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wide text-ink-secondary mb-1.5">
            Tagline
          </label>
          <input
            type="text"
            value={tagline}
            onChange={(e) => setTagline(e.target.value)}
            placeholder="Quality Medicines & Healthcare Essentials"
            className="w-full rounded-xl border border-line bg-white px-3.5 py-2.5 text-sm text-ink focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/15"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wide text-ink-secondary mb-1.5">
            Shop Contact Number
          </label>
          <input
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="+91 98765 43210"
            className="w-full rounded-xl border border-line bg-white px-3.5 py-2.5 text-sm text-ink focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/15"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wide text-ink-secondary mb-1.5">
            Shop Email
          </label>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="care@anshumedical.in"
            className="w-full rounded-xl border border-line bg-white px-3.5 py-2.5 text-sm text-ink focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/15"
          />
        </div>
      </div>

      <div>
        <label className="block text-xs font-semibold uppercase tracking-wide text-ink-secondary mb-1.5">
          Shop Address
        </label>
        <textarea
          rows={2}
          value={address}
          onChange={(e) => setAddress(e.target.value)}
          placeholder="Full store address for printed bills & statements"
          className="w-full rounded-xl border border-line bg-white px-3.5 py-2.5 text-sm text-ink focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/15 resize-none"
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wide text-ink-secondary mb-1.5">
            Drug License No.
          </label>
          <input
            type="text"
            value={dlNumber}
            onChange={(e) => setDlNumber(e.target.value)}
            placeholder="DL-XX-20B-..."
            className="w-full rounded-xl border border-line bg-white px-3.5 py-2.5 text-sm font-mono text-ink focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/15"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wide text-ink-secondary mb-1.5">
            GSTIN (optional)
          </label>
          <input
            type="text"
            value={gstNumber}
            onChange={(e) => setGstNumber(e.target.value)}
            placeholder="09ABCDE1234F1Z5"
            className="w-full rounded-xl border border-line bg-white px-3.5 py-2.5 text-sm font-mono text-ink focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/15"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wide text-ink-secondary mb-1.5">
            UPI ID (for reminders)
          </label>
          <input
            type="text"
            value={upiId}
            onChange={(e) => setUpiId(e.target.value)}
            placeholder="anshumedical@upi"
            className="w-full rounded-xl border border-line bg-white px-3.5 py-2.5 text-sm font-mono text-ink focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/15"
          />
        </div>
      </div>

      <div className="flex justify-end pt-2">
        <button
          type="submit"
          disabled={updateMutation.isPending}
          className="inline-flex items-center gap-2 rounded-xl bg-brand px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-brand-hover disabled:opacity-60 transition-colors"
        >
          {updateMutation.isPending ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Save className="h-4 w-4" />
          )}
          Save Shop Profile
        </button>
      </div>
    </form>
  );
}

export default function SettingsPage() {
  const { data, isLoading, error, refetch } = useShopSettings();

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [changingPwd, setChangingPwd] = useState(false);

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    setPasswordError(null);
    if (newPassword.length < 8) {
      const msg = "New password must be at least 8 characters.";
      setPasswordError(msg);
      toast.error(msg);
      return;
    }
    if (newPassword !== confirmPassword) {
      const msg = "New passwords do not match.";
      setPasswordError(msg);
      toast.error(msg);
      return;
    }
    setChangingPwd(true);
    try {
      const res = await apiFetch<{ ok: boolean }>("/api/auth/change-password", {
        method: "POST",
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      if (res?.ok !== true) {
        throw new Error("Server did not confirm password update.");
      }
      toast.success("Password updated successfully");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Could not change password";
      setPasswordError(msg);
      toast.error(msg);
    } finally {
      setChangingPwd(false);
    }
  }

  return (
    <AppShell
      title="Store Settings"
      subtitle="Configure Anshu Medical Store details shown on statements, reminders, and printed PDFs"
    >
      <div className="max-w-3xl space-y-6">
        {error && <ErrorBanner error={error} onRetry={() => refetch()} />}

        <section className="rounded-2xl border border-line bg-surface p-6 shadow-[0_1px_2px_rgba(16,32,29,0.03)]">
          <div className="flex items-center gap-3 pb-4 mb-5 border-b border-line">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-soft text-brand">
              <Store className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-ink">Shop Profile</h2>
              <p className="text-xs text-ink-muted">
                Included automatically in WhatsApp, SMS, Email, and A4 printed statements.
              </p>
            </div>
          </div>

          {isLoading || !data?.settings ? (
            <SkeletonRows count={4} />
          ) : (
            <ShopProfileForm
              key={data.settings.updatedAt ?? "default"}
              initial={data.settings}
            />
          )}
        </section>

        <section className="rounded-2xl border border-line bg-surface p-6 shadow-[0_1px_2px_rgba(16,32,29,0.03)]">
          <div className="flex items-center gap-3 pb-4 mb-5 border-b border-line">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-surface-muted text-ink-secondary">
              <Lock className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-ink">Security &amp; Password</h2>
              <p className="text-xs text-ink-muted">Update your owner sign-in password.</p>
            </div>
          </div>

          <form onSubmit={handleChangePassword} className="space-y-4">
            <div>
              <label
                htmlFor="settings-current-password"
                className="block text-xs font-semibold uppercase tracking-wide text-ink-secondary mb-1.5"
              >
                Current Password
              </label>
              <PasswordInput
                id="settings-current-password"
                required
                autoComplete="current-password"
                value={currentPassword}
                onChange={(e) => {
                  setCurrentPassword(e.target.value);
                  if (passwordError) setPasswordError(null);
                }}
                wrapperClassName="max-w-md"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-2xl">
              <div>
                <label
                  htmlFor="settings-new-password"
                  className="block text-xs font-semibold uppercase tracking-wide text-ink-secondary mb-1.5"
                >
                  New Password (min 8 chars)
                </label>
                <PasswordInput
                  id="settings-new-password"
                  required
                  minLength={8}
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={(e) => {
                    setNewPassword(e.target.value);
                    if (passwordError) setPasswordError(null);
                  }}
                />
              </div>
              <div>
                <label
                  htmlFor="settings-confirm-password"
                  className="block text-xs font-semibold uppercase tracking-wide text-ink-secondary mb-1.5"
                >
                  Confirm New Password
                </label>
                <PasswordInput
                  id="settings-confirm-password"
                  required
                  minLength={8}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => {
                    setConfirmPassword(e.target.value);
                    if (passwordError) setPasswordError(null);
                  }}
                />
              </div>
            </div>
            {passwordError && (
              <div
                role="alert"
                aria-live="assertive"
                className="flex max-w-2xl items-start gap-2.5 rounded-xl border border-due-border bg-due-soft px-3.5 py-3 text-xs sm:text-sm font-medium text-due"
              >
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span className="leading-snug">{passwordError}</span>
              </div>
            )}
            <div className="flex justify-end pt-1">
              <button
                type="submit"
                disabled={changingPwd}
                className="inline-flex items-center gap-2 rounded-xl border border-line bg-white px-4 py-2.5 text-sm font-semibold text-ink hover:bg-surface-muted disabled:opacity-60"
              >
                {changingPwd && <Loader2 className="h-4 w-4 animate-spin" />}
                Update Password
              </button>
            </div>
          </form>
        </section>
      </div>
    </AppShell>
  );
}
