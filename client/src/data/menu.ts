export type DishCategory = 'Starters' | 'Main Course' | 'Desserts';
export type MenuFilter = 'All' | DishCategory;

export interface Dish {
  id: string;
  name: string;
  description: string;
  price: number;
  category: DishCategory;
  image: string;
  alt: string;
  note?: string;
  vegetarian: boolean;
}

export const MENU_FILTERS: MenuFilter[] = ['All', 'Starters', 'Main Course', 'Desserts'];

export const DISHES: Dish[] = [
  {
    id: 'smoked-burrata',
    name: 'Smoked Burrata',
    description:
      'Hand-stretched burrata, cold-smoked over applewood, heirloom tomatoes, basil oil and aged balsamic pearls.',
    price: 1150,
    category: 'Starters',
    image: '/images/dish-burrata.webp',
    alt: 'Creamy burrata with heirloom tomatoes, fresh basil and cracked pepper in a white bowl on a warm wooden table',
    note: "Chef's signature",
    vegetarian: true,
  },
  {
    id: 'ember-grilled-paneer',
    name: 'Ember-Grilled Paneer',
    description:
      'House-set paneer marinated in smoked chilli and ajwain, charred over the tandoor, with mint-coriander chutney.',
    price: 895,
    category: 'Starters',
    image: '/images/dish-paneer.webp',
    alt: 'Charred paneer, onion and pepper skewers in a cast-iron skillet with mint and chilli chutneys',
    note: 'House favourite',
    vegetarian: true,
  },
  {
    id: 'wild-mushroom-risotto',
    name: 'Wild Mushroom Risotto',
    description:
      'Carnaroli rice folded with porcini and shiitake, 24-month Parmigiano, truffle butter and fresh thyme.',
    price: 1350,
    category: 'Main Course',
    image: '/images/dish-risotto.webp',
    alt: 'Creamy wild mushroom risotto finished with herbs and parmesan on a white plate',
    vegetarian: true,
  },
  {
    id: 'wood-fired-truffle-pizza',
    name: 'Wood-Fired Truffle Pizza',
    description:
      '48-hour sourdough blistered in the wood oven, black truffle cream, fior di latte, wild rocket and toasted hazelnut.',
    price: 1495,
    category: 'Main Course',
    image: '/images/dish-pizza.webp',
    alt: 'Wood-fired truffle pizza with a blistered crust, melted cheese and dark toppings, sliced on a wooden board',
    note: 'From the wood oven',
    vegetarian: true,
  },
  {
    id: 'charcoal-grilled-vegetables',
    name: 'Charcoal-Grilled Vegetables',
    description:
      'Seasonal vegetables charred over binchotan with burnt lemon, smoked yoghurt and a sharp herb chimichurri.',
    price: 1050,
    category: 'Main Course',
    image: '/images/dish-veg.webp',
    alt: 'Charcoal-grilled seasonal vegetables with charred tomato, herb oil and microgreens on a white plate',
    vegetarian: true,
  },
  {
    id: 'dark-chocolate-fondant',
    name: 'Dark Chocolate Fondant',
    description:
      '72% single-origin chocolate with a molten heart, sea-salt caramel and Madagascar vanilla bean ice cream.',
    price: 795,
    category: 'Desserts',
    image: '/images/dish-fondant.webp',
    alt: 'Dark chocolate fondant with a molten centre flowing onto a pale ceramic plate',
    note: "Chef's signature",
    vegetarian: true,
  },
];

export const TASTING_MENU = {
  name: 'The Fire Tasting',
  description:
    'Seven courses drawn from the hearth, changing with the market each morning. Vegetarian and pescatarian journeys available.',
  price: 4800,
  pairing: 3200,
  courses: 7,
} as const;
