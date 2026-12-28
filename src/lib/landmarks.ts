export type LandmarkKind = 'built' | 'nature' | 'ancient';
export type LandmarkRegion = 'Europe' | 'Asia' | 'Africa' | 'Americas' | 'Oceania';
export interface Landmark { id: string; name: string; place: string; country: string; region: LandmarkRegion; kind: LandmarkKind; wonder?: boolean }

const L = (id: string, name: string, place: string, country: string, region: LandmarkRegion, kind: LandmarkKind, wonder = false): Landmark =>
  ({ id, name, place, country, region, kind, wonder });

/** 50 famous sights. `wonder` = one of the New 7 Wonders of the World. */
export const LANDMARKS: Landmark[] = [
  // Europe
  L('eiffel', 'Eiffel Tower', 'Paris', 'fr', 'Europe', 'built'),
  L('colosseum', 'Colosseum', 'Rome', 'it', 'Europe', 'ancient', true),
  L('pisa', 'Leaning Tower of Pisa', 'Pisa', 'it', 'Europe', 'built'),
  L('trevi', 'Trevi Fountain', 'Rome', 'it', 'Europe', 'built'),
  L('sagrada', 'Sagrada Família', 'Barcelona', 'es', 'Europe', 'built'),
  L('alhambra', 'Alhambra', 'Granada', 'es', 'Europe', 'built'),
  L('bigben', 'Big Ben', 'London', 'gb', 'Europe', 'built'),
  L('stonehenge', 'Stonehenge', 'Wiltshire', 'gb', 'Europe', 'ancient'),
  L('acropolis', 'Acropolis', 'Athens', 'gr', 'Europe', 'ancient'),
  L('santorini', 'Santorini Caldera', 'Santorini', 'gr', 'Europe', 'nature'),
  L('neuschwanstein', 'Neuschwanstein Castle', 'Bavaria', 'de', 'Europe', 'built'),
  L('matterhorn', 'Matterhorn', 'Zermatt', 'ch', 'Europe', 'nature'),
  L('hagia', 'Hagia Sophia', 'Istanbul', 'tr', 'Europe', 'built'),
  L('cappadocia', 'Cappadocia', 'Göreme', 'tr', 'Europe', 'nature'),
  L('bluelagoon', 'Blue Lagoon', 'Grindavík', 'is', 'Europe', 'nature'),
  // Asia
  L('greatwall', 'Great Wall of China', 'Beijing', 'cn', 'Asia', 'ancient', true),
  L('tajmahal', 'Taj Mahal', 'Agra', 'in', 'Asia', 'built', true),
  L('fuji', 'Mount Fuji', 'Honshu', 'jp', 'Asia', 'nature'),
  L('fushimi', 'Fushimi Inari Shrine', 'Kyoto', 'jp', 'Asia', 'built'),
  L('angkor', 'Angkor Wat', 'Siem Reap', 'kh', 'Asia', 'ancient'),
  L('halong', 'Ha Long Bay', 'Quảng Ninh', 'vn', 'Asia', 'nature'),
  L('petra', 'Petra', "Ma'an", 'jo', 'Asia', 'ancient', true),
  L('burj', 'Burj Khalifa', 'Dubai', 'ae', 'Asia', 'built'),
  L('badshahi', 'Badshahi Mosque', 'Lahore', 'pk', 'Asia', 'built'),
  L('nativity', 'Church of the Nativity', 'Bethlehem', 'ps', 'Asia', 'ancient'),
  L('everest', 'Mount Everest', 'Khumbu', 'np', 'Asia', 'nature'),
  L('borobudur', 'Borobudur', 'Central Java', 'id', 'Asia', 'ancient'),
  // Africa
  L('pyramids', 'Great Pyramids of Giza', 'Giza', 'eg', 'Africa', 'ancient'),
  L('valleykings', 'Valley of the Kings', 'Luxor', 'eg', 'Africa', 'ancient'),
  L('kilimanjaro', 'Mount Kilimanjaro', 'Kilimanjaro', 'tz', 'Africa', 'nature'),
  L('serengeti', 'Serengeti', 'Mara', 'tz', 'Africa', 'nature'),
  L('victoria', 'Victoria Falls', 'Livingstone', 'zm', 'Africa', 'nature'),
  L('tablemtn', 'Table Mountain', 'Cape Town', 'za', 'Africa', 'nature'),
  L('jemaa', 'Jemaa el-Fnaa', 'Marrakech', 'ma', 'Africa', 'built'),
  // Americas
  L('yellowstone', 'Yellowstone National Park', 'Wyoming', 'us', 'Americas', 'nature'),
  L('grandcanyon', 'Grand Canyon', 'Arizona', 'us', 'Americas', 'nature'),
  L('liberty', 'Statue of Liberty', 'New York', 'us', 'Americas', 'built'),
  L('goldengate', 'Golden Gate Bridge', 'San Francisco', 'us', 'Americas', 'built'),
  L('niagara', 'Niagara Falls', 'Ontario', 'ca', 'Americas', 'nature'),
  L('chichen', 'Chichén Itzá', 'Yucatán', 'mx', 'Americas', 'ancient', true),
  L('machu', 'Machu Picchu', 'Cusco', 'pe', 'Americas', 'ancient', true),
  L('christ', 'Christ the Redeemer', 'Rio de Janeiro', 'br', 'Americas', 'built', true),
  L('iguazu', 'Iguazú Falls', 'Misiones', 'ar', 'Americas', 'nature'),
  L('galapagos', 'Galápagos Islands', 'Galápagos', 'ec', 'Americas', 'nature'),
  L('uyuni', 'Salar de Uyuni', 'Potosí', 'bo', 'Americas', 'nature'),
  L('arenal', 'Arenal Volcano', 'La Fortuna', 'cr', 'Americas', 'nature'),
  // Oceania
  L('opera', 'Sydney Opera House', 'Sydney', 'au', 'Oceania', 'built'),
  L('reef', 'Great Barrier Reef', 'Queensland', 'au', 'Oceania', 'nature'),
  L('uluru', 'Uluru', 'Northern Territory', 'au', 'Oceania', 'nature'),
  L('milford', 'Milford Sound', 'Fiordland', 'nz', 'Oceania', 'nature'),
];
export const REGIONS: LandmarkRegion[] = ['Europe', 'Asia', 'Africa', 'Americas', 'Oceania'];
export const landmarkById = (id: string) => LANDMARKS.find(l => l.id === id);
