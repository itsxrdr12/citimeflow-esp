/* Citimeflow Toolkit v1.0
 * One loader, many modules. Each module says how to detect its page and which actions to offer.
 * Add your own with:  Citimeflow.register({ id, name, detect(){...}, actions(){ return [...] } })
 * Action shapes:  { label, run() }  or  { label, toggle:true, get(), set(on) }
 */
(() => {
  'use strict';
  const W = window;
  const C = W.Citimeflow = W.Citimeflow || { modules: [] };
  C.version = '1.0';
  C.register = m => { C.modules = C.modules.filter(x => x.id !== m.id); C.modules.push(m); return C; };

  // ---------- helpers ----------
  const fn = n => typeof W[n] === 'function';
  const hasState = () => { try { return typeof state === 'object' && state !== null; } catch (e) { return false; } };
  const busy = () => state.phase === 'shooting' || state.phase === 'punching';

  // ---------- module factory: games where a correct answer unlocks a shot ----------
  const aimGame = ({ id, name, chance, foe, shot, arg }) => ({
    id, name,
    detect: () => fn(chance) && fn(shot) && fn('processMathOutcome') && hasState(),
    actions: () => [
      { label: 'Skip to shot', run() { if (state.phase === 'solving') processMathOutcome(true); } },
      { label: 'Auto-score', run() {
          if (state.phase === 'solving') processMathOutcome(true);
          if (state.phase === 'aiming') W[shot](arg);
      } },
      { label: 'Skip question', run() { if (!busy()) nextQuestion(); } },
      { label: foe, toggle: true,
        get: () => !!W['__cmf_' + chance] && W[chance] !== W['__cmf_' + chance],
        set(on) { const k = '__cmf_' + chance; W[k] = W[k] || W[chance]; W[chance] = on ? () => false : W[k]; } }
    ]
  });

  // ---------- built-in modules ----------
  C.register(aimGame({ id: 'penalty', name: 'Algebra Penalty Shootout', chance: 'calculateKeeperSaveChance', foe: 'Keeper asleep', shot: 'shootPenalty', arg: 'TL' }));
  C.register(aimGame({ id: 'netball', name: 'Algebra Netball Shootout', chance: 'calculateGkBlockChance', foe: 'Defender asleep', shot: 'shootNetball', arg: 'HIGH_SWISH' }));
  C.register(aimGame({ id: 'punch', name: 'Iron Algebra: Punch-Out!', chance: 'calculateChampBlockChance', foe: 'Champ asleep', shot: 'throwPunch', arg: 'IRON_UPPERCUT' }));
  C.register({
    id: 'expand', name: 'Algebra Expand & Simplify',
    detect: () => fn('finalizeAnswer') && fn('handleMcSelection') && hasState(),
    actions: () => [
      { label: 'Auto-answer ✓', run() {
          const b = document.querySelector('#area-mc button[data-correct="true"]');
          if (b && !state.answeredCurrent) handleMcSelection(b, true);
      } },
      { label: 'Skip question', run() { nextQuestion(); } }
    ]
  });

  // ---------- panel ----------
  const old = document.getElementById('citimeflow-host');
  if (old) old.remove();
  if (C.offKeys) document.removeEventListener('keydown', C.offKeys, true);

  const host = document.createElement('div');
  host.id = 'citimeflow-host';
  host.style.cssText = 'position:fixed;right:14px;bottom:14px;z-index:2147483647';
  const root = host.attachShadow({ mode: 'open' });
  root.innerHTML = `
    <style>
      *{box-sizing:border-box;font-family:Inter,system-ui,sans-serif}
      .box{width:200px;background:#020617;border:1px solid #10b98188;border-radius:14px;color:#e2e8f0;box-shadow:0 10px 30px #0008;overflow:hidden}
      .head{display:flex;align-items:center;gap:6px;padding:8px 10px;background:linear-gradient(90deg,#064e3b,#020617);cursor:grab;user-select:none;touch-action:none}
      .head b{flex:1;font-size:12px;letter-spacing:.04em;color:#6ee7b7}
      .head small{color:#64748b;font-size:10px}
      .ic{all:unset;cursor:pointer;color:#94a3b8;font-size:14px;line-height:1;padding:0 3px}
      .ic:hover{color:#fff}
      .body{padding:10px;display:flex;flex-direction:column;gap:6px}
      .body.off{display:none}
      .mod{font-size:11px;color:#94a3b8;display:flex;align-items:center;gap:6px}
      .dot{width:7px;height:7px;border-radius:50%;background:#10b981;flex:none}
      .dot.no{background:#f43f5e}
      .btn{all:unset;box-sizing:border-box;cursor:pointer;text-align:center;font-weight:700;font-size:12px;padding:7px;border-radius:8px;background:#10b981;color:#022c22}
      .btn:hover{filter:brightness(1.1)}
      .btn.on{background:#fbbf24}
      .btn.alt{background:#334155;color:#e2e8f0}
      .note{font-size:11px;line-height:1.4;color:#94a3b8}
      .foot{font-size:10px;color:#475569;text-align:center}
    </style>
    <div class="box">
      <div class="head"><b>CITIMEFLOW</b><small>v${C.version}</small><button class="ic" id="min" title="Collapse">–</button><button class="ic" id="x" title="Close">×</button></div>
      <div class="body" id="body"></div>
    </div>`;
  const body = root.getElementById('body');

  function add(tag, cls, text, parent) {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    if (text) el.textContent = text;
    (parent || body).append(el);
    return el;
  }

  let hotkeys = [];
  function render() {
    body.textContent = '';
    hotkeys = [];
    const found = C.modules.filter(m => { try { return m.detect(); } catch (e) { return false; } });
    if (!found.length) {
      const r = add('div', 'mod'); add('span', 'dot no', '', r); add('span', '', 'No supported page found', r);
      add('div', 'note', 'On a Google Sites embed, set the console dropdown (top left, says "top") to the game frame, then run this again.');
      add('button', 'btn alt', 'Rescan').onclick = render;
    }
    found.forEach(m => {
      const r = add('div', 'mod'); add('span', 'dot', '', r); add('span', '', m.name, r);
      m.actions().forEach(a => {
        const b = add('button', 'btn' + (a.toggle ? ' alt' : ''), a.label);
        const paint = () => { if (a.toggle) { const on = !!a.get(); b.classList.toggle('on', on); b.textContent = a.label + (on ? ' ✓' : ''); } };
        const fire = () => { try { a.toggle ? a.set(!a.get()) : a.run(); } catch (e) { console.warn('[Citimeflow]', m.id, e); } paint(); };
        b.onclick = fire; paint();
        if (hotkeys.length < 9) { hotkeys.push(fire); b.title = 'Alt+' + hotkeys.length; }
      });
    });
    add('div', 'foot', 'Alt+1…9 actions • Alt+0 hide/show');
  }

  C.offKeys = e => {
    if (!e.altKey || !/^Digit\d$/.test(e.code)) return;
    const n = +e.code.slice(5);
    if (n === 0) { host.style.display = host.style.display === 'none' ? '' : 'none'; e.preventDefault(); }
    else if (hotkeys[n - 1]) { hotkeys[n - 1](); e.preventDefault(); }
  };
  document.addEventListener('keydown', C.offKeys, true);

  // collapse, close, drag
  root.getElementById('min').onclick = () => body.classList.toggle('off');
  root.getElementById('x').onclick = () => { host.remove(); document.removeEventListener('keydown', C.offKeys, true); };
  const head = root.querySelector('.head');
  head.addEventListener('pointerdown', e => {
    if (e.target.closest('.ic')) return;
    const r = host.getBoundingClientRect(), dx = e.clientX - r.left, dy = e.clientY - r.top;
    head.setPointerCapture(e.pointerId);
    const mv = ev => { host.style.left = Math.max(0, ev.clientX - dx) + 'px'; host.style.top = Math.max(0, ev.clientY - dy) + 'px'; host.style.right = host.style.bottom = 'auto'; };
    const up = () => { head.removeEventListener('pointermove', mv); head.removeEventListener('pointerup', up); };
    head.addEventListener('pointermove', mv); head.addEventListener('pointerup', up);
  });

  C.rescan = render;
  render();
  document.body.append(host);
})();