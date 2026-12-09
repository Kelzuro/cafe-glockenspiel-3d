export type CafeZoneId = 'all' | 'wintergarten' | 'hauptraum' | 'salon' | 'bar';
export type TimeSlotId = 'morning' | 'noon' | 'evening';

export interface CafeZoneInfo {
  id: Exclude<CafeZoneId, 'all'>;
  name: string;
  germanName: string;
  tagline: string;
  accentColor: string;
  description: string;
  atmosphericDetail: string;
  image: string;
  cameraFocus: { yaw: number; pitch: number; dist: number; target: [number, number, number] };
}

export interface TableItem {
  id: string;
  code: string;
  name: string;
  zone: Exclude<CafeZoneId, 'all'>;
  seats: number;
  shape: 'round' | 'rect' | 'booth' | 'stool';
  position: [number, number]; // [x, z] in 3D cafe coordinates
  rotationY?: number;
  povPosition: [number, number, number]; // eye height 1.15 at a chair facing the view
  povLookAt: [number, number, number];
  highlight: string;
  reservedSlots: TimeSlotId[];
}

export interface TimeSlot {
  id: TimeSlotId;
  time: string;
  label: string;
  shortLabel: string;
  subtitle: string;
}

export interface MenuItem {
  id: string;
  category: 'brunch' | 'bistro' | 'patisserie' | 'drinks';
  name: string;
  germanNote?: string;
  priceEur: number;
  tag?: string;
  description: string;
}

export interface WelcomeAddOn {
  id: string;
  name: string;
  priceEur: number;
  detail: string;
}

export const TIME_SLOTS: TimeSlot[] = [
  {
    id: 'morning',
    time: '09:30',
    label: 'Morning Brunch',
    shortLabel: '09:30',
    subtitle: 'Golden sun over Marienplatz · Extended breakfast until 15:30',
  },
  {
    id: 'noon',
    time: '12:00',
    label: 'Glockenspiel Show',
    shortLabel: '12:00',
    subtitle: 'Front-row chimes of the Neues Rathaus clock tower',
  },
  {
    id: 'evening',
    time: '20:30',
    label: 'Evening & Cocktails',
    shortLabel: '20:30',
    subtitle: 'Candlelit Red Salon, wines & Munich night skyline',
  },
];

export const CAFE_ZONES: CafeZoneInfo[] = [
  {
    id: 'wintergarten',
    name: 'Winter Garden',
    germanName: 'Wintergarten & Panorama',
    tagline: 'Direct Neues Rathaus View',
    accentColor: '#9AB29D',
    description:
      'Floor-to-ceiling glass conservatory bathed in daylight with direct unobstructed sightlines to the 11:00, 12:00 & 17:00 Glockenspiel chimes.',
    atmosphericDetail:
      'Anchored by sunlit Jura stone pavers, potted Mediterranean olive trees, and sloped steel conservatory glazing overlooking Marienplatz.',
    image: './images/wintergarten.webp',
    cameraFocus: { yaw: 0.14, pitch: 0.56, dist: 9.8, target: [-1.1, 0.5, -3.1] },
  },
  {
    id: 'hauptraum',
    name: 'Main Dining Hall',
    germanName: 'Hauptraum',
    tagline: 'Herringbone Oak & Jura Marble',
    accentColor: '#C97848',
    description:
      'Airy central hall with warm herringbone oak parquet, Jura limestone tables, and opal brass pendants — ideal for leisurely Munich brunch spreads.',
    atmosphericDetail:
      'Framed by walnut wainscoting, curated botanical oil canvases, and the 3-tier patisserie vitrine glistening beside table M3.',
    image: './images/patisserie-brunch.webp',
    cameraFocus: { yaw: -0.22, pitch: 0.68, dist: 10.2, target: [-1.7, 0.45, 0.85] },
  },
  {
    id: 'salon',
    name: 'Red Salon',
    germanName: 'Roter Salon',
    tagline: 'Velvet Booths & Sconces',
    accentColor: '#B83A47',
    description:
      'Intimate walnut-paneled alcove upholstered in ruby diamond-tufted velvet banquettes with warm linen wall sconces for unhurried dinners.',
    atmosphericDetail:
      'Dressed in deep damask wallpaper, woven wool carpet, flickering brass candlesticks, and quiet corner acoustics.',
    image: './images/roter-salon.webp',
    cameraFocus: { yaw: -0.76, pitch: 0.58, dist: 9.4, target: [3.1, 0.55, 2.0] },
  },
  {
    id: 'bar',
    name: 'Espresso & Aperitivo Bar',
    germanName: 'Die Bar',
    tagline: 'Specialty Coffee & 70+ Wines',
    accentColor: '#D49A5A',
    description:
      'Fluted walnut and bullnose-marble counter serving La Marzocco espresso by morning and Negronis, Hugo Spritz, and German Rieslings by night.',
    atmosphericDetail:
      'Backlit walnut shelving showcasing sixty vintage wine & spirit bottles against a full-height tinted mirror backdrop.',
    image: './images/roter-salon.webp',
    cameraFocus: { yaw: -0.88, pitch: 0.52, dist: 8.8, target: [3.3, 0.75, -1.75] },
  },
];

