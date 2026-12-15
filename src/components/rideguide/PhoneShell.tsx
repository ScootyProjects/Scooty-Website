import type { ReactNode } from 'react';

/**
 * A phone around RideGuide prototype screenshots, which already carry their own status bar and island:
 * a thin dark bezel and the screen. Sized by a `--w` CSS variable (the phone's width) on an ancestor.
 */
export const PhoneShell = ({ children }: { children: ReactNode }) => (
  <div
    className="rounded-[calc(var(--w)*0.16)] bg-gradient-to-b from-[#3a3f48] via-[#16191e] to-[#2b2f36] p-[calc(var(--w)*0.018)]"
    style={{ boxShadow: '0 50px 90px -30px rgba(0,0,0,.85), 0 0 0 1px rgba(255,255,255,.07)' }}
  >
    <div className="relative overflow-hidden rounded-[calc(var(--w)*0.14)] bg-[#f6f4ef]" style={{ aspectRatio: '786 / 1704' }}>
      {children}
    </div>
  </div>
);
