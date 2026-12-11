
import axios from 'axios';

// Production backend URL
const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL ||
  'http://localhost:5000/api/v1';

// Axios instance
export const api = axios.create({
  baseURL: API_BASE_URL.replace(/\/+$/, ''),
  withCredentials: true,
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Handle API errors
export function getErrorMessage(
  error: unknown,
  fallback = 'Something went wrong'
): string {
  if (axios.isAxiosError(error)) {
    const serverMsg = (
      error.response?.data as { message?: string } | undefined
    )?.message;

    if (serverMsg) return serverMsg;

    if (error.response?.status === 404) {
      return 'API endpoint not found. Please check the API route.';
    }

    if (error.response?.status === 401) {
      return 'Your session has expired. Please log in again.';
    }

    if (error.response?.status === 403) {
      return 'You are not authorized to perform this action.';
    }

    if (error.response?.status >= 500) {
      return 'Server error. Please try again later.';
    }

    if (error.code === 'ECONNABORTED') {
      return 'Request timed out. Please try again.';
    }

    if (!error.response) {
      return 'Network error. Please verify the backend server is running.';
    }
  }

  if (error instanceof Error && error.message) {
    return error.message;
  }

  return fallback;
}

// Build query strings
export function buildQueryString(
  params: Record<string, string | number | undefined>
): string {
  const sp = new URLSearchParams();

  Object.entries(params).forEach(([key, value]) => {
    if (
      value !== undefined &&
      value !== null &&
      String(value).trim() !== '' &&
      value !== 'ALL'
    ) {
      sp.set(key, String(value));
    }
  });

  return sp.toString();
}
