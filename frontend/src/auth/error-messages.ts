import { ApiError } from '../lib/api'

const MESSAGES: Record<string, string> = {
  INVALID_CREDENTIALS: 'E-Mail oder Passwort ist falsch.',
  INVALID_INVITE: 'Der Einladungscode ist ungültig oder wurde schon benutzt.',
  USERNAME_TAKEN: 'Dieser Nutzername ist schon vergeben.',
  EMAIL_TAKEN: 'Für diese E-Mail gibt es schon einen Account.',
  WRONG_PASSWORD: 'Das Passwort ist falsch.',
  UNSUPPORTED_IMAGE: 'Diese Datei können wir nicht als Bild lesen. Bitte nimm ein JPEG, PNG oder WebP.',
  HABIT_EXISTS: 'Ein Habit mit diesem Namen gibt es schon.',
  HABIT_LIMIT: 'Du hast schon 5 eigene Habits. Lösche eins, um ein neues anzulegen.',
  HABIT_IN_USE: 'Dieses Habit ist gerade in deinen Five Habits und kann nicht gelöscht werden.',
  PUSH_DISABLED: 'Push-Nachrichten sind gerade nicht verfügbar.',
  STORAGE_DISABLED: 'Der Foto-Upload ist gerade nicht verfügbar.',
}

/** Turns an error from the API into a German message for the user. */
export function authErrorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.code && MESSAGES[error.code]) return MESSAGES[error.code]
    if (error.status === 429) return 'Zu viele Versuche. Bitte warte kurz und versuche es dann erneut.'
    if (error.status === 400) return 'Bitte prüfe deine Eingaben.'
  }
  return 'Der Server ist gerade nicht erreichbar. Bitte versuche es gleich noch einmal.'
}
