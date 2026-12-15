import { useEffect, useRef, useState } from 'react';
import { Pause, Play } from 'lucide-react';
import { RiderEBike, RiderEScooter } from './riderVehicles';

/** Lightweight vector scene: riders stay in frame while the city rolls past. */
export function RidersAnimation() {
  const host = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  const [paused, setPaused] = useState(false);
  const running = visible && !paused;

  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting));
    if (host.current) observer.observe(host.current);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={host} className="riders-scene" data-running={running}>
      <svg viewBox="0 0 760 580" role="img" aria-label="Riders in SCOOTY helmets travelling through a leafy city on a SCOOTY electric bike and electric scooter">
        <rect width="760" height="580" fill="#e7eee0" />
        <circle cx="604" cy="104" r="55" fill="#f6ce62" />
        <path d="M0 210Q170 95 340 200T760 150V380H0Z" fill="#d0ddc8" />
        <g className="riding-skyline" fill="#b4c9b6">
          {[0, 760].map(offset => <g key={offset} transform={`translate(${offset} 0)`}>
            <path d="M0 310V190H68V310M85 310V133H169V310M190 310V175H258V310M290 310V112H361V310M390 310V185H470V310M490 310V150H551V310M580 310V203H665V310M687 310V137H753V310" />
            <path d="M104 158h46m-46 28h46m-46 28h46m159-72h34m-34 28h34m-34 28h34m158-26h27m-27 28h27m165-40h32m-32 28h32" stroke="#e7eee0" strokeWidth="8" />
          </g>)}
        </g>
        <path d="M0 301Q230 267 760 307V397H0Z" fill="#9bbca0" />
        <g className="riding-trees">
          {[0, 760].map(offset => <g key={offset} transform={`translate(${offset} 0)`}>
            {[40, 440, 710].map(x => <g key={x} transform={`translate(${x} 0)`}>
              <path d="M0 220V345" stroke="#627e65" strokeWidth="9" />
              <ellipse cy="226" rx="35" ry="55" fill="#719879" />
              <path d="M0 224v73m0-29 18-22m-18 4-16-18" stroke="#456d54" strokeWidth="3" fill="none" />
            </g>)}
          </g>)}
        </g>
        <path d="M0 350H760V580H0Z" fill="#ccd5c7" />
        <path d="M0 363H760M0 552H760" stroke="#f6f6e9" strokeWidth="5" />
        <g className="riding-road" stroke="#f6f6e9" strokeWidth="4" strokeDasharray="48 48"><path d="M0 458H1520" /></g>

        {/* SCOOTY e-bike with a pedalling rider. */}
        <g transform="translate(110 8)"><RiderEBike running={running} /></g>

        {/* SCOOTY e-scooter with a standing rider. */}
        <g transform="translate(468 88)"><RiderEScooter /></g>
      </svg>
      <div className="riders-scene-caption"><span className="w-2 h-2 rounded-full bg-[#fec001]" /> A little electric. A lot of possibility.</div>
      <button type="button" className="riders-scene-toggle" onClick={() => setPaused(value => !value)} aria-label={paused ? 'Play riding animation' : 'Pause riding animation'} aria-pressed={paused}>
        {paused ? <Play size={16} /> : <Pause size={16} />}
      </button>
    </div>
  );
}
