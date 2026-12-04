import { useMemo } from "react";

/**
 * Soft falling flower petals across the whole screen.
 * Pure CSS animation, fixed overlay, pointer-events: none.
 */
const COLORS = ["#FF9933", "#FFFFFF", "#138808", "#ffb570", "#f7d9a1"];

export default function FlowerRain() {
  const petals = useMemo(() => {
    const isSmall = typeof window !== "undefined" && window.innerWidth < 640;
    const count = isSmall ? 14 : 28;
    return Array.from({ length: count }).map((_, i) => ({
      id: i,
      left: Math.random() * 100,
      size: 10 + Math.random() * 14,
      duration: 9 + Math.random() * 9,
      delay: -Math.random() * 14,
      sway: 20 + Math.random() * 60,
      color: COLORS[i % COLORS.length],
      spin: Math.random() > 0.5 ? 1 : -1,
    }));
  }, []);

  return (
    <div className="sweet-flowers" aria-hidden="true">
      {petals.map((p) => (
        <span
          key={p.id}
          className="sweet-petal"
          style={{
            left: `${p.left}%`,
            width: `${p.size}px`,
            height: `${p.size}px`,
            animationDuration: `${p.duration}s`,
            animationDelay: `${p.delay}s`,
            ["--sweet-sway" as any]: `${p.sway}px`,
            ["--sweet-spin" as any]: `${p.spin * 360}deg`,
          }}
        >
          <svg viewBox="0 0 32 32" width="100%" height="100%">
            {Array.from({ length: 5 }).map((_, k) => (
              <ellipse
                key={k}
                cx="16"
                cy="8"
                rx="4.6"
                ry="7.6"
                fill={p.color}
                opacity="0.85"
                transform={`rotate(${k * 72} 16 16)`}
              />
            ))}
            <circle cx="16" cy="16" r="3.1" fill="#ffd166" />
          </svg>
        </span>
      ))}
    </div>
  );
}
