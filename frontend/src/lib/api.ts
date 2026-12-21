const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:3000'

export type HealthResponse = {
  status: 'ok'
}

/**
 * Calls the backend health endpoint. Also used to wake the free-tier
 * backend early (see ADR-5 in docs/ARCHITECTURE.md).
 */
export async function getHealth(): Promise<HealthResponse> {
  const response = await fetch(`${API_URL}/health`)
  if (!response.ok) {
    throw new Error(`Health check failed with status ${response.status}`)
  }
  return response.json() as Promise<HealthResponse>
}