// Coordinates carefully checked against geometry so povPosition sits cleanly at a chair facing the sightline!
export const TABLES: TableItem[] = [
  // WINTERGARTEN (North panoramic glass wall at z = -4.45, overlooking Rathaus at z = -26.5)
  {
    id: 'w1',
    code: 'W1',
    name: 'Marienplatz Corner Duo',
    zone: 'wintergarten',
    seats: 2,
    shape: 'round',
    position: [-4.2, -3.25],
    povPosition: [-4.2, 1.15, -2.38],
    povLookAt: [-1.1, 4.8, -26.5],
    highlight: 'Unobstructed panoramic corner view of Neues Rathaus & Glockenspiel tower',
    reservedSlots: ['noon'],
  },
  {
    id: 'w2',
    code: 'W2',
    name: 'Clock Tower Center Window',
    zone: 'wintergarten',
    seats: 4,
    shape: 'round',
    position: [-1.6, -3.25],
    povPosition: [-1.6, 1.15, -2.2],
    povLookAt: [-1.05, 5.2, -26.5],
    highlight: 'Direct front-row glass window table centered on the Rathaus chimes',
    reservedSlots: [],
  },
  {
    id: 'w3',
    code: 'W3',
    name: 'Conservatory Olive Table',
    zone: 'wintergarten',
    seats: 2,
    shape: 'round',
    position: [0.9, -3.25],
    povPosition: [0.9, 1.15, -2.38],
    povLookAt: [-0.95, 5.0, -26.5],
    highlight: 'Sunlit window table framed by potted Mediterranean olive trees',
    reservedSlots: ['morning'],
  },

  // HAUPTRAUM (Central herringbone oak & marble hall)
  {
    id: 'm1',
    code: 'M1',
    name: 'Grand Brunch Table',
    zone: 'hauptraum',
    seats: 6,
    shape: 'rect',
    position: [-3.7, 0.3],
    povPosition: [-3.7, 1.15, 1.12],
    povLookAt: [-1.2, 4.2, -26.5],
    highlight: 'Generous Jura marble table built for shared Bavarian breakfast platters',
    reservedSlots: [],
  },
  {
    id: 'm2',
    code: 'M2',
    name: 'Central Pendant Table',
    zone: 'hauptraum',
    seats: 4,
    shape: 'rect',
    position: [-0.6, 0.3],
    povPosition: [-0.6, 1.15, 1.12],
    povLookAt: [-1.0, 4.4, -26.5],
    highlight: 'Balanced acoustics under warm blown-glass brass ceiling globes',
    reservedSlots: ['evening'],
  },
  {
    id: 'm3',
    code: 'M3',
    name: 'Patisserie Gallery Four',
    zone: 'hauptraum',
    seats: 4,
    shape: 'round',
    position: [-2.4, 3.0],
    povPosition: [-3.4, 1.15, 3.3],
    povLookAt: [-4.5, 1.15, 2.8],
    highlight: 'Cozy interior spot right beside the 3-tier patisserie vitrine and gallery wall',
    reservedSlots: [],
  },

  // ROTER SALON (Southeast intimate burgundy velvet booths; rotationY = -Math.PI/2 => back bench faces +x wall, guests sit at +x/-x facing left toward the hall)
  {
    id: 'r1',
    code: 'R1',
    name: 'Velvet Alcove Booth',
    zone: 'salon',
    seats: 4,
    shape: 'booth',
    position: [2.9, 1.15],
    rotationY: -Math.PI / 2,
    povPosition: [3.62, 1.15, 1.15],
    povLookAt: [-1.6, 1.35, -3.2],
    highlight: 'Plush ruby velvet banquette beneath warm dimmable brass sconces',
    reservedSlots: ['evening'],
  },
  {
    id: 'r2',
    code: 'R2',
    name: 'Walnut Corner Salon',
    zone: 'salon',
    seats: 6,
    shape: 'booth',
    position: [2.9, 3.15],
    rotationY: -Math.PI / 2,
    povPosition: [3.62, 1.15, 3.15],
    povLookAt: [-1.6, 1.35, 0.2],
    highlight: 'Semi-private walnut booth ideal for celebrations & evening wine pairings',
    reservedSlots: [],
  },
  {
    id: 'r3',
    code: 'R3',
    name: 'Candlelight Duo',
    zone: 'salon',
    seats: 2,
    shape: 'round',
    position: [0.3, 3.1],
    povPosition: [-0.52, 1.15, 3.1],
    povLookAt: [3.6, 1.3, 2.1],
    highlight: 'Intimate two-top nestled at the warm threshold to the Red Salon',
    reservedSlots: ['noon'],
  },

  // DIE BAR (Northeast marble & walnut espresso/cocktail bar, counter at x = 3.55, back bar mirror at x = 5.1)
  {
    id: 'b1',
    code: 'B1',
    name: 'Espresso Counter North',
    zone: 'bar',
    seats: 2,
    shape: 'stool',
    position: [2.6, -2.95],
    povPosition: [2.42, 1.15, -2.95],
    povLookAt: [4.9, 1.35, -2.4],
    highlight: 'Watch the barista pull La Marzocco shots & craft evening aperitivi',
    reservedSlots: [],
  },
  {
    id: 'b2',
    code: 'B2',
    name: 'Aperitivo Counter Center',
    zone: 'bar',
    seats: 2,
    shape: 'stool',
    position: [2.6, -1.65],
    povPosition: [2.42, 1.15, -1.65],
    povLookAt: [5.0, 1.45, -1.65],
    highlight: 'Prime seats facing the illuminated wine & spirits gallery and hanging stems',
    reservedSlots: ['evening'],
  },
  {
    id: 'b3',
    code: 'B3',
    name: 'High Marble Bar Duo',
    zone: 'bar',
    seats: 2,
    shape: 'stool',
    position: [2.6, -0.35],
    povPosition: [2.42, 1.15, -0.35],
    povLookAt: [5.0, 1.42, -1.0],
    highlight: 'Lively bar perch perfect for a quick Munich espresso or Hugo Spritz',
    reservedSlots: [],
  },
];

