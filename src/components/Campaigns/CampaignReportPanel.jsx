// Campaign-level report: audience, sends and skipped recipients (with reasons),
// plus cancel / reschedule for campaigns that are still scheduled.
import React, { useCallback, useEffect, useState } from "react";
import { toast } from "react-toastify";
import { CalendarClock, XCircle } from "lucide-react";
import { campaignApi, SKIP_REASON_LABELS, formatDateTime, apiError } from "./campaignApi";

const toLocalInput = (iso) => {
  if (!iso) return "";
  const d = new Date(iso);
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

export default function CampaignReportPanel({ campaignId }) {
  const [report, setReport] = useState(null);
  const [error, setError] = useState("");
  const [skipped, setSkipped] = useState(null);
  const [reason, setReason] = useState("");
  const [page, setPage] = useState(1);
  const [when, setWhen] = useState("");
  const [busy, setBusy] = useState(false);

  const loadReport = useCallback(() => {
    campaignApi.report(campaignId)
      .then((res) => { setReport(res.data); setError(""); setWhen(toLocalInput(res.data.scheduled_time)); })
      .catch((err) => setError(apiError(err, "Could not load the campaign report")));
  }, [campaignId]);

  useEffect(() => { loadReport(); }, [loadReport]);

  useEffect(() => {
    campaignApi.skipped(campaignId, { page, reason: reason || undefined, page_size: 10 })
      .then((res) => setSkipped(res.data))
      .catch(() => setSkipped(null));
  }, [campaignId, page, reason]);

  const schedule = async (body, success) => {
    setBusy(true);
    try {
      await campaignApi.schedule(campaignId, body);
      toast.success(success);
      loadReport();
    } catch (err) {
      toast.error(apiError(err, "Could not update the schedule"));
    } finally {
      setBusy(false);
    }
  };

  if (error) return <p className="text-sm text-red-600 dark:text-red-400 mb-6">{error}</p>;
  if (!report) return null;
  const t = report.totals;
  const stats = [
    ["Selected", t.selected], ["Eligible", t.eligible], ["Sent (accepted)", t.submitted],
    ["Delivered", t.delivered], ["Read", t.read], ["Failed", t.failed], ["Skipped", t.skipped],
  ];
  const skippedBreakdown = [
    ["Cooldown", t.skipped_cooldown], ["Invalid number", t.skipped_invalid_number],
    ["Opted out", t.skipped_opted_out], ["Other", t.skipped_other],
  ];
  const totalPages = skipped ? Math.max(1, Math.ceil(skipped.count / 10)) : 1;
  const isScheduled = report.schedule_state === "scheduled" || report.schedule_state === "cancelled";

  return (
    <div className="mb-8 space-y-4 normal-case">
      {isScheduled && (
        <div className="rounded-xl border border-blue-200 dark:border-blue-500/20 bg-blue-50/60 dark:bg-blue-500/5 p-4">
          <p className="text-sm font-semibold text-gray-900 dark:text-white flex items-center gap-2">
            <CalendarClock size={16} className="text-blue-600" />
            {report.schedule_state === "cancelled" ? "Scheduled campaign cancelled" : `Scheduled for ${formatDateTime(report.scheduled_time)}`}
          </p>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
            Contacts are checked at send time using the account&apos;s cooldown setting at that moment.
          </p>
          <div className="flex flex-col sm:flex-row gap-2 mt-3">
            <input type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)}
              className="rounded-lg border border-gray-200 dark:border-white/10 bg-white dark:bg-[#0b1120] text-sm px-3 py-1.5 text-gray-800 dark:text-gray-200" />
            <button type="button" disabled={busy || !when}
              onClick={() => schedule({ action: "reschedule", scheduled_time: `${when}:00+05:30` }, "Campaign rescheduled")}
              className="rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-sm font-medium px-3 py-1.5 disabled:opacity-50">
              {report.schedule_state === "cancelled" ? "Schedule again" : "Reschedule"}
            </button>
            {report.schedule_state === "scheduled" && (
              <button type="button" disabled={busy}
                onClick={() => { if (window.confirm("Cancel this scheduled campaign?")) schedule({ action: "cancel" }, "Scheduled campaign cancelled"); }}
                className="rounded-lg border border-red-200 dark:border-red-500/30 text-red-600 dark:text-red-400 text-sm font-medium px-3 py-1.5 inline-flex items-center gap-1 disabled:opacity-50">
                <XCircle size={14} /> Cancel
              </button>
            )}
          </div>
        </div>
      )}

      <div className="rounded-xl border border-gray-200 dark:border-white/5 bg-white dark:bg-[#111827] p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <p className="text-sm font-semibold text-gray-900 dark:text-white">Campaign report</p>
          {report.cooldown_applied !== null && report.cooldown_applied !== undefined && (
            <span className="text-xs text-gray-500 dark:text-gray-400">
              7-day cooldown {report.cooldown_applied ? "was applied" : "was off"} when sent
              {report.executed_at ? ` (${formatDateTime(report.executed_at)})` : ""}
            </span>
          )}
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
          {stats.map(([label, value]) => (
            <div key={label} className="rounded-lg bg-gray-50 dark:bg-white/5 px-3 py-2 text-center">
              <p className="text-base font-bold tabular-nums text-gray-900 dark:text-white">{value ?? 0}</p>
              <p className="text-[11px] text-gray-500 dark:text-gray-400">{label}</p>
            </div>
          ))}
        </div>
        <p className="text-xs text-gray-500 dark:text-gray-400 mt-3">
          Skipped before sending (not failures):{" "}
          {skippedBreakdown.map(([label, value], i) => (
            <span key={label}>{i > 0 && " · "}{label} {value ?? 0}</span>
          ))}
        </p>
      </div>

      {t.skipped > 0 && skipped && (
        <div className="rounded-xl border border-gray-200 dark:border-white/5 bg-white dark:bg-[#111827] p-4">
          <div className="flex items-center justify-between gap-2 mb-2">
            <p className="text-sm font-semibold text-gray-900 dark:text-white">Skipped recipients</p>
            <select value={reason} onChange={(e) => { setReason(e.target.value); setPage(1); }}
              className="text-xs rounded-lg border border-gray-200 dark:border-white/10 bg-white dark:bg-[#0b1120] text-gray-700 dark:text-gray-300 px-2 py-1">
              <option value="">All reasons</option>
              {Object.entries(SKIP_REASON_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs min-w-[480px]">
              <thead className="text-gray-500 dark:text-gray-400">
                <tr>
                  <th className="text-left py-1.5 pr-2 font-medium">Contact</th>
                  <th className="text-left py-1.5 pr-2 font-medium">Phone</th>
                  <th className="text-left py-1.5 pr-2 font-medium">Reason</th>
                  <th className="text-left py-1.5 pr-2 font-medium">Last sent</th>
                  <th className="text-left py-1.5 font-medium">Eligible again</th>
                </tr>
              </thead>
              <tbody className="text-gray-700 dark:text-gray-300">
                {skipped.results.map((s, i) => (
                  <tr key={`${s.phone_number}-${s.reason}-${i}`} className="border-t border-gray-100 dark:border-white/5">
                    <td className="py-1.5 pr-2">{s.contact_name || "—"}</td>
                    <td className="py-1.5 pr-2 tabular-nums">{s.phone_number || "—"}</td>
                    <td className="py-1.5 pr-2">{SKIP_REASON_LABELS[s.reason] || s.reason}</td>
                    <td className="py-1.5 pr-2">{formatDateTime(s.last_sent_at)}</td>
                    <td className="py-1.5">{formatDateTime(s.eligible_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {totalPages > 1 && (
            <div className="flex items-center justify-between mt-2 text-xs text-gray-500">
              <button type="button" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="disabled:opacity-40">Previous</button>
              <span>Page {page} of {totalPages}</span>
              <button type="button" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)} className="disabled:opacity-40">Next</button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
