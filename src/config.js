
// const API_BASE_URL = "https://api.gptxplatform.com";
// const API_BASE_URL = "https://bsp-backendxx-production-161e.up.railway.app";
// const API_BASE_URL = "http://127.0.0.1:8000";

// export default API_BASE_URL;



const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL ||
  "https://bsp-backendxx-production-14fc2ee9.up.railway.app";

export default API_BASE_URL;
