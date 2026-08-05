import axios from 'axios';

const api = axios.create({
  baseURL: '/api',
  headers: { 'Content-Type': 'application/json' },
});

// Attach token to every request
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('nutritrack_token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Handle 401 globally
api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401) {
      localStorage.removeItem('nutritrack_token');
      localStorage.removeItem('nutritrack_user');
      window.location.href = '/login';
    }
    return Promise.reject(err);
  }
);

// ─── Auth ─────────────────────────────────────────────────────────────────────
export const authAPI = {
  register: (data: { name: string; email: string; password: string }) =>
    api.post('/auth/register', data),
  login: (data: { email: string; password: string }) =>
    api.post('/auth/login', data),
  me: () => api.get('/auth/me'),
};

// ─── User ─────────────────────────────────────────────────────────────────────
export const userAPI = {
  getProfile: () => api.get('/user/profile'),
  updateProfile: (data: Record<string, unknown>) => api.put('/user/profile', data),
};

// ─── Plans ────────────────────────────────────────────────────────────────────
export const plansAPI = {
  generateWorkout: (data?: {
    muscle_groups?: string[];
    workout_days?: string[];
    session_duration?: number;
    workout_notes?: string;
  }) => api.post('/plans/workout/generate', data ?? {}),
  getWorkout:      () => api.get('/plans/workout'),
  listWorkouts:    () => api.get('/plans/workout/all'),
  deleteWorkout:   (id: number) => api.delete(`/plans/workout/${id}`),
  activateWorkout: (id: number) => api.put(`/plans/workout/${id}/activate`),
  renameWorkout:   (id: number, name: string) => api.patch(`/plans/workout/${id}/rename`, { name }),
  generateDiet:    () => api.post('/plans/diet/generate'),
  getDiet:         () => api.get('/plans/diet'),
  listDiets:       () => api.get('/plans/diet/all'),
  deleteDiet:      (id: number) => api.delete(`/plans/diet/${id}`),
  activateDiet:    (id: number) => api.put(`/plans/diet/${id}/activate`),
  renameDiet:      (id: number, name: string) => api.patch(`/plans/diet/${id}/rename`, { name }),
  generateCalisthenics: () => api.post('/plans/calisthenics/generate'),
  getCalisthenics:      () => api.get('/plans/calisthenics'),
  listCalisthenics:     () => api.get('/plans/calisthenics/all'),
  deleteCalisthenics:   (id: number) => api.delete(`/plans/calisthenics/${id}`),
  activateCalisthenics: (id: number) => api.put(`/plans/calisthenics/${id}/activate`),
  renameCalisthenics:   (id: number, name: string) => api.patch(`/plans/calisthenics/${id}/rename`, { name }),
};

// ─── Progress ─────────────────────────────────────────────────────────────────
export const progressAPI = {
  getStats: () => api.get('/progress/stats'),
  getEntries: (limit = 30) => api.get(`/progress?limit=${limit}`),
  log: (data: Record<string, unknown>) => api.post('/progress', data),
  update: (date: string, data: Record<string, unknown>) => api.put(`/progress/${date}`, data),
};

export default api;
