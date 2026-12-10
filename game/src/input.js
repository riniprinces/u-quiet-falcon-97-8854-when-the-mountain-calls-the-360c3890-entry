// When the Mountain Calls — keyboard turns. Arrows and WASD move, . waits,
// R rests, I shows the gear you carry, H shows help, Enter starts, N starts
// a new mountain. During an encounter the number keys answer the choice.

export const KEYS = {
  up: ['ArrowUp', 'w', 'W'],
  down: ['ArrowDown', 's', 'S'],
  left: ['ArrowLeft', 'a', 'A'],
  right: ['ArrowRight', 'd', 'D'],
};

export function createInput(onKey) {
  function handler(event) {
    const key = event.key;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(key)) {
      event.preventDefault();
    }
    onKey(key);
  }
  window.addEventListener('keydown', handler);
  return {
    destroy() {
      window.removeEventListener('keydown', handler);
    },
  };
}

export function directionOf(key) {
  if (KEYS.up.includes(key)) return [0, -1];
  if (KEYS.down.includes(key)) return [0, 1];
  if (KEYS.left.includes(key)) return [-1, 0];
  if (KEYS.right.includes(key)) return [1, 0];
  return null;
}
