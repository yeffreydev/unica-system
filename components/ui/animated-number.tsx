"use client";
import { useEffect, useRef, useState } from "react";

interface AnimatedNumberProps {
  value: number;
  format?: (n: number) => string;
  duration?: number;
}

/**
 * Cifra que cuenta hasta su valor. Parte del valor anterior, así una
 * actualización en vivo se nota sin volver a cero. El texto accesible es
 * siempre el valor final, y un temporizador garantiza que quede exacto aunque
 * el navegador pause las animaciones.
 */
export function AnimatedNumber({ value, format = String, duration = 900 }: AnimatedNumberProps) {
  const [shown, setShown] = useState(0);
  const current = useRef(0);

  useEffect(() => {
    const from = current.current;
    const finish = () => {
      current.current = value;
      setShown(value);
    };
    if (from === value || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      finish();
      return;
    }
    let frame = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      if (t >= 1) return finish();
      current.current = from + (value - from) * (1 - Math.pow(1 - t, 4));
      setShown(current.current);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    const guard = setTimeout(finish, duration + 200);
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(guard);
    };
  }, [value, duration]);

  return (
    <>
      <span aria-hidden>{format(shown)}</span>
      <span className="sr-only">{format(value)}</span>
    </>
  );
}
