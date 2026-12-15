import { ArrowDown } from 'lucide-react';

type ScrollCueProps = {
  label: string;
  onClick: () => void;
  className?: string;
};

/** Says there is more below and takes you there. Its arrow bounces (index.css), except under reduced motion. */
export const ScrollCue = ({ label, onClick, className = '' }: ScrollCueProps) => (
  <button
    type="button"
    onClick={onClick}
    className={`scroll-cue inline-flex h-12 items-center gap-3 whitespace-nowrap rounded-full pl-5 pr-1.5 text-sm font-bold ${className}`}
  >
    {label}
    <span aria-hidden className="grid h-9 w-9 place-items-center rounded-full bg-[#FEC001] text-black">
      <ArrowDown className="scroll-cue-arrow h-[18px] w-[18px]" strokeWidth={2.5} />
    </span>
  </button>
);
