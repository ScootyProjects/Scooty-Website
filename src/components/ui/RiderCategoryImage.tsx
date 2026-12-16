import { SiteImage } from './SiteImage';

// `position` frames the guide pages' 4:3 photo; `widePosition` frames the Riders page's 16:9 carousel card.
const visuals: Record<string, { src: string; alt: string; caption: string; position?: string; widePosition?: string }> = {
  'getting-started': {
    src: '/assets/Riders/DSC02472.JPG',
    alt: 'A helmeted rider using a phone beside a row of parked SCOOTY scooters',
    caption: 'Your first ride starts with a scan.', position: '62% 55%', widePosition: '55% 50%',
  },
  'how-to-ride': {
    src: '/assets/Riders/2024MarkhamOVINScootyDemo-046.jpg',
    alt: 'Two helmeted riders on a SCOOTY e-scooter and e-bike',
    caption: 'Helmet on. Both hands on. Ready to ride.', position: '55% 50%', widePosition: '55% 55%',
  },
  'where-to-ride': {
    src: '/assets/Riders/Carousel/riders-carousel-parking.png',
    alt: 'SCOOTY scooters at a Burlington location with a designated parking information sign',
    caption: 'Check the SCOOTY app for current riding and parking zones.',
  },
  parking: {
    src: '/assets/Riders/2024MarkhamOVINScootyDemo-002.jpg',
    alt: 'A neat row of SCOOTY e-scooters parked upright with helmets on the handlebars',
    caption: 'Park upright. Leave the way clear.', position: '50% 40%',
  },
  safety: {
    src: '/assets/Riders/2024MarkhamOVINScootyDemo-058.jpg',
    alt: 'A rider wearing a helmet on a SCOOTY e-scooter',
    caption: 'A safer ride starts before you roll.', position: '50% 15%', widePosition: '50% 20%',
  },
  vehicles: {
    src: '/assets/Riders/Carousel/riders-carousel-vehicles.png',
    alt: 'A row of black and yellow SCOOTY electric bicycles with front baskets',
    caption: 'Two ways to make your everyday electric.',
  },
};

/**
 * The topic's photo filling whatever frame it is put in, for the guide pages. With `caption` its line
 * sits on a dark pill along the bottom, legible over any photo; without, the photo is decoration.
 */
export function RiderCategoryPhoto({ topic, caption = false, sizes = '(min-width: 1024px) 560px, 100vw' }: { topic: string; caption?: boolean; sizes?: string }) {
  const visual = visuals[topic];
  if (!visual) return null;
  const photo = (
    <SiteImage src={visual.src} alt={caption ? visual.alt : ''} className="h-full w-full object-cover" style={{ objectPosition: visual.position ?? 'center' }} sizes={sizes} loading={caption ? 'eager' : 'lazy'} />
  );
  if (!caption) return photo;
  return (
    <figure className="relative h-full w-full">
      {photo}
      <figcaption className="absolute inset-x-3 bottom-3 flex items-center gap-2.5 rounded-full bg-[#0d0f0c]/80 px-4 py-2.5 text-[13px] font-semibold leading-snug text-white backdrop-blur-md">
        <span aria-hidden className="h-2 w-2 flex-none rounded-full bg-[#FEC001]" />
        {visual.caption}
      </figcaption>
    </figure>
  );
}

const SCOOTERS = { src: '/assets/Cities/Burlington/burlington-scooters.png', alt: 'SCOOTY electric scooters with wide decks and handlebar displays', position: '50% 68%' };

/** The topic's photo filling a Riders page carousel card; vehicles pairs the e-bikes with the e-scooters. */
export function RiderCategorySlide({ topic }: { topic: string }) {
  const visual = visuals[topic];
  if (!visual) return null;
  const tone = 'w-full h-full object-cover';
  return (
    <div className={`w-full h-full ${topic === 'vehicles' ? 'grid grid-cols-2 gap-1' : ''}`}>
      <SiteImage src={visual.src} alt={visual.alt} draggable={false} className={tone} style={{ objectPosition: visual.widePosition ?? visual.position ?? 'center' }} sizes="(min-width: 768px) 62vw, 100vw" />
      {topic === 'vehicles' && (
        <SiteImage src={SCOOTERS.src} alt={SCOOTERS.alt} draggable={false} className={tone} style={{ objectPosition: SCOOTERS.position }} sizes="(min-width: 768px) 31vw, 50vw" />
      )}
    </div>
  );
}
