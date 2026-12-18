import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeftRight, ArrowRight, BadgeCheck, Bike, Camera, Disc, Download, Footprints, Gauge, Hand, HardHat, Lightbulb, MapPin,
  MapPinned, ParkingSquare, Pause, PersonStanding, Pointer, QrCode, Route, Satellite, ShieldCheck, Signpost,
  SmartphoneCharging, Sparkles, Sun, TrafficCone, User, UserPlus, Waves, WineOff, Zap,
} from 'lucide-react';
import { DoDont, FeatureChips, GuideSection, IconTiles, StepPlayer, StepRoute, Toggle, VehicleCard, ZoneDials, ZoneMap } from './RiderGuideParts';
import type { GuideFact, GuideStep, SpeedZone } from './RiderGuideParts';

/**
 * What each rider guide says, below its hero. The rules, limits and steps are SCOOTY's own, kept to
 * the letter; only their presentation is new, so a number or a "by law" here must not be reworded
 * into something the operating rules don't say.
 */

// ─── Getting Started ──────────────────────────────────────────────────────────

const FIRST_RIDE: GuideStep[] = [
  { icon: Download, title: 'Download', text: 'Get the SCOOTY app.' },
  { icon: UserPlus, title: 'Sign up', text: 'Create an account and add your preferred payment method.' },
  { icon: MapPin, title: 'Find', text: 'Find a SCOOTY using the map in the app.' },
  { icon: QrCode, title: 'Scan', text: 'Scan to view pricing and unlock your SCOOTY.' },
  { icon: HardHat, title: 'Helmet on', text: 'Don’t forget your helmet, and ride safely.' },
  { icon: ShieldCheck, title: 'Ride responsibly', text: 'Follow the local rules in your city.' },
];

const GettingStarted = () => (
  <GuideSection toc="Six steps" eyebrow="Start your first ride" title="Six steps to your first ride">
    <StepRoute steps={FIRST_RIDE} />
  </GuideSection>
);

// ─── How to Ride ──────────────────────────────────────────────────────────────

const RIDE: GuideStep[] = [
  { icon: MapPin, title: 'Find', text: 'Find a SCOOTY near you on the map in the SCOOTY app.' },
  { icon: QrCode, title: 'Unlock', text: 'Scan the QR code to unlock and start your ride, or type the vehicle ID number into the app.' },
  { icon: HardHat, title: 'Helmet on', text: 'Put your helmet on.' },
  { icon: Hand, title: 'Kickstand up', text: 'Holding the vehicle firmly, push it forward to flick the kickstand back.' },
  { icon: Zap, title: 'Get moving', text: 'Push forward to gain momentum. Then start pedalling (e-bike) or use the throttle (e-scooter) to increase your speed.' },
  { icon: TrafficCone, title: 'Ride by the rules', text: 'Follow local laws and rules, and be aware of geofencing: no riding, no-parking and slow-speed zones.' },
  { icon: ParkingSquare, title: 'Park', text: 'Use the app to find a designated parking zone. Park properly and pull the vehicle up on its kickstand.' },
  { icon: Camera, title: 'End your ride', text: 'Swipe right in the app to end your ride, then upload a photo of your SCOOTY, properly parked.' },
];

const HowToRide = () => (
  <GuideSection toc="The ride" eyebrow="Learn the basics" title="Your ride, start to finish">
    <StepPlayer steps={RIDE} label="How to ride, step by step" />
  </GuideSection>
);

// ─── Where to Ride ────────────────────────────────────────────────────────────

const GREEN = '#22a559', YELLOW = '#e3ac00', RED = '#e5484d';
const MAP_ZONES: SpeedZone[] = [
  { name: 'Regular Riding Zone', colour: GREEN, speed: 20, where: 'Green on the map: the service area.' },
  { name: 'Slow Speed Zone', colour: YELLOW, speed: 15, where: 'Yellow on the map.' },
  { name: 'No Riding / No Parking Zone', colour: RED, speed: 0, where: 'Red on the map.' },
];
const PARKING_ZONES: GuideFact[] = [
  { icon: ParkingSquare, title: 'Blue: Designated Parking', tone: 'blue' },
  { icon: ParkingSquare, title: 'Purple: Mandatory Parking', tone: 'purple' },
];

