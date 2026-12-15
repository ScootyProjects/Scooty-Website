/** Text whose trailing ™, if any, sits small and high, so it never competes with the word. */
export const TmText = ({ children }: { children: string }) =>
  children.endsWith('™') ? (
    <>
      {children.slice(0, -1)}
      <span className="ml-[0.05em] align-super text-[0.5em] font-bold leading-none tracking-normal">™</span>
    </>
  ) : (
    <>{children}</>
  );
