import {
  Rocket,
  Navigation,
  MapPin,
  ParkingSquare,
  Shield,
  Bike,
  Route,
  Gauge,
  Satellite,
  Timer,
  UserCheck,
  ListChecks,
  Sparkles,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

export type RiderHighlight = { value: string; label: string; icon?: LucideIcon };
export type RiderGuide = {
  icon: LucideIcon;
  label: string;
  slug: string;
  subtitle: string;
  description: string;
  /** The one thing to know first, shown as a callout at the top of the guide's own page. */
  rule: string;
  features: string[];
  featureColors?: string[];
  bulleted?: boolean;
  highlights: RiderHighlight[];
};

/** The six rider guides, in reading order: the Riders page's carousel cards and the /riders/:slug pages. */
export const RIDER_GUIDES: RiderGuide[] = [
  {
    icon: Rocket,
    label: 'Getting Started',
    slug: 'getting-started',
    subtitle: 'Start your first ride',
    description: 'Download the app, create an account, and unlock your first SCOOTY ride within seconds.',
    rule: 'Riders must be 16+ years of age to ride with SCOOTY',
    features: ['Download App', 'Create Account', 'Find Vehicles', 'Scan & Ride'],
    highlights: [
      { value: '2 min', label: 'Setup time', icon: Timer },
      { value: '16+', label: 'Age required', icon: UserCheck },
    ],
  },
  {
    icon: Navigation,
    label: 'How to Ride',
    slug: 'how-to-ride',
    subtitle: 'Learn the basics',
    description: 'Scan, unlock, and ride. Follow our simple steps to get moving safely.',
    rule: 'For first time riders, learn how to ride before your first trip',
    features: ['Scan QR Code', 'Put on Helmet', 'Follow Safety Rules'],
    highlights: [
      { value: '5', label: 'Easy Steps', icon: ListChecks },
      { value: 'Beginner', label: 'Friendly', icon: Sparkles },
    ],
  },
  {
    icon: MapPin,
    label: 'Where to Ride',
    slug: 'where-to-ride',
    subtitle: 'Know your zones',
    description: 'Check the map in the SCOOTY app and know the different speed control riding and parking zones.',
    rule: 'Check the map in the SCOOTY app to see the different riding zones',
    features: ['Clear = 20 km/h', 'Yellow = 15 km/h', 'Red = 0 km/h', 'Blue = Designated Parking', 'Purple = Mandatory Parking'],
    // Shown on the carousel card's dark overlay, so each zone colour is a light-on-dark chip.
    featureColors: [
      'bg-white/15 border-white/50 text-white',
      'bg-yellow-400/25 border-yellow-300/70 text-yellow-200',
      'bg-red-500/30 border-red-400/70 text-red-200',
      'bg-blue-500/30 border-blue-400/70 text-blue-200',
      'bg-purple-500/30 border-purple-400/70 text-purple-200',
    ],
    highlights: [
      { value: '20 km/h', label: 'Max speed', icon: Gauge },
    ],
  },
  {
    icon: ParkingSquare,
    label: 'Park Like a Pro',
    slug: 'parking',
    subtitle: 'Park responsibly',
    description: 'Be smart, ride safely, park in 3 easy steps. ',
    rule: 'Check the SCOOTY app to find the nearest designated parking zone',
    features: ['Find a Parking Zone', 'Park Vehicle Upright', 'Take a Photo'],
    highlights: [
      { value: 'Free Parking', label: 'At Designated Zones', icon: ParkingSquare },
    ],
  },
  {
    icon: Shield,
    label: 'Safety',
    slug: 'safety',
    subtitle: 'Ride safely',
    description: 'Be smart, ride safe, follow the rules',
    rule: 'Riders must be 16+ years of age to ride with SCOOTY',
    features: [
      '16+ min. Age requirement',
      'Wear a helmet at all times',
      'No sidewalk riding',
      'One rider per vehicle',
      'No riding under the influence',
      'Follow local riding rules',
    ],
    highlights: [],
  },
  {
    icon: Bike,
    label: 'Micromobility Vehicles',
    slug: 'vehicles',
    subtitle: 'Our fleet',
    description: 'Choose between e-scooters and e-bikes, both equipped with the latest tech.',
    rule: 'Ride with safety and confidence using the latest technology',
    bulleted: true,
    features: [
      'Up to 20 KM/H top speed',
      'Up to 70 KMs E-Scooter range distance',
      'Up to 100 KMs E-Bike range distance',
      'Fast wireless phone charger',
      'Front & Rear brakes',
      'Dual shock suspension',
      'Anti-slip foot grip pad',
      'Turn signals',
      'High visibility reflective vinyl wrap',
      'High visibility LED light',
      'High visibility day-time LED headlight',
    ],
    highlights: [
      { value: '100 KM', label: 'range distance', icon: Route },
      { value: '20 KM/H', label: 'Top speed', icon: Gauge },
      { value: 'GPS tracked', label: '', icon: Satellite },
    ],
  },
];

/** Guides that carry the helmet reminder among their headline facts. */
export const HELMET_TOPICS = ['getting-started', 'how-to-ride', 'where-to-ride'];