export const MENU_ITEMS: MenuItem[] = [
  {
    id: 'glockenspiel-brunch',
    category: 'brunch',
    name: 'Glockenspiel Breakfast for Two',
    germanNote: 'Frühstück „Flirt zu Zweit“',
    priceEur: 38.5,
    tag: 'SIGNATURE',
    description:
      'Smoked salmon, alpine cheeses, Parma ham, organic soft-boiled eggs, house berry jam, warm pretzels & two chilled glasses of Prosecco.',
  },
  {
    id: 'bavarian-classic',
    category: 'brunch',
    name: 'Münchner Weißwurst Breakfast',
    germanNote: 'Klassisch Bayerisch',
    priceEur: 15.9,
    description:
      'Two traditional Munich veal sausages from a local butcher served in porcelain tureen with sweet Händlmaier mustard & warm oven pretzel.',
  },
  {
    id: 'avocado-poached',
    category: 'brunch',
    name: 'Sourdough Avocado & Poached Eggs',
    germanNote: 'Sauerteig & Bio-Ei',
    priceEur: 16.4,
    tag: 'VEGETARIAN',
    description:
      'Toasted country sourdough, smashed avocado with chili-lime oil, two organic poached eggs, micro-herbs, and roasted pumpkin seeds.',
  },
  {
    id: 'burrata',
    category: 'bistro',
    name: 'Pugliese Burrata & Heirloom Tomato',
    germanNote: 'Burrata mit Tomaten-Salsa',
    priceEur: 15.8,
    description:
      'Creamy artisan burrata over vine-ripened tomato salsa, wild rocket, toasted pine nuts, and aged Modena balsamic glaze.',
  },
  {
    id: 'goat-cheese-salad',
    category: 'bistro',
    name: 'Caramelized Goat Cheese Salad',
    germanNote: 'Ziegenkäse & Honig-Walnüsse',
    priceEur: 16.5,
    tag: 'FAVORITE',
    description:
      'Warm gratinated chèvre glazed with alpine blossom honey, roasted walnuts, pear slices, and crisp seasonal greens.',
  },
  {
    id: 'thai-curry',
    category: 'bistro',
    name: 'Red Coconut Curry & Jasmine Rice',
    germanNote: 'Rotes Thai-Curry',
    priceEur: 18.2,
    tag: 'VEGAN OPTION',
    description:
      'Aromatic house-simmered red curry with crisp market vegetables, lemongrass, fresh coriander, and optional free-range chicken or tofu.',
  },
  {
    id: 'apfelstrudel',
    category: 'patisserie',
    name: 'Warm Bavarian Apple Strudel',
    germanNote: 'Hausgemachter Apfelstrudel',
    priceEur: 8.9,
    tag: 'HOUSE BAKED',
    description:
      'Paper-thin hand-pulled pastry filled with cinnamon-spiced Boskoop apples & raisins, served warm with Bourbon vanilla sauce.',
  },
  {
    id: 'creme-brulee',
    category: 'patisserie',
    name: 'Bourbon Vanilla Crème Brûlée',
    germanNote: 'Karamellisierte Vanillecreme',
    priceEur: 9.4,
    description:
      'Silky Madagascar vanilla custard under a freshly torched amber sugar crust with seasonal berries.',
  },
  {
    id: 'patisserie-torte',
    category: 'patisserie',
    name: 'Daily Confiserie Cake Slice',
    germanNote: 'Torte aus der eigenen Backstube',
    priceEur: 6.8,
    description:
      'Rotating creations from our in-house pastry kitchen — pistachio raspberry tart, dark chocolate Sachertorte, or baked cheesecake.',
  },
  {
    id: 'melange',
    category: 'drinks',
    name: 'Munich Specialty Flat White / Melange',
    germanNote: 'Hausröstung Espresso',
    priceEur: 4.9,
    tag: 'ROASTERY',
    description:
      'Double ristretto pulled on La Marzocco with velvety organic Bavarian milk or barista oat milk.',
  },
  {
    id: 'hugo-spritz',
    category: 'drinks',
    name: 'Marienplatz Elderflower Hugo Spritz',
    germanNote: 'Holunderblüte · Prosecco · Minze',
    priceEur: 9.8,
    tag: 'APERITIVO',
    description:
      'Veneto Prosecco DOC, alpine elderflower cordial, fresh garden mint, lime wheel, and chilled soda over crystal ice.',
  },
  {
    id: 'riesling',
    category: 'drinks',
    name: 'Mosel Dry Riesling Reserve (0.2l)',
    germanNote: 'Aus unserer 70-Weine-Karte',
    priceEur: 10.5,
    description:
      'Crisp mineral slate-grown Riesling with white peach and citrus zest — curated from our 70-bottle cellar.',
  },
];

