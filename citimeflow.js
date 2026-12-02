/* Citimeflow Toolkit v2.0 · citimeflow-esp
 * One loader, many modules. Each module says how to detect its page and which actions to offer.
 * Add your own with:  Citimeflow.register({ id, name, detect(){...}, actions(){ return [...] } })
 * Action shapes:
 *   { label, run() }                              a button
 *   { label, toggle:true, get(), set(on) }        an on/off switch
 *   { group:'TITLE' }                             a small section heading
 *   { row:[ {label, run()}, ... ] }               small buttons side by side
 *   { slider:{ label, min, max, step, value, fmt(v), set(v) } }
 *   add  tab:'NAME'  to any action to put it on a tab (tabs appear automatically)
 */
(() => {
  'use strict';
  const W = window;
  const C = W.Citimeflow = W.Citimeflow || { modules: [] };
  C.version = '2.0';
  C.register = m => { C.modules = C.modules.filter(x => x.id !== m.id); C.modules.push(m); if (C.rescan) C.rescan(); return C; };

  // ---------- helpers ----------
  const fn = n => typeof W[n] === 'function';
  const hasState = () => { try { return typeof state === 'object' && state !== null; } catch (e) { return false; } };
  const busy = () => state.phase === 'shooting' || state.phase === 'punching';
  const store = { get(k, d) { try { const v = localStorage.getItem('citimeflow.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
                  set(k, v) { try { localStorage.setItem('citimeflow.' + k, JSON.stringify(v)); } catch (e) { /* private mode */ } } };

  // ---------- module factory: games where a correct answer unlocks a shot (unchanged from v1) ----------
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

  // ---------- built-in modules: algebra games (unchanged) ----------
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

  // ---------- built-in module: Penalty Kings 3D (Citimeflow) ----------
  C.register((() => {
    const S = { hud: true }, T = {};
    const g = () => W.__game;
    const toast = m => { const G = g(); if (G && G.ui && G.ui.toast) G.ui.toast(m); else C.toast(m); };
    const kp = () => { const G = g(); return G && G.gks && G.gks.cpu && G.gks.cpu.keeper; };
    const yk = () => { const G = g(); return G && G.gks && G.gks.you && G.gks.you.keeper; };
    const need = (ok, msg) => { if (!ok) { toast(msg); return false; } return true; };

    function post() {   // runs after every new kick is set up
      const G = g(); if (!G) return; const w = G.world;
      if (S.noWall && G.wall) { G.wall = null; w.wall = null; [...(G.wallViews || []), ...(G.wallViewsHome || [])].forEach(v => { v.group.visible = false; }); }
      if (w && w.wind) {
        if (S.noWind) w.wind.fill(0);
        else if (S.hurricane) { const a = Math.random() * Math.PI * 2, m = 14 + Math.random() * 8; w.wind[0] = Math.cos(a) * m; w.wind[2] = Math.sin(a) * m; }
        if ((S.noWind || S.hurricane) && G.ui.setWind) G.ui.setWind(w.wind[0], w.wind[2], G.kind === 'fk' || S.hurricane);
      }
      const c = kp();
      if (c) { if (S.butter) { c.__L = c.__L || c.L; c.L = { ...c.__L, speed: 0.35, reach: 1.3, react: 0.9, fkReact: 0.9, catchMax: 4, hold: 0.1 }; } else if (c.__L) { c.L = c.__L; c.__L = null; } }
      const y = yk();
      if (y && G.role === 'defend') { if (S.brick || S.auto) { y.__L = y.__L || y.L; y.L = { ...y.__L, speed: 2.6, reach: 5.2, catchMax: 80, hold: 1 }; } else if (y.__L) { y.L = y.__L; y.__L = null; } }
      if (S.auto && G.role === 'defend' && G.shot && G.shot.sol && G.shot.sol.cross && G.diveNow) {
        const cr = G.shot.sol.cross, s0 = G.state; G.setAimXY(cr.x, cr.y); if (s0 !== 'wait' && s0 !== 'runup') G.state = 'wait'; G.diveNow(); if (s0 !== 'wait' && s0 !== 'runup') G.state = s0;
      }
      if (G.role === 'shoot' && G.state === 'aim' && (S.allKnuckle || S.allPower)) {
        G.shotType = S.allKnuckle ? 'knuckle' : 'power'; G.ui.setShot && G.ui.setShot(G.shotType); if (G.sk) G.sk.style = G.shotType;
        G.boostLeft = 1; G.boostArmed = true; G.ui.setBoost && G.ui.setBoost(true, true);
      }
    }
    function cpuShot() {   // runs after the CPU picks its shot
      const G = g(), sol = G && G.shot && G.shot.sol; if (!sol) return;
      if (S.sky) { sol.v[1] = sol.v[1] * 1.9 + 5; if (sol.cross) sol.cross.y = 5; }
      if (S.mind && sol.cross) {
        const c = sol.cross, side = Math.abs(c.x) < 0.8 ? 'DOWN THE MIDDLE' : c.x > 0 ? 'RIGHT' : 'LEFT', hi = c.y > 1.5 ? 'HIGH' : c.y < 0.7 ? 'LOW' : '';
        toast(`🔮 They're going ${hi ? hi + ' ' : ''}${side}`); if (G.setAimXY) G.setAimXY(c.x, c.y);
      }
    }
    function keeperHook(k, info) {   // runs when the ball is struck, on THEIR keeper
      const cx = info.cross ? info.cross.x : 0;
      if (S.wrong) { k.plan = null; k.pending = { at: 0.02, x: (cx >= 0 ? -1 : 1) * 2.9, y: 1.0 }; k.willRedirect = false; k.maxLooks = 0; k.redirects = 9; }
      else if (S.freeze) { k.plan = null; k.pending = null; k.willRedirect = false; k.maxLooks = 0; }
    }
    function hook() {   // wrap the game once per page load
      const G = g(); if (!G || G.__cfHooks) return; G.__cfHooks = 1;
      const ob = G.beginKick.bind(G); G.beginKick = function (...a) { ob(...a); try { post(); } catch (e) { console.warn('[Citimeflow]', e); } };
      ['planCpuShot', 'planCpuFk'].forEach(n => { if (!G[n]) return; const o = G[n].bind(G); G[n] = function (...a) { o(...a); try { cpuShot(); } catch (e) { console.warn('[Citimeflow]', e); } }; });
      const k = kp(); if (k && k.onKick) { const o = k.onKick.bind(k); k.onKick = function (w, info) { o(w, info); try { keeperHook(this, info || {}); } catch (e) { console.warn('[Citimeflow]', e); } }; }
    }
    const sw = (label, key, tab, extra) => ({ tab, label, toggle: true, get: () => !!S[key], set(on) { S[key] = on; if (extra) extra(on); post(); } });
    const iv = (key, ms, f) => on => { clearInterval(T[key]); if (on) T[key] = setInterval(f, ms); };
    const afterMyKick = () => { const G = g(); return need(G.state === 'result' && G.role === 'shoot', 'Use right after one of your own kicks'); };
    const reviewThen = (fx, panel, banner, sound) => {
      const G = g(); G.clearTimers(); G.ui.replayBtn && G.ui.replayBtn(false); G.ui.hideBanner(); G.ui.varPanel({ stage: 'check' }); G.audio.crowd(0.55);
      setTimeout(() => { fx(); const s = G.so; s.winner = undefined; const end = G.checkShootout(); G.updateScore();
        G.ui.varPanel({ stage: 'result', ...panel }); G.ui.banner(...banner); G.audio.cheer(sound); if (sound === 'goal') G.stage.stadium.flash(1);
        setTimeout(() => { G.ui.varPanel(null); G.resultCont = () => { end ? G.finish() : G.nextKick(); }; G.after(2.5, G.resultCont); }, 3000); }, 2500);
    };

    return {
      id: 'pk3d', name: 'Penalty Kings 3D',
      detect: () => { const G = g(); const ok = !!(G && G.beginKick && G.world && G.ui); if (ok) hook(); return ok; },
      cleanup() { Object.values(T).forEach(clearInterval); Object.keys(S).forEach(k => { if (k !== 'hud') S[k] = false; }); try { post(); } catch (e) { /* ignore */ } const G = g(); if (G) G.tsTarget = 1; },
      actions: () => [
        // MATCH
        { tab: 'MATCH', group: 'CUP' },
        { tab: 'MATCH', label: '🏆  Skip to the Final (won 11–10)', run() { const G = g(), key = 'pk3d.cup', c = JSON.parse(localStorage.getItem(key) || '{}'), t = c.teams || [], r = ['Round of 32', 'Round of 16', 'Quarter-final', 'Semi-final']; localStorage.setItem(key, JSON.stringify({ ...c, active: true, round: 4, teams: t, history: r.map((n, i) => ({ round: n, opp: t[i] || 'Opponent', you: 11, cpu: 10, win: true })) })); G.goMenu(); G.menuAction('cup'); } },
        { tab: 'MATCH', label: '🎲  New cup draw', run() { const G = g(), key = 'pk3d.cup', c = JSON.parse(localStorage.getItem(key) || '{}'); delete c.teams; localStorage.setItem(key, JSON.stringify(c)); G.refreshCupTeams && G.refreshCupTeams(); G.goMenu(); G.menuAction('cup'); toast('New draw made'); } },
        { tab: 'MATCH', group: 'SCORE' },
        { tab: 'MATCH', label: '🥇  Win this game now', run() { const G = g(); if (G.so && (G.mode === 'shootout' || G.mode === 'cup')) { const s = G.so; s.you = Math.max(s.you, s.cpu + 1); s.winner = 'you'; G.clearTimers(); G.updateScore(); G.finish(); } else if (G.fkS && G.mode === 'freekicks') { G.fkS.goals = G.fkS.n; G.fkS.taken = G.fkS.n; G.clearTimers(); G.finish(); } else toast('Start a match first'); } },
        { tab: 'MATCH', row: [
          { label: 'Me +1', run() { const G = g(); if (!G.so) return; G.so.you++; G.so.yk.push(true); G.updateScore(); } },
          { label: 'Me −1', run() { const G = g(); if (!G.so || G.so.you < 1) return; G.so.you--; const i = G.so.yk.lastIndexOf(true); if (i >= 0) G.so.yk[i] = false; G.updateScore(); } }] },
        { tab: 'MATCH', row: [
          { label: 'Them +1', run() { const G = g(); if (!G.so) return; G.so.cpu++; G.so.ck.push(true); G.updateScore(); } },
          { label: 'Them −1', run() { const G = g(); if (!G.so || G.so.cpu < 1) return; G.so.cpu--; const i = G.so.ck.lastIndexOf(true); if (i >= 0) G.so.ck[i] = false; G.updateScore(); toast('Their goal disallowed'); } }] },
        { tab: 'MATCH', label: '⏭️  Next kick now', run() { const G = g(); if (G.nextNow) G.nextNow(); else if (G.state === 'result' && G.resultCont) { G.clearTimers(); G.resultCont(); } } },
        { tab: 'MATCH', group: 'DIFFICULTY' },
        { tab: 'MATCH', row: ['Sun', 'Aca', 'Semi', 'Elite', 'Leg'].map((n, i) => ({ label: n, run() { g().setLevel(i); toast('Difficulty: ' + ['Sunday League', 'Academy', 'Semi-Pro', 'Elite', 'Legend'][i]); } })) },
        // REF
        { tab: 'REF', group: 'DECISIONS' },
        { tab: 'REF', label: '🖥️  VAR: award my last kick', run() {
            if (!afterMyKick()) return; const G = g(); if (!need(G.so, 'Only in shootouts and the cup')) return;
            const s = G.so, i = s.yk.length - 1; if (!need(!s.yk[i], 'That already counted')) return;
            reviewThen(() => { s.yk[i] = true; s.you++; if (G.stats) G.stats.goals++; }, { goal: true, mm: 4, title: 'GOAL', sub: 'Awarded after VAR review', color: '#12c98f', diag: { goal: true } }, ['Goal!', 'Awarded after VAR review', '#12c98f'], 'goal'); } },
        { tab: 'REF', label: '🚫  VAR: disallow their last goal', run() {
            const G = g(); if (!need(G.state === 'result' && G.role === 'defend' && G.so, 'Use right after they score')) return;
            const s = G.so, i = s.ck.length - 1; if (!need(s.ck[i], 'That was not a goal')) return;
            reviewThen(() => { s.ck[i] = false; s.cpu--; }, { goal: false, cm: 0.6, title: 'NO GOAL', sub: 'Encroachment: the taker stopped in his run-up', color: '#ff5a68', diag: { goal: false, cm: 0.6 } }, ['No goal!', 'Disallowed after VAR review', '#12c98f'], 'save'); } },
        { tab: 'REF', label: '🔁  Retake my kick', run() {
            if (!afterMyKick()) return; const G = g(); G.clearTimers(); G.ui.replayBtn && G.ui.replayBtn(false); G.ui.hideBanner(); G.ui.varPanel && G.ui.varPanel(null);
            if (G.so && G.so.yk.length) { const s = G.so; if (s.yk.pop()) { s.you--; if (G.stats) G.stats.goals--; } s.turn = 'you'; s.winner = undefined; G.updateScore(); }
            if (G.shot && G.shot.boost) G.boostLeft = 1; toast('Retake ordered by the referee'); G.beginKick(G.kind || 'pen', 'shoot'); } },
        { tab: 'REF', label: '🔂  Make them retake', run() {
            const G = g(); if (!need(G.state === 'result' && G.role === 'defend', 'Use right after their kick')) return;
            G.clearTimers(); G.ui.replayBtn && G.ui.replayBtn(false); G.ui.hideBanner(); G.ui.varPanel && G.ui.varPanel(null);
            if (G.so && G.so.ck.length) { const s = G.so; if (s.ck.pop()) s.cpu--; s.turn = 'cpu'; s.winner = undefined; G.updateScore(); }
            toast('Retake for the taker!'); G.beginKick(G.kind || 'pen', 'defend'); } },
        // SHOOT
        { tab: 'SHOOT', group: 'POWER UPS' },
        sw('Unlimited ++', 'boost', 'SHOOT', iv('boost', 200, () => { const G = g(); if (G && G.boostLeft < 1) { G.boostLeft = 1; G.ui.setBoost && G.ui.setBoost(true, G.boostArmed); } })),
        sw('Every shot is Knuckle++', 'allKnuckle', 'SHOOT', on => { if (on) S.allPower = false; }),
        sw('Every shot is Power++', 'allPower', 'SHOOT', on => { if (on) S.allKnuckle = false; }),
        sw('Auto-perfect power', 'perfect', 'SHOOT', iv('perf', 10, () => { const G = g(); if (G && G.state === 'aim' && G.aim && G.aim.charging && G.aim.power >= 0.8) G.chargeEnd(); })),
        { tab: 'SHOOT', group: 'AIM' },
        { tab: 'SHOOT', row: [{ label: '↖ Top L', run() { g().setAimXY(-3.2, 2.15); } }, { label: '↗ Top R', run() { g().setAimXY(3.2, 2.15); } }] },
        { tab: 'SHOOT', row: [{ label: '↙ Low L', run() { g().setAimXY(-3.25, 0.25); } }, { label: '↘ Low R', run() { g().setAimXY(3.25, 0.25); } }] },
        { tab: 'SHOOT', group: 'THEIR KEEPER' },
        sw('Always dives the wrong way', 'wrong', 'SHOOT', on => { if (on) S.freeze = false; }),
        sw('Frozen to the spot', 'freeze', 'SHOOT', on => { if (on) S.wrong = false; }),
        sw('Butterfingers', 'butter', 'SHOOT'),
        { tab: 'SHOOT', group: 'CONDITIONS' },
        sw('No wall on free kicks', 'noWall', 'SHOOT'),
        sw('No wind', 'noWind', 'SHOOT', on => { if (on) S.hurricane = false; }),
        sw('Hurricane (from next kick)', 'hurricane', 'SHOOT', on => { if (on) S.noWind = false; }),
        // SAVE
        { tab: 'SAVE', group: 'YOUR KEEPER' },
        sw('Auto-save (dives perfectly)', 'auto', 'SAVE'),
        sw('Brick-wall keeper', 'brick', 'SAVE'),
        sw('Mind reader (shows their shot)', 'mind', 'SAVE'),
        { tab: 'SAVE', group: 'THEIR TAKER' },
        sw('They always sky it', 'sky', 'SAVE'),
        // FUN
        { tab: 'FUN', group: 'TIME' },
        { tab: 'FUN', slider: { label: 'Game speed', min: 0.2, max: 1.5, step: 0.05, value: S.speed || 1, fmt: v => v.toFixed(2) + '×', set(v) { S.speed = v; clearInterval(T.speed); const G = g(); if (v !== 1) T.speed = setInterval(() => { if (G.state !== 'replay' && G.state !== 'var') G.tsTarget = v; }, 50); else G.tsTarget = 1; } } },
        { tab: 'FUN', group: 'CROWD' },
        { tab: 'FUN', label: '🎉  Celebrate', run() { const G = g(); G.excite && G.excite(1); G.stage.stadium.flash && G.stage.stadium.flash(1); G.audio.cheer && G.audio.cheer('goal'); G.ui.banner('Citimeflow!', 'The crowd goes wild', '#ffb020'); setTimeout(() => G.ui.hideBanner(), 2200); } },
        { tab: 'FUN', label: '🤫  Silence the crowd', run() { const G = g(); G.audio.crowd && G.audio.crowd(0); G.excite && G.excite(0); } },
        { tab: 'FUN', group: 'SCREEN & CAREER' },
        { tab: 'FUN', label: '🙈  Hide / show HUD', run() { S.hud = !S.hud; const h = document.getElementById('hud'); if (h) h.style.visibility = S.hud ? '' : 'hidden'; } },
        { tab: 'FUN', label: '🏅  Add a cup win to my career', run() { const G = g(); if (!G.career) return; G.career.cupWins = (G.career.cupWins || 0) + 1; G.saveCareer && G.saveCareer(); toast('Trophy cabinet: ' + G.career.cupWins); } },
      ]
    };
  })());

  // ---------- panel ----------
  const old = document.getElementById('citimeflow-host');
  if (old) old.remove();
  if (C.offKeys) document.removeEventListener('keydown', C.offKeys, true);
  if (C.poll) clearInterval(C.poll);

  const host = document.createElement('div');
  host.id = 'citimeflow-host';
  const pos = store.get('pos', null);
  host.style.cssText = 'position:fixed;z-index:2147483647;' + (pos ? `left:${pos[0]}px;top:${pos[1]}px` : 'right:14px;bottom:14px');
  const root = host.attachShadow({ mode: 'open' });
  root.innerHTML = `
    <style>
      *{box-sizing:border-box;font-family:Sora,Inter,system-ui,sans-serif}
      .box{width:286px;color:#eaf0ff;background:linear-gradient(160deg,rgba(12,18,58,.95),rgba(43,47,184,.88));border:1px solid rgba(160,180,255,.35);border-radius:16px;box-shadow:0 18px 50px rgba(0,0,0,.55);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);overflow:hidden}
      .head{display:flex;align-items:center;gap:6px;padding:10px 12px;background:rgba(255,255,255,.06);border-bottom:1px solid rgba(255,255,255,.1);cursor:grab;user-select:none;touch-action:none}
      .logo{width:22px;height:22px;flex:none}
      .ttl{flex:1;line-height:1.1}.ttl b{display:block;font-size:12px;letter-spacing:.16em}.ttl small{font:700 9px 'Space Mono',ui-monospace,monospace;letter-spacing:.12em;color:#9fb4ff}
      .ic{all:unset;cursor:pointer;color:#c7d2fe;font-size:14px;line-height:1;padding:3px 6px;border-radius:6px}.ic:hover{background:rgba(255,255,255,.12);color:#fff}
      .body.off{display:none}
      .mods{padding:8px 12px 0;display:flex;flex-direction:column;gap:4px}
      .mod{font-size:11px;color:#c7d2fe;display:flex;align-items:center;gap:7px;font-weight:700}
      .dot{width:7px;height:7px;border-radius:50%;background:#12c98f;box-shadow:0 0 8px #12c98f;flex:none}.dot.no{background:#f43f5e;box-shadow:0 0 8px #f43f5e}
      .tabs{display:flex;gap:4px;padding:8px 10px 0;flex-wrap:wrap}
      .tab{all:unset;flex:1;text-align:center;padding:6px 4px;border-radius:8px;background:rgba(255,255,255,.07);color:#cfd8ff;font-weight:800;font-size:10px;letter-spacing:.06em;cursor:pointer}
      .tab.on{background:#fff;color:#14206e}
      .list{padding:6px 12px 10px;display:flex;flex-direction:column;gap:5px;max-height:60vh;overflow:auto}
      .gp{font:800 9px 'Space Mono',ui-monospace,monospace;letter-spacing:.16em;color:#9fb4ff;margin:8px 2px 1px}
      .btn{all:unset;box-sizing:border-box;cursor:pointer;font-weight:700;font-size:12px;padding:8px 11px;border-radius:10px;background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.14);color:#fff;display:flex;align-items:center;gap:8px}
      .btn:hover{background:rgba(255,255,255,.15)}
      .btn.tg::before{content:'';width:26px;height:15px;border-radius:9px;background:rgba(255,255,255,.18);flex:none;transition:.15s;box-shadow:inset 0 0 0 1px rgba(255,255,255,.2)}
      .btn.tg.on{background:rgba(18,201,143,.18);border-color:rgba(18,201,143,.6)}.btn.tg.on::before{background:#12c98f;box-shadow:inset -11px 0 0 2px #0b6f50}
      .btn kbd{margin-left:auto;font:700 9px 'Space Mono',ui-monospace,monospace;opacity:.55}
      .row{display:flex;gap:5px}.row .btn{flex:1;justify-content:center;padding:8px 4px}
      .sl{display:flex;align-items:center;gap:8px;font-size:12px;font-weight:700;margin:2px}.sl input{flex:1;accent-color:#12c98f}.sl em{font-style:normal;font:800 11px 'Space Mono',ui-monospace,monospace;min-width:42px;text-align:right}
      .note{font-size:11px;line-height:1.45;color:#c7d2fe;padding:2px}
      .foot{font:700 9px 'Space Mono',ui-monospace,monospace;color:#9fb4ff;opacity:.75;text-align:center;padding:0 10px 10px}
      .toast{position:absolute;left:50%;bottom:calc(100% + 8px);transform:translateX(-50%);white-space:nowrap;padding:7px 12px;border-radius:999px;background:rgba(8,14,40,.92);border:1px solid rgba(160,180,255,.35);font-size:11px;font-weight:700;opacity:0;transition:opacity .2s;pointer-events:none}
      .toast.on{opacity:1}
    </style>
    <div class="box">
      <div class="head">
        <svg class="logo" viewBox="0 0 24 24"><rect width="24" height="24" rx="6" fill="rgba(255,255,255,.14)"/><g fill="none" stroke="#eef2ff" stroke-width="2" stroke-linecap="round"><path d="M5 9c2.5-2.5 4.5 2.5 7 0s4.5 2.5 7 0"/><path d="M5 13c2.5-2.5 4.5 2.5 7 0s4.5 2.5 7 0"/><path d="M5 17c2.5-2.5 4.5 2.5 7 0s4.5 2.5 7 0"/></g></svg>
        <div class="ttl"><b>CITIMEFLOW</b><small>ESP v${C.version}</small></div>
        <button class="ic" id="re" title="Rescan">↻</button><button class="ic" id="min" title="Collapse">–</button><button class="ic" id="x" title="Close">×</button>
      </div>
      <div class="body" id="body"></div>
    </div>
    <div class="toast" id="toast"></div>`;
  const body = root.getElementById('body'), toastEl = root.getElementById('toast');
  let tt; C.toast = m => { toastEl.textContent = m; toastEl.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => toastEl.classList.remove('on'), 2200); };

  function add(tag, cls, text, parent) {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    if (text) el.textContent = text;
    (parent || body).append(el);
    return el;
  }

  let hotkeys = [], found = [], curTab = store.get('tab', null);
  function button(a, m, parent) {
    const b = add('button', 'btn' + (a.toggle ? ' tg' : ''), '', parent);
    const lab = add('span', '', a.label, b);
    const paint = () => { if (a.toggle) b.classList.toggle('on', !!a.get()); };
    const fire = () => { try { a.toggle ? a.set(!a.get()) : a.run(); } catch (e) { console.warn('[Citimeflow]', m.id, e); C.toast('That did not work on this version'); } paint(); };
    b.onclick = e => { e.stopPropagation(); fire(); }; paint();
    if (hotkeys.length < 9 && !parent.classList.contains('row')) { hotkeys.push(fire); add('kbd', '', 'Alt+' + hotkeys.length, b); }
    return lab;
  }
  function render() {
    body.textContent = ''; hotkeys = [];
    found = C.modules.filter(m => { try { return m.detect(); } catch (e) { return false; } });
    const mods = add('div', 'mods');
    if (!found.length) {
      const r = add('div', 'mod', '', mods); add('span', 'dot no', '', r); add('span', '', 'No supported page found yet', r);
      const l = add('div', 'list'); add('div', 'note', 'Keeps watching for a supported game. On an embedded game (Google Sites, iframes), set the console dropdown (top left, says "top") to the game frame, then run this again.', l);
      add('div', 'foot', 'Alt+0 hide/show');
      return;
    }
    found.forEach(m => { const r = add('div', 'mod', '', mods); add('span', 'dot', '', r); add('span', '', m.name, r); });
    const acts = []; found.forEach(m => { try { m.actions().forEach(a => acts.push([a, m])); } catch (e) { console.warn('[Citimeflow]', m.id, e); } });
    const tabNames = [...new Set(acts.map(([a]) => a.tab).filter(Boolean))];
    if (tabNames.length && !tabNames.includes(curTab)) curTab = tabNames[0];
    if (tabNames.length) {
      const tb = add('div', 'tabs');
      tabNames.forEach(n => { const t = add('button', 'tab' + (n === curTab ? ' on' : ''), n, tb); t.onclick = () => { curTab = n; store.set('tab', n); render(); }; });
    }
    const list = add('div', 'list');
    acts.forEach(([a, m]) => {
      if (a.tab && a.tab !== curTab) return;
      if (a.group) { add('div', 'gp', a.group, list); return; }
      if (a.row) { const r = add('div', 'row', '', list); a.row.forEach(x => button(x, m, r)); return; }
      if (a.slider) {
        const s = a.slider, d = add('div', 'sl', '', list); add('span', '', s.label, d);
        const i = add('input', '', '', d); i.type = 'range'; i.min = s.min; i.max = s.max; i.step = s.step; i.value = s.value;
        const e = add('em', '', s.fmt(+s.value), d); i.oninput = () => { e.textContent = s.fmt(+i.value); try { s.set(+i.value); } catch (er) { console.warn(er); } };
        return;
      }
      button(a, m, list);
    });
    add('div', 'foot', 'Alt+1…9 actions · Alt+0 hide/show · drag to move');
  }

  C.offKeys = e => {
    if (!e.altKey || !/^Digit\d$/.test(e.code)) return;
    const n = +e.code.slice(5);
    if (n === 0) { host.style.display = host.style.display === 'none' ? '' : 'none'; e.preventDefault(); }
    else if (hotkeys[n - 1]) { hotkeys[n - 1](); e.preventDefault(); }
  };
  document.addEventListener('keydown', C.offKeys, true);

  // keep watching: games that finish loading after the paste are picked up automatically
  let sig = '';
  C.poll = setInterval(() => {
    if (!host.isConnected) { clearInterval(C.poll); return; }
    const now = C.modules.filter(m => { try { return m.detect(); } catch (e) { return false; } }).map(m => m.id).join(',');
    if (now !== sig) { sig = now; render(); }
  }, 1500);

  // collapse, close, drag (position remembered)
  root.getElementById('min').onclick = () => body.classList.toggle('off');
  root.getElementById('re').onclick = () => { render(); C.toast('Rescanned'); };
  root.getElementById('x').onclick = () => { host.remove(); clearInterval(C.poll); document.removeEventListener('keydown', C.offKeys, true); C.modules.forEach(m => { try { m.cleanup && m.cleanup(); } catch (e) { /* ignore */ } }); };
  const head = root.querySelector('.head');
  head.addEventListener('pointerdown', e => {
    if (e.target.closest('.ic')) return;
    const r = host.getBoundingClientRect(), dx = e.clientX - r.left, dy = e.clientY - r.top;
    head.setPointerCapture(e.pointerId);
    const mv = ev => { host.style.left = Math.max(0, Math.min(innerWidth - 60, ev.clientX - dx)) + 'px'; host.style.top = Math.max(0, Math.min(innerHeight - 40, ev.clientY - dy)) + 'px'; host.style.right = host.style.bottom = 'auto'; };
    const up = () => { head.removeEventListener('pointermove', mv); head.removeEventListener('pointerup', up); store.set('pos', [parseInt(host.style.left) || 0, parseInt(host.style.top) || 0]); };
    head.addEventListener('pointermove', mv); head.addEventListener('pointerup', up);
  });
  ['pointerdown', 'pointerup', 'click', 'touchstart', 'keydown'].forEach(ev => host.addEventListener(ev, e => e.stopPropagation()));

  C.rescan = render;
  render(); sig = found.map(m => m.id).join(',');
  document.body.append(host);
})();
