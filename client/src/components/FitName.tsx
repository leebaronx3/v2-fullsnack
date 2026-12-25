import { useLayoutEffect, useRef } from 'react';

/** A big name that uses the width of its letters, and then their size, to fill the space it has. */
export default function FitName({ children }: { children: string }) {
  const box = useRef<HTMLHeadingElement>(null);

  // biome-ignore lint/correctness/useExhaustiveDependencies: another name needs measuring again
  useLayoutEffect(() => {
    const h1 = box.current;
    const text = h1?.firstElementChild;
    if (!h1 || !(text instanceof HTMLElement)) return;
    const resize = () => {
      const fits = (size: number) => {
        const lines = text.offsetHeight / (Number.parseFloat(getComputedStyle(text).lineHeight) || size);
        return text.scrollWidth <= h1.clientWidth + 1 && Math.round(lines) <= 3;
      };
      for (const size of [1, 0.88, 0.76, 0.64, 0.54, 0.44]) {
        for (const width of [150, 125, 100, 80]) {
          text.style.fontSize = `${size}em`;
          text.style.fontStretch = `${width}%`;
          if (fits(size)) return;
        }
      }
    };
    resize();
    document.fonts.ready.then(resize);
    const observer = new ResizeObserver(resize);
    observer.observe(h1);
    return () => observer.disconnect();
  }, [children]);

  return (
    <h1 className="fit-name" ref={box}>
      <span dir="auto">{children}</span>
    </h1>
  );
}
