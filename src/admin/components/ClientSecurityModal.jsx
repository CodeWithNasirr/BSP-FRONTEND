// Client account security actions for SuperAdmins and SubAdmins:
// reset password, force logout, or both. The backend decides who may act on
// which client (SubAdmins: assigned clients only); this UI never sees an
// existing password or any token.
import React, { useEffect, useMemo, useState } from "react";
import { X, KeyRound, LogOut, ShieldAlert, Eye, EyeOff, Copy, Check, Loader2 } from "lucide-react";
import { toast } from "react-toastify";
import { adminApi } from "../utils/api";

const ACTIONS = {
  reset: {
    label: "Reset password", icon: KeyRound, endpoint: "reset-password", needsPassword: true,
    help: "Sets a new password. Devices already signed in stay signed in until they are logged out.",
    confirm: "Reset password",
  },
  logout: {
    label: "Force logout", icon: LogOut, endpoint: "force-logout", needsPassword: false,
    help: "Revokes every login of this client (app tokens, browser sessions, live connections). The password is unchanged.",
    confirm: "Log out all devices",
  },
  both: {
    label: "Reset password & logout all devices", icon: ShieldAlert, endpoint: "reset-password-logout", needsPassword: true,
    help: "Sets a new password and revokes every existing login. The client must sign in again with the new password.",
    confirm: "Reset & log out",
  },
};

const rules = (pw, confirm) => [
  { ok: pw.length >= 8, text: "At least 8 characters" },
  { ok: /[A-Za-z]/.test(pw) && /\d/.test(pw), text: "Letters and numbers" },
  { ok: pw.length > 0 && !/^\d+$/.test(pw), text: "Not only numbers" },
  { ok: pw.length > 0 && pw === confirm, text: "Both entries match" },
];

const formatTime = (iso) =>
  new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

