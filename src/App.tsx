import React, { useState, useEffect, useRef, Component } from 'react';
import { SpaceCursor } from '@/components/Cursor';
import { HUD, CornerBrackets } from '@/components/Shared';
import { AchievementSystem } from '@/components/Achievements';
import { Sidekick } from '@/components/Sidekick';
import { Hero, CharacterSelect } from '@/components/Hero';
import { StatsScreen } from '@/components/Stats';
import { CartridgeShelf } from '@/components/Cartridges';
import { MiniGame } from '@/components/MiniGame';
import { HighScore } from '@/components/HighScore';
import { AudioCtx } from '@/lib/audio';

/* ============================================================
   ERROR BOUNDARY
   ============================================================ */
interface EBState { hasError: boolean; error?: Error; }

class ErrorBoundary extends Component<{ children: React.ReactNode }, EBState> {
  state: EBState = { hasError: false };
  static getDerivedStateFromError(error: Error): EBState { return { hasError: true, error }; }
  componentDidCatch(e: Error) { console.error('[Arcadia] ErrorBoundary caught:', e); }
  render() {
    if (this.state.hasError) {
      return (
        <div style={{ background: 'var(--bg-void)', color: 'var(--neon-red, #ff3860)', padding: 40, fontFamily: 'VT323, monospace', fontSize: 24, textAlign: 'center' }}>
          <div style={{ fontFamily: 'Press Start 2P', fontSize: 18, marginBottom: 16 }}>SYSTEM ERROR</div>
          <div>{this.state.error?.message || 'Unknown error'}</div>
          <button onClick={() => this.setState({ hasError: false })}
            style={{ marginTop: 20, background: 'var(--neon-magenta)', color: '#fff', border: 'none', padding: '12px 24px', fontFamily: 'Press Start 2P', fontSize: 10, cursor: 'pointer' }}>
            RETRY
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

/* ============================================================
   TWEAKS PANEL
   ============================================================ */
interface TweaksPanelProps {
  muted: boolean;
  setMuted: (v: boolean) => void;
  palette: string;
  setPalette: (v: string) => void;
}

function TweaksPanel({ muted, setMuted, palette, setPalette }: TweaksPanelProps) {
  const [open, setOpen] = useState(false);
  const palettes = ['genesis', 'snes', 'neogeo', 'jrpg'];
  return (
    <div style={{ position: 'fixed', bottom: 30, right: 30, zIndex: 4000 }}>
      <button
        onClick={() => { setOpen(o => !o); AudioCtx.select(); }}
        className="font-pixel"
        style={{ background: 'var(--bg-panel)', border: '2px solid var(--neon-cyan)', color: 'var(--neon-cyan)', padding: '8px 12px', fontSize: 9, letterSpacing: '0.1em' }}>
        {open ? '× CLOSE' : '⚙ TWEAK'}
      </button>
      {open && (
        <div style={{ position: 'absolute', bottom: 40, right: 0, background: 'var(--bg-panel)', border: '2px solid var(--neon-cyan)', padding: 16, minWidth: 180, boxShadow: '4px 4px 0 0 var(--bg-void)' }}>
          <div className="font-pixel" style={{ fontSize: 9, color: 'var(--neon-cyan)', marginBottom: 12 }}>PALETTE</div>
          {palettes.map(p => (
            <button key={p} onClick={() => setPalette(p)} className="font-pixel"
              style={{ display: 'block', width: '100%', background: palette === p ? 'var(--neon-cyan)' : 'transparent', color: palette === p ? 'var(--bg-void)' : 'var(--ink-dim)', border: 'none', padding: '6px 8px', fontSize: 9, textAlign: 'left', marginBottom: 4, letterSpacing: '0.08em' }}>
              {p.toUpperCase()}
            </button>
          ))}
          <hr style={{ border: '1px dashed var(--ink-ghost)', margin: '10px 0' }}/>
          <button onClick={() => { setMuted(!muted); if (muted) { AudioCtx.muted = false; AudioCtx.coin(); } else { AudioCtx.muted = true; } }}
            className="font-pixel"
            style={{ display: 'block', width: '100%', background: 'transparent', color: muted ? 'var(--ink-ghost)' : 'var(--neon-green)', border: 'none', padding: '6px 8px', fontSize: 9, textAlign: 'left', letterSpacing: '0.08em' }}>
            AUDIO: {muted ? 'OFF' : 'ON'}
          </button>
        </div>
      )}
    </div>
  );
}

/* ============================================================
   APP ROOT
   ============================================================ */
const SCREENS = ['hero', 'about', 'stats', 'projects', 'game', 'contact'];

export default function App() {
  const [palette, setPaletteState] = useState<string>(() => localStorage.getItem('palette') || 'genesis');
  const [muted, setMuted] = useState(true);
  const [currentSection, setCurrentSection] = useState('01');
  const isMobile = window.innerWidth <= 768;

  const setPalette = (p: string) => {
    setPaletteState(p);
    document.body.setAttribute('data-palette', p);
    localStorage.setItem('palette', p);
    AudioCtx.select();
  };

  // Sync palette on mount
  useEffect(() => {
    document.body.setAttribute('data-palette', palette);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Set --mx/--my CSS vars for cursor parallax
  useEffect(() => {
    if (isMobile) return;
    const onMove = (e: MouseEvent) => {
      const root = document.documentElement;
      root.style.setProperty('--mx', `${e.clientX}px`);
      root.style.setProperty('--my', `${e.clientY}px`);
      root.style.setProperty('--mnx', `${(e.clientX / window.innerWidth - 0.5) * 2}`);
      root.style.setProperty('--mny', `${(e.clientY / window.innerHeight - 0.5) * 2}`);
    };
    window.addEventListener('mousemove', onMove, { passive: true });
    return () => window.removeEventListener('mousemove', onMove);
  }, [isMobile]);

  // Intersection observer for section tracking
  useEffect(() => {
    const obs = new IntersectionObserver(entries => {
      entries.forEach(e => {
        if (e.isIntersecting) {
          const label = (e.target as HTMLElement).dataset.screenLabel || '';
          setCurrentSection(label.split(' ')[0] || '01');
        }
      });
    }, { threshold: 0.3 });
    SCREENS.forEach(id => { const el = document.getElementById(id); if (el) obs.observe(el); });
    return () => obs.disconnect();
  }, []);

  // Sidekick section tracking
  const [sectionId, setSectionId] = useState('hero');
  const intersectRef = useRef<IntersectionObserver | null>(null);
  useEffect(() => {
    intersectRef.current = new IntersectionObserver(entries => {
      entries.forEach(e => { if (e.isIntersecting) setSectionId(e.target.id); });
    }, { threshold: 0.5 });
    SCREENS.forEach(id => { const el = document.getElementById(id); if (el) intersectRef.current?.observe(el); });
    return () => intersectRef.current?.disconnect();
  }, []);

  return (
    <ErrorBoundary>
      {/* Cursor (desktop only) */}
      {!isMobile && <SpaceCursor variant="fighter"/>}

      {/* HUD */}
      <HUD palette={palette} setPalette={setPalette} muted={muted} setMuted={setMuted} section={currentSection}/>

      {/* Corner brackets */}
      <CornerBrackets/>

      {/* Background elements */}
      <div className="bg-grid"/>
      <div className="bg-stars"/>
      <div className="crt-scanlines"/>
      <div className="crt-roll"/>
      <div className="crt-vignette"/>

      {/* Achievements */}
      <AchievementSystem/>

      {/* Sidekick */}
      <Sidekick sectionId={sectionId}/>

      {/* Tweaks panel */}
      <TweaksPanel muted={muted} setMuted={setMuted} palette={palette} setPalette={setPalette}/>

      {/* Sections */}
      <main>
        <Hero/>
        <CharacterSelect/>
        <StatsScreen/>
        <CartridgeShelf/>
        <MiniGame/>
        <HighScore/>
      </main>
    </ErrorBoundary>
  );
}
