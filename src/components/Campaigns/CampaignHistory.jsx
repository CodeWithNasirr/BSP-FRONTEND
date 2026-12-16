// Contact-level campaign send history: which number received which campaign
// template and when. Backed by /api/campaigns/history/ (tenant-scoped, paginated).
import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import { ArrowLeft, History, X } from "lucide-react";
import RequireSubscription from "../Subscriptions/RequireSubscription";
import { Card, Badge } from "../ui";
import { campaignApi, formatDateTime, apiError } from "./campaignApi";

const STATUS_COLOR = { sent: "blue", delivered: "green", read: "green", failed: "red" };
const EMPTY = { search: "", phone: "", campaign: "", template: "", status: "", date_from: "", date_to: "" };

export default function CampaignHistory() {
  const navigate = useNavigate();
  const [filters, setFilters] = useState(EMPTY);
  const [applied, setApplied] = useState(EMPTY);
  const [page, setPage] = useState(1);
  const [data, setData] = useState({ results: [], count: 0 });
  const [loading, setLoading] = useState(false);
  const [campaigns, setCampaigns] = useState([]);

  useEffect(() => {
    campaignApi.listCampaigns({ page_size: 100 })
      .then((res) => setCampaigns(res.data.results || []))
      .catch(() => setCampaigns([]));
  }, []);

  useEffect(() => {
    setLoading(true);
    const params = Object.fromEntries(Object.entries({ ...applied, page, page_size: 20 }).filter(([, v]) => v !== ""));
    campaignApi.history(params)
      .then((res) => setData(res.data))
      .catch((err) => toast.error(apiError(err, "Could not load send history")))
      .finally(() => setLoading(false));
  }, [applied, page]);

  const apply = (next) => { setApplied(next); setPage(1); };
  const set = (k) => (e) => setFilters((f) => ({ ...f, [k]: e.target.value }));
  const showContact = (phone) => { const next = { ...EMPTY, phone }; setFilters(next); apply(next); };
  const totalPages = Math.max(1, Math.ceil((data.count || 0) / 20));
  const input = "w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-sm text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-green-500/20";

  return (
    <RequireSubscription>
      <div className="min-h-screen bg-gray-50 dark:bg-gray-950 pb-24 lg:pb-6">
        <div className="sticky top-0 z-20 bg-white/80 dark:bg-gray-900/80 backdrop-blur-md border-b border-gray-100 dark:border-gray-800 px-4 lg:px-6 py-4 flex items-center gap-3">
          <button type="button" onClick={() => navigate("/campaigns")} aria-label="Back to campaigns"
            className="p-2 rounded-xl hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-600 dark:text-gray-300">
            <ArrowLeft size={16} />
          </button>
          <div>
            <h1 className="text-base font-semibold text-gray-900 dark:text-white flex items-center gap-2">
              <History size={16} /> Campaign send history
            </h1>
            <p className="text-xs text-gray-500 mt-0.5">{data.count || 0} messages</p>
          </div>
        </div>

        <div className="px-4 lg:px-6 py-5 space-y-3">
          <Card className="p-4">
            <form onSubmit={(e) => { e.preventDefault(); apply(filters); }}
              className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
              <input className={input} placeholder="Contact name" value={filters.search} onChange={set("search")} />
              <input className={input} placeholder="Phone number" value={filters.phone} onChange={set("phone")} />
              <select className={input} value={filters.campaign} onChange={set("campaign")}>
                <option value="">All campaigns</option>
                {campaigns.map((c) => <option key={c.campaign_id} value={c.campaign_id}>{c.campaigns_name}</option>)}
              </select>
              <input className={input} placeholder="Template name" value={filters.template} onChange={set("template")} />
              <select className={input} value={filters.status} onChange={set("status")}>
                <option value="">Any status</option>
                <option value="sent">Sent</option>
                <option value="delivered">Delivered</option>
                <option value="read">Read</option>
                <option value="failed">Failed</option>
              </select>
              <label className="text-xs text-gray-500 flex flex-col gap-1">From
                <input type="date" className={input} value={filters.date_from} onChange={set("date_from")} />
              </label>
              <label className="text-xs text-gray-500 flex flex-col gap-1">To
                <input type="date" className={input} value={filters.date_to} onChange={set("date_to")} />
              </label>
              <div className="flex items-end gap-2">
                <button type="submit" className="flex-1 rounded-xl bg-green-500 hover:bg-green-600 text-white text-sm font-medium py-2">Apply</button>
                <button type="button" onClick={() => { setFilters(EMPTY); apply(EMPTY); }}
                  className="rounded-xl border border-gray-200 dark:border-gray-700 text-sm px-3 py-2 text-gray-600 dark:text-gray-300">Reset</button>
              </div>
            </form>
          </Card>

          {applied.phone && (
            <div className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300">
              Showing history for <span className="font-semibold tabular-nums">{applied.phone}</span>
              <button type="button" aria-label="Clear contact filter" onClick={() => { const next = { ...applied, phone: "" }; setFilters(next); apply(next); }}
                className="text-gray-400 hover:text-gray-600"><X size={14} /></button>
            </div>
          )}

          <Card className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] text-sm">
                <thead className="bg-gray-50 dark:bg-gray-800/50 text-xs text-gray-500 dark:text-gray-400">
                  <tr>
                    <th className="text-left font-medium px-4 py-2.5">Contact</th>
                    <th className="text-left font-medium py-2.5 pr-3">Phone</th>
                    <th className="text-left font-medium py-2.5 pr-3">Campaign</th>
                    <th className="text-left font-medium py-2.5 pr-3">Template</th>
                    <th className="text-left font-medium py-2.5 pr-3">Sent at</th>
                    <th className="text-left font-medium py-2.5 pr-3">Status</th>
                    {data.cooldown?.campaign_cooldown_enabled && (
                      <th className="text-left font-medium py-2.5 pr-4">Next eligible</th>
                    )}
                  </tr>
                </thead>
                <tbody className="text-gray-700 dark:text-gray-300">
                  {loading && (
                    <tr><td colSpan={7} className="px-4 py-6 text-center text-gray-400">Loading…</td></tr>
                  )}
                  {!loading && data.results.length === 0 && (
                    <tr><td colSpan={7} className="px-4 py-6 text-center text-gray-400">No campaign messages found.</td></tr>
                  )}
                  {!loading && data.results.map((row) => (
                    <tr key={row.id} className="border-t border-gray-100 dark:border-gray-800">
                      <td className="px-4 py-2.5">{row.contact_name || "—"}</td>
                      <td className="py-2.5 pr-3 tabular-nums">
                        <button type="button" onClick={() => showContact(row.phone_number)}
                          className="text-green-600 dark:text-green-400 hover:underline" title="View this contact's history">
                          {row.phone_number}
                        </button>
                      </td>
                      <td className="py-2.5 pr-3">{row.campaign_name || "—"}</td>
                      <td className="py-2.5 pr-3">{row.template_name || "—"}</td>
                      <td className="py-2.5 pr-3 whitespace-nowrap" title={row.message_id}>
                        {formatDateTime(row.sent_at)}
                        {row.sent_at && !row.sent_at_is_exact && <span className="text-[10px] text-gray-400"> (approx.)</span>}
                      </td>
                      <td className="py-2.5 pr-3">
                        <Badge color={STATUS_COLOR[row.status] || "gray"}>{row.status || "—"}</Badge>
                        {row.status === "failed" && row.failed_reason && (
                          <span className="block text-[11px] text-red-500 mt-0.5 max-w-[220px] truncate" title={row.failed_reason}>
                            {row.failed_reason}
                          </span>
                        )}
                      </td>
                      {data.cooldown?.campaign_cooldown_enabled && (
                        <td className="py-2.5 pr-4 whitespace-nowrap">{row.next_eligible_at ? formatDateTime(row.next_eligible_at) : "Eligible now"}</td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          {totalPages > 1 && (
            <div className="flex items-center justify-between text-sm text-gray-500">
              <button type="button" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="disabled:opacity-40">Previous</button>
              <span>Page {page} of {totalPages}</span>
              <button type="button" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)} className="disabled:opacity-40">Next</button>
            </div>
          )}
        </div>
      </div>
    </RequireSubscription>
  );
}
