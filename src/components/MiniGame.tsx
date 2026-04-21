import { useState, useRef, useEffect, useLayoutEffect, useCallback } from 'react';
import { useLang } from '@/lib/i18n';
import { AudioCtx } from '@/lib/audio';
import { SectionTitle } from '@/components/Shared';
import { PlayerPortrait } from '@/components/Hero';

/* ============================================================
   TYPES
   ============================================================ */
type GameState = 'idle' | 'ready' | 'play' | 'over' | 'win' | 'victory';
type Emotion = 'neutral' | 'happy' | 'sad';

interface Bullet  { x: number; y: number; w?: number; h?: number; vx?: number; vy: number; color?: string; homing?: boolean; }
interface Enemy   { x: number; y: number; w: number; h: number; type: string; alive: boolean; hp: number; maxHp: number; homeX?: number; homeY?: number; state?: string; diveT?: number; dir?: number; shootTimer?: number; pattern?: number; model?: number; }
interface Particle { x: number; y: number; vx?: number; vy?: number; life: number; color: string; nova?: boolean; r?: number; maxR?: number; }
interface Star     { x: number; y: number; s: number; sp: number; }
interface PowerUp  { x: number; y: number; type: string; vy: number; }
interface AbilityAlert { text: string; timer: number; }

interface GameRef {
  W: number; H: number;
  player: { x: number; y: number; w: number; h: number; cool: number; shield: number };
  bullets: Bullet[]; enemies: Enemy[]; efire: Bullet[];
  particles: Particle[]; stars: Star[]; powerups: PowerUp[];
  keys: Record<string, boolean>;
  touch: number | null;
  dir: number; step: number; diveTimer: number; running: boolean; t: number;
  powers: { double: number; rapid: number };
  playerAbilities: string[];
  abilityAlert: AbilityAlert | null;
  victoryT: number;
  isBossWave: boolean;
  wave: number;
  winTimer: ReturnType<typeof setTimeout> | null;
  autoplay: boolean;
  shoot: () => void;
}

/* ============================================================
   CANVAS DRAWING FUNCTIONS
   ============================================================ */
type CtxFn = CanvasRenderingContext2D;

function drawPlayer(ctx: CtxFn, x: number, y: number) {
  const px = Math.round(x - 11), py = Math.round(y - 7);
  const P = (dx: number, dy: number, w: number, h: number, c: string) => { ctx.fillStyle = c; ctx.fillRect(px + dx, py + dy, w, h); };
  P(10, 0, 2, 3, '#1cf2ff'); P(8, 2, 6, 4, '#f2f0ff'); P(4, 5, 14, 5, '#1cf2ff');
  P(2, 8, 18, 3, '#3a6bff'); P(9, 4, 4, 2, '#ffe74c'); P(8, 11, 2, 3, '#ffe74c');
  P(12, 11, 2, 3, '#ffe74c'); P(9, 12, 4, 2, '#ff2fb6');
}

function drawBug(ctx: CtxFn, x: number, y: number, type: string, t: number) {
  const flap = Math.floor(t * 6) % 2;
  const px = Math.round(x - 9), py = Math.round(y - 7);
  const P = (dx: number, dy: number, w: number, h: number, c: string) => { ctx.fillStyle = c; ctx.fillRect(px + dx, py + dy, w, h); };
  if (type === 'grunt') {
    P(7, 2, 4, 3, '#1cf2ff'); P(5, 4, 8, 4, '#1cf2ff'); P(4, 6, 10, 3, '#3a6bff');
    P(flap ? 1 : 2, 5, 3, 3, '#1cf2ff'); P(flap ? 14 : 13, 5, 3, 3, '#1cf2ff'); P(8, 4, 2, 1, '#ffe74c');
  } else if (type === 'mid') {
    P(6, 2, 6, 2, '#ffe74c'); P(4, 4, 10, 4, '#ffe74c'); P(3, 7, 12, 2, '#c49b2a');
    P(flap ? 0 : 1, 4, 3, 3, '#ffe74c'); P(flap ? 15 : 14, 4, 3, 3, '#ffe74c');
    P(7, 3, 1, 1, '#ff3860'); P(10, 3, 1, 1, '#ff3860');
  } else {
    P(6, 1, 6, 2, '#ff2fb6'); P(4, 3, 10, 5, '#ff2fb6'); P(3, 7, 12, 3, '#8a2dff');
    P(flap ? 0 : 1, 3, 3, 4, '#ff2fb6'); P(flap ? 15 : 14, 3, 3, 4, '#ff2fb6');
    P(6, 4, 2, 2, '#1cf2ff'); P(10, 4, 2, 2, '#1cf2ff'); P(8, 9, 2, 1, '#ffe74c');
  }
}

