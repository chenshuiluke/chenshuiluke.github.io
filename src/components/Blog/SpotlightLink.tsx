"use client";

import Link from "next/link";
import type { MouseEvent, ReactNode } from "react";

const MAX_TILT_DEG = 1.2;

// Client link wrapper that tracks cursor coordinates (--mx, --my) and subtle
// 3D micro-tilt angles (--rx, --ry) directly on the DOM node at 60fps.
export function SpotlightLink({
  href,
  className,
  children,
}: {
  href: string;
  className: string;
  children: ReactNode;
}) {
  function handleMouseMove(event: MouseEvent<HTMLAnchorElement>) {
    const element = event.currentTarget;
    const bounds = element.getBoundingClientRect();
    const posX = event.clientX - bounds.left;
    const posY = event.clientY - bounds.top;
    element.style.setProperty("--mx", `${Math.round(posX)}px`);
    element.style.setProperty("--my", `${Math.round(posY)}px`);

    if (bounds.width > 0 && bounds.height > 0) {
      const normX = (posX / bounds.width - 0.5) * 2;
      const normY = (posY / bounds.height - 0.5) * 2;
      const tiltX = (-normY * MAX_TILT_DEG).toFixed(2);
      const tiltY = (normX * MAX_TILT_DEG).toFixed(2);
      element.style.setProperty("--rx", `${tiltX}deg`);
      element.style.setProperty("--ry", `${tiltY}deg`);
    }
  }

  function handleMouseLeave(event: MouseEvent<HTMLAnchorElement>) {
    event.currentTarget.style.setProperty("--rx", "0deg");
    event.currentTarget.style.setProperty("--ry", "0deg");
  }

  return (
    <Link
      href={href}
      className={className}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
    >
      {children}
    </Link>
  );
}
