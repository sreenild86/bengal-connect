import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X } from 'lucide-react';
import BirthdayParticles from '@/components/BirthdayParticles';

interface Props {
  name: string;
  animStyle: string;
  colorScheme: string;
  onDismiss: () => void;
}

const MESSAGES = [
  'Wishing you a fantastic day! 🎂',
  'Hope your day is as wonderful as you are! 🌟',
  'May your birthday be filled with joy! 🎉',
  'আপনাকে জন্মদিনের শুভেচ্ছা! 🌸',
];

export default function BirthdayOverlay({ name, animStyle, colorScheme, onDismiss }: Props) {
  const [visible, setVisible] = useState(true);
  const [msgIndex, setMsgIndex] = useState(0);

  useEffect(() => {
    const msgTimer = setInterval(() => setMsgIndex(i => (i + 1) % MESSAGES.length), 2200);
    const dismissTimer = setTimeout(() => handleDismiss(), 9000);
    return () => { clearInterval(msgTimer); clearTimeout(dismissTimer); };
  }, []);

  const handleDismiss = () => {
    setVisible(false);
    setTimeout(onDismiss, 500);
  };

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          key="birthday-overlay"
          className="fixed inset-0 z-[9999] flex items-center justify-center"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.5 }}
        >
          {/* Backdrop */}
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={handleDismiss} />

          {/* Particles layer */}
          <BirthdayParticles animStyle={animStyle} colorScheme={colorScheme} />

          {/* Central card */}
          <motion.div
            className="relative z-10 text-center max-w-md mx-4"
            initial={{ scale: 0.5, opacity: 0, y: 40 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.8, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 200, damping: 20, delay: 0.15 }}
          >
            {/* Cake emoji with pulse */}
            <motion.div
              className="text-7xl mb-4 select-none"
              animate={{ scale: [1, 1.12, 1], rotate: [-4, 4, -4, 0] }}
              transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
            >
              🎂
            </motion.div>

            <div className="bg-white/10 backdrop-blur-md border border-white/20 rounded-3xl px-8 py-7 shadow-2xl">
              <motion.p
                className="text-white/80 text-sm font-medium uppercase tracking-widest mb-2"
                initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.4 }}
              >
                🎉 Happy Birthday 🎉
              </motion.p>

              <motion.h1
                className="text-4xl font-bold text-white mb-4 drop-shadow-lg"
                initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.5 }}
              >
                {name}!
              </motion.h1>

              <AnimatePresence mode="wait">
                <motion.p
                  key={msgIndex}
                  className="text-white/90 text-base font-medium"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.4 }}
                >
                  {MESSAGES[msgIndex]}
                </motion.p>
              </AnimatePresence>

              <p className="text-white/50 text-xs mt-2">From the entire BBB Community 💛</p>
            </div>

            {/* Dismiss button */}
            <motion.button
              className="mt-5 text-white/70 hover:text-white flex items-center gap-1.5 mx-auto text-sm transition-colors"
              onClick={handleDismiss}
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.5 }}
            >
              <X size={14} /> Click anywhere to continue
            </motion.button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
