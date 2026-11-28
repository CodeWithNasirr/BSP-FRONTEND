import { useEffect, useRef, useState } from "react";
import axios from "axios";
import API_BASE_URL from "../config";

// One app-wide poller shared by every component using this hook.
//  - at most one request in flight
//  - no polling while the tab is hidden; refresh on return if stale
//  - 60s interval, exponential backoff (up to 5 min) while requests fail
//  - stops when the last component using the hook unmounts
const POLL_INTERVAL_MS = 60000;
const MAX_BACKOFF_MS = 5 * 60000;

let globalUnreadCount = 0;
let globalListeners = [];

let timerId = null;
let generation = 0; // bumped on every start/stop so stale timer chains end
let inFlight = false;
let failures = 0;
let lastFetchAt = 0;

const notifyListeners = (value) => {
  globalUnreadCount = value;

  globalListeners.forEach((listener) => {
    listener(value);
  });
};

const nextDelay = () =>
  failures === 0
    ? POLL_INTERVAL_MS
    : Math.min(POLL_INTERVAL_MS * 2 ** failures, MAX_BACKOFF_MS);

const fetchUnreadChats = async () => {
  const token = localStorage.getItem("authToken");
  if (!token || inFlight) return;

  inFlight = true;
  try {
    const res = await axios.get(`${API_BASE_URL}/api/chats/?filter=unread`, {
      headers: {
        Authorization: `Token ${token}`,
      },
    });

    const results = res.data.results || [];

    let total = 0;

    results.forEach((chat) => {
      total += chat.unread_count || 0;
    });

    failures = 0;
    lastFetchAt = Date.now();

    // only notify if changed
    if (total !== globalUnreadCount) {
      notifyListeners(total);
    }
  } catch (err) {
    failures += 1;
    console.error(err);
  } finally {
    inFlight = false;
  }
};

const scheduleNext = (gen) => {
  timerId = setTimeout(async () => {
    if (!document.hidden) {
      await fetchUnreadChats();
    }
    if (gen === generation) scheduleNext(gen);
  }, nextDelay());
};

const handleVisibilityChange = () => {
  if (!document.hidden && Date.now() - lastFetchAt >= POLL_INTERVAL_MS) {
    fetchUnreadChats();
  }
};

const startPolling = () => {
  if (timerId !== null) return;
  document.addEventListener("visibilitychange", handleVisibilityChange);
  generation += 1;
  if (!document.hidden) fetchUnreadChats();
  scheduleNext(generation);
};

const stopPolling = () => {
  generation += 1;
  if (timerId !== null) clearTimeout(timerId);
  timerId = null;
  document.removeEventListener("visibilitychange", handleVisibilityChange);
};

export default function useUnreadChats() {
  const [unreadChats, setUnreadChats] = useState(globalUnreadCount);

  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;

    const listener = (value) => {
      if (mountedRef.current) {
        setUnreadChats((prev) =>
          prev !== value ? value : prev
        );
      }
    };

    globalListeners.push(listener);
    startPolling();

    return () => {
      mountedRef.current = false;

      globalListeners = globalListeners.filter(
        (l) => l !== listener
      );
      if (globalListeners.length === 0) stopPolling();
    };
  }, []);

  return unreadChats;
}
