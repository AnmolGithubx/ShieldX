import axios from 'axios';

const api = axios.create({
  baseURL: '/api',
  timeout: 15000,
  headers: { 'Content-Type': 'application/json' },
});

api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    if (token) config.headers.Authorization = `Bearer ${token}`;
    return config;
  },
  (error) => Promise.reject(error)
);

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      localStorage.removeItem('org');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

export const authAPI = {
  register: (data) => api.post('/auth/register', data),
  login: (data) => api.post('/auth/login', data),
  getMe: () => api.get('/auth/me'),
  inviteUser: (data) => api.post('/auth/invite', data),
};

export const commentsAPI = {
  list: (params) => api.get('/comments', { params }),
  get: (id) => api.get(`/comments/${id}`),
  ingest: (data) => api.post('/comments/ingest', data),
  review: (id, status) => api.patch(`/comments/${id}/review`, { status }),
};

export const offendersAPI = {
  list: (params) => api.get('/offenders', { params }),
  get: (id) => api.get(`/offenders/${id}`),
  ban: (id) => api.patch(`/offenders/${id}/ban`),
  unban: (id) => api.patch(`/offenders/${id}/unban`),
};

export const analyticsAPI = {
  dashboard: () => api.get('/analytics/dashboard'),
  metrics: (days = 7) => api.get('/analytics/metrics', { params: { days } }),
};

export const orgAPI = {
  get: () => api.get('/org'),
  updateSettings: (data) => api.patch('/org/settings', data),
  upgrade: (plan) => api.post('/org/upgrade', { plan }),
};

export const socialAPI = {
  list: () => api.get('/social'),
  create: (data) => api.post('/social', data),
  update: (id, data) => api.patch(`/social/${id}`, data),
  remove: (id) => api.delete(`/social/${id}`),
  triggerFetch: (id) => api.post(`/social/${id}/fetch`),
  getJobs: (id, params) => api.get(`/social/${id}/jobs`, { params }),
  getAllJobs: () => api.get('/social/jobs/all'),
};

export default api;
