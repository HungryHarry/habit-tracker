import { eveningMessage, friendRequestMessage, wakeupMessage } from './messages.js';

describe('push messages', () => {
  it('names the open habits in the evening', () => {
    expect(eveningMessage(['Tagesfoto', 'Sport'])).toEqual({
      title: 'Noch 2 Habits offen',
      body: 'Tagesfoto und Sport fehlen noch. Du hast bis 23:59 Zeit.',
      url: '/',
    });
    expect(eveningMessage(['Lesen'])).toMatchObject({ title: 'Noch 1 Habit offen', body: 'Lesen fehlt noch. Du hast bis 23:59 Zeit.' });
    expect(eveningMessage(['A', 'B', 'C']).body).toContain('A, B und C fehlen noch.');
  });

  it('greets with the DAY and names who sent a request', () => {
    expect(wakeupMessage('kai', 2, 5)).toMatchObject({ title: 'Guten Morgen, kai!', body: 'DAY 2 startet. Deine 5 Habits warten auf dich.' });
    expect(friendRequestMessage('max')).toMatchObject({ body: '@max möchte dich als Freund hinzufügen.', url: '/friends' });
  });
});