function drawMegaBoss(ctx: CtxFn, x: number, y: number, hp: number, maxHp: number, t: number, model = 0) {
  const px = Math.round(x - 30), py = Math.round(y - 20);
  const P = (dx: number, dy: number, w: number, h: number, c: string) => { ctx.fillStyle = c; ctx.fillRect(px + dx, py + dy, w, h); };
  if (model === 0) {
    const shift = Math.sin(t * 8) * 5;
    P(0, 10 + shift, 10, 15, '#ff2fb6'); P(50, 10 + shift, 10, 15, '#ff2fb6');
    P(10, 5, 40, 30, '#ff9500'); P(15, 0, 30, 10, '#cc7700');
    P(25, 15, 10, 10, Math.sin(t * 15) > 0 ? '#fff' : '#ff3860');
    const eyeColor = Math.sin(t * 12) > 0 ? '#1cf2ff' : '#07060f';
    P(18, 12, 8, 8, eyeColor); P(34, 12, 8, 8, eyeColor);
  } else if (model === 1) {
    const hover = Math.sin(t * 4) * 4;
    ctx.fillStyle = '#444'; ctx.fillRect(px, py + 10 + hover, 60, 15);
    ctx.fillStyle = '#666'; ctx.fillRect(px + 10, py + 5 + hover, 40, 25);
    const neon = `hsl(${Math.round(t * 100 % 360)}, 100%, 50%)`;
    for (let i = 0; i < 4; i++) { P(5 + i * 15, 15 + hover, 6, 4, neon); }
    P(25, 0 + hover, 10, 10, '#12a4ff');
  } else if (model === 2) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(t);
    ctx.fillStyle = '#8a2dff'; ctx.beginPath(); ctx.moveTo(0, -25); ctx.lineTo(25, 20); ctx.lineTo(-25, 20); ctx.fill();
    ctx.fillStyle = '#1cf2ff'; ctx.beginPath(); ctx.arc(0, 0, 8, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    for (let i = 0; i < 4; i++) {
      const fx = x + Math.cos(t * 2 + i * Math.PI / 2) * 40;
      const fy = y + Math.sin(t * 2 + i * Math.PI / 2) * 40;
      ctx.fillStyle = '#fff'; ctx.fillRect(fx - 2, fy - 2, 4, 4);
    }
  } else {
    for (let i = 0; i < 3; i++) {
      const sx = x + Math.sin(t * 5 + i * 2) * 20;
      const sy = y + Math.cos(t * 3 + i) * 10;
      ctx.fillStyle = i === 1 ? '#ff3860' : '#8a2dff'; ctx.fillRect(sx - 10, sy - 10, 20, 20);
      ctx.fillStyle = '#fff'; ctx.fillRect(sx - 2, sy - 2, 4, 4);
    }
  }
  ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(x - 30, y - 35, 60, 4);
  ctx.fillStyle = '#ff3860'; ctx.fillRect(x - 30, y - 35, (hp / maxHp) * 60, 4);
}

function drawPowerup(ctx: CtxFn, x: number, y: number, type: string, t: number) {
  ctx.fillStyle = 'rgba(255,255,255,0.2)';
  ctx.beginPath(); ctx.arc(x, y, 10 + Math.sin(t * 10) * 2, 0, Math.PI * 2); ctx.fill();
  if (type === 'shield') {
    ctx.fillStyle = '#ffe74c';
    ctx.beginPath(); ctx.moveTo(x, y - 6); ctx.lineTo(x + 6, y - 2); ctx.lineTo(x + 6, y + 4);
    ctx.lineTo(x, y + 8); ctx.lineTo(x - 6, y + 4); ctx.lineTo(x - 6, y - 2); ctx.closePath(); ctx.fill();
  } else if (type === 'double') {
    ctx.fillStyle = '#ff9500';
    ctx.fillRect(x - 5, y - 7, 3, 14); ctx.fillRect(x + 2, y - 7, 3, 14); ctx.fillRect(x - 6, y + 4, 12, 3);
  } else if (type === 'rapid') {
    ctx.fillStyle = '#1cf2ff';
    ctx.beginPath(); ctx.moveTo(x + 2, y - 8); ctx.lineTo(x - 4, y + 1); ctx.lineTo(x + 1, y + 1);
    ctx.lineTo(x - 2, y + 8); ctx.lineTo(x + 4, y - 1); ctx.lineTo(x - 1, y - 1); ctx.closePath(); ctx.fill();
  }
}

/* ============================================================
   MINI GAME COMPONENT
   ============================================================ */
