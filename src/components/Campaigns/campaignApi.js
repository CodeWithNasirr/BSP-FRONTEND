// API calls for campaign cooldown, eligibility preview, history and reporting.
// The backend is authoritative: the UI only displays what these endpoints return.
import axios from "axios";
import API_BASE_URL from "../../config";

const auth = () => ({
  headers: { Authorization: `Token ${localStorage.getItem("authToken")}` },
});

export const campaignApi = {
  getSettings: () => axios.get(`${API_BASE_URL}/api/campaigns/settings/`, auth()),
  updateSettings: (enabled) =>
    axios.patch(`${API_BASE_URL}/api/campaigns/settings/`, { campaign_cooldown_enabled: enabled }, auth()),
  preview: (body) => axios.post(`${API_BASE_URL}/api/campaigns/preview/`, body, auth()),
  history: (params) => axios.get(`${API_BASE_URL}/api/campaigns/history/`, { ...auth(), params }),
  report: (id) => axios.get(`${API_BASE_URL}/api/campaigns/${id}/report/`, auth()),
  skipped: (id, params) => axios.get(`${API_BASE_URL}/api/campaigns/${id}/skipped/`, { ...auth(), params }),
  schedule: (id, body) => axios.post(`${API_BASE_URL}/api/campaigns/${id}/schedule/`, body, auth()),
  listCampaigns: (params) => axios.get(`${API_BASE_URL}/api/campaigns/`, { ...auth(), params }),
  searchContacts: (search, page = 1) =>
    axios.get(`${API_BASE_URL}/api/contacts/`, { ...auth(), params: { search, page } }),
};

export const SKIP_REASON_LABELS = {
  cooldown_active: "Cooling down (7 days)",
  invalid_number: "Invalid number",
  opted_out: "Opted out",
  duplicate_number: "Duplicate number",
  already_reserved: "Being sent by another campaign",
  other_existing_restriction: "Other restriction",
};

export const formatDateTime = (iso) => {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("en-IN", {
    day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit",
  });
};

export const apiError = (err, fallback) => err?.response?.data?.error || fallback;
