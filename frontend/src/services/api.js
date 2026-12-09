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

// withCredentials: send the httpOnly login cookie to the API, which runs on
// another port (8080) than the Vite dev server (5173).
const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:8080/api',
  withCredentials: true,
});

export const AUTH_EXPIRED_EVENT = 'budgetbuddy:auth-expired';

// A 401 means the session is no longer valid (expired cookie, deleted account).
// Tell the app so it can log out. A wrong password at login is not a session.
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401 && error.config?.url !== '/user/login') {
      window.dispatchEvent(new Event(AUTH_EXPIRED_EVENT));
    }

    return Promise.reject(error);
  },
);

export default api;