export const WELCOME_ADDONS: WelcomeAddOn[] = [
  { id: 'none', name: 'Table Reservation Only', priceEur: 0, detail: 'Order freely upon arrival' },
  {
    id: 'prosecco',
    name: 'Chilled Prosecco Welcome (2 Glasses)',
    priceEur: 16,
    detail: 'Waiting on ice at your table for the chimes',
  },
  {
    id: 'strudel-coffee',
    name: 'Warm Apple Strudel & 2 Cappuccinos',
    priceEur: 18,
    detail: 'Fresh from our 5th-floor pastry oven',
  },
];

export const MARQUEE_TAGLINES = [
  'MARIENPLATZ 28 · 5. OBERGESCHOSS',
  'WINTERGARTEN PANORAMA OVERLOOKING NEUES RATHAUS',
  'GLOCKENSPIEL CHIMES AT 11:00 · 12:00 · 17:00',
  'ROTER SALON CANDLELIT VELVET BOOTHS',
  'IN-HOUSE CONFISERIE & APFELSTRUDEL BAKED DAILY',
  '70+ CURATED EUROPEAN WINES & HUGO SPRITZ',
];

export const CAFE_INFO = {
  name: 'Café Glockenspiel',
  address: 'Marienplatz 28, 5. OG · 80331 München',
  entranceHint: 'Entrance via Rosenstraße passage · Elevator directly to 5th floor',
  hours: [
    { days: 'Mon – Sat', time: '09:00 – 23:00' },
    { days: 'Sun & Holidays', time: '10:00 – 18:30' },
  ],
  chimeTimes: ['11:00', '12:00', '17:00'],
  disclaimer:
    'Independent concept design by Kelzuro Studio · portfolio project, not affiliated with Café Glockenspiel München.',
};
