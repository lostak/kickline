// Hand-picked parks around the world. Coordinates point at (or near) the park; the globe snaps
// each one to the nearest park in the worldwide OpenStreetMap index when that has loaded, and the
// game snaps again to the real footprint when it loads the place. Where several are mapped side by side, the last word says which one is
// meant: without it the nearest wins, and Marseille opened on a small pitch 200 m from its bowl.
const R = {
  na: 'North America', eu: 'Europe', ap: 'Asia & Oceania', la: 'Latin America', af: 'Africa & Middle East',
};
export const REGIONS = Object.values(R);

const P = (id, name, city, lat, lon, region, osm) => ({ id, name, city, lat, lon, region: R[region], ...(osm ? { osm } : {}) });

export const FEATURED = [
  P('denver', 'Denver Skatepark', 'Denver, USA', 39.7593, -105.0028, 'na'),
  P('venice', 'Venice Beach Skatepark', 'Los Angeles, USA', 33.9853, -118.4729, 'na'),
  P('cunningham', 'Lake Cunningham', 'San Jose, USA', 37.33617, -121.80326, 'na', 'way/563977277'),
  P('potrero', 'Potrero del Sol', 'San Francisco, USA', 37.75035, -122.40524, 'na', 'way/274870978'),
  P('encinitas', 'Encinitas Skate Plaza', 'Encinitas, USA', 33.03398, -117.28272, 'na', 'way/392680716'),
  P('etnies', 'Etnies Skatepark', 'Lake Forest, USA', 33.67078, -117.66026, 'na', 'way/333370629'),
  P('garvanza', 'Garvanza Skate Park', 'Los Angeles, USA', 34.11927, -118.18045, 'na', 'way/559545376'),
  P('derby', 'Derby Park', 'Santa Cruz, USA', 36.95392, -122.05216, 'na', 'way/34944664'),
  P('burnside', 'Burnside', 'Portland, USA', 45.5231, -122.6644, 'na'),
  P('fdr', 'FDR Skatepark', 'Philadelphia, USA', 39.89873, -75.18008, 'na'),
  P('kona', 'Kona Skatepark', 'Jacksonville, USA', 30.32358, -81.56481, 'na'),
  P('stoner', 'Stoner Skate Plaza', 'Los Angeles, USA', 34.03898, -118.45399, 'na'),
  P('coleman', 'Coleman Skatepark', 'New York, USA', 40.7107, -73.9917, 'na'),
  P('pier62', 'Pier 62 Skatepark', 'New York, USA', 40.7487, -74.0089, 'na'),
  P('soma', 'SoMa West Skatepark', 'San Francisco, USA', 37.7693, -122.4207, 'na'),
  P('grant', 'Grant Skate Park', 'Chicago, USA', 41.8667, -87.6200, 'na'),
  P('louisville', 'Louisville Extreme Park', 'Louisville, USA', 38.2588, -85.7395, 'na'),
  P('jamail', 'Lee & Joe Jamail Skatepark', 'Houston, USA', 29.7639, -95.3772, 'na'),
  P('lincoln', 'Lincoln City Skatepark', 'Lincoln City, USA', 44.9785, -124.0090, 'na'),
  P('hastings', 'Hastings Skatepark', 'Vancouver, Canada', 49.2810, -123.0420, 'na'),
  P('seylynn', 'Seylynn Bowl', 'North Vancouver, Canada', 49.31133, -123.03425, 'na'),
  P('ballard', 'Ballard Bowl', 'Seattle, USA', 47.67046, -122.38565, 'na'),
  P('marginal', 'Marginal Way Skatepark', 'Seattle, USA', 47.57584, -122.33941, 'na'),
  P('lauridsen', 'Lauridsen Skatepark', 'Des Moines, USA', 41.59363, -93.61916, 'na'),
  P('vanshb', 'Vans Off the Wall Skatepark', 'Huntington Beach, USA', 33.73579, -117.99841, 'na'),
  P('taz', 'TAZ Skatepark', 'Montreal, Canada', 45.56166, -73.63664, 'na', 'way/965918505'),

  P('livi', 'Livi Skate Park', 'Livingston, Scotland', 55.88726, -3.51134, 'eu'),
  P('suvilahti', 'Suvilahti DIY', 'Helsinki, Finland', 60.18576, 24.97389, 'eu'),
  P('southbank', 'Southbank Undercroft', 'London, UK', 51.5066, -0.1166, 'eu'),
  P('stockwell', 'Stockwell Skatepark', 'London, UK', 51.46614, -0.1163, 'eu', 'way/45010463'),
  P('saughton', 'Saughton Skatepark', 'Edinburgh, Scotland', 55.93567, -3.24826, 'eu', 'way/205475712'),
  P('rom', 'The Rom', 'London, UK', 51.55617, 0.18849, 'eu', 'way/684877389'),
  P('deanlane', 'Dean Lane Skatepark', 'Bristol, UK', 51.4445, -2.5990, 'eu'),
  P('macba', 'MACBA', 'Barcelona, Spain', 41.3831, 2.1667, 'eu'),
  P('madridrio', 'Madrid Río Skatepark', 'Madrid, Spain', 40.39547, -3.70352, 'eu', 'way/179397401'),
  P('marbella', 'Skatepark Mar Bella', 'Barcelona, Spain', 41.39808, 2.21036, 'eu', 'way/240502594'),
  P('lisbon', 'Parque das Nações Skatepark', 'Lisbon, Portugal', 38.78705, -9.09164, 'eu', 'way/174997053'),
  P('prado', 'Bowl du Prado', 'Marseille, France', 43.25188, 5.37463, 'eu', 'way/127298335'),
  P('bordeaux', 'Skatepark des Chartrons', 'Bordeaux, France', 44.85353, -0.56607, 'eu', 'way/193291541'),
  P('plainpalais', 'Plainpalais', 'Geneva, Switzerland', 46.19952, 6.14057, 'eu', 'way/465546415'),
  P('petrusse', 'Skatepark Pétrusse', 'Luxembourg', 49.60665, 6.13292, 'eu', 'relation/10013292'),
  P('bercy', 'Skatepark de Bercy', 'Paris, France', 48.8355, 2.3800, 'eu'),
  P('westblaak', 'Westblaak Skatepark', 'Rotterdam, Netherlands', 51.91684, 4.47632, 'eu', 'way/488066749'),
  P('ndsm', 'NDSM Skatepark', 'Amsterdam, Netherlands', 52.4010, 4.8930, 'eu'),
  P('faelled', 'Fælledparken Skatepark', 'Copenhagen, Denmark', 55.69945, 12.56302, 'eu', 'way/119587567'),
  P('malmo', 'Stapelbäddsparken', 'Malmö, Sweden', 55.6141, 12.9784, 'eu'),
  P('mellow', 'Mellowpark', 'Berlin, Germany', 52.45592, 13.56352, 'eu', 'way/24039173'),
  P('stvanice', 'Štvanice Skatepark', 'Prague, Czechia', 50.09743, 14.43669, 'eu', 'node/386620211'),
  P('oslo', 'Voldsløkka Skatepark', 'Oslo, Norway', 59.92930, 10.75684, 'eu', 'way/845591015'),

  P('bondi', 'Bondi Skatepark', 'Sydney, Australia', -33.8912, 151.2768, 'ap'),
  P('maroubra', 'Maroubra Skate Park', 'Sydney, Australia', -33.94888, 151.25571, 'ap', 'way/406334400'),
  P('eastcoast', 'East Coast Skatepark', 'Singapore', 1.30835, 103.93901, 'ap', 'way/116577103'),
  P('wanaka', 'Wanaka Skate Park', 'Wanaka, New Zealand', -44.69685, 169.13274, 'ap', 'way/386765607'),
  P('monster', 'Monster Skatepark', 'Sydney, Australia', -33.8470, 151.0640, 'ap'),
  P('riverslide', 'Riverslide Skatepark', 'Melbourne, Australia', -37.8195, 144.9740, 'ap'),
  P('vicpark', 'Victoria Park Skatepark', 'Auckland, New Zealand', -36.8480, 174.7550, 'ap'),
  P('miyashita', 'Miyashita Park', 'Tokyo, Japan', 35.6621, 139.7019, 'ap'),
  P('komazawa', 'Komazawa Park', 'Tokyo, Japan', 35.6250, 139.6620, 'ap'),
  P('canggu', 'Canggu Bowls', 'Bali, Indonesia', -8.6527, 115.1379, 'ap'),

  P('blackpearl', 'Black Pearl Skate Park', 'Grand Cayman, Cayman Islands', 19.28289, -81.34552, 'la'),
  P('roosevelt', 'Praça Roosevelt', 'São Paulo, Brazil', -23.5490, -46.6468, 'la'),
  P('reyes', 'Parque de los Reyes', 'Santiago, Chile', -33.42869, -70.66892, 'la', 'way/118792722'),
  P('madureira', 'Madureira Skatepark', 'Rio de Janeiro, Brazil', -22.8700, -43.3390, 'la'),

  P('xdubai', 'XDubai Skatepark', 'Dubai, UAE', 25.16435, 55.20890, 'af', 'node/4039658480'),
  P('maloof', 'Kimberley Skate Park', 'Kimberley, South Africa', -28.74142, 24.75089, 'af', 'way/418070054'),
  P('7hills', '7Hills Skatepark', 'Amman, Jordan', 31.95463, 35.92271, 'af'),
  P('millstreet', 'Mill Street Bridge Skatepark', 'Cape Town, South Africa', -33.9342, 18.4203, 'af'),
  P('taghazout', 'Taghazout Skatepark', 'Taghazout, Morocco', 30.5440, -9.7090, 'af'),
  P('addis', 'Addis Skatepark', 'Addis Ababa, Ethiopia', 8.98913, 38.72714, 'af', 'node/5787075764'),
];

