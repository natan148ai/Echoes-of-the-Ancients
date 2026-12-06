import * as THREE from 'three';

// Enter-actions on things in the world. The nearest available one within reach shows a small prompt.
export function createInteract(camera) {
  const el = document.createElement('div');
  el.style.cssText = 'position:fixed;transform:translate(-50%,-100%);padding:3px 8px;border-radius:10px;font:600 15px system-ui,sans-serif;color:#2B313A;background:#F3E6C8;display:none;pointer-events:none;z-index:5;white-space:nowrap';
  document.body.appendChild(el);
  const items = [];
  const v = new THREE.Vector3();
  const api = {
    items, current: null, el,
    // item: { id, label, reach, pos(): Vector3, available(): bool, act() }
    add(item) { items.push({ reach: 1.5, ...item }); return item; },
    update(presses, tam) {
      let best = null, bestD = Infinity;
      if (!tam.frozen && !tam.gesture) {
        for (const it of items) {
          if (!it.available()) continue;
          const p = it.pos();
          const d = Math.hypot(p.x - tam.pos.x, p.z - tam.pos.y);
          if (d < it.reach && d < bestD) { best = it; bestD = d; }
        }
      }
      api.current = best;
      if (best) {
        v.copy(best.pos()); v.y += 0.6; v.project(camera);
        el.textContent = '⏎ ' + best.label;
        el.style.left = ((v.x + 1) / 2) * window.innerWidth + 'px';
        el.style.top = ((1 - v.y) / 2) * window.innerHeight + 'px';
        el.style.display = 'block';
        // Reach toward it first (anticipation), then the action happens.
        if (presses.includes('Enter')) { tam.startGesture('reach', () => best.act(), best.pos()); el.style.display = 'none'; return true; }
      } else el.style.display = 'none';
      return false;
    },
  };
  return api;
}

// One objective line, top centre.
export function createObjective(text) {
  const el = document.createElement('div');
  el.style.cssText = 'position:fixed;left:50%;top:18px;transform:translateX(-50%);padding:6px 14px;border-radius:14px;font:500 17px system-ui,sans-serif;color:#F3E6C8;background:rgba(43,49,58,.7);pointer-events:none;z-index:5;white-space:nowrap';
  el.textContent = text;
  document.body.appendChild(el);
  return { el, set(t) { el.textContent = t; el.style.display = t ? 'block' : 'none'; } };
}

// Guiding beam: a tall column of light over the next goal, shown only after 12 s without progress.
export const IDLE_BEFORE_BEAM = 12;
export function createGuide(scene, steps) {
  const beam = new THREE.Mesh(new THREE.BoxGeometry(0.7, 14, 0.7), new THREE.MeshBasicMaterial({ color: 0xf3e6c8, transparent: true, opacity: 0.35, depthWrite: false }));
  beam.visible = false;
  scene.add(beam);
  const guide = {
    beam, steps, idle: 0, index: 0,
    get step() { return steps[guide.index]; },
    update(dt) {
      let i = 0;
      while (i < steps.length && steps[i].done()) i++;
      if (i !== guide.index) { guide.index = i; guide.idle = 0; }
      else guide.idle += dt;
      const s = steps[i];
      beam.visible = !!s && guide.idle >= IDLE_BEFORE_BEAM;
      if (beam.visible) { const p = s.target(); beam.position.set(p.x, 1 + 7, p.z); beam.material.opacity = 0.25 + 0.1 * Math.sin(guide.idle * 3); }
    },
  };
  return guide;
}

// One-time hint over a thing in the world (used once: "Space · signal" over the keeper).
export function createHint(camera, text) {
  const el = document.createElement('div');
  el.style.cssText = 'position:fixed;transform:translate(-50%,-100%);padding:3px 9px;border-radius:10px;font:600 15px system-ui,sans-serif;color:#F3E6C8;background:rgba(43,49,58,.85);border:1px solid #F3E6C8;display:none;pointer-events:none;z-index:5;white-space:nowrap';
  el.textContent = text;
  document.body.appendChild(el);
  const v = new THREE.Vector3();
  return {
    el, state: 'unseen', shownFor: 0,   // unseen → showing → done (never shown again)
    update(dt, worldPos, near, dismissed) {
      if (this.state === 'unseen' && near) this.state = 'showing';
      if (this.state === 'showing') {
        this.shownFor += dt;
        if (dismissed || this.shownFor > 8) this.state = 'done';
      }
      el.style.display = this.state === 'showing' ? 'block' : 'none';
      if (this.state === 'showing') {
        v.copy(worldPos).project(camera);
        el.style.left = ((v.x + 1) / 2) * window.innerWidth + 'px';
        el.style.top = ((1 - v.y) / 2) * window.innerHeight + 'px';
      }
    },
  };
}
