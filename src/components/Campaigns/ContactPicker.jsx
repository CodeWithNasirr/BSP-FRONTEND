// Multi-select contact picker for "Specific contacts" campaigns. Searches the
// existing /api/contacts/ endpoint (tenant-scoped on the server).
import React, { useEffect, useState } from "react";
import { Search, X, Loader2 } from "lucide-react";
import { campaignApi } from "./campaignApi";

export default function ContactPicker({ selected, onChange }) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    const t = setTimeout(async () => {
      try {
        const res = await campaignApi.searchContacts(query.trim());
        if (alive) setResults(res.data?.data || res.data?.results || []);
      } catch {
        if (alive) setResults([]);
      } finally {
        if (alive) setLoading(false);
      }
    }, 300);
    return () => { alive = false; clearTimeout(t); };
  }, [query]);

  const isSelected = (c) => selected.some((s) => s.id === c.id);
  const toggle = (c) =>
    onChange(isSelected(c) ? selected.filter((s) => s.id !== c.id)
      : [...selected, { id: c.id, full_name: c.full_name, phone_number: c.phone_number }]);

  return (
    <div className="space-y-2">
      {selected.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {selected.map((c) => (
            <span key={c.id} className="inline-flex items-center gap-1 rounded-full bg-indigo-50 dark:bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 text-xs px-2 py-0.5">
              {c.full_name || c.phone_number}
              <button type="button" aria-label={`Remove ${c.full_name || c.phone_number}`} onClick={() => toggle(c)}>
                <X size={12} />
              </button>
            </span>
          ))}
        </div>
      )}
      <div className="relative">
        <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
        <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search contacts by name or phone"
          className="block w-full rounded-xl border-0 py-2.5 pl-8 pr-8 text-gray-900 dark:text-gray-100 ring-1 ring-inset ring-gray-300 dark:ring-white/10 bg-white dark:bg-[#111827] sm:text-sm focus:ring-2 focus:ring-indigo-500/50 outline-none" />
        {loading && <Loader2 size={14} className="absolute right-3 top-1/2 -translate-y-1/2 animate-spin text-gray-400" />}
      </div>
      <div className="max-h-48 overflow-y-auto rounded-xl ring-1 ring-gray-200 dark:ring-white/10 divide-y divide-gray-100 dark:divide-white/5">
        {results.map((c) => (
          <label key={c.id} className="flex items-center gap-2 px-3 py-2 text-sm cursor-pointer hover:bg-gray-50 dark:hover:bg-white/5">
            <input type="checkbox" checked={isSelected(c)} onChange={() => toggle(c)} className="accent-indigo-600" />
            <span className="flex-1 truncate text-gray-800 dark:text-gray-200">{c.full_name}</span>
            <span className="text-xs text-gray-500 tabular-nums">{c.phone_number}</span>
          </label>
        ))}
        {!loading && results.length === 0 && (
          <p className="px-3 py-2 text-xs text-gray-400">No contacts found.</p>
        )}
      </div>
      <p className="text-[11px] text-gray-400">{selected.length} selected</p>
    </div>
  );
}