export const featured = (id) => FEATURED.find((f) => f.id === id);

// Snap featured parks to the nearest indexed OSM park within maxKm (keeps id/name, adopts the OSM id).
export function snapFeatured(list, parks, maxKm = 1.5) {
  for (const f of list) {
    if (f.osm) { const p = parks.find((q) => q.id === f.osm); f.osmId = f.osm; if (p) { f.lat = p.lat; f.lon = p.lon; } continue; }
    let best = null, bd = maxKm;
    const k = Math.cos((f.lat * Math.PI) / 180);
    for (const p of parks) {
      const dLat = p.lat - f.lat;
      if (Math.abs(dLat) > 0.03) continue;
      const d = Math.hypot(dLat, (p.lon - f.lon) * k) * 111.2;
      if (d < bd) { bd = d; best = p; }
    }
    if (best) { f.lat = best.lat; f.lon = best.lon; f.osmId = best.id; }
  }
  return list;
}
/** The park of the list whose pin is nearest to the middle of a frame (a pin may be a good way off its park: Madureira's by 900 m), or null */
export function pinnedNear(frame, far = 1300) {
  let best = null, d0 = far; for (const f of FEATURED) { const q = frame.toLocal(f.lat, f.lon), d = Math.hypot(q.x, q.z); if (d < d0) { d0 = d; best = f; } } return best;
}
