// The real parks that are in the offline app (data/packs, made by scripts/packs.mjs): the ones laid out from their own photo (tracings.js), nearest to the real thing.
export const PARKS = ['venice', 'vanshb', 'louisville', 'kona', 'denver', 'bondi', 'malmo', 'jamail', 'pier62', 'ballard', 'vicpark', 'livi', 'stoner', 'hastings', 'suvilahti', 'bordeaux', 'taghazout', 'lincoln', 'riverslide', 'monster', '7hills', 'komazawa', 'prado', 'faelled', 'madridrio', 'lauridsen', 'rom', 'plainpalais', 'cunningham', 'petrusse'];
export const packed = (id) => PARKS.includes(id);
