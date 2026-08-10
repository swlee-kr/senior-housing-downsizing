import axios from 'axios'
import { authStore } from '../stores/authStore'

export const http = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080',
  withCredentials: true,
})

http.interceptors.request.use((config) => {
  if (authStore.state.accessToken) {
    config.headers.Authorization = `Bearer ${authStore.state.accessToken}`
  }
  return config
})

http.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config
    const isRefreshRequest = originalRequest?.url === '/api/auth/refresh'
    if (error.response?.status === 401 && originalRequest && !originalRequest._retry && !isRefreshRequest) {
      originalRequest._retry = true
      try {
        await authStore.refresh()
        originalRequest.headers.Authorization = `Bearer ${authStore.state.accessToken}`
        return http(originalRequest)
      } catch (refreshError) {
        authStore.clearSession()
      }
    }
    const status = error.response?.status
    const isBrowser = typeof window !== 'undefined'
    if (isBrowser && !window.location.pathname.startsWith('/error/')) {
      if (status === 400) window.location.assign('/error/400')
      else if (status === 403) window.location.assign('/error/403')
      else if (status >= 500) window.location.assign('/error/500')
      else if (!error.response && originalRequest?.url !== '/api/auth/refresh') window.location.assign('/error/network')
    }
    return Promise.reject(error)
  },
)