const WhereToRide = () => (
  <>
    <GuideSection toc="Riding zones" eyebrow="Know your zones" title="Three zones, three speeds">
      <ZoneMap regular={MAP_ZONES[0]} slow={MAP_ZONES[1]} stop={MAP_ZONES[2]} />
      <ZoneDials zones={MAP_ZONES} />
    </GuideSection>
    <GuideSection toc="Parking zones" eyebrow="Also on the map" title="Parking zones">
      <IconTiles items={PARKING_ZONES} columns={2} />
      <Link to="/riders/parking" className="group mt-6 inline-flex items-center gap-2 text-sm font-extrabold text-[var(--editorial-ink)] underline decoration-[#FEC001] decoration-2 underline-offset-4">
        How to park
        <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
      </Link>
    </GuideSection>
  </>
);

// ─── Parking ──────────────────────────────────────────────────────────────────

const WHERE_TO_PARK: GuideFact[] = [
  { icon: MapPinned, title: 'Designated Parking Zones', text: 'Park your SCOOTY at the zones shown in the app.' },
  { icon: ParkingSquare, title: 'Look for the blue “P”', text: 'A blue outline is a Parking Zone (speed 0 km/h), shown as a blue “P” on the map in the SCOOTY app.', tone: 'blue' },
  { icon: Signpost, title: 'On the ground', text: 'Designated Parking Zones may have bike racks, parking mats, or ground tape.' },
];
const PARK_DO = [
  'Park your SCOOTY upright, without blocking the sidewalk, pathway or trail.',
  'At parking areas along roadways, park between the curb and the sidewalk.',
  'If the station is full, look for another station nearby.',
];
const PARK_DONT = [
  'Block any path of travel, ramp, stairway or doorway.',
  'Park in a No-Riding or No-Parking zone.',
  'Park at your home or any private residence.',
];
const END_RIDE: GuideStep[] = [
  { icon: MapPinned, title: 'Find a zone', text: 'Use the app to find a designated parking zone.' },
  { icon: ParkingSquare, title: 'Park properly', text: 'Park inside the designated parking zone and pull the vehicle up on its kickstand.' },
  { icon: Pointer, title: 'Swipe right', text: 'Swipe right in the app to end your ride.' },
  { icon: Camera, title: 'Take a photo', text: 'Upload a photo of your SCOOTY, showing it is properly parked.' },
  { icon: BadgeCheck, title: 'Ride ended', text: 'When proper parking is confirmed, your ride will end.' },
];
const PAUSE_RIDE: GuideStep[] = [
  { icon: MapPinned, title: 'Find a zone', text: 'Use the app to find a designated parking zone.' },
  { icon: ParkingSquare, title: 'Park properly', text: 'Park inside the designated parking zone. If there is none, make sure you park off the pathway or trail.' },
  { icon: ShieldCheck, title: 'Upright and stable', text: 'Pull the vehicle up on its kickstand and make sure it is upright and stable.' },
  { icon: Pause, title: 'Pause', text: 'Press the pause button in the app to pause your ride.' },
];

const Parking = () => {
  const [pausing, setPausing] = useState(0);
  return (
    <>
      <GuideSection toc="Where to park" eyebrow="Park responsibly" title="Where to park">
        <IconTiles items={WHERE_TO_PARK} />
      </GuideSection>
      <GuideSection toc="Do's and don'ts" eyebrow="Parking" title="Do&rsquo;s and don&rsquo;ts">
        <DoDont dos={PARK_DO} donts={PARK_DONT} note="Non-compliant parking may be subject to parking penalty fees." />
      </GuideSection>
      <GuideSection toc="How to park" eyebrow="Step by step" title="How to park">
        <Toggle options={['Ending a ride', 'Pausing a ride']} value={pausing} onChange={setPausing} />
        {/* Keyed, so switching starts the other set of steps from its first. */}
        <StepPlayer key={pausing} steps={pausing ? PAUSE_RIDE : END_RIDE} label={pausing ? 'Pausing a ride, step by step' : 'Ending a ride, step by step'} />
      </GuideSection>
    </>
  );
};

// ─── Safety ───────────────────────────────────────────────────────────────────

