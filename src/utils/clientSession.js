// Client-app session expiry: when the backend rejects the stored token (an admin
// reset the password and logged the client out, or the token was revoked), clear
// the local session and send the user to the login page once.
import axios from "axios";
import API_BASE_URL from "../config";

let ending = false;

export function endClientSession(reason = "expired") {
  if (ending) return;
  ending = true;
  localStorage.removeItem("authToken");
  localStorage.removeItem("userInfo");
  localStorage.removeItem("waStatus");
  if (!window.location.pathname.startsWith("/login")) {
    window.location.assign(`/login?session=${encodeURIComponent(reason)}`);
  } else {
    ending = false;
  }
}

// Global axios instance only (the admin portal uses its own `adminApi`
// instance with its own handling). Acts only when a client token is stored
// and our API answered 401 (the backend uses 401 only for "not authenticated").
export function installClientAuthInterceptor() {
  axios.interceptors.response.use(
    (response) => response,
    (error) => {
      const url = error?.config?.url || "";
      if (
        error?.response?.status === 401 &&
        localStorage.getItem("authToken") &&
        url.startsWith(API_BASE_URL) &&
        !url.includes("/admin-portal/")
      ) {
        endClientSession("expired");
      }
      return Promise.reject(error);
    }
  );
}
