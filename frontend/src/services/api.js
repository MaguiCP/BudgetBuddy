import axios from 'axios';

const defaultMessages = {
  network: "Couldn't reach the server. Check that the backend is running.",
  conflict: 'A record with these details already exists.',
  generic: 'Something went wrong. Please try again.',
};

// Pages call this through useLanguage().errorMessage, which passes translated texts.
export const getApiErrorMessage = (error, fallback = defaultMessages.generic, messages = {}) => {
  const texts = { ...defaultMessages, ...messages };

  if (!error.response) {
    return texts.network;
  }

  const responseData = error.response.data;

  if (typeof responseData?.error === 'string') {
    return responseData.error;
  }

  if (typeof responseData?.message === 'string') {
    return responseData.message;
  }

  if (Array.isArray(responseData?.details)) {
    return responseData.details
      .map((detail) => detail.message)
      .filter(Boolean)
      .join(' ');
  }

  if (error.response.status === 409) {
    return texts.conflict;
  }

  return fallback;
};

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:8080/api',
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');

  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  return config;
});

export const AUTH_EXPIRED_EVENT = 'budgetbuddy:auth-expired';

// A 401 while logged in means the session is no longer valid (expired token,
// deleted account, server restarted). Tell the app so it can log out.
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401 && localStorage.getItem('token')) {
      window.dispatchEvent(new Event(AUTH_EXPIRED_EVENT));
    }

    return Promise.reject(error);
  },
);

export default api;
