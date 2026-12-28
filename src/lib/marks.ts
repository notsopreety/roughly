/** Weather marks. Each has a <symbol> in Drawings.astro. */
export const skies = ['sun', 'cloud', 'rain', 'snow', 'wind', 'fog', 'moon', 'storm'] as const;
export type Sky = (typeof skies)[number];
export const skyNames: Record<Sky, string> = { sun: 'Sunny', cloud: 'Cloudy', rain: 'Rain', snow: 'Snow', wind: 'Windy', fog: 'Fog', moon: 'Clear night', storm: 'Storm' };

/** Stickers. The s- ones and the a- ones, which move, are in Drawings.astro. The rest are in public/doodles.svg. */
export const stickerNames = {
  'a-coffee': 'Steaming coffee', 'a-momo': 'Hot momo', 'a-candle': 'Candle', 'a-cat': 'Cat, tail going', 'a-bowl': 'Fish in a bowl', 'a-plant': 'Swaying plant', 'a-moon': 'Sleeping moon', 'a-lantern': 'Swinging lantern', 'a-radio': 'Radio',
  'a-heart': 'Beating heart', 'a-cloud': 'Rain cloud', 'a-globe': 'Snow globe', 'a-moth': 'Fluttering butterfly', 'a-kite': 'Kite', 'a-plane': 'Paper plane', 'a-balloon': 'Hot-air balloon', 'a-flags': 'Prayer flags', 'a-pinwheel': 'Pinwheel',
  's-heart': 'Heart', 's-star': 'Star', 's-flower': 'Flower', 's-mushroom': 'Mushroom', 's-cat': 'Cat', 's-cup': 'Cup', 's-fish': 'Fish', 's-cherry': 'Cherries',
  butterfly: 'Butterfly', bird: 'Bird', rabbit: 'Rabbit', umbrella: 'Umbrella', cupcake: 'Cupcake', camera: 'Camera', 'love-letter': 'Love letter', balloons: 'Balloons', 'paw-print': 'Paw print', 'shooting-star': 'Shooting star',
} as const;
export type StickerId = keyof typeof stickerNames;
export const stickerIds = Object.keys(stickerNames) as [StickerId, ...StickerId[]];
export const stickerHref = (id: string) => (/^[as]-/.test(id) ? `#${id}` : `/doodles.svg#${id}`);

/** Pressed plants. Each is a painting in src/assets/art. */
export const plantNames = {
  poppy: 'Red poppy', tickseed: 'Tickseed', gentian: 'Gentian', 'wild-rose': 'Wild rose', 'california-poppy': 'California poppy',
  'baby-blue-eyes': 'Baby blue eyes', columbine: 'Columbine', fern: 'Fern', mushroom: 'Mushroom',
} as const;
export type Plant = keyof typeof plantNames;
export const plants = Object.keys(plantNames) as [Plant, ...Plant[]];

export const inks = ['rose', 'sky', 'sage', 'ochre', 'plum'] as const;
export type Ink = (typeof inks)[number];
