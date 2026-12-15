import { useState } from 'react';
import { MobilityNetwork } from './MobilityNetwork';
import type { MapLayout } from './MobilityNetwork';
import { RIDEGUIDE_FOCUS, RIDEGUIDE_PATH, RideGuideRoute } from './RideGuideRoute';

// Aimed a little below the route's centre, so the route rides above a copy panel at the bottom-left.
const MAP_FOCUS = { x: RIDEGUIDE_FOCUS.x, y: RIDEGUIDE_FOCUS.y + 80, compactZoom: 1.1, compactY: 0.3 };

/** RideGuide's backdrop: the hero's city at night, with a journey routed across it. Fills its container. */
export const RideGuideScene = ({ play }: { play: boolean }) => {
  const [layout, setLayout] = useState<MapLayout | null>(null);
  return (
    <>
      <MobilityNetwork variant="night" riderEvery={10} clearRoute={RIDEGUIDE_PATH} focus={MAP_FOCUS} onLayout={setLayout} />
      <RideGuideRoute play={play} layout={layout} />
    </>
  );
};
