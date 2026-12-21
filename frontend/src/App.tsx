import { useQuery } from '@tanstack/react-query'
import { getHealth } from './lib/api'

function App() {
  const health = useQuery({ queryKey: ['health'], queryFn: getHealth, retry: false })

  let statusText = 'Backend wird geweckt …'
  if (health.isSuccess) statusText = 'Backend verbunden'
  if (health.isError) statusText = 'Backend nicht erreichbar'

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col gap-4 px-6 py-16">
      <h1 className="text-3xl font-bold tracking-tight">Habit Tracker</h1>
      <p className="text-muted">Grundgerüst steht. Die Screens folgen in den nächsten Pull Requests.</p>
      <p role="status" className="rounded-2xl border border-line bg-white px-4 py-3 text-sm font-medium">
        {statusText}
      </p>
    </main>
  )
}

export default App
