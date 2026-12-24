import type { PushMessage } from './push-sender.js';

export function wakeupMessage(username: string, day: number, habitCount: number): PushMessage {
  return { title: `Guten Morgen, ${username}!`, body: `TAG ${day} startet. Deine ${habitCount} Habits warten auf dich.`, url: '/' };
}

/** `open`: names of the habits that are not done yet, at least one. */
export function eveningMessage(open: string[]): PushMessage {
  const one = open.length === 1;
  const names = one ? open[0] : `${open.slice(0, -1).join(', ')} und ${open.at(-1)}`;
  return {
    title: `Noch ${open.length} ${one ? 'Habit' : 'Habits'} offen`,
    body: `${names} ${one ? 'fehlt' : 'fehlen'} noch. Du hast bis 23:59 Zeit.`,
    url: '/',
  };
}

export function friendRequestMessage(username: string): PushMessage {
  return { title: 'Neue Freundesanfrage', body: `@${username} möchte dich als Freund hinzufügen.`, url: '/friends' };
}