export default function ClientSecurityModal({ client, open, onClose }) {
  const [action, setAction] = useState("reset");
  const [mode, setMode] = useState("manual");          // manual | generate
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [show, setShow] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState([]);
  const [result, setResult] = useState(null);
  const [copied, setCopied] = useState(false);
  const [history, setHistory] = useState([]);

  const loadHistory = () => {
    if (!client) return;
    adminApi.get(`/clients/${client.id}/security-actions/`)
      .then((r) => setHistory(r.data || []))
      .catch(() => setHistory([]));
  };

  useEffect(() => {
    if (!open) return;
    setAction("reset"); setMode("manual"); setPassword(""); setConfirm(""); setShow(false);
    setConfirming(false); setLoading(false); setErrors([]); setResult(null); setCopied(false);
    loadHistory();
  }, [open, client?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const spec = ACTIONS[action];
  const checks = useMemo(() => rules(password, confirm), [password, confirm]);
  const passwordReady = !spec.needsPassword || mode === "generate" || checks.every((c) => c.ok);

  if (!open || !client) return null;

  const close = () => {
    setPassword(""); setConfirm("");      // never keep a password in state after closing
    setResult(null);
    onClose();
  };

  const submit = async () => {
    setLoading(true);
    setErrors([]);
    const body = !spec.needsPassword ? {}
      : mode === "generate" ? { generate_temporary: true }
      : { new_password: password, confirm_password: confirm };
    try {
      const res = await adminApi.post(`/clients/${client.id}/${spec.endpoint}/`, body);
      setResult(res.data);
      setPassword(""); setConfirm("");
      toast.success(res.data.message || "Done");
      loadHistory();
    } catch (err) {
      const data = err.response?.data || {};
      const list = data.errors || [data.error || data.detail || "Request failed. Please try again."];
      setErrors(list);
      toast.error(list[0]);
    } finally {
      setLoading(false);
      setConfirming(false);
    }
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(result.temporary_password);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Copy failed — select the password and copy it manually.");
    }
  };

  const input = "w-full bg-white/[0.03] border border-white/[0.08] text-slate-200 text-sm rounded-xl px-3 py-2.5 focus:outline-none focus:border-amber-500/40";

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="Client account security">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={loading ? undefined : close} />
      <div className="relative bg-[#111827] border border-white/[0.06] rounded-2xl p-5 sm:p-6 max-w-lg w-full shadow-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-3 mb-4">
          <div>
            <h3 className="text-base font-bold text-white">Account security</h3>
            <p className="text-xs text-slate-500 mt-0.5">{client.username}{client.business_name ? ` · ${client.business_name}` : ""}</p>
          </div>
          <button onClick={close} disabled={loading} aria-label="Close" className="text-slate-500 hover:text-white disabled:opacity-40"><X size={18} /></button>
        </div>

        {result ? (
          <div className="space-y-4">
            <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/20 p-3 text-sm text-emerald-300">
              {result.message}
              {result.tokens_revoked !== undefined && (
                <span className="block text-xs text-emerald-400/80 mt-1">
                  Revoked {result.tokens_revoked} app token(s) and {result.sessions_revoked} browser session(s).
                </span>
              )}
            </div>
            {result.temporary_password && (
              <div className="rounded-xl bg-amber-500/10 border border-amber-500/20 p-3">
                <p className="text-xs font-semibold text-amber-300 mb-2">Temporary password — shown only once</p>
                <div className="flex items-center gap-2">
                  <code className="flex-1 select-all break-all rounded-lg bg-black/40 px-3 py-2 text-sm text-white">{result.temporary_password}</code>
                  <button onClick={copy} className="shrink-0 rounded-lg border border-white/[0.08] px-2.5 py-2 text-slate-300 hover:text-white" aria-label="Copy temporary password">
                    {copied ? <Check size={14} /> : <Copy size={14} />}
                  </button>
                </div>
                <p className="text-[11px] text-amber-200/70 mt-2">Share it with the client through a secure channel. It cannot be shown again.</p>
              </div>
            )}
            <div className="flex justify-end">
              <button onClick={close} className="px-4 py-2 text-sm font-semibold text-white rounded-xl bg-amber-500 hover:bg-amber-400">Done</button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {Object.entries(ACTIONS).map(([key, a]) => {
                const Icon = a.icon;
                return (
                  <button key={key} type="button" onClick={() => { setAction(key); setErrors([]); setConfirming(false); }}
                    className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-left text-xs font-semibold transition-all
                      ${action === key ? "border-amber-500/40 bg-amber-500/10 text-amber-300" : "border-white/[0.06] text-slate-400 hover:bg-white/[0.04]"}`}>
                    <Icon size={14} className="shrink-0" /> {a.label}
                  </button>
                );
              })}
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">{spec.help}</p>

            {spec.needsPassword && (
              <div className="space-y-3">
                <div className="flex gap-4 text-xs text-slate-300">
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input type="radio" checked={mode === "manual"} onChange={() => setMode("manual")} className="accent-amber-500" /> Enter a new password
                  </label>
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input type="radio" checked={mode === "generate"} onChange={() => setMode("generate")} className="accent-amber-500" /> Generate a temporary password
                  </label>
                </div>
                {mode === "manual" ? (
                  <>
                    <div className="relative">
                      <input type={show ? "text" : "password"} autoComplete="new-password" placeholder="New password"
                        value={password} onChange={(e) => setPassword(e.target.value)} className={`${input} pr-10`} />
                      <button type="button" onClick={() => setShow((s) => !s)} aria-label={show ? "Hide password" : "Show password"}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300">
                        {show ? <EyeOff size={15} /> : <Eye size={15} />}
                      </button>
                    </div>
                    <input type={show ? "text" : "password"} autoComplete="new-password" placeholder="Confirm new password"
                      value={confirm} onChange={(e) => setConfirm(e.target.value)} className={input} />
                    <ul className="grid grid-cols-2 gap-1 text-[11px]">
                      {checks.map((c) => (
                        <li key={c.text} className={c.ok ? "text-emerald-400" : "text-slate-500"}>{c.ok ? "✓" : "○"} {c.text}</li>
                      ))}
                    </ul>
                    <p className="text-[11px] text-slate-500">Common or easily guessed passwords are also rejected by the server.</p>
                  </>
                ) : (
                  <p className="text-xs text-slate-400">A strong random password is generated by the server and shown to you once.</p>
                )}
              </div>
            )}

            {errors.length > 0 && (
              <ul className="rounded-xl bg-red-500/10 border border-red-500/20 p-3 text-xs text-red-300 space-y-1">
                {errors.map((e) => <li key={e}>{e}</li>)}
              </ul>
            )}

            {confirming ? (
              <div className="rounded-xl border border-red-500/20 bg-red-500/5 p-3">
                <p className="text-sm text-slate-200 mb-3">
                  {action === "logout"
                    ? `Log ${client.username} out of every device?`
                    : action === "both"
                      ? `Change ${client.username}'s password and log them out of every device?`
                      : `Change ${client.username}'s password?`}
                </p>
                <div className="flex justify-end gap-2">
                  <button onClick={() => setConfirming(false)} disabled={loading} className="px-4 py-2 text-sm text-slate-400 hover:text-white rounded-lg">Back</button>
                  <button onClick={submit} disabled={loading}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-white rounded-xl bg-red-500 hover:bg-red-400 disabled:opacity-50">
                    {loading && <Loader2 size={14} className="animate-spin" />} {loading ? "Processing..." : spec.confirm}
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex justify-end gap-2">
                <button onClick={close} className="px-4 py-2 text-sm text-slate-400 hover:text-white rounded-lg">Cancel</button>
                <button onClick={() => setConfirming(true)} disabled={!passwordReady}
                  className="px-4 py-2 text-sm font-semibold text-white rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-40 disabled:cursor-not-allowed">
                  Continue
                </button>
              </div>
            )}

            {history.length > 0 && (
              <div className="pt-3 border-t border-white/[0.06]">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-2">Recent security actions</p>
                <ul className="space-y-1 text-xs text-slate-400">
                  {history.slice(0, 5).map((h, i) => (
                    <li key={i} className="flex justify-between gap-2">
                      <span>{h.action_label}{h.outcome !== "SUCCESS" ? ` (${h.outcome.toLowerCase()})` : ""} · {h.admin_username}</span>
                      <span className="text-slate-500 shrink-0">{formatTime(h.created_at)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
