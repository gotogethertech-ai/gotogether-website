"use client";

import { useCallback, useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { getAllUsersForPicker } from "@/lib/admin/data";
import { AdminButton } from "@/components/admin/ui";

type Status = {
  official_account_id: string | null;
  official_name: string | null;
  welcome_message: string | null;
  default_message: string;
  welcomed: number;
  members: number;
};

/**
 * Admin → Settings → Welcome message. Every new member automatically gets
 * a direct message from the chosen official GoTogether account; existing
 * members can be welcomed once with one click. Replies arrive in that
 * account's Messages.
 */
export function WelcomeMessageSetting({ canManage, announce }: { canManage: boolean; announce: (msg: string) => void }) {
  const [status, setStatus] = useState<Status | null>(null);
  const [unavailable, setUnavailable] = useState<string | null>(null);
  const [accountId, setAccountId] = useState<string | null>(null);
  const [accountName, setAccountName] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<{ id: string; name: string; email: string | null }[]>([]);
  const [saving, setSaving] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const { data, error: e } = await createClient().rpc("admin_welcome_status");
    if (e) {
      // Show what actually went wrong — "not found" means the migration
      // isn't applied (or Supabase's API hasn't reloaded its schema yet).
      const missing = e.code === "PGRST202" || /could not find|does not exist|schema cache/i.test(e.message);
      setUnavailable(missing ? "missing" : e.message);
      return;
    }
    setUnavailable(null);
    const s = data?.[0] ?? null;
    setStatus(s);
    setAccountId(s?.official_account_id ?? null);
    setAccountName(s?.official_name ?? null);
    setMessage(s?.welcome_message ?? s?.default_message ?? "");
  }, []);

  useEffect(() => {
    Promise.resolve().then(load);
  }, [load]);

  useEffect(() => {
    if (query.trim().length < 2) return;
    let cancelled = false;
    const t = window.setTimeout(() => {
      getAllUsersForPicker(query.trim()).then((rows) => {
        if (!cancelled) setResults(rows.slice(0, 6));
      });
    }, 250);
    return () => {
      cancelled = true;
      window.clearTimeout(t);
    };
  }, [query]);

  async function save() {
    setSaving(true);
    setError(null);
    const text = message.trim() === (status?.default_message ?? "").trim() ? null : message;
    const { error: e } = await createClient().rpc("admin_set_welcome_settings", { p_account_id: accountId, p_message: text });
    setSaving(false);
    if (e) return setError(e.message.replace(/^ERROR:\s*/, ""));
    announce("Welcome settings saved.");
    load();
  }

  async function welcomeExisting() {
    if (!window.confirm("Send the welcome message to every existing member who hasn't received it yet?")) return;
    setSending(true);
    setError(null);
    const { data, error: e } = await createClient().rpc("send_welcome_to_existing");
    setSending(false);
    if (e) return setError(e.message.replace(/^ERROR:\s*/, ""));
    announce(`Welcome message sent to ${data ?? 0} members.`);
    load();
  }

  const input = "w-full rounded-lg border border-[oklch(85%_0.005_255)] px-3 py-2 text-[13px] disabled:bg-[oklch(97%_0.003_255)]";

  return (
    <div className="mt-6 max-w-[640px] rounded-2xl border border-[oklch(90%_0.005_255)] bg-white p-6">
      <h2 className="mb-1 text-[15px] font-bold">Welcome message</h2>
      <p className="mb-4 text-[12px] text-[oklch(50%_0.01_255)]">
        Every new member automatically gets this as a direct message from your official GoTogether account. Replies arrive
        in that account&apos;s Messages, so sign in as it to answer people.
      </p>

      {unavailable ? (
        unavailable === "missing" ? (
          <div className="rounded-xl bg-[oklch(97%_0.02_80)] p-3 text-[12.5px] leading-relaxed text-[oklch(40%_0.08_70)]">
            <p className="font-semibold">The welcome-message database update isn&apos;t active yet.</p>
            <ol className="mt-1 list-decimal pl-5">
              <li>
                Run <code>supabase/migrations/20261211000100_welcome_message.sql</code> in the Supabase SQL Editor.
              </li>
              <li>
                If you already ran it, run <code>notify pgrst, &apos;reload schema&apos;;</code> and refresh this page.
              </li>
            </ol>
          </div>
        ) : (
          <p className="rounded-xl bg-[oklch(97%_0.02_25)] p-3 text-[12.5px] text-[oklch(45%_0.16_25)]">
            Couldn&apos;t load welcome settings: {unavailable}
          </p>
        )
      ) : (
        <>
          <label className="mb-1 block text-[11.5px] font-semibold">Official GoTogether account</label>
          <p className="mb-1.5 text-[12.5px]">
            {accountId ? (
              <>
                <strong>{accountName ?? "Selected account"}</strong>{" "}
                {canManage && (
                  <button onClick={() => setAccountId(null)} className="text-[11.5px] text-[oklch(45%_0.16_25)] hover:underline">
                    change
                  </button>
                )}
              </>
            ) : (
              <span className="text-[oklch(55%_0.01_255)]">Not set — welcome messages are off until you choose one.</span>
            )}
          </p>
          {!accountId && canManage && (
            <div className="relative mb-3">
              <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search by name, email or phone" className={input} />
              {query.trim().length >= 2 && results.length > 0 && (
                <ul className="absolute z-10 mt-1 w-full rounded-lg border border-[oklch(90%_0.005_255)] bg-white p-1 shadow-lg">
                  {results.map((r) => (
                    <li key={r.id}>
                      <button
                        onClick={() => {
                          setAccountId(r.id);
                          setAccountName(r.name);
                          setQuery("");
                          setResults([]);
                        }}
                        className="w-full rounded-md px-2.5 py-1.5 text-left text-[12.5px] hover:bg-[oklch(96%_0.005_255)]"
                      >
                        {r.name} <span className="text-[oklch(55%_0.01_255)]">{r.email ?? ""}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          <label className="mt-3 mb-1 block text-[11.5px] font-semibold">Message</label>
          <textarea
            value={message}
            onChange={(e) => setMessage(e.target.value.slice(0, 2000))}
            rows={11}
            disabled={!canManage}
            className={`${input} font-sans leading-relaxed`}
          />
          <p className="mt-1 mb-3 text-[10.5px] text-[oklch(55%_0.01_255)]">
            Use <code>{"{first_name}"}</code> to insert the member&apos;s first name. {message.length}/2000
            {status && message !== status.default_message && (
              <>
                {" "}·{" "}
                <button onClick={() => setMessage(status.default_message)} className="underline">
                  reset to default
                </button>
              </>
            )}
          </p>

          {error && <p className="mb-3 text-[12px] text-[oklch(45%_0.16_25)]">{error}</p>}
          {canManage ? (
            <div className="flex flex-wrap items-center gap-3">
              <AdminButton variant="primary" onClick={save} loading={saving}>
                Save
              </AdminButton>
              <AdminButton onClick={welcomeExisting} loading={sending} disabled={!status?.official_account_id}>
                Welcome existing members
              </AdminButton>
              {status && (
                <span className="text-[11.5px] text-[oklch(50%_0.01_255)]">
                  {status.welcomed} of {status.members} members welcomed
                </span>
              )}
            </div>
          ) : (
            <p className="text-[11.5px] text-[oklch(55%_0.01_255)]">Only admins can change this setting.</p>
          )}
        </>
      )}
    </div>
  );
}
