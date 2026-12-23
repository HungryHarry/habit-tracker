import { useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { useAuth } from '../auth/auth-context'
import { authErrorMessage } from '../auth/error-messages'
import { AuthLayout, FormError, SubmitButton } from '../components/AuthLayout'
import { TextField } from '../components/TextField'

export function LoginPage() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    setPending(true)
    setError(null)
    try {
      await login(String(form.get('email')), String(form.get('password')))
      const from = (location.state as { from?: string } | null)?.from
      navigate(from ?? '/', { replace: true })
    } catch (err) {
      setError(authErrorMessage(err))
      setPending(false)
    }
  }

  return (
    <AuthLayout
      align="bottom"
      title="Willkommen"
      intro="Dein täglicher Habit-Tracker wartet auf dich"
      footer={
        <>
          Neu hier?{' '}
          <Link to="/register" className="font-semibold text-accent-ink hover:text-accent-ink-hover">
            Mit Einladungscode registrieren
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <FormError message={error} />
        <TextField label="E-Mail" name="email" type="email" autoComplete="email" placeholder="name@beispiel.de" required />
        <TextField label="Passwort" name="password" type="password" autoComplete="current-password" placeholder="••••••••" required />
        <SubmitButton pending={pending}>Anmelden</SubmitButton>
      </form>
    </AuthLayout>
  )
}
