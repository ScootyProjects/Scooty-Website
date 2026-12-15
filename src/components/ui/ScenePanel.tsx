import type { ReactNode } from 'react';

/** The hero's headline panel: cream with a yellow top edge, so copy reads the same over any full-screen scene. */
export const ScenePanel = ({ children, className = '' }: { children: ReactNode; className?: string }) => (
  <div className={`rounded-3xl border border-white/80 border-t-4 border-t-[#FEC001] bg-[#fffdf3] p-5 sm:p-7 ${className}`}>
    {children}
  </div>
);
