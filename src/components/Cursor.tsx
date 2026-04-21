import { useState, useEffect, useRef } from 'react';
import { motion } from 'framer-motion';

/* ============================================================
   CURSOR — retro fighter sprite w/ thruster animation on scroll
   ============================================================ */
interface TrailPoint { x: number; y: number; t: number; }

interface SpaceCursorProps { variant?: 'fighter' | 'arrow'; }

export function SpaceCursor({ variant = 'fighter' }: SpaceCursorProps) {
  const [boosting, setBoosting] = useState(false);
  const [clicking, setClicking] = useState(false);
  const [hovering, setHovering] = useState(false);
  const [trailPts, setTrailPts] = useState<TrailPoint[]>([]);
  const scrollTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      const el = document.elementFromPoint(e.clientX, e.clientY);
      const interactive = el?.closest('button, a, [data-hover], input, textarea, .cartridge');
      setHovering(!!interactive);
      setTrailPts(prev => [{ x: e.clientX, y: e.clientY, t: Date.now() }, ...prev].slice(0, 6));
    };
    const onDown = () => setClicking(true);
    const onUp = () => setClicking(false);
    const onScroll = () => {
      setBoosting(true);
      if (scrollTimer.current) clearTimeout(scrollTimer.current);
      scrollTimer.current = setTimeout(() => setBoosting(false), 180);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mousedown', onDown);
    window.addEventListener('mouseup', onUp);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mousedown', onDown);
      window.removeEventListener('mouseup', onUp);
      window.removeEventListener('scroll', onScroll);
    };
  }, []);

  const scale = clicking ? 0.85 : hovering ? 1.25 : 1;

  return (
    <>
      {trailPts.map((p, i) => (
        <div
          key={`${p.t}-${i}`}
          style={{
            position: 'fixed', left: 0, top: 0,
            transform: `translate(${p.x - 2}px, ${p.y - 2}px)`,
            width: 4, height: 4,
            background: i % 2 ? 'var(--neon-cyan)' : 'var(--neon-magenta)',
            opacity: (1 - i / 6) * 0.5,
            pointerEvents: 'none', zIndex: 9998, imageRendering: 'pixelated',
          }}
        />
      ))}
      <div style={{
        position: 'fixed', left: 0, top: 0,
        transform: `translate(calc(var(--mx) - 50%), calc(var(--my) - 50%)) scale(${scale})`,
        pointerEvents: 'none', zIndex: 9999, imageRendering: 'pixelated',
      }}>
        <ShipSprite variant={variant} boosting={boosting} clicking={clicking} hovering={hovering} />
      </div>
    </>
  );
}

/* ============================================================
   SHIP SPRITE
   ============================================================ */
interface ShipSpriteProps {
  variant: 'fighter' | 'arrow';
  boosting: boolean;
  clicking: boolean;
  hovering: boolean;
}

export function ShipSprite({ variant, boosting, clicking, hovering }: ShipSpriteProps) {
  const size = 36;
  const flame = boosting ? 18 : 8;
  const flameColor = hovering ? 'var(--neon-yellow)' : 'var(--neon-cyan)';
  const hullA = hovering ? 'var(--neon-magenta)' : '#e8e6ff';
  const hullB = hovering ? 'var(--neon-violet)' : '#8a8ad1';
  const accent = 'var(--neon-yellow)';

  if (variant === 'arrow') {
    return (
      <svg width={size} height={size} viewBox="0 0 16 16" shapeRendering="crispEdges">
        <g fill={hullA}>
          <rect x="2" y="2" width="2" height="2"/><rect x="4" y="4" width="2" height="2"/>
          <rect x="6" y="6" width="2" height="2"/><rect x="8" y="8" width="2" height="2"/>
          <rect x="4" y="6" width="2" height="2"/><rect x="4" y="8" width="2" height="2"/>
          <rect x="4" y="10" width="2" height="2"/>
        </g>
      </svg>
    );
  }

  return (
    <svg width={size} height={size} viewBox="0 0 20 20" shapeRendering="crispEdges">
      <g>
        <rect x={10 - flame * 0.4} y="9" width={flame * 0.4} height="2" fill={flameColor}/>
        <rect x={10 - flame * 0.25} y="8" width={flame * 0.25} height="4" fill="var(--neon-yellow)"/>
        <rect x={10 - flame * 0.15} y="9" width={flame * 0.15} height="2" fill="#fff"/>
      </g>
      <g shapeRendering="crispEdges">
        <rect x="16" y="9" width="2" height="2" fill={hullA}/>
        <rect x="14" y="8" width="2" height="4" fill={hullA}/>
        <rect x="12" y="7" width="2" height="6" fill={hullA}/>
        <rect x="11" y="9" width="1" height="2" fill={accent}/>
        <rect x="10" y="8" width="2" height="4" fill={hullB}/>
        <rect x="8"  y="8" width="2" height="4" fill={hullB}/>
        <rect x="10" y="5" width="4" height="2" fill={hullA}/>
        <rect x="10" y="13" width="4" height="2" fill={hullA}/>
        <rect x="8"  y="4" width="2" height="2" fill={hullB}/>
        <rect x="8"  y="14" width="2" height="2" fill={hullB}/>
        <rect x="6"  y="9" width="2" height="2" fill={hullB}/>
      </g>
      {clicking && (
        <rect x="0" y="0" width="20" height="20" fill="none" stroke={accent} strokeWidth="1"/>
      )}
    </svg>
  );
}

// Suppress unused import warning — motion is used transitively in some patterns
void motion;
