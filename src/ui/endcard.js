import { GAME_TITLE } from './title.js';

// Standalone end-card overlay. Call update(game) once per game frame.
export function installEndcard() {
  const style = document.createElement('style');
  style.id = 'end-card-style';
  style.textContent = `
    #end-card {
      position: fixed; inset: 0; z-index: 15; display: grid; place-items: center;
      padding: 24px; box-sizing: border-box; pointer-events: none;
      color: #F3E6C8; background: rgba(43, 49, 58, 0.58);
      font-family: system-ui, sans-serif; text-align: center;
    }
    #end-card[hidden], #end-card-clean[hidden] { display: none; }
    #end-card .end-card-panel { max-width: 680px; }
    #end-card h1 {
      margin: 0 0 20px; color: #F2B84B; font-weight: 650; line-height: 1.1;
      font-size: clamp(32px, 4.5vw, 58px); letter-spacing: 0.025em;
    }
    #end-card p { margin: 12px 0; font-size: clamp(17px, 2vw, 23px); }
    #end-card-clean { color: #F2B84B; }
    #end-card-replay { margin-top: 28px; opacity: 0.88; letter-spacing: 0.035em; }
    @media (max-height: 700px) {
      #end-card h1 { margin-bottom: 12px; }
      #end-card-replay { margin-top: 18px; }
    }
  `;

  const element = document.createElement('div');
  element.id = 'end-card';
  element.hidden = true;
  element.setAttribute('role', 'dialog');
  element.setAttribute('aria-label', 'End of chapter');
  element.innerHTML = `
    <section class="end-card-panel">
      <h1>${GAME_TITLE}</h1>
      <p>Thank you for playing</p>
      <p id="end-card-clean" hidden>clean crossing</p>
      <p id="end-card-replay">Press Enter to play again</p>
    </section>
  `;
  document.head.appendChild(style);
  document.body.appendChild(element);

  const cleanLine = element.querySelector('#end-card-clean');
  let visible = false;
  let reloading = false;
  let destroyed = false;

  const onKeydown = (event) => {
    if (!visible || event.code !== 'Enter') return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (reloading || event.repeat) return;
    reloading = true;
    window.location.reload();
  };
  window.addEventListener('keydown', onKeydown, true);

  return {
    element,
    get visible() { return visible; },
    update(game) {
      if (visible || destroyed) return visible;
      const melodyAt = game?.ending?.melodyAt;
      if (!Number.isFinite(melodyAt) || !Number.isFinite(game?.time)) return false;
      if (game.time - melodyAt < 8) return false;
      cleanLine.hidden = !game?.replay?.seen?.cleanCard;
      visible = true;
      element.hidden = false;
      return true;
    },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      window.removeEventListener('keydown', onKeydown, true);
      element.remove();
      style.remove();
    },
  };
}
