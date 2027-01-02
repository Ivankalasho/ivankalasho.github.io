// Somebody who came in during a game takes over a computer player's chair, with its cards and its score, and the computer goes home.
// M is the match on the host's phone. Returns why not, or null.
export function takeChair(M, slot) {
  if (M.at(slot.pid) >= 0) return null; const i = M.seats.findIndex((s) => s.bot && !s.gone); if (i < 0) return 'Every chair is taken. You\'re in the next game.';
  const s = M.seats[i], pid = s.pid, key = M.key(slot); M.rekey?.('b' + pid, key); let f = M.folk.findIndex((q) => q.key === key); if (f < 0) f = M.folk.push({ key, net: 0, won: 0, n: 0 }) - 1;
  Object.assign(M.folk[f], { name: slot.name, char: slot.char }); Object.assign(s, { pid: slot.pid, uid: slot.uid || '', name: slot.name, char: slot.char, bot: false, gone: false, away: 0, f }); M.host.drop(pid, true); M.push(); return null;
}
