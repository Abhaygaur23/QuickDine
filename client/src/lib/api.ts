import axios, { type AxiosRequestHeaders } from "axios";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "http://localhost:5000/api",
});

// Attach JWT token and preserve multipart form data headers.
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem("token");
    const headers = {
      ...(config.headers ?? {}),
    } as AxiosRequestHeaders;

    if (token) {
      headers.Authorization = 'Bearer ' + token;
    }

    if (config.data instanceof FormData) {
      delete headers["Content-Type"];
    }

    config.headers = headers as typeof config.headers;
    return config;
  },
  (error) => {
    return Promise.reject(error);
  },
);

export default api;
