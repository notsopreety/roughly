/** Weather that can fall over the pages, and what is heard with it (files in src/assets/weather). */
export const weathers = {
  sun: { name: 'Sunny', near: 'birds' }, cloud: { name: 'Cloudy', near: 'wind' }, rain: { name: 'Rain', near: 'rain' }, storm: { name: 'Storm', near: 'storm' }, snow: { name: 'Snow', near: 'wind' },
  wind: { name: 'Autumn', near: 'wind' }, fog: { name: 'Fog', near: 'wind' }, moon: { name: 'Fireflies', near: 'crickets' }, petals: { name: 'Blossom', near: 'birds' },
} as const;
export type Weather = keyof typeof weathers;
export const isWeather = (w: unknown): w is Weather => typeof w === 'string' && Object.hasOwn(weathers, w);
