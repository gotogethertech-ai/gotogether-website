"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { useAuth } from "@/lib/auth-context";
import { getVerificationState, type VerificationState } from "@/lib/real-verification";
import { VerificationSubmitModal } from "@/components/auth/VerificationSubmitModal";
import { createClient } from "@/lib/supabase/client";

/**
 * Settings, per "GoTogether Settings Page.dc.html": Account / Notifications
 * / Privacy / Support groups, then a separate Log out / Delete account
 * card. No blueprint doc exists for this page (only the visual spec) — a
 * confirmation step is added for Delete account since none was specified,
 * matching how every other irreversible action site-wide requires one.
 */
export function SettingsClient() {
  const { user, isLoggedIn, requireAuth, logout } = useAuth();
  const router = useRouter();
  const [authChecked, setAuthChecked] = useState(() => isLoggedIn);

  useEffect(() => {
    if (isLoggedIn) return;
    requireAuth("view your settings", () => setAuthChecked(true));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleteText, setDeleteText] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [email, setEmail] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    createClient()
      .auth.getUser()
      .then(({ data }) => {
        if (!cancelled) setEmail(data.user?.email ?? null);
      });
    return () => {
      cancelled = true;
    };
  }, [user]);

  const closeDelete = () => {
    if (deleting) return;
    setConfirmDelete(false);
    setDeleteText("");
    setDeleteError(null);
  };

  const handleDelete = async () => {
    setDeleting(true);
    setDeleteError(null);
    try {
      const res = await fetch("/api/account/delete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirm: deleteText.trim() }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setDeleteError(json.error ?? "Could not delete your account. Please try again.");
        setDeleting(false);
        return;
      }
      logout();
      router.push("/?account_deleted=1");
    } catch {
      setDeleteError("Network error. Please try again.");
      setDeleting(false);
    }
  };
  const [verificationState, setVerificationState] = useState<VerificationState | null>(null);
  const [verificationModalOpen, setVerificationModalOpen] = useState(false);

  const loadVerification = () => {
    if (user) getVerificationState(user.id).then(setVerificationState);
  };

  useEffect(() => {
    loadVerification();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  if (!authChecked || !user) {
    return (
      <>
        <Header activePath="/" />
        <main className="flex-1 bg-surface" />
        <Footer />
      </>
    );
  }

  return (
    <>
      <Header activePath="/" />
      <main className="flex-1 bg-surface">
        <div className="mx-auto max-w-[700px] px-8 py-8 pb-20 max-[599px]:px-4">
          <h1 className="mb-6 font-display text-xl font-bold">Settings</h1>

          <SettingsGroup label="Account">
            <SettingsRow
              title="Signed in with Google"
              subtitle={email ?? "Loading…"}
            />
            <SettingsRow
              id="verification"
              title="Verification status"
              subtitle={
                verificationState?.kind === "rejected" && verificationState.reason
                  ? `Reason: ${verificationState.reason}`
                  : undefined
              }
              action={
                verificationState?.kind === "verified" ? (
                  <span className="text-[12px] font-semibold text-trust-fg">ID Verified</span>
                ) : verificationState?.kind === "pending" ? (
                  <span className="text-[12px] font-semibold text-text-tertiary">Pending review</span>
                ) : (
                  <button
                    onClick={() => setVerificationModalOpen(true)}
                    className="text-[12px] font-semibold text-primary hover:underline"
                  >
                    {verificationState?.kind === "rejected" ? "Resubmit →" : "Not verified · Verify now"}
                  </button>
                )
              }
            />
          </SettingsGroup>

          <SettingsGroup label="Notifications">
            <SettingsRow
              title="In-app notifications"
              subtitle="Join requests, approvals, messages and reviews appear in your notifications"
              action={
                <Link href="/notifications" className="text-[12px] font-semibold text-primary hover:underline">
                  Open →
                </Link>
              }
            />
          </SettingsGroup>

          <SettingsGroup label="Privacy">
            <SettingsRow title="Profile visibility" subtitle="Your profile is visible to all GoTogether members" />
          </SettingsGroup>

          <SettingsGroup label="Support">
            <SettingsRow
              title="Help & Support"
              action={
                <Link href="/help" className="text-[12px] font-semibold text-primary hover:underline">
                  Open →
                </Link>
              }
            />
            <SettingsRow
              title="Trust & Safety"
              action={
                <Link href="/trust-safety" className="text-[12px] font-semibold text-primary hover:underline">
                  Open →
                </Link>
              }
            />
          </SettingsGroup>

          <div className="mt-8 overflow-hidden rounded-2xl border border-border">
            <SettingsRow
              title="Log out"
              action={
                <button
                  onClick={() => {
                    logout();
                    router.push("/");
                  }}
                  className="text-[12px] font-semibold text-text-secondary hover:text-primary"
                >
                  Log out
                </button>
              }
            />
            <SettingsRow
              title="Delete account"
              danger
              action={
                <button onClick={() => setConfirmDelete(true)} className="text-[12px] font-semibold text-danger hover:underline">
                  Delete
                </button>
              }
            />
          </div>
        </div>
      </main>
      <Footer />

      {confirmDelete && (
        <div className="fixed inset-0 z-[100]">
          <button
            aria-label="Close dialog"
            onClick={closeDelete}
            className="absolute inset-0 bg-[oklch(20%_0.01_255/0.45)]"
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-live="assertive"
            className="absolute inset-0 m-auto flex h-fit w-[92vw] max-w-[400px] flex-col rounded-[20px] bg-surface p-6 text-center shadow-[0_24px_60px_-12px_oklch(20%_0.02_255/0.35)]"
          >
            <h2 className="mb-2 font-display text-base font-bold">Delete your account?</h2>
            <p className="mb-4 text-[12.5px] leading-relaxed text-text-secondary">
              Your profile and Clicks are removed, upcoming trips you host are
              cancelled, and pending join requests are withdrawn. Completed
              trips and reviews stay anonymised for your co-travellers. This
              can&apos;t be undone.
            </p>
            <label className="mb-1.5 block text-left text-[12px] font-semibold text-text-secondary" htmlFor="delete-confirm">
              Type <span className="font-bold text-danger">DELETE</span> to confirm
            </label>
            <input
              id="delete-confirm"
              value={deleteText}
              onChange={(e) => setDeleteText(e.target.value)}
              autoComplete="off"
              className="mb-3 w-full rounded-xl border border-border px-3 py-2.5 text-[13px] outline-none focus:border-danger"
            />
            {deleteError && <p className="mb-3 text-[12px] font-semibold text-danger">{deleteError}</p>}
            <div className="flex justify-center gap-3">
              <button
                onClick={closeDelete}
                disabled={deleting}
                className="rounded-full px-4 py-2.5 text-[12.5px] font-semibold text-text-secondary hover:bg-surface-hover"
              >
                Keep account
              </button>
              <button
                onClick={handleDelete}
                disabled={deleteText.trim() !== "DELETE" || deleting}
                className="rounded-full bg-danger px-5 py-2.5 text-[12.5px] font-semibold text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
              >
                {deleting ? "Deleting…" : "Delete account"}
              </button>
            </div>
          </div>
        </div>
      )}

      {verificationModalOpen && (
        <VerificationSubmitModal
          userId={user.id}
          onClose={() => setVerificationModalOpen(false)}
          onSubmitted={loadVerification}
        />
      )}
    </>
  );
}

function SettingsGroup({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="mb-6">
      <div className="mb-2 text-[11px] font-bold tracking-wide text-text-muted uppercase">{label}</div>
      <div className="overflow-hidden rounded-2xl border border-border">{children}</div>
    </div>
  );
}

function SettingsRow({
  id,
  title,
  subtitle,
  action,
  danger = false,
}: {
  id?: string;
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
  danger?: boolean;
}) {
  return (
    <div
      id={id}
      className={`flex items-center justify-between border-b border-border-divider px-4 py-3.5 last:border-b-0 ${
        danger ? "bg-[oklch(97%_0.02_25)]" : ""
      }`}
    >
      <div>
        <div className={`text-[13px] font-semibold ${danger ? "text-danger" : ""}`}>{title}</div>
        {subtitle && <div className="text-[11px] text-text-muted">{subtitle}</div>}
      </div>
      {action}
    </div>
  );
}
