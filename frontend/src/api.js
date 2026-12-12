import axios from 'axios';

const api = axios.create({ baseURL: import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000/api' });

api.interceptors.request.use((cfg) => {
  const token = localStorage.getItem('cd_token');
  if (token) cfg.headers.Authorization = `Bearer ${token}`;
  return cfg;
});

api.interceptors.response.use(
  (r) => r,
  (err) => {
    if (err.response?.status === 401 && !err.config.url.includes('auth/login')) {
      localStorage.removeItem('cd_token');
      window.location.href = '/login';
    }
    return Promise.reject(err);
  },
);

/** Turn a DRF error response into one readable line. */
export function errorText(err) {
  const d = err?.response?.data;
  if (!d) return 'Network error. Is the server running?';
  if (typeof d === 'string') return 'Server error.';
  if (d.detail) return d.detail;
  const first = Object.entries(d)[0];
  if (!first) return 'Something went wrong.';
  const [field, msg] = first;
  const text = Array.isArray(msg) ? msg[0] : String(msg);
  return field === 'non_field_errors' ? text : `${field}: ${text}`;
}

export const money = (n) =>
  '₹' + Number(n || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export default api;
