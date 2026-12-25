// How good the computer players are: the same three words everywhere, in one row you can always see.
export const GRADES = ['Easy', 'Normal', 'Hard'];
export const levelOf = (v) => ([0, 1, 2].includes(Number(v)) && v !== '' && v !== null ? Number(v) : 1);
export function levelRow(el, get, set) {
  const d = el('div', '', 'lvls'); d.setAttribute('role', 'group'); d.setAttribute('aria-label', 'How good the computers are'); d.append(el('b', 'Computers')); const l = GRADES.map((t, v) => { const b = el('button', t); b.dataset.v = v; b.onclick = () => { set(v); d.show(); }; d.append(b); return b; });
  d.show = () => l.forEach((b, v) => { b.classList.toggle('on', v === get()); b.setAttribute('aria-pressed', v === get()); }); d.show(); return d;
}
