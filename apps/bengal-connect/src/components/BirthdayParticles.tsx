import { useMemo } from 'react';
import { motion } from 'framer-motion';

const COLOR_SCHEMES: Record<string, string[]> = {
  festive:  ['#FF6B6B', '#FFD93D', '#6BCB77', '#4D96FF', '#FF6BFF', '#FF9F43'],
  royal:    ['#9B59B6', '#FFD700', '#E74C3C', '#3498DB', '#F39C12', '#8E44AD'],
  nature:   ['#27AE60', '#2ECC71', '#F1C40F', '#E67E22', '#1ABC9C', '#16A085'],
  sunset:   ['#FF7F50', '#FF6347', '#FF4500', '#FF8C00', '#FFA500', '#FF1493'],
  ocean:    ['#006994', '#0099CC', '#00CED1', '#40E0D0', '#7FFFD4', '#1E90FF'],
};

const STYLE_CONFIG = {
  confetti:  { count: 60, shapes: ['square', 'circle', 'rectangle'] as const },
  balloons:  { count: 18, shapes: ['balloon'] as const },
  fireworks: { count: 80, shapes: ['star', 'circle'] as const },
  sparkles:  { count: 50, shapes: ['sparkle', 'star'] as const },
};

type ParticleShape = 'square' | 'circle' | 'rectangle' | 'balloon' | 'star' | 'sparkle';

interface Particle {
  id: number;
  x: number;
  y: number;
  color: string;
  size: number;
  shape: ParticleShape;
  delay: number;
  duration: number;
  rotation: number;
  drift: number;
}

function ParticleEl({ p, style }: { p: Particle; style: string }) {
  const isBalloon = p.shape === 'balloon';
  const isStar = p.shape === 'star';
  const isSparkle = p.shape === 'sparkle';

  const shapeClass =
    p.shape === 'circle'    ? 'rounded-full' :
    p.shape === 'rectangle' ? 'rounded-sm' : 'rounded-sm';

  const shapeContent = isBalloon
    ? <span style={{ fontSize: p.size * 1.4 }}>🎈</span>
    : isStar
    ? <span style={{ fontSize: p.size, color: p.color }}>★</span>
    : isSparkle
    ? <span style={{ fontSize: p.size, color: p.color }}>✨</span>
    : <div className={shapeClass} style={{ width: p.size, height: p.shape === 'rectangle' ? p.size * 0.4 : p.size, background: p.color }} />;

  const isRising = isBalloon;

  const animate = isRising
    ? { y: [0, -(window.innerHeight + 100)], x: [0, p.drift * 80], opacity: [0, 1, 1, 0], rotate: [0, p.rotation] }
    : style === 'fireworks'
    ? { x: [0, p.drift * 180], y: [0, p.y * 1.5], opacity: [1, 1, 0], scale: [1, 0.3] }
    : { y: [-(p.size * 2), window.innerHeight + 80], x: [0, p.drift * 150], rotate: [0, p.rotation * 3], opacity: [0, 1, 1, 0] };

  return (
    <motion.div
      className="absolute pointer-events-none"
      style={{ left: `${p.x}%`, top: isRising ? '100%' : style === 'fireworks' ? `${p.y}%` : '-5%' }}
      initial={{ opacity: 0 }}
      animate={animate}
      transition={{ duration: p.duration, delay: p.delay, ease: 'easeOut', repeat: Infinity, repeatDelay: p.delay }}
    >
      {shapeContent}
    </motion.div>
  );
}

export default function BirthdayParticles({ animStyle, colorScheme }: { animStyle: string; colorScheme: string }) {
  const cfg = STYLE_CONFIG[animStyle as keyof typeof STYLE_CONFIG] ?? STYLE_CONFIG.confetti;
  const colors = COLOR_SCHEMES[colorScheme] ?? COLOR_SCHEMES.festive;

  const particles = useMemo<Particle[]>(() =>
    Array.from({ length: cfg.count }, (_, i) => ({
      id: i,
      x: Math.random() * 100,
      y: Math.random() * 100,
      color: colors[i % colors.length],
      size: animStyle === 'sparkles' ? 16 + Math.random() * 8 : 8 + Math.random() * 12,
      shape: cfg.shapes[i % cfg.shapes.length],
      delay: Math.random() * 3,
      duration: animStyle === 'balloons' ? 4 + Math.random() * 4 : 2 + Math.random() * 3,
      rotation: (Math.random() - 0.5) * 720,
      drift: (Math.random() - 0.5) * 2,
    })),
  [animStyle, colorScheme]);

  return (
    <div className="absolute inset-0 overflow-hidden pointer-events-none">
      {particles.map(p => <ParticleEl key={p.id} p={p} style={animStyle} />)}
    </div>
  );
}
