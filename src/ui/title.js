export const GAME_TITLE = 'The Bridge Keeper';

// Event-driven title overlay. The returned object needs no frame update.
export function installTitle() {
  const style = document.createElement('style');
  style.id = 'title-screen-style';
  style.textContent = `
    #title-screen {
      position: fixed; inset: 0; z-index: 20; display: grid; place-items: center;
      padding: 24px; box-sizing: border-box; pointer-events: none;
      color: #F3E6C8; background: rgba(43, 49, 58, 0.68);
      font-family: system-ui, sans-serif; text-align: center;
    }
    #title-screen[hidden] { display: none; }
    #title-screen .title-panel { max-width: 760px; }
    #title-screen h1 {
      margin: 0 0 20px; color: #F2B84B; font-weight: 650; line-height: 1.1;
      font-size: clamp(34px, 5vw, 64px); letter-spacing: 0.025em;
    }
    #title-screen .title-start {
      margin: 0 0 28px; color: #F3E6C8; font-size: clamp(18px, 2vw, 24px);
      opacity: 0.88; letter-spacing: 0.06em;
    }
    #title-screen .title-controls {
      display: flex; flex-wrap: nowrap; align-items: center; justify-content: center;
      gap: clamp(8px, 1.8vw, 22px); white-space: nowrap;
      color: #C9CED4; font-size: clamp(11px, 1.5vw, 16px);
    }
    #title-screen .title-controls span { display: inline-flex; gap: 6px; align-items: center; }
    #title-screen .title-controls b { color: #F2B84B; font-weight: 600; }
    @media (max-height: 700px) {
      #title-screen h1 { margin-bottom: 14px; }
      #title-screen .title-start { margin-bottom: 18px; }
    }
  `;

  const element = document.createElement('div');
  element.id = 'title-screen';
  element.setAttribute('role', 'dialog');
  element.setAttribute('aria-label', GAME_TITLE);
  element.innerHTML = `
    <section class="title-panel">
      <h1>${GAME_TITLE}</h1>
      <p class="title-start">Press Enter</p>
      <div class="title-controls" aria-label="Controls">
        <span><b>← ↑ ↓ →</b> move</span>·
        <span><b>Enter</b> act</span>·
        <span><b>Space</b> signal</span>·
        <span><b>M</b> sound</span>
      </div>
    </section>
  `;
  document.head.appendChild(style);
  document.body.appendChild(element);

  let visible = true;
  let swallowEnter = false;
  let destroyed = false;

  const stop = (event) => {
    event.preventDefault();
    event.stopImmediatePropagation();
  };
  const removeEnterListeners = () => {
    window.removeEventListener('keydown', onKeydown, true);
    window.removeEventListener('keyup', onKeyup, true);
  };
  const onKeydown = (event) => {
    if (event.code !== 'Enter') return;
    if (visible) {
      stop(event);
      swallowEnter = true;
      visible = false;
      element.hidden = true;
    } else if (swallowEnter) {
      // Holding Enter must not leak repeats to the game after the title hides.
      stop(event);
    }
  };
  const onKeyup = (event) => {
    if (event.code !== 'Enter' || !swallowEnter) return;
    stop(event);
    swallowEnter = false;
    removeEnterListeners();
  };
  const onBlur = () => {
    // A lost keyup must not leave Enter blocked for the rest of the chapter.
    if (!swallowEnter) return;
    swallowEnter = false;
    removeEnterListeners();
  };

  window.addEventListener('keydown', onKeydown, true);
  window.addEventListener('keyup', onKeyup, true);
  window.addEventListener('blur', onBlur);

  return {
    element,
    get visible() { return visible; },
    get swallowingEnter() { return swallowEnter; },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      removeEnterListeners();
      window.removeEventListener('blur', onBlur);
      element.remove();
      style.remove();
    },
  };
}
