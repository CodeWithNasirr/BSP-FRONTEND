// 7-Day Campaign Cooldown toggle (account-wide). Saves through the backend on
// each change; the toggle is disabled while saving and reverts on error, so the
// UI never shows a value the server has not stored.
import React, { useEffect, useState } from "react";
import { toast } from "react-toastify";
import { ShieldCheck, Loader2 } from "lucide-react";
import { Card } from "../ui";
import { campaignApi, apiError } from "./campaignApi";

export default function CampaignCooldownSetting({ onChange }) {
  const [enabled, setEnabled] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let alive = true;
    campaignApi.getSettings()
      .then((res) => { if (alive) { setEnabled(!!res.data.campaign_cooldown_enabled); setError(""); } })
      .catch((err) => { if (alive) setError(apiError(err, "Could not load campaign settings")); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, []);

  const toggle = async () => {
    if (saving || enabled === null) return;
    const next = !enabled;
    setSaving(true);
    try {
      const res = await campaignApi.updateSettings(next);
      const saved = !!res.data.campaign_cooldown_enabled;
      setEnabled(saved);
      setError("");
      onChange?.(saved);
      toast.success(`7-Day Campaign Cooldown ${saved ? "enabled" : "disabled"}`);
    } catch (err) {
      toast.error(apiError(err, "Could not save the setting"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card className="p-4">
      <div className="flex items-start gap-3">
        <div className="w-9 h-9 rounded-xl bg-green-50 dark:bg-green-900/20 flex items-center justify-center shrink-0">
          <ShieldCheck size={16} className="text-green-600 dark:text-green-400" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm font-semibold text-gray-900 dark:text-white">7-Day Campaign Cooldown</p>
            {loading ? (
              <Loader2 size={16} className="animate-spin text-gray-400" />
            ) : (
              <button
                type="button"
                role="switch"
                aria-checked={!!enabled}
                aria-label="7-Day Campaign Cooldown"
                disabled={saving || enabled === null}
                onClick={toggle}
                className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-green-500/30
                  ${enabled ? "bg-green-500" : "bg-gray-300 dark:bg-gray-700"} ${saving ? "opacity-60 cursor-wait" : "cursor-pointer"}`}
              >
                <span className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${enabled ? "translate-x-5" : "translate-x-0.5"}`} />
              </button>
            )}
          </div>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
            Prevent sending campaigns to contacts who have successfully received a campaign message within the last 7 days.
          </p>
          {error && <p className="text-xs text-red-600 dark:text-red-400 mt-2">{error}</p>}
          {!loading && !error && enabled !== null && (
            <p className={`text-xs mt-2 font-medium ${enabled ? "text-green-700 dark:text-green-400" : "text-gray-600 dark:text-gray-400"}`}>
              {enabled ? "Enabled — " : "Disabled — "}
              {enabled
                ? "Recently contacted numbers will be automatically skipped across all campaigns for this account."
                : "Contacts can receive campaigns again regardless of their previous campaign send date."}
            </p>
          )}
        </div>
      </div>
    </Card>
  );
}
