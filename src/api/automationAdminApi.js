import axios from 'axios'

const automationAdminHttp = axios.create({
  baseURL: import.meta.env.VITE_AUTOMATION_ADMIN_API_URL || 'http://127.0.0.1:8787',
  timeout: 10000,
})

export async function fetchTasks() {
  const response = await automationAdminHttp.get('/api/tasks')
  return response.data
}

export async function startTask(action, payload = null) {
  const requestBody = payload ? { action, payload } : { action }
  const response = await automationAdminHttp.post('/api/tasks', requestBody)
  return response.data
}

export async function fetchTaskLogs(taskId, after = 0) {
  const response = await automationAdminHttp.get(`/api/tasks/${taskId}/logs`, {
    params: { after },
  })
  return response.data
}