export function MiniGame() {
  const { t } = useLang();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<GameState>('idle');
  const [score, setScore] = useState(0);
  const [hi, setHi] = useState(() => {
    try { return parseInt(localStorage.getItem('bugInvadersHi') || '0') || 0; } catch (_) { return 0; }
  });
  const [lives, setLives] = useState(3);
  const [wave, setWave] = useState(1);
  const [emotion, setEmotion] = useState<Emotion>('neutral');
  const [isMouseControl, setIsMouseControl] = useState(false);

  useEffect(() => {
    if (state !== 'idle' && state !== 'over') {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => { document.body.style.overflow = ''; };
  }, [state]);

  const triggerEmotion = useCallback((emo: Emotion, dur = 2000) => {
    setEmotion(emo);
    setTimeout(() => setEmotion('neutral'), dur);
  }, []);

  const game = useRef<GameRef>({
    W: 480, H: 360,
    player: { x: 240, y: 320, w: 22, h: 14, cool: 0, shield: 0 },
    bullets: [], enemies: [], efire: [], particles: [], stars: [], powerups: [],
    keys: {}, touch: null, dir: 1, step: 0, diveTimer: 2, running: false, t: 0,
    powers: { double: 0, rapid: 0 },
    playerAbilities: [], abilityAlert: null, victoryT: 0, isBossWave: false,
    wave: 1, winTimer: null, autoplay: false,
    shoot: () => {},
  });

  useEffect(() => {
    const g = game.current;
    g.stars = Array.from({ length: 40 }, () => ({
      x: Math.random() * g.W, y: Math.random() * g.H,
      s: 1 + Math.floor(Math.random() * 2),
      sp: 0.3 + Math.random() * 1.2,
    }));
  }, []);

  const spawnWave = useCallback((w: number) => {
    const g = game.current;
    g.enemies = []; g.isBossWave = (w % 5 === 0);
    if (g.isBossWave) {
      const bossHp = 30 + (w / 5) * 40;
      g.enemies.push({ x: g.W / 2, y: 80, w: 60, h: 40, type: 'mega_boss', alive: true, hp: bossHp, maxHp: bossHp, state: 'boss_move', dir: 1, shootTimer: 1, pattern: 0, model: Math.floor((w / 5 - 1) % 3) });
    } else {
      const cols = 8, rows = Math.min(3 + Math.floor(w / 2), 5);
      const margin = 60, gap = 38;
      const enemyHp = w >= 10 ? 2 : 1;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          g.enemies.push({ x: margin + c * gap, y: 60 + r * 28, w: 18, h: 14, type: r === 0 ? 'boss' : r === 1 ? 'mid' : 'grunt', alive: true, hp: enemyHp, maxHp: enemyHp, homeX: margin + c * gap, homeY: 60 + r * 28, state: 'formation', diveT: 0 });
        }
      }
    }
    g.diveTimer = 2.5; g.dir = 1;
  }, []);

  const shoot = useCallback(() => {
    const g = game.current;
    if (g.player.cool > 0) return;
    const isRapid = g.powers.rapid > 0, isDouble = g.powers.double > 0;
    const addB = (x: number, y: number, vx = 0, vy = -360, color = '#ffe74c') => g.bullets.push({ x, y, w: 3, h: 8, vx, vy, color });
    if (isDouble) { addB(g.player.x - 6, g.player.y - 8); addB(g.player.x + 6, g.player.y - 8); }
    else { addB(g.player.x, g.player.y - 8); }
    if (g.playerAbilities.includes('spread')) { addB(g.player.x, g.player.y - 8, -100, -320, '#ff9500'); addB(g.player.x, g.player.y - 8, 100, -320, '#ff9500'); }
    if (g.playerAbilities.includes('homing')) { g.bullets.push({ x: g.player.x, y: g.player.y, w: 5, h: 5, vx: 0, vy: -200, homing: true, color: '#1cf2ff' }); }
    if (g.playerAbilities.includes('nova')) { g.particles.push({ x: g.player.x, y: g.player.y, nova: true, r: 10, maxR: 80, life: 0.5, color: '#8a2dff' }); }
    if (g.playerAbilities.includes('barrage')) { addB(g.player.x - 15, g.player.y, 0, -500, '#2ecc71'); addB(g.player.x + 15, g.player.y, 0, -500, '#2ecc71'); }
    if (g.playerAbilities.includes('drone')) { const ang = g.t * 4; addB(g.player.x + Math.cos(ang) * 30, g.player.y + Math.sin(ang) * 30, 0, -400, '#fff'); }
    g.player.cool = isRapid ? 0.08 : 0.22;
    AudioCtx.blip(isRapid ? 1600 : 1200, 0.04, 'square', 0.03);
  }, []);

  useLayoutEffect(() => { game.current.shoot = shoot; }, [shoot]);

  const start = useCallback(() => {
    AudioCtx.coin(); setScore(0); setLives(3); setWave(1);
    const g = game.current; g.wave = 1;
    g.player = { x: g.W / 2, y: 320, w: 22, h: 14, cool: 0, shield: 0 };
    g.bullets = []; g.efire = []; g.particles = []; g.powerups = [];
    g.powers = { double: 0, rapid: 0 }; g.playerAbilities = []; spawnWave(1);
    setState('ready'); AudioCtx.playBgm();
    window.dispatchEvent(new CustomEvent('achievement-unlock', { detail: 'start_game' }));
    setTimeout(() => { setState('play'); g.running = true; }, 800);
  }, [spawnWave]);

  useEffect(() => {
    const g = game.current;
    const cvs = canvasRef.current;
    if (!cvs) return;
    const ctx = cvs.getContext('2d')!;
    ctx.imageSmoothingEnabled = false;
    let last = performance.now();
    let raf: number;

    const explode = (x: number, y: number, color: string, n = 6) => {
      for (let i = 0; i < n; i++) g.particles.push({ x, y, vx: (Math.random() - 0.5) * 160, vy: (Math.random() - 0.5) * 160, life: 0.4 + Math.random() * 0.3, color });
    };
    const spawnPowerup = (x: number, y: number) => {
      if (Math.random() > 0.08) return;
      const types = ['double', 'rapid', 'shield'];
      g.powerups.push({ x, y, type: types[Math.floor(Math.random() * types.length)], vy: 80 });
    };

    const update = (dt: number) => {
      g.t += dt;
      if (state === 'victory') g.victoryT += dt;
      if (!g.running && state !== 'victory') return;
      g.stars.forEach(s => { s.y += s.sp * 30 * dt; if (s.y > g.H) { s.y = 0; s.x = Math.random() * g.W; } });
      if (g.powers.double > 0) g.powers.double -= dt;
      if (g.powers.rapid > 0) g.powers.rapid -= dt;
      if (g.player.shield > 0) g.player.shield -= dt;

      const speed = 200;
      if (g.keys['ArrowLeft'] || g.keys['a']) g.player.x -= speed * dt;
      if (g.keys['ArrowRight'] || g.keys['d']) g.player.x += speed * dt;
      if (g.keys[' ']) g.shoot();
      if (g.touch != null) g.player.x = g.touch;
      g.player.x = Math.max(14, Math.min(g.W - 14, g.player.x));
      g.player.cool = Math.max(0, g.player.cool - dt);

      g.bullets.forEach(b => {
        if (b.homing) {
          const target = g.enemies.find(e => e.alive);
          if (target) {
            const dx = target.x - b.x, dy = target.y - b.y;
            const dist = Math.sqrt(dx * dx + dy * dy);
            b.vx = (b.vx || 0) + (dx / dist) * 400 * dt;
            b.vy += (dy / dist) * 400 * dt;
            const spd = Math.sqrt((b.vx || 0) ** 2 + b.vy ** 2);
            if (spd > 400) { b.vx = ((b.vx || 0) / spd) * 400; b.vy = (b.vy / spd) * 400; }
          }
        }
        b.x += (b.vx || 0) * dt; b.y += b.vy * dt;
      });
      g.bullets = g.bullets.filter(b => b.y > -10 && b.y < g.H + 10 && b.x > -10 && b.x < g.W + 10);
      g.efire.forEach(b => { b.x += (b.vx || 0) * dt; b.y += b.vy * dt; });
      g.efire = g.efire.filter(b => b.y < g.H + 50 && b.x > -50 && b.x < g.W + 50);
      g.powerups.forEach(p => {
        p.y += p.vy * dt;
        if (Math.abs(p.x - g.player.x) < 20 && Math.abs(p.y - g.player.y) < 20) {
          p.y = 500; AudioCtx.coin();
          if (p.type === 'double') g.powers.double = 10;
          if (p.type === 'rapid') g.powers.rapid = 10;
          if (p.type === 'shield') g.player.shield = 1;
        }
      });
      g.powerups = g.powerups.filter(p => p.y < g.H + 10);

      const alive = g.enemies.filter(e => e.alive);
      if (alive.length) {
        if (g.isBossWave) {
          const b = alive[0];
          b.x += (b.dir || 1) * 100 * dt;
          if (b.x < 100 || b.x > g.W - 100) b.dir = (b.dir || 1) * -1;
          b.y = 80 + Math.sin(g.t * 2) * 20;
          b.shootTimer = (b.shootTimer || 0) - dt;
          if ((b.shootTimer || 0) <= 0) {
            const pattern = Math.floor(g.wave / 5) % 3;
            if (pattern === 0) { for (let i = -2; i <= 2; i++) g.efire.push({ x: b.x + i * 15, y: b.y + 20, vy: 160 + Math.abs(i) * 20 }); }
            else if (pattern === 1) { const ang = Math.atan2(g.player.y - b.y, g.player.x - b.x); g.efire.push({ x: b.x, y: b.y + 10, vx: Math.cos(ang) * 180, vy: Math.sin(ang) * 180 }); g.efire.push({ x: b.x - 10, y: b.y + 10, vx: Math.cos(ang - 0.2) * 180, vy: Math.sin(ang - 0.2) * 180 }); g.efire.push({ x: b.x + 10, y: b.y + 10, vx: Math.cos(ang + 0.2) * 180, vy: Math.sin(ang + 0.2) * 180 }); }
            else { for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + g.t; g.efire.push({ x: b.x, y: b.y, vx: Math.cos(a) * 140, vy: Math.sin(a) * 140 }); } }
            b.shootTimer = 1.0 - Math.min(0.7, g.wave * 0.02);
          }
        } else {
          g.step += dt;
          const marchDist = 18 * dt * (1 + (1 - alive.length / 40));
          let hitEdge = false;
          alive.forEach(e => {
            if (e.state === 'formation') {
              e.homeX = (e.homeX || 0) + g.dir * marchDist; e.x = e.homeX || 0;
              if ((e.homeX || 0) < 20 || (e.homeX || 0) > g.W - 20) hitEdge = true;
            }
          });
          if (hitEdge) { g.dir *= -1; alive.forEach(e => { if (e.state === 'formation') { e.homeY = (e.homeY || 0) + 10; e.y = e.homeY || 0; } }); }
          g.diveTimer -= dt;
          if (g.diveTimer <= 0) {
            const cs = alive.filter(e => e.state === 'formation');
            if (cs.length) {
              const num = (g.wave > 5 ? 2 : 1) + (g.wave > 20 ? 1 : 0);
              for (let i = 0; i < num; i++) { if (cs[i]) { cs[i].state = 'dive'; cs[i].diveT = 0; } }
            }
            g.diveTimer = 2.0 + Math.random() * 1.5 - Math.min(1.2, g.wave * 0.06);
          }
          alive.forEach(e => {
            if (e.state === 'dive') {
              e.diveT = (e.diveT || 0) + dt;
              const speedFact = g.wave > 20 ? 1.5 : 1;
              e.y += 140 * dt * speedFact;
              if (g.wave > 5) { e.x += (g.player.x - e.x) * dt * 1.2; e.x += Math.sin((e.diveT || 0) * 6) * 120 * dt; if (g.wave > 8) e.y += Math.cos((e.diveT || 0) * 8) * 40 * dt; }
              else { e.x += (g.player.x - e.x) * dt * 1.5; }
              if (Math.random() < dt * 2) g.efire.push({ x: e.x, y: e.y + 6, vy: 180 * speedFact });
              if (e.y > g.H + 20) { e.state = 'formation'; e.y = e.homeY || 0; e.x = e.homeX || 0; }
            } else if (Math.random() < dt * 0.08) { g.efire.push({ x: e.x, y: e.y + 6, vy: 140 }); }
          });
        }
      } else if (state === 'play') {
        g.running = false;
        if (g.wave >= 30) {
          setState('victory'); g.victoryT = 0;
          g.enemies = []; g.bullets = []; g.efire = []; g.powerups = [];
        } else {
          setState('win');
          triggerEmotion('happy', 2000);
          if (g.wave === 5) window.dispatchEvent(new CustomEvent('achievement-unlock', { detail: 'wave_5' }));
          if (g.isBossWave) window.dispatchEvent(new CustomEvent('achievement-unlock', { detail: 'boss_slayer' }));
          g.wave += 1; setWave(g.wave); AudioCtx.coin();
          const bns = ['double', 'rapid', 'shield'];
          const won = bns[Math.floor(Math.random() * bns.length)];
          if (won === 'shield') g.player.shield = 1; else (g.powers as Record<string, number>)[won] = 12;
          if (g.winTimer) clearTimeout(g.winTimer);
          g.winTimer = setTimeout(() => { spawnWave(g.wave); g.running = true; setState('play'); g.winTimer = null; }, 1500);
        }
      }

      g.bullets.forEach(b => {
        g.enemies.forEach(e => {
          if (e.alive && Math.abs(b.x - e.x) < e.w / 2 && Math.abs(b.y - e.y) < e.h / 2) {
            b.y = -100;
            if (e.type === 'mega_boss') {
              e.hp -= 1; AudioCtx.blip(600, 0.05, 'sawtooth', 0.02);
              if (e.hp <= 0) {
                e.alive = false; setScore(s => s + 2000); setLives(L => L + 1);
                explode(e.x, e.y, '#ff9500', 30); AudioCtx.blip(100, 0.4, 'sawtooth', 0.1);
                const abs = ['spread', 'homing', 'nova', 'barrage', 'drone', 'atom'];
                const newAb = abs[e.model || 0];
                if (newAb && !g.playerAbilities.includes(newAb)) {
                  g.playerAbilities.push(newAb);
                  g.abilityAlert = { text: `CAPTURED: ${newAb.toUpperCase()}`, timer: 3 };
                  AudioCtx.coin(); triggerEmotion('happy', 3000);
                }
              }
            } else {
              e.hp -= 1;
              if (e.hp <= 0) {
                e.alive = false;
                if (g.playerAbilities.includes('atom')) {
                  for (let i = 0; i < 4; i++) {
                    const a = (i / 4) * Math.PI * 2;
                    g.bullets.push({ x: e.x, y: e.y, w: 2, h: 2, vx: Math.cos(a) * 200, vy: Math.sin(a) * 200, color: '#61dafb' });
                  }
                }
                setScore(s => {
                  const ns = s + (e.type === 'boss' ? 300 : e.type === 'mid' ? 150 : 80);
                  if (ns >= 100) window.dispatchEvent(new CustomEvent('achievement-unlock', { detail: 'first_kill' }));
                  if (ns > hi) { setHi(ns); localStorage.setItem('bugInvadersHi', String(ns)); }
                  return ns;
                });
                explode(e.x, e.y, e.type === 'boss' ? '#ff2fb6' : e.type === 'mid' ? '#ffe74c' : '#1cf2ff');
                spawnPowerup(e.x, e.y); AudioCtx.blip(300, 0.06, 'square', 0.03);
              } else { AudioCtx.blip(800, 0.02, 'square', 0.02); }
            }
          }
        });
      });

      const hit = () => {
        if (g.player.shield > 0) { g.player.shield = 0; AudioCtx.blip(500, 0.1, 'sine', 0.05); explode(g.player.x, g.player.y, '#ffe74c', 15); return; }
        explode(g.player.x, g.player.y, '#ff3860', 12); AudioCtx.blip(120, 0.20, 'sawtooth', 0.04);
        setLives(L => { if (L <= 1) { g.running = false; setState('over'); return 0; } return L - 1; });
        g.player.x = g.W / 2; g.powers = { double: 0, rapid: 0 };
      };
      g.efire.forEach(b => { if (Math.abs(b.x - g.player.x) < 12 && Math.abs(b.y - g.player.y) < 12) { b.y = 500; hit(); } });
      g.enemies.forEach(e => { if (e.alive && e.state === 'dive' && Math.abs(e.x - g.player.x) < 20 && Math.abs(e.y - g.player.y) < 20) { e.alive = false; hit(); } });
      g.efire = g.efire.filter(b => b.y < g.H + 10);
      g.particles.forEach(p => {
        if (p.nova) {
          p.r = (p.r || 0) + 200 * dt;
          g.enemies.forEach(e => {
            if (e.alive && Math.sqrt((e.x - p.x) ** 2 + (e.y - p.y) ** 2) < (p.r || 0)) {
              if (e.type === 'mega_boss') e.hp -= 0.1; else { e.alive = false; setScore(s => s + 50); explode(e.x, e.y, '#8a2dff', 4); }
            }
          });
        } else { p.x = (p.x || 0) + (p.vx || 0) * dt; p.y += (p.vy || 0) * dt; }
        p.life -= dt;
      });
      g.particles = g.particles.filter(p => p.life > 0);
      if (g.abilityAlert) { g.abilityAlert.timer -= dt; if (g.abilityAlert.timer <= 0) g.abilityAlert = null; }
    };

    const draw = () => {
      ctx.fillStyle = '#07060f'; ctx.fillRect(0, 0, g.W, g.H);

      if (state === 'victory') {
        const vt = g.victoryT; ctx.fillStyle = '#000'; ctx.fillRect(0, 0, g.W, g.H);
        if (vt < 1.5) {
          ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
          const shake = Math.min(5, vt * 4);
          const ox = (Math.random() - 0.5) * shake, oy = (Math.random() - 0.5) * shake;
          for (let i = 0; i < 40; i++) {
            const sx = (i * 17) % g.W, sy = (g.t * 1200 + i * 23) % g.H;
            ctx.beginPath(); ctx.moveTo(sx + ox, sy); ctx.lineTo(sx + ox, sy + 100 + vt * 100); ctx.stroke();
          }
          drawPlayer(ctx, g.W / 2 + ox, g.H - 60 - vt * 150);
          ctx.font = 'bold 24px VT323'; ctx.fillStyle = '#fff'; ctx.textAlign = 'center';
          ctx.fillText('WARP DRIVE ACTIVE', g.W / 2, g.H / 2);
        } else if (vt < 1.7) {
          ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, g.W, g.H);
        } else if (vt < 4.5) {
          const wt = vt - 1.7;
          ctx.save(); ctx.translate(g.W / 2, g.H / 2); ctx.rotate(wt * 0.5);
          for (let i = 0; i < 100; i++) {
            const a = i * 0.1 + wt * 10; const r = (i * 4 + wt * 200) % 400;
            ctx.fillStyle = i % 3 === 0 ? '#8a2dff' : i % 3 === 1 ? '#1cf2ff' : '#fff';
            ctx.fillRect(Math.cos(a) * r, Math.sin(a) * r, 3, 3);
          }
          ctx.restore();
          drawPlayer(ctx, g.W / 2 + Math.sin(wt * 5) * 10, g.H / 2 + Math.cos(wt * 3) * 5);
        } else {
          const et = vt - 4.5;
          g.stars.forEach(s => { ctx.fillStyle = '#fff'; ctx.fillRect(s.x, (s.y + et * 10) % g.H, 1, 1); });
          const earthSize = Math.min(600, et * 40);
          const centerX = g.W / 2, centerY = g.H + 400 - Math.min(600, et * 60);
          const drawEarth = (sz: number, cx: number, cy: number) => {
            ctx.fillStyle = '#000'; ctx.beginPath(); ctx.arc(cx, cy, sz + 4, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#12a4ff'; ctx.beginPath(); ctx.arc(cx, cy, sz, 0, Math.PI * 2); ctx.fill();
            ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, sz, 0, Math.PI * 2); ctx.clip();
            ctx.fillStyle = '#2ecc71';
            const rot = et * 15;
            for (let i = -2; i < 3; i++) {
              const ox = (rot + i * 500) % 1000 - 500;
              ctx.fillRect(cx + ox, cy - sz * 0.6, sz * 0.5, sz * 0.4);
              ctx.fillRect(cx + ox + 60, cy - sz * 0.2, sz * 0.3, sz * 0.5);
              ctx.fillRect(cx + ox - 40, cy + sz * 0.1, sz * 0.4, sz * 0.3);
            }
            ctx.restore();
            ctx.globalAlpha = 0.2; ctx.strokeStyle = '#fff'; ctx.lineWidth = 10;
            ctx.beginPath(); ctx.arc(cx, cy, sz + 8, 0, Math.PI * 2); ctx.stroke(); ctx.globalAlpha = 1.0;
          };
          drawEarth(earthSize, centerX, centerY);
          let shipY: number;
          if (et < 8) { shipY = g.H / 2 - et * 20; drawPlayer(ctx, g.W / 2, shipY); }
          else {
            const landT = et - 8;
            shipY = Math.min(centerY - earthSize + 10, (g.H / 2 - 160) + landT * 40);
            const isLanded = shipY >= centerY - earthSize + 10;
            if (!isLanded) { ctx.fillStyle = Math.random() > 0.5 ? '#ff9500' : '#ffe74c'; ctx.fillRect(g.W / 2 - 4, shipY + 10, 8, 15); }
            else { for (let i = 0; i < 8; i++) { ctx.fillStyle = '#2ecc71'; ctx.globalAlpha = 0.5; ctx.fillRect(g.W / 2 - 20 + i * 5, shipY + 10 + Math.sin(vt * 20 + i) * 5, 4, 4); } }
            drawPlayer(ctx, g.W / 2, shipY);
            if (isLanded) {
              ctx.globalAlpha = 1;
              ctx.font = 'bold 24px VT323'; ctx.fillStyle = '#fff'; ctx.textAlign = 'center';
              ctx.fillText('SAFE LANDING', g.W / 2, g.H / 2 - 60);
              ctx.font = '14px VT323'; ctx.fillText('WELCOME HOME, HERO.', g.W / 2, g.H / 2 - 30);
              ctx.font = '10px VT323'; ctx.fillText('THE REPO IS SECURE.', g.W / 2, g.H / 2 - 10);
            }
          }
        }
        return;
      }

      g.stars.forEach(s => { ctx.fillStyle = s.s === 1 ? '#f2f0ff' : '#1cf2ff'; ctx.fillRect(s.x, s.y, s.s, s.s); });
      if (g.powers.double > 0) { ctx.fillStyle = '#ff9500'; ctx.fillRect(10, g.H - 15, (g.powers.double / 10) * 60, 3); }
      if (g.powers.rapid > 0) { ctx.fillStyle = '#1cf2ff'; ctx.fillRect(10, g.H - 10, (g.powers.rapid / 10) * 60, 3); }
      if (g.player.shield > 0) { ctx.strokeStyle = '#ffe74c'; ctx.beginPath(); ctx.arc(g.player.x, g.player.y, 18, 0, Math.PI * 2); ctx.stroke(); }
      drawPlayer(ctx, g.player.x, g.player.y);
      g.bullets.forEach(b => { ctx.fillStyle = b.color || '#ffe74c'; ctx.fillRect(b.x - (b.w ?? 3) / 2, b.y - (b.h ?? 8) / 2, b.w ?? 3, b.h ?? 8); });
      ctx.fillStyle = '#ff3860'; g.efire.forEach(b => ctx.fillRect(b.x - 1, b.y - 3, 3, 6));
      g.enemies.forEach(e => { if (e.alive) { if (e.type === 'mega_boss') drawMegaBoss(ctx, e.x, e.y, e.hp, e.maxHp, g.t, e.model); else drawBug(ctx, e.x, e.y, e.type, g.t); } });
      g.powerups.forEach(p => drawPowerup(ctx, p.x, p.y, p.type, g.t));
      g.particles.forEach(p => {
        if (p.nova) { ctx.strokeStyle = p.color; ctx.lineWidth = 2; ctx.globalAlpha = p.life * 2; ctx.beginPath(); ctx.arc(p.x, p.y, p.r || 0, 0, Math.PI * 2); ctx.stroke(); }
        else { ctx.fillStyle = p.color; ctx.globalAlpha = Math.max(0, p.life); ctx.fillRect((p.x || 0) - 1, (p.y || 0) - 1, 3, 3); }
      });
      ctx.globalAlpha = 1;
      if (g.abilityAlert) {
        ctx.font = 'bold 16px VT323'; ctx.fillStyle = '#fff'; ctx.textAlign = 'center';
        ctx.fillText(g.abilityAlert.text, g.W / 2, g.H / 2 + 40);
        ctx.font = '8px VT323'; ctx.fillText('BOSS POWER ACQUIRED', g.W / 2, g.H / 2 + 55);
      }
    };

    const loop = (n: number) => { const dt = Math.min(0.05, (n - last) / 1000); last = n; update(dt); draw(); raf = requestAnimationFrame(loop); };
    raf = requestAnimationFrame(loop);

    const cvs_el = canvasRef.current!;
    const reqPos = (e: TouchEvent | MouseEvent) => {
      const r = cvs_el.getBoundingClientRect();
      const pt = 'touches' in e ? e.touches[0] : e;
      return (pt.clientX - r.left) * (g.W / r.width);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (state === 'idle') return;
      const gameKeys = [' ', 'ArrowLeft', 'ArrowRight', 'a', 'd', 'w', 's', 'A', 'D', 'W', 'S', 'ArrowUp', 'ArrowDown'];
      if (gameKeys.includes(e.key)) { e.preventDefault(); g.keys[e.key] = true; }
    };
    const onKeyUp = (e: KeyboardEvent) => { g.keys[e.key] = false; };
    const blockSpace = (e: KeyboardEvent) => { if (e.key === ' ' && state !== 'idle') e.preventDefault(); };
    window.addEventListener('keydown', onKeyDown, { passive: false });
    window.addEventListener('keydown', blockSpace, { capture: true, passive: false } as EventListenerOptions);
    window.addEventListener('keyup', onKeyUp);
    const onTouch = (e: TouchEvent) => { if (e.cancelable) e.preventDefault(); g.touch = reqPos(e); if (e.type === 'touchstart') g.shoot(); };
    cvs_el.addEventListener('touchstart', onTouch, { passive: false });
    cvs_el.addEventListener('touchmove', onTouch, { passive: false });
    cvs_el.addEventListener('mousedown', (e) => { setIsMouseControl(true); g.shoot(); void e; });
    cvs_el.addEventListener('mousemove', (e) => { if (isMouseControl) g.touch = reqPos(e); });
    window.addEventListener('mouseup', () => setIsMouseControl(false));
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keydown', blockSpace, { capture: true } as EventListenerOptions);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [state, isMouseControl, hi, shoot, spawnWave, triggerEmotion]);

  return (
    <section id="game" data-screen-label="05 Mini Game" translate="no">
      <SectionTitle stage={t('game_stage')} title={t('game_title')} sub={t('game_sub')} accent="var(--neon-green)"/>

      <div ref={wrapperRef} style={{ background: 'var(--bg-panel)', border: '3px solid var(--neon-green)', boxShadow: 'inset 0 0 0 2px var(--bg-void), inset 0 0 0 4px var(--ink-white), 6px 6px 0 0 var(--bg-void)', padding: 16, maxWidth: 850, margin: '0 auto' }}>
        <div className="font-pixel" translate="no" style={{ display: 'flex', justifyContent: 'space-between', fontSize: 'clamp(7px, 2vw, 10px)', marginBottom: 12, letterSpacing: '0.05em', flexWrap: 'wrap', gap: '4px 8px' }}>
          <span style={{ color: 'var(--neon-yellow)' }}>{t('game_score')} {String(score).padStart(6, '0')}</span>
          <span style={{ color: 'var(--neon-magenta)' }}>{t('game_hi')} {String(hi).padStart(6, '0')}</span>
          <span style={{ color: 'var(--neon-cyan)' }}>{t('game_wave')} {String(wave).padStart(2, '0')}</span>
          <span style={{ color: 'var(--neon-green)' }}>{t('game_lives')} {'▲'.repeat(Math.max(lives, 0))}</span>
        </div>

        <div style={{ display: 'flex', gap: 16, alignItems: 'flex-start', flexWrap: 'wrap' }}>
          {state !== 'idle' && (
            <div className="hide-mobile" style={{ width: 80, marginTop: 10 }}>
              <PlayerPortrait emotion={emotion} floating size="80px"/>
              <div className="font-pixel" style={{ fontSize: 8, color: 'var(--ink-dim)', textAlign: 'center', marginTop: 4, background: 'var(--bg-void)', padding: 4, border: '1px solid var(--ink-ghost)' }}>
                {emotion === 'happy' ? 'YEAH!' : emotion === 'sad' ? 'UGRH!' : '...'}
              </div>
            </div>
          )}

          <div style={{ flex: 1, position: 'relative', aspectRatio: '4 / 3', background: '#07060f', border: '2px solid var(--ink-white)' }}>
            <canvas ref={canvasRef} width={480} height={360} style={{ width: '100%', height: '100%', display: 'block', imageRendering: 'pixelated' }}/>
            <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none', background: 'linear-gradient(rgba(18,16,16,0) 50%, rgba(0,0,0,0.15) 50%), linear-gradient(90deg, rgba(255,0,0,0.03), rgba(0,255,0,0.01), rgba(0,0,255,0.03))', backgroundSize: '100% 3px, 3px 100%', zIndex: 5 }}/>

            {state === 'play' && (
              <div
                onTouchStart={e => { e.preventDefault(); shoot(); }}
                onMouseDown={e => { e.preventDefault(); shoot(); }}
                onClick={e => { e.preventDefault(); shoot(); }}
                className="fire-btn-mobile"
                style={{ position: 'absolute', bottom: 15, right: 15, width: 52, height: 52, borderRadius: '50%', border: '3px solid rgba(255,56,96,0.7)', background: 'rgba(255,56,96,0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--ink-white)', fontFamily: 'VT323,monospace', fontSize: 12, fontWeight: 'bold', pointerEvents: 'auto', userSelect: 'none', zIndex: 100, boxShadow: '0 0 10px rgba(255,56,96,0.4)', transition: 'all 0.1s' }}>
                SHOT
              </div>
            )}

            {(state === 'idle' || state === 'over' || state === 'ready' || state === 'win') && (
              <div key={`overlay-${state}`} style={{ position: 'absolute', inset: 0, background: 'rgba(7,6,15,0.85)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 'clamp(8px, 3.5%, 16px)', textAlign: 'center', padding: '10px 20px' }}>
                {state === 'idle' && (
                  <>
                    <div className="font-pixel" style={{ fontSize: 'clamp(14px, 5vw, 18px)', color: 'var(--neon-green)', textShadow: '3px 3px 0 var(--bg-void)' }}>BUG INVADERS</div>
                    <div style={{ fontFamily: 'VT323, monospace', fontSize: 'clamp(14px, 3.5vw, 18px)', color: 'var(--ink-dim)', maxWidth: 300, lineHeight: 1.1 }}>{t('game_tip')}</div>
                    <button className="pixel-btn blink" onClick={() => { game.current.autoplay = false; start(); }} onMouseEnter={() => AudioCtx.hover()} style={{ padding: '12px 24px', fontSize: 14 }}>{t('game_start')}</button>
                    <div style={{ padding: '1px', background: 'var(--neon-cyan)', marginTop: 8 }}>
                      <button className="font-pixel" onClick={() => { game.current.autoplay = true; start(); }} onMouseEnter={() => AudioCtx.hover()} style={{ border: 'none', background: 'var(--bg-void)', color: 'var(--neon-cyan)', fontSize: 'clamp(8px, 1.8vw, 10px)', cursor: 'none', padding: '6px 10px', letterSpacing: '0.05em' }}>[ ACTIVAR PILOTO IA ]</button>
                    </div>
                    <div style={{ fontSize: 'clamp(7px, 1.5vw, 9px)', color: 'var(--ink-ghost)', marginTop: 4, maxWidth: 240 }}>* El sistema jugará solo. Recuperas el control moviéndote.</div>
                  </>
                )}
                {state === 'ready' && <div className="font-pixel blink" style={{ fontSize: 24, color: 'var(--neon-yellow)' }}>{t('game_ready')}</div>}
                {state === 'win' && <div className="font-pixel" style={{ fontSize: 20, color: 'var(--neon-cyan)' }}>{t('game_win')}</div>}
                {state === 'over' && (
                  <>
                    <div className="font-pixel" style={{ fontSize: 22, color: '#ff3860', textShadow: '3px 3px 0 var(--bg-void)' }}>{t('game_over')}</div>
                    <div className="font-pixel" style={{ fontSize: 10, color: 'var(--ink-dim)' }}>{t('game_score')} {String(score).padStart(6, '0')}</div>
                    <button className="pixel-btn" onClick={start} onMouseEnter={() => AudioCtx.hover()}>{t('game_restart')}</button>
                  </>
                )}
              </div>
            )}
          </div>
        </div>

        <div className="font-pixel" style={{ fontSize: 8, color: 'var(--ink-ghost)', marginTop: 10, textAlign: 'center', letterSpacing: '0.1em' }}>{t('game_tip')}</div>
      </div>
    </section>
  );
}
