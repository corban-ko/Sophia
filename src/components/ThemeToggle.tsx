import React from 'react';
import { motion } from 'motion/react';
import { Moon, Sun } from 'lucide-react';

interface ThemeToggleProps {
  theme: 'light' | 'dark';
  onToggle: () => void;
}

export const ThemeToggle: React.FC<ThemeToggleProps> = ({ theme, onToggle }) => {
  const isDark = theme === 'dark';

  return (
    <motion.button
      type="button"
      whileTap={{ scale: 0.94 }}
      onClick={onToggle}
      aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      className="min-h-[40px] px-3 py-1.5 rounded-xl border border-[#E7E5E0] dark:border-[#2B2B27] bg-white dark:bg-[#161614] hover:bg-[#F2F0EB] dark:hover:bg-[#22221F] text-[#141413] dark:text-[#F5F4F0] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
    >
      {isDark ? (
        <>
          <Sun className="w-4 h-4 text-amber-400" />
          <span>Light</span>
        </>
      ) : (
        <>
          <Moon className="w-4 h-4 text-[#4A4945]" />
          <span>Dark</span>
        </>
      )}
    </motion.button>
  );
};
