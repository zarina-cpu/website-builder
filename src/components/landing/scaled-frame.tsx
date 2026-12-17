"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

/**
 * Показывает содержимое в «настоящей» ширине (по умолчанию 1280 px), уменьшенным под
 * ширину блока — так пример сайта на лендинге выглядит как десктопная версия.
 * Содержимое — только картинка: недоступно с клавиатуры и скринридерам, не попадает в сниппеты.
 */
export function ScaledFrame({
  children,
  width = 1280,
  height = 820,
}: {
  children: ReactNode;
  width?: number;
  height?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.5);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => setScale(el.clientWidth / width);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, [width]);

  return (
    <div ref={ref} className="relative w-full overflow-hidden" style={{ height: height * scale }}>
      <div
        aria-hidden
        inert
        data-nosnippet
        className="pointer-events-none absolute top-0 left-0 origin-top-left select-none"
        style={{ width, transform: `scale(${scale})` }}
      >
        {children}
      </div>
    </div>
  );
}
