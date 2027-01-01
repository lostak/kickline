// Hand-picked parks around the world. Coordinates point at (or near) the park; the globe snaps
// each one to the nearest park in the worldwide OpenStreetMap index when that has loaded, and the
// game snaps again to the real footprint when it loads the place.
const R = {
  na: 'North America', eu: 'Europe', ap: 'Asia & Oceania', la: 'Latin America', af: 'Africa & Middle East',
};
export const REGIONS = Object.values(R);

const P = (id, name, city, lat, lon, region) => ({ id, name, city, lat, lon, region: R[region] });

export const FEATURED = [
  P('denver', 'Denver Skatepark', 'Denver, USA', 39.7593, -105.0028, 'na'),
  P('venice', 'Venice Beach Skatepark', 'Los Angeles, USA', 33.9853, -118.4729, 'na'),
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
  P('taz', 'TAZ Skatepark', 'Montreal, Canada', 45.5605, -73.6190, 'na'),

  P('livi', 'Livi Skate Park', 'Livingston, Scotland', 55.88726, -3.51134, 'eu'),
  P('suvilahti', 'Suvilahti DIY', 'Helsinki, Finland', 60.18576, 24.97389, 'eu'),
  P('southbank', 'Southbank Undercroft', 'London, UK', 51.5066, -0.1166, 'eu'),
  P('deanlane', 'Dean Lane Skatepark', 'Bristol, UK', 51.4445, -2.5990, 'eu'),
  P('macba', 'MACBA', 'Barcelona, Spain', 41.3831, 2.1667, 'eu'),
  P('madridrio', 'Madrid Río Skatepark', 'Madrid, Spain', 40.4010, -3.7180, 'eu'),
  P('lisbon', 'Parque das Nações Skatepark', 'Lisbon, Portugal', 38.7639, -9.0950, 'eu'),
  P('prado', 'Bowl du Prado', 'Marseille, France', 43.25385, 5.37537, 'eu'),
  P('bordeaux', 'Skatepark des Chartrons', 'Bordeaux, France', 44.8600, -0.5590, 'eu'),
  P('bercy', 'Skatepark de Bercy', 'Paris, France', 48.8355, 2.3800, 'eu'),
  P('westblaak', 'Westblaak Skatepark', 'Rotterdam, Netherlands', 51.9170, 4.4740, 'eu'),
  P('ndsm', 'NDSM Skatepark', 'Amsterdam, Netherlands', 52.4010, 4.8930, 'eu'),
  P('faelled', 'Fælledparken Skatepark', 'Copenhagen, Denmark', 55.7005, 12.5711, 'eu'),
  P('malmo', 'Stapelbäddsparken', 'Malmö, Sweden', 55.6141, 12.9784, 'eu'),
  P('mellow', 'Mellowpark', 'Berlin, Germany', 52.4573, 13.5550, 'eu'),
  P('stvanice', 'Štvanice Skatepark', 'Prague, Czechia', 50.0950, 14.4370, 'eu'),
  P('oslo', 'Voldsløkka Skatepark', 'Oslo, Norway', 59.9310, 10.7560, 'eu'),

  P('bondi', 'Bondi Skatepark', 'Sydney, Australia', -33.8912, 151.2768, 'ap'),
  P('monster', 'Monster Skatepark', 'Sydney, Australia', -33.8470, 151.0640, 'ap'),
  P('riverslide', 'Riverslide Skatepark', 'Melbourne, Australia', -37.8195, 144.9740, 'ap'),
  P('vicpark', 'Victoria Park Skatepark', 'Auckland, New Zealand', -36.8480, 174.7550, 'ap'),
  P('miyashita', 'Miyashita Park', 'Tokyo, Japan', 35.6621, 139.7019, 'ap'),
  P('komazawa', 'Komazawa Park', 'Tokyo, Japan', 35.6250, 139.6620, 'ap'),
  P('canggu', 'Canggu Bowls', 'Bali, Indonesia', -8.6527, 115.1379, 'ap'),

  P('blackpearl', 'Black Pearl Skate Park', 'Grand Cayman, Cayman Islands', 19.28289, -81.34552, 'la'),
  P('roosevelt', 'Praça Roosevelt', 'São Paulo, Brazil', -23.5490, -46.6468, 'la'),
  P('madureira', 'Madureira Skatepark', 'Rio de Janeiro, Brazil', -22.8700, -43.3390, 'la'),

  P('xdubai', 'XDubai Skatepark', 'Dubai, UAE', 25.1590, 55.1950, 'af'),
  P('7hills', '7Hills Skatepark', 'Amman, Jordan', 31.95463, 35.92271, 'af'),
  P('millstreet', 'Mill Street Bridge Skatepark', 'Cape Town, South Africa', -33.9342, 18.4203, 'af'),
  P('taghazout', 'Taghazout Skatepark', 'Taghazout, Morocco', 30.5440, -9.7090, 'af'),
  P('addis', 'Addis Skatepark', 'Addis Ababa, Ethiopia', 9.0100, 38.7470, 'af'),
];

export const featured = (id) => FEATURED.find((f) => f.id === id);

// Snap featured parks to the nearest indexed OSM park within maxKm (keeps id/name, adopts the OSM id).
export function snapFeatured(list, parks, maxKm = 1.5) {
  for (const f of list) {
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
