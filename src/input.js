// Keyboard only: arrows move, Enter acts, Space signals.
const held = new Set();
const pressed = [];
const GAME_KEYS = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Enter', 'Space'];

window.addEventListener('keydown', (e) => {
  if (GAME_KEYS.includes(e.code)) e.preventDefault();
  if (!e.repeat) pressed.push(e.code);
  held.add(e.code);
});
window.addEventListener('keyup', (e) => held.delete(e.code));
window.addEventListener('blur', () => held.clear());

export const input = {
  isDown: (code) => held.has(code),
  // Edge-triggered presses since last frame.
  take() { const p = pressed.splice(0); return p; },
};
