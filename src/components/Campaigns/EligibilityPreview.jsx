// Campaign eligibility preview. All numbers come from the backend eligibility
// service (the same engine the send path uses); nothing is calculated here.
// Eligibility is decided again when the campaign actually executes.
import React, { useEffect, useMemo, useRef, useState } from "react";
import { Loader2, Users, ChevronDown, ChevronUp } from "lucide-react";
import { campaignApi, SKIP_REASON_LABELS, formatDateTime, apiError } from "./campaignApi";

const METRICS = [
  { key: "total", label: "Total contacts", tone: "text-gray-900 dark:text-white" },
  { key: "eligible", label: "Eligible", tone: "text-green-600 dark:text-green-400" },
  { key: "cooldown_active", label: "Cooling down", tone: "text-amber-600 dark:text-amber-400" },
  { key: "invalid_number", label: "Invalid numbers", tone: "text-red-600 dark:text-red-400" },
  { key: "opted_out", label: "Opted out", tone: "text-red-600 dark:text-red-400" },
  { key: "other_skipped", label: "Other skipped", tone: "text-gray-600 dark:text-gray-400" },
];

export default function EligibilityPreview({ audience }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [page, setPage] = useState(1);
  const reqId = useRef(0);

  const key = useMemo(() => JSON.stringify(audience || null), [audience]);

  useEffect(() => { setPage(1); }, [key, reason]);

  useEffect(() => {
    if (!audience) { setData(null); setError(""); return; }
    const id = ++reqId.current;
    setLoading(true);
    const t = setTimeout(async () => {
      try {
        const res = await campaignApi.preview({
          ...audience, skipped_page: page, skipped_page_size: 10, skipped_reason: reason || undefined,
        });
        if (id === reqId.current) { setData(res.data); setError(""); }
      } catch (err) {
        if (id === reqId.current) { setData(null); setError(apiError(err, "Could not check eligibility")); }
      } finally {
        if (id === reqId.current) setLoading(false);
      }
    }, 450);
    return () => clearTimeout(t);
  }, [key, page, reason]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!audience) return null;
  const counts = data?.counts;
  const other = counts ? counts.duplicate_number + counts.already_reserved + counts.other : 0;
  const skipped = data?.skipped;
  const totalPages = skipped ? Math.max(1, Math.ceil(skipped.count / skipped.page_size)) : 1;

  return (
    <div className="sm:col-span-6 rounded-2xl border border-gray-200 dark:border-white/10 bg-white dark:bg-[#111827] p-4">
      <div className="flex items-center justify-between gap-2 mb-3">
        <p className="text-sm font-semibold text-gray-900 dark:text-white flex items-center gap-2">
          <Users size={15} className="text-indigo-500" /> Audience preview
        </p>
        {loading && <Loader2 size={15} className="animate-spin text-gray-400" />}
      </div>

      {error && <p className="text-xs text-red-600 dark:text-red-400">{error}</p>}

      {data && (
        <>
          <p className={`text-xs mb-3 rounded-lg px-3 py-2 ${data.cooldown.campaign_cooldown_enabled
            ? "bg-amber-50 text-amber-800 dark:bg-amber-900/20 dark:text-amber-300"
            : "bg-gray-50 text-gray-600 dark:bg-white/5 dark:text-gray-400"}`}>
            <span className="font-semibold">
              7-day cooldown {data.cooldown.campaign_cooldown_enabled ? "enabled" : "disabled"}:
            </span>{" "}
            {data.cooldown.message}
          </p>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {METRICS.map((m) => (
              <div key={m.key} className="rounded-xl bg-gray-50 dark:bg-white/5 px-3 py-2">
                <p className={`text-lg font-bold tabular-nums ${m.tone}`}>
                  {m.key === "other_skipped" ? other : counts[m.key]}
                </p>
                <p className="text-[11px] text-gray-500 dark:text-gray-400">{m.label}</p>
              </div>
            ))}
          </div>

          {counts.skipped > 0 && (
            <div className="mt-3">
              <button type="button" onClick={() => setOpen((o) => !o)}
                className="text-xs font-medium text-indigo-600 dark:text-indigo-400 flex items-center gap-1">
                {open ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                {open ? "Hide" : "View"} skipped contacts ({counts.skipped})
              </button>
              {open && (
                <div className="mt-2">
                  <select value={reason} onChange={(e) => setReason(e.target.value)}
                    className="mb-2 text-xs rounded-lg border border-gray-200 dark:border-white/10 bg-white dark:bg-[#0b1120] text-gray-700 dark:text-gray-300 px-2 py-1">
                    <option value="">All reasons</option>
                    {Object.entries(SKIP_REASON_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                  </select>
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead className="text-gray-500 dark:text-gray-400">
                        <tr>
                          <th className="text-left py-1 pr-2 font-medium">Contact</th>
                          <th className="text-left py-1 pr-2 font-medium">Phone</th>
                          <th className="text-left py-1 pr-2 font-medium">Reason</th>
                          <th className="text-left py-1 font-medium">Eligible again</th>
                        </tr>
                      </thead>
                      <tbody className="text-gray-700 dark:text-gray-300">
                        {skipped.results.map((s, i) => (
                          <tr key={`${s.phone_number}-${i}`} className="border-t border-gray-100 dark:border-white/5">
                            <td className="py-1 pr-2">{s.contact_name || "—"}</td>
                            <td className="py-1 pr-2 tabular-nums">{s.phone_number || "—"}</td>
                            <td className="py-1 pr-2">
                              {SKIP_REASON_LABELS[s.reason] || s.reason}
                              {s.last_sent_at && (
                                <span className="block text-[10px] text-gray-400">Last sent {formatDateTime(s.last_sent_at)}</span>
                              )}
                            </td>
                            <td className="py-1">{s.eligible_at ? formatDateTime(s.eligible_at) : "—"}</td>
                          </tr>
                        ))}
                        {skipped.results.length === 0 && (
                          <tr><td colSpan={4} className="py-2 text-gray-400">No contacts for this reason.</td></tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                  {totalPages > 1 && (
                    <div className="flex items-center justify-between mt-2 text-xs text-gray-500">
                      <button type="button" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}
                        className="disabled:opacity-40">Previous</button>
                      <span>Page {page} of {totalPages}</span>
                      <button type="button" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}
                        className="disabled:opacity-40">Next</button>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
          <p className="text-[11px] text-gray-400 mt-3">
            Eligibility is checked again when the campaign is sent, so these numbers can change.
          </p>
        </>
      )}
    </div>
  );
}
