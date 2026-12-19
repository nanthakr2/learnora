import axios from 'axios';

const api = axios.create({ baseURL: '/api' });
api.interceptors.request.use((config) => {
  const role = window.location.pathname.startsWith('/admin') ? 'admin' : 'student';
  const token = localStorage.getItem(`studyToken_${role}`) || localStorage.getItem('studyToken');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      const role = window.location.pathname.startsWith('/admin') ? 'admin' : 'student';
      localStorage.removeItem(`studyToken_${role}`);
      localStorage.removeItem('studyToken');
    }
    return Promise.reject(error);
  }
);
export default api;