const HELMETS: GuideFact[] = [
  { icon: HardHat, title: 'Every rider', text: 'All riders should wear a safety helmet when riding with SCOOTY.' },
  { icon: Zap, title: 'E-scooters: under 18', text: 'By law, all e-scooter riders under 18 must wear a helmet.' },
  { icon: Bike, title: 'E-bikes: all ages', text: 'By law, all e-bike riders of all ages must wear a helmet.' },
];
const RULES: GuideFact[] = [
  { icon: Route, title: 'Roads up to 50 km/h', text: 'Riding is permitted on all roads with a speed limit of 50 km/h or below.', tone: 'go' },
  { icon: Bike, title: 'Faster roads, with a lane', text: 'On roads with a speed limit higher than 50 km/h, ride only if a bike lane, cycle track or multi-use path is available.', tone: 'go' },
  { icon: PersonStanding, title: 'Walk it where required', text: 'Dismount and walk the vehicle where required, such as at a pedestrian crossing or where a sign says so.', tone: 'go' },
  { icon: Footprints, title: 'No sidewalks', text: 'No riding on sidewalks.', tone: 'stop' },
  { icon: WineOff, title: 'Ride sober', text: 'No riding under the influence of alcohol or drugs.', tone: 'stop' },
  { icon: User, title: 'One rider only', text: 'Vehicles are for single person use only. No double riding.', tone: 'stop' },
];
const LIMITS: SpeedZone[] = [
  { name: 'Regular Riding Zones', colour: GREEN, speed: 20 },
  { name: 'Slow Speed Zones', colour: YELLOW, speed: 15, where: 'Parks, trails and high-pedestrian areas.' },
  { name: 'No Riding and No-Parking Zones', colour: RED, speed: 0 },
];

const Safety = () => (
  <>
    <GuideSection toc="Helmets" eyebrow="Ride safely" title="Helmets">
      <IconTiles items={HELMETS} />
    </GuideSection>
    <GuideSection toc="Riding rules" eyebrow="On the road" title="Riding rules">
      <IconTiles items={RULES} />
    </GuideSection>
    <GuideSection toc="Speed limits" eyebrow="By zone" title="Speed limits">
      <ZoneDials zones={LIMITS} />
    </GuideSection>
  </>
);

// ─── Vehicles ─────────────────────────────────────────────────────────────────

const ON_BOARD = [
  { icon: Gauge, label: 'Up to 20 km/h top speed' },
  { icon: SmartphoneCharging, label: 'Fast wireless phone charger' },
  { icon: Disc, label: 'Front & rear brakes' },
  { icon: Waves, label: 'Dual shock suspension' },
  { icon: Footprints, label: 'Anti-slip foot grip pad' },
  { icon: ArrowLeftRight, label: 'Turn signals' },
  { icon: Sparkles, label: 'High visibility reflective vinyl wrap' },
  { icon: Lightbulb, label: 'High visibility LED light' },
  { icon: Sun, label: 'High visibility day-time LED headlight' },
  { icon: Satellite, label: 'GPS tracked' },
];

const Vehicles = () => (
  <>
    <GuideSection toc="Our fleet" eyebrow="Our fleet" title="Two ways to ride">
      <div className="grid gap-5 md:grid-cols-2">
        <VehicleCard
          kind="scooter"
          name="E-Scooter"
          text="Throttle-controlled electric scooter. Lightweight and ideal for short urban trips."
          specs={[{ icon: Gauge, label: 'Max speed 20 km/h' }, { icon: Route, label: 'Up to 70 km range' }, { icon: Zap, label: 'Throttle' }]}
        />
        <VehicleCard
          kind="bike"
          name="E-Bike"
          text="Pedal-assist electric bicycle. Perfect for longer rides and mixed terrain."
          specs={[{ icon: Route, label: 'Up to 100 km range' }, { icon: Bike, label: 'Pedal assist' }, { icon: HardHat, label: 'Helmet required for all riders' }]}
        />
      </div>
    </GuideSection>
    <GuideSection toc="On board" eyebrow="The latest technology" title="What&rsquo;s on board">
      <FeatureChips items={ON_BOARD} />
    </GuideSection>
  </>
);

const CONTENT: Record<string, () => JSX.Element> = {
  'getting-started': GettingStarted,
  'how-to-ride': HowToRide,
  'where-to-ride': WhereToRide,
  parking: Parking,
  safety: Safety,
  vehicles: Vehicles,
};

/** The body of the guide at /riders/:slug. */
export const RiderGuideContent = ({ slug }: { slug: string }) => {
  const Content = CONTENT[slug];
  return Content ? <Content /> : null;
};
