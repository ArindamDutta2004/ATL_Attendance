import { motion } from 'framer-motion';

interface BlurTextProps {
  text: string;
  className?: string;
}

/**
 * React Bits-inspired BlurText animated heading
 */
export function BlurText({ text, className = '' }: BlurTextProps) {
  const words = text.split(' ');
  return (
    <span className={`inline-flex flex-wrap gap-x-1.5 ${className}`}>
      {words.map((word, idx) => (
        <motion.span
          key={`${word}-${idx}`}
          initial={{ opacity: 0, filter: 'blur(6px)', y: 6 }}
          animate={{ opacity: 1, filter: 'blur(0px)', y: 0 }}
          transition={{ duration: 0.35, delay: idx * 0.05, ease: 'easeOut' }}
          className="inline-block"
        >
          {word}
        </motion.span>
      ))}
    </span>
  );
}
