import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Cake, X } from 'lucide-react';

interface Props {
  celebrants: string[];
  animStyle: string;
  colorScheme: string;
}

const EMOJIS = ['🎂', '🎉', '🎈', '🎁', '✨', '🌟', '🥳', '🎊'];
const BG_SCHEMES: Record<string, string> = {
  festive: 'from-pink-500/90 via-purple-500/90 to-indigo-500/90',
  royal:   'from-purple-700/90 via-indigo-600/90 to-blue-700/90',
  nature:  'from-emerald-500/90 via-teal-500/90 to-green-600/90',
  sunset:  'from-orange-500/90 via-rose-500/90 to-red-500/90',
  ocean:   'from-cyan-600/90 via-blue-500/90 to-teal-600/90',
};

export default function HomeBirthdayBanner({ celebrants, animStyle, colorScheme }: Props) {
  const [index, setIndex] = useState(0);
  const [dismissed, setDismissed] = useState(false);
  const [floatingEmojis] = useState(() =>
    Array.from({ length: 10 }, (_, i) => ({
      id: i,
      emoji: EMOJIS[i % EMOJIS.length],
      x: 5 + (i * 9.5) % 90,
      delay: (i * 0.4) % 4,
      duration: 3 + (i * 0.3) % 3,
    }))
  );

  useEffect(() => {
    if (celebrants.length <= 1) return;
    const timer = setInterval(() => setIndex(i => (i + 1) % celebrants.length), 2800);
    return () => clearInterval(timer);
  }, [celebrants.length]);

  if (dismissed || celebrants.length === 0) return null;

  const bgGradient = BG_SCHEMES[colorScheme] ?? BG_SCHEMES.festive;
  const displayName = celebrants[index];
  const multiple = celebrants.length > 1;

  return (
    // Use translateY instead of height animation — avoids layout reflow / flickering on mobile
    <motion.div
      className={`relative overflow-hidden bg-gradient-to-r ${bgGradient}`}
      initial={{ y: -80, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      exit={{ y: -80, opacity: 0 }}
      transition={{ duration: 0.5, ease: 'easeOut' }}
    >
      {/* Floating emoji background */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        {floatingEmojis.map(e => (
          <motion.span
            key={e.id}
            className="absolute text-lg select-none opacity-40"
            style={{ left: `${e.x}%`, bottom: '-10%' }}
            animate={{ y: [0, -80], opacity: [0.4, 0] }}
            transition={{ duration: e.duration, delay: e.delay, repeat: Infinity, repeatDelay: e.delay * 0.5 }}
          >
            {e.emoji}
          </motion.span>
        ))}
      </div>

      <div className="relative z-10 container mx-auto px-4 py-3.5 max-w-5xl">
        <div className="flex items-center gap-3">
          {/* Icon */}
          <motion.div
            animate={{ rotate: [-8, 8, -8], scale: [1, 1.1, 1] }}
            transition={{ duration: 1.5, repeat: Infinity, ease: 'easeInOut' }}
            className="shrink-0"
          >
            <Cake size={22} className="text-white drop-shadow" />
          </motion.div>

          {/* Text */}
          <div className="flex-1 flex items-center gap-2 min-w-0">
            <span className="text-white font-semibold text-sm shrink-0">
              {multiple ? `🎂 Today's Birthdays:` : '🎂 Happy Birthday to'}
            </span>
            <div className="relative overflow-hidden h-6 flex-1">
              <AnimatePresence mode="wait">
                <motion.span
                  key={displayName}
                  className="absolute left-0 top-0 text-white font-bold text-sm whitespace-nowrap"
                  initial={{ y: 20, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  exit={{ y: -20, opacity: 0 }}
                  transition={{ duration: 0.35, ease: 'easeOut' }}
                >
                  {displayName}!
                </motion.span>
              </AnimatePresence>
            </div>
          </div>

          {/* Name dots for multiple */}
          {multiple && (
            <div className="hidden sm:flex items-center gap-1 shrink-0">
              {celebrants.map((_, i) => (
                <button
                  key={i}
                  onClick={() => setIndex(i)}
                  className={`w-1.5 h-1.5 rounded-full transition-all ${i === index ? 'bg-white scale-125' : 'bg-white/40'}`}
                />
              ))}
            </div>
          )}

          {/* Count badge */}
          {multiple && (
            <span className="text-white/80 text-xs shrink-0">
              {celebrants.length} members 🎉
            </span>
          )}

          {/* Dismiss */}
          <button
            onClick={() => setDismissed(true)}
            className="text-white/70 hover:text-white transition-colors shrink-0 ml-1"
          >
            <X size={16} />
          </button>
        </div>
      </div>
    </motion.div>
  );
}
