import { useEffect, useState } from 'react';

interface CountUpProps {
  to: number;
  decimals?: number;
  duration?: number;
  suffix?: string;
  className?: string;
}

/**
 * React Bits-inspired smooth CountUp number display
 */
export function CountUp({
  to,
  decimals = 0,
  duration = 650,
  suffix = '',
  className = '',
}: CountUpProps) {
  const [display, setDisplay] = useState(0);

  useEffect(() => {
    let frameId: number;
    const start = performance.now();
    const from = 0;

    const tick = (now: number) => {
      const progress = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      const current = from + (to - from) * eased;
      setDisplay(current);
      if (progress < 1) {
        frameId = requestAnimationFrame(tick);
      }
    };

    frameId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameId);
  }, [to, duration]);

  return (
    <span className={className}>
      {decimals > 0 ? display.toFixed(decimals) : Math.round(display).toLocaleString()}
      {suffix}
    </span>
  );
}
