import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { useAuth } from '../auth/auth-context'
import { authErrorMessage } from '../auth/error-messages'
import { AuthLayout, FormError, SubmitButton } from '../components/AuthLayout'
import { TextField } from '../components/TextField'

export function RegisterPage() {
  const { register } = useAuth()
  const navigate = useNavigate()
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    setPending(true)
    setError(null)
    try {
      await register({
        inviteCode: String(form.get('inviteCode')),
        username: String(form.get('username')),
        email: String(form.get('email')),
        password: String(form.get('password')),
      })
      navigate('/', { replace: true })
    } catch (err) {
      setError(authErrorMessage(err))
      setPending(false)
    }
  }

  return (
    <AuthLayout
      title="Account erstellen"
      intro="Die Registrierung ist nur mit Einladungscode möglich."
      top={
        <Link to="/login" aria-label="Zurück zum Login" className="-ml-2 flex size-10 items-center justify-center rounded-full hover:bg-hair">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M15 18l-6-6 6-6" />
          </svg>
        </Link>
      }
      footer={
        <>
          Schon einen Account?{' '}
          <Link to="/login" className="font-semibold text-accent-ink hover:text-accent-ink-hover">
            Anmelden
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <FormError message={error} />
        <TextField label="Einladungscode" name="inviteCode" autoComplete="off" autoCapitalize="characters" placeholder="z. B. K7Q2-M9XP" required />
        <TextField
          label="Nutzername"
          name="username"
          autoComplete="username"
          autoCapitalize="none"
          placeholder="z. B. kai"
          hint="4–20 Zeichen, eindeutig. Darüber finden dich deine Freunde."
          required
          minLength={4}
          maxLength={20}
          pattern="[A-Za-z0-9._]{4,20}"
          title="4–20 Zeichen: Buchstaben a–z, Ziffern, Punkt oder Unterstrich"
        />
        <TextField label="E-Mail" name="email" type="email" autoComplete="email" placeholder="name@beispiel.de" required />
        <TextField
          label="Passwort"
          name="password"
          type="password"
          autoComplete="new-password"
          placeholder="Mindestens 8 Zeichen"
          required
          minLength={8}
          maxLength={128}
        />
        <SubmitButton pending={pending}>Registrieren</SubmitButton>
      </form>
    </AuthLayout>
  )
}
