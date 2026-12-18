/**
 * A small rider on a SCOOTY scooter, side on and facing right: the playing piece of the contents board
 * (PageContents.tsx) and of the rider guides' step routes. Drawn in the text colour with the brand
 * yellow, so it sits on any surface. Under an ancestor marked data-riding it leans forward and streaks
 * trail behind it (index.css, .scooter-rider).
 */
export const ScooterRider = ({ className = '' }: { className?: string }) => (
  <svg viewBox="0 0 28 28" className={`scooter-rider ${className}`} aria-hidden>
    <g className="scooter-rider-rush"><path d="M0.5 9.5h4M-1 14h4.5M0.5 18.5h3.5" /></g>
    <g className="scooter-rider-body">
      <path className="ink" d="M21 21.5 18.2 8.3M15.6 8.9l4.6-1" />
      <path className="ink thick" d="M6 21.6h11.6" />
      <path className="brand" d="M6.4 21.6h10.8" />
      <circle className="wheel" cx="6" cy="22.6" r="3" />
      <circle className="wheel" cx="21.6" cy="22.6" r="3" />
      <path className="ink torso" d="M11.2 20.4 11.6 14l1.3-6.3M12.7 9.4l4.9-0.6" />
      <circle className="head" cx="13.4" cy="4.6" r="2.7" />
      <path className="helmet" d="M10.4 4.6a3 3 0 0 1 6 0Z" />
    </g>
  </svg>
);
