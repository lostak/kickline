// Hand-picked parks around the world. Coordinates point at the park; the game snaps to the
// OpenStreetMap footprint nearest that point when it loads.
export const FEATURED = [
  { id: 'denver', name: 'Denver Skatepark', city: 'Denver, USA', lat: 39.7593, lon: -105.0028 },
  { id: 'venice', name: 'Venice Beach Skatepark', city: 'Los Angeles, USA', lat: 33.9853, lon: -118.4729 },
  { id: 'burnside', name: 'Burnside', city: 'Portland, USA', lat: 45.5231, lon: -122.6644 },
  { id: 'fdr', name: 'FDR Skatepark', city: 'Philadelphia, USA', lat: 39.9029, lon: -75.1829 },
  { id: 'kona', name: 'Kona Skatepark', city: 'Jacksonville, USA', lat: 30.3196, lon: -81.5569 },
  { id: 'stoner', name: 'Stoner Skate Plaza', city: 'Los Angeles, USA', lat: 34.0383, lon: -118.4493 },
  { id: 'southbank', name: 'Southbank Undercroft', city: 'London, UK', lat: 51.5066, lon: -0.1166 },
  { id: 'macba', name: 'MACBA', city: 'Barcelona, Spain', lat: 41.3831, lon: 2.1667 },
  { id: 'prado', name: 'Bowl du Prado', city: 'Marseille, France', lat: 43.2604, lon: 5.3745 },
  { id: 'malmo', name: 'Stapelbäddsparken', city: 'Malmö, Sweden', lat: 55.6141, lon: 12.9784 },
  { id: 'bondi', name: 'Bondi Skatepark', city: 'Sydney, Australia', lat: -33.8912, lon: 151.2768 },
  { id: 'miyashita', name: 'Miyashita Park', city: 'Tokyo, Japan', lat: 35.6621, lon: 139.7019 },
];

export const featured = (id) => FEATURED.find((f) => f.id === id);
