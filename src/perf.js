import * as THREE from 'three';

// F3 meter + automatic resolution scaling to keep >= 45 fps.
const TARGET = 45;
const MIN_SCALE = 0.35;

export function createPerf(renderer, camera) {
  const base = Math.min(window.devicePixelRatio, 2);
  const el = document.createElement('div');
  el.style.cssText = 'position:fixed;left:8px;top:8px;padding:6px 8px;font:12px monospace;color:#F3E6C8;background:rgba(0,0,0,.55);white-space:pre;display:none;z-index:10;pointer-events:none';
  el.id = 'perf';
  document.body.appendChild(el);
  window.addEventListener('keydown', (e) => {
    if (e.code === 'F3') { e.preventDefault(); el.style.display = el.style.display === 'none' ? 'block' : 'none'; }
  });

  const perf = {
    scale: 1, fps: 60, median: 60, history: [],
    windowStart: performance.now(), windowFrames: 0, goodWindows: 0,
    frame() {
      const now = performance.now();
      perf.windowFrames++;
      const span = now - perf.windowStart;
      if (span < 1000) return;
      perf.fps = (perf.windowFrames * 1000) / span;
      perf.windowStart = now; perf.windowFrames = 0;
      perf.history.push(perf.fps);
      if (perf.history.length > 30) perf.history.shift();
      const s = [...perf.history].sort((a, b) => a - b);
      perf.median = s[Math.floor(s.length / 2)];

      if (perf.lockScale) { /* screenshots: keep full resolution */ }
      else if (perf.fps < TARGET && perf.scale > MIN_SCALE) {
        perf.setScale(Math.max(MIN_SCALE, perf.scale * 0.8));
        perf.goodWindows = 0;
      } else if (perf.fps > 57 && perf.scale < 1) {
        if (++perf.goodWindows >= 4) { perf.setScale(Math.min(1, perf.scale * 1.1)); perf.goodWindows = 0; }
      } else perf.goodWindows = 0;

      const sz = renderer.getDrawingBufferSize(new THREE.Vector2());
      el.textContent = `fps ${perf.fps.toFixed(0)}  median ${perf.median.toFixed(0)}\nres ${(perf.scale * 100).toFixed(0)}%  ${sz.x}x${sz.y}`;
    },
    // A resolution change resizes (and so clears) the canvas: queue it and apply it right before the next render,
    // so a cleared canvas is never shown.
    pending: null,
    setScale(s) { perf.scale = s; perf.pending = base * s; },
    applyPending() { if (perf.pending !== null) { renderer.setPixelRatio(perf.pending); perf.pending = null; perf.changes = (perf.changes || 0) + 1; } },
  };

  // Debug: ?stress=N adds a costly full-screen fragment pass (cost scales with resolution).
  const stress = Number(new URLSearchParams(location.search).get('stress') || 0);
  if (stress > 0) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
      transparent: true, depthTest: false, depthWrite: false,
      uniforms: { n: { value: stress } },
      vertexShader: 'void main(){ gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: `uniform float n; void main(){ float a = 0.0; for (int i = 0; i < 4000; i++) { if (float(i) >= n) break; a += sin(gl_FragCoord.x * 0.01 + float(i)) * cos(gl_FragCoord.y * 0.013 + a); } gl_FragColor = vec4(vec3(a), 0.002); }`,
    }));
    m.frustumCulled = false; m.renderOrder = 999;
    perf.stressMesh = m;
  }
  return perf;
}
