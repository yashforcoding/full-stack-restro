export interface GalleryItem {
  id: string;
  title: string;
  category: string;
  caption: string;
  image: string;
  alt: string;
  aspectClass: string;
}

export const GALLERY_ITEMS: GalleryItem[] = [
  {
    id: 'theatre-of-fire',
    title: 'Theatre of fire',
    category: 'The kitchen',
    caption: 'A flash of flame as the evening service begins.',
    image: '/images/gallery-fire.webp',
    alt: 'A chef in whites tossing a flaming pan in the warm light of the Ember & Spice kitchen',
    aspectClass: 'aspect-[4/3]',
  },
  {
    id: 'amber-room',
    title: 'The amber room',
    category: 'Interiors',
    caption: 'Low light, copper pendants and a bar built for lingering.',
    image: '/images/gallery-bar.webp',
    alt: 'The amber-lit bar at Ember & Spice, with hanging glassware, backlit bottles and warm pendant lamps',
    aspectClass: 'aspect-[4/5]',
  },
  {
    id: 'spice-library',
    title: 'The spice library',
    category: 'Ingredients',
    caption: 'Whole spices, toasted in small batches each morning.',
    image: '/images/gallery-spices.webp',
    alt: 'Whole spices, dried chillies, herbs and sea salt arranged in spoons on a pale stone surface',
    aspectClass: 'aspect-[3/4]',
  },
  {
    id: 'evening-in-amber',
    title: 'An evening in amber',
    category: 'Atmosphere',
    caption: 'Candlelight, a shared plate and nowhere else to be.',
    image: '/images/gallery-atmosphere.webp',
    alt: 'A guest savouring a dish in the candlelit glow of the dining room',
    aspectClass: 'aspect-[4/3]',
  },
  {
    id: 'from-the-pass',
    title: 'From the pass',
    category: 'Cuisine',
    caption: 'Prawns, coconut rice and a slow-roasted curry, finished with terrace herbs.',
    image: '/images/gallery-plate.webp',
    alt: 'A rustic bowl of prawn curry finished with coconut rice, herbs and green chillies',
    aspectClass: 'aspect-[4/3]',
  },
  {
    id: 'ninety-seconds',
    title: 'Ninety seconds in the oven',
    category: 'From the wood oven',
    caption: 'Sourdough blistered at 480°C over seasoned mango wood.',
    image: '/images/gallery-pizza.webp',
    alt: 'Wood-fired pizza topped with herbs, onions and a swirl of cream on a dark wooden board',
    aspectClass: 'aspect-square',
  },
  {
    id: 'dining-room',
    title: 'The dining room',
    category: 'Interiors',
    caption: 'Twenty-eight seats wrapped around one open hearth.',
    image: '/images/gallery-dining.webp',
    alt: 'The moody dining room of Ember & Spice with timber tables, black chairs and warm lighting',
    aspectClass: 'aspect-[4/3]',
  },
  {
    id: 'forest-floor',
    title: 'Forest floor',
    category: 'Ingredients',
    caption: 'Wild mushrooms, foraged and delivered before first light.',
    image: '/images/gallery-mushrooms.webp',
    alt: 'Fresh wild mushrooms scattered across a pale stone surface with cracked pepper',
    aspectClass: 'aspect-[4/5]',
  },
  {
    id: 'last-indulgence',
    title: 'The last indulgence',
    category: 'Patisserie',
    caption: 'Warm brownie, vanilla bean ice cream, salted chocolate.',
    image: '/images/gallery-dessert.webp',
    alt: 'Chocolate brownie topped with vanilla ice cream and warm chocolate sauce',
    aspectClass: 'aspect-[4/5]',
  },
];
