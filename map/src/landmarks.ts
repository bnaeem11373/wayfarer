/** 100 more landmarks, and where each one is. The first 150 are in the built app, 50 of them with their spot. */
import { plain } from './search';

type Kind = 'built' | 'ancient' | 'nature';
type Row = [id: string, name: string, place: string, country: string, region: string, kind: Kind, lat: number, lon: number];

const USA = `
lincoln|Lincoln Memorial|Washington, D.C.|built|38.889,-77.050
whitehouse|White House|Washington, D.C.|built|38.898,-77.037
timessquare|Times Square|New York City, New York|built|40.758,-73.986
brooklynbridge|Brooklyn Bridge|New York City, New York|built|40.706,-73.997
centralpark|Central Park|New York City, New York|built|40.783,-73.965
memorial911|9/11 Memorial|New York City, New York|built|40.712,-74.013
libertybell|Liberty Bell|Philadelphia, Pennsylvania|built|39.950,-75.150
freedomtrail|Freedom Trail|Boston, Massachusetts|built|42.355,-71.064
acadia|Acadia National Park|Maine|nature|44.339,-68.273
mammothcave|Mammoth Cave|Kentucky|nature|37.187,-86.100
smokies|Great Smoky Mountains|Tennessee and North Carolina|nature|35.612,-83.490
graceland|Graceland|Memphis, Tennessee|built|35.048,-90.026
frenchquarter|French Quarter|New Orleans, Louisiana|built|29.958,-90.064
southbeach|South Beach|Miami Beach, Florida|nature|25.783,-80.132
everglades|Everglades National Park|Florida|nature|25.287,-80.899
disneyworld|Walt Disney World|Orlando, Florida|built|28.418,-81.581
kennedyspace|Kennedy Space Center|Cape Canaveral, Florida|built|28.524,-80.682
cloudgate|Cloud Gate (The Bean)|Chicago, Illinois|built|41.883,-87.623
willistower|Willis Tower|Chicago, Illinois|built|41.879,-87.636
gatewayarch|Gateway Arch|St. Louis, Missouri|built|38.625,-90.185
alamo|The Alamo|San Antonio, Texas|built|29.426,-98.486
badlands|Badlands National Park|South Dakota|nature|43.855,-102.340
devilstower|Devils Tower|Wyoming|nature|44.590,-104.715
grandteton|Grand Teton National Park|Wyoming|nature|43.790,-110.682
glaciernp|Glacier National Park|Montana|nature|48.760,-113.787
rockymountain|Rocky Mountain National Park|Colorado|nature|40.343,-105.684
mesaverde|Mesa Verde|Colorado|ancient|37.184,-108.489
whitesands|White Sands|New Mexico|nature|32.787,-106.326
taospueblo|Taos Pueblo|Taos, New Mexico|ancient|36.439,-105.546
archesnp|Arches National Park|Moab, Utah|nature|38.744,-109.499
brycecanyon|Bryce Canyon|Utah|nature|37.593,-112.187
zion|Zion National Park|Utah|nature|37.298,-113.026
monumentvalley|Monument Valley|Arizona and Utah|nature|36.998,-110.099
antelope|Antelope Canyon|Page, Arizona|nature|36.862,-111.374
horseshoebend|Horseshoe Bend|Page, Arizona|nature|36.879,-111.510
sedona|Red Rocks of Sedona|Sedona, Arizona|nature|34.820,-111.793
hooverdam|Hoover Dam|Nevada and Arizona|built|36.016,-114.738
vegasstrip|Las Vegas Strip|Las Vegas, Nevada|built|36.115,-115.173
deathvalley|Death Valley|California|nature|36.505,-117.079
joshuatree|Joshua Tree National Park|California|nature|33.873,-115.901
sequoia|Sequoia National Park|California|nature|36.486,-118.566
disneyland|Disneyland|Anaheim, California|built|33.812,-117.919
hollywoodsign|Hollywood Sign|Los Angeles, California|built|34.134,-118.322
santamonica|Santa Monica Pier|Santa Monica, California|built|34.009,-118.498
bigsur|Big Sur|California|nature|36.372,-121.902
alcatraz|Alcatraz Island|San Francisco, California|built|37.827,-122.423
laketahoe|Lake Tahoe|California and Nevada|nature|39.097,-120.032
craterlake|Crater Lake|Oregon|nature|42.945,-122.109
rainier|Mount Rainier|Washington State|nature|46.852,-121.760
pikeplace|Pike Place Market|Seattle, Washington|built|47.610,-122.342
denali|Denali|Alaska|nature|63.069,-151.007
pearlharbor|Pearl Harbor|Honolulu, Hawaii|built|21.365,-157.950
hawaiivolcanoes|Hawaiʻi Volcanoes|Hawaii|nature|19.419,-155.289`;

const WORLD = `
louvre|Louvre|Paris|fr|Europe|built|48.861,2.338
notredame|Notre-Dame Cathedral|Paris|fr|Europe|built|48.853,2.350
stpeters|St. Peter's Basilica|Vatican City|va|Europe|built|41.902,12.454
milanduomo|Milan Cathedral|Milan|it|Europe|built|45.464,9.192
pompeii|Pompeii|Campania|it|Europe|ancient|40.750,14.487
cinqueterre|Cinque Terre|Liguria|it|Europe|nature|44.135,9.685
towerbridge|Tower Bridge|London|gb|Europe|built|51.506,-0.075
parkguell|Park Güell|Barcelona|es|Europe|built|41.415,2.153
mezquita|Great Mosque of Córdoba|Córdoba|es|Europe|built|37.879,-4.779
kotor|Kotor Old Town|Kotor|me|Europe|built|42.425,18.771
starimost|Stari Most|Mostar|ba|Europe|built|43.337,17.815
bled|Lake Bled|Bled|si|Europe|nature|46.364,14.094
ohrid|Lake Ohrid|Ohrid|mk|Europe|nature|41.111,20.789
bran|Bran Castle|Transylvania|ro|Europe|built|45.515,25.367
rila|Rila Monastery|Rila|bg|Europe|built|42.133,23.340
tallinn|Tallinn Old Town|Tallinn|ee|Europe|built|59.437,24.745
trakai|Trakai Island Castle|Trakai|lt|Europe|built|54.652,24.934
valletta|St. John's Co-Cathedral|Valletta|mt|Europe|built|35.898,14.513
sophiakyiv|Saint Sophia's Cathedral|Kyiv|ua|Europe|built|50.453,30.514
gergeti|Gergeti Trinity Church|Stepantsminda|ge|Asia|built|42.663,44.620
garni|Garni Temple|Garni|am|Asia|ancient|40.112,44.730
flametowers|Flame Towers|Baku|az|Asia|built|40.360,49.826
baalbek|Baalbek|Beqaa Valley|lb|Asia|ancient|34.007,36.204
shibuya|Shibuya Crossing|Tokyo|jp|Asia|built|35.660,139.701
itsukushima|Itsukushima Shrine|Hiroshima|jp|Asia|built|34.296,132.320
bund|The Bund|Shanghai|cn|Asia|built|31.240,121.490
zhangjiajie|Zhangjiajie Pillars|Hunan|cn|Asia|nature|29.325,110.434
phiphi|Phi Phi Islands|Krabi|th|Asia|nature|7.741,98.778
tanahlot|Tanah Lot|Bali|id|Asia|built|-8.621,115.087
komodo|Komodo Island|East Nusa Tenggara|id|Asia|nature|-8.550,119.489
goldentemple|Golden Temple|Amritsar|in|Asia|built|31.620,74.877
hawamahal|Hawa Mahal|Jaipur|in|Asia|built|26.924,75.827
faisalmosque|Faisal Mosque|Islamabad|pk|Asia|built|33.730,73.037
hunza|Hunza Valley|Gilgit-Baltistan|pk|Asia|nature|36.317,74.650
nabawi|Al-Masjid an-Nabawi|Medina|sa|Asia|built|24.467,39.611
hegra|Hegra|AlUla|sa|Asia|ancient|26.792,37.953
bwindi|Bwindi Forest|Kanungu|ug|Africa|nature|-1.030,29.680
baobabs|Avenue of the Baobabs|Morondava|mg|Africa|nature|-20.251,44.418
lemorne|Le Morne Brabant|Le Morne|mu|Africa|nature|-20.456,57.309
greatzimbabwe|Great Zimbabwe|Masvingo|zw|Africa|ancient|-20.268,30.933
bluehole|Great Blue Hole|Lighthouse Reef|bz|Americas|nature|17.316,-87.535
pitons|The Pitons|Soufrière|lc|Americas|nature|13.809,-61.068
torres|Torres del Paine|Patagonia|cl|Americas|nature|-50.942,-73.407
sugarloaf|Sugarloaf Mountain|Rio de Janeiro|br|Americas|nature|-22.949,-43.157
kaieteur|Kaieteur Falls|Potaro-Siparuni|gy|Americas|nature|5.175,-59.481
tulum|Tulum Ruins|Quintana Roo|mx|Americas|ancient|20.215,-87.429
lakelouise|Lake Louise|Alberta|ca|Americas|nature|51.417,-116.217`;

/** The spots that were missing for landmarks of the first 150, so those never got a pin. */
const OLD = `versailles 48.805,2.120 montsaint 48.636,-1.511 stmarks 45.434,12.340 amalfi 40.634,14.603 edinburgh 55.949,-3.200 causeway 55.241,-6.512 cliffs 52.972,-9.426
charles 50.086,14.411 brandenburg 52.516,13.378 bluemosque 41.005,28.977 dubrovnik 42.641,18.108 basil 55.753,37.623 forbidden 39.916,116.397 terracotta 34.384,109.279 sensoji 35.715,139.797
kinkaku 35.039,135.729 osaka 34.687,135.526 gyeongbok 37.580,126.977 watarun 13.744,100.489 petronas 3.158,101.712 marina 1.283,103.861 banaue 16.927,121.058 bagan 21.172,94.859
sigiriya 7.957,80.760 redfort 28.656,77.241 zayed 24.413,54.475 haram 21.422,39.826 taktsang 27.492,89.363 abusimbel 22.337,31.626 karnak 25.719,32.657 ergchebbi 31.150,-3.970
chefchaouen 35.169,-5.264 okavango -19.300,22.900 kruger -24.011,31.485 lalibela 12.032,39.041 mara -1.490,35.144 sossus -24.727,15.341 timbuktu 16.773,-3.008 yosemite 37.746,-119.533
rushmore 43.879,-103.459 banff 51.497,-115.928 teotihuacan 19.692,-98.844 moai -27.126,-109.277 moreno -50.496,-73.138 angel 5.968,-62.536 cartagena 10.424,-75.550 apostles -38.666,143.104
bondi -33.891,151.277 kakadu -13.092,132.394 waitomo -38.261,175.104 belem 38.692,-9.216 bryggen 60.397,5.324 vasa 59.328,18.091 annefrank 52.375,4.884 atomium 50.895,4.342
schonbrunn 48.185,16.312 wawel 50.054,19.935 parliamenthu 47.507,19.046 nyhavn 55.680,12.591 suomenlinna 60.145,24.988 persepolis 29.935,52.891 nasiralmolk 29.609,52.548
luangprabang 19.890,102.136 registan 39.655,66.976 westernwall 31.777,35.234 mia 25.295,51.539 sultanqaboos 23.584,58.389 baiterek 51.128,71.430 hassanii 33.608,-7.633 robben -33.807,18.367
stonetown -6.162,39.189 capecoast 5.104,-1.241 goree 14.668,-17.397 carthage 36.853,10.323 eljem 35.296,10.707 casbah 36.786,3.060 djenne 13.905,-4.555 meroe 16.938,33.749 fasil 12.608,37.470
castlehope -33.926,18.428 empire 40.748,-73.986 cntower 43.643,-79.387 spaceneedle 47.620,-122.349 uscapitol 38.890,-77.009 frontenac 46.812,-71.205 panama 9.017,-79.592 tikal 17.222,-89.624
elmorro 23.150,-82.357 colon -34.601,-58.383 costanera -33.417,-70.606 colonia -34.473,-57.852 bellasartes 19.435,-99.141 copan 14.838,-89.142 sanjuan 18.471,-66.124
harbourbridge -33.852,151.211 skytower -36.848,174.762 srisiva -17.806,177.417 exhibition -37.805,144.972 hobbiton -37.872,175.683 waitangi -35.267,174.081`;

const lines = (text: string) => text.trim().split('\n').map((l) => l.split('|'));
const spot = (text: string) => text.split(',').map(Number) as [number, number];
const rows: Row[] = [
  ...lines(USA).map(([id, name, place, kind, at]): Row => [id, name, place, 'us', 'Americas', kind as Kind, ...spot(at)]),
  ...lines(WORLD).map(([id, name, place, country, region, kind, at]): Row => [id, name, place, country, region, kind as Kind, ...spot(at)]),
];

/** In the order the app makes its own landmarks: id, name, place, country, region, kind. */
export const moreLandmarks = rows.map((r) => r.slice(0, 6));
const old = OLD.trim().split(/\s+/);
export const moreSpots: Record<string, [number, number]> = {
  ...Object.fromEntries(rows.map(([id, , , , , , lat, lon]) => [id, [lat, lon]])),
  ...Object.fromEntries(old.flatMap((id, i) => (i % 2 ? [] : [[id, spot(old[i + 1])]]))),
};

export const LANDMARK_GROUPS = ['All', 'USA', 'Africa', 'Americas', 'Asia', 'Europe', 'Oceania'];
/** Whether a landmark belongs in the list: the group is a part of the world or the USA, the words can be in its name, place or country. */
export function landmarkFits(l: { name: string; place: string; country: string; region: string }, group: string, words: string, countryName: string) {
  const text = plain(`${l.name} ${l.place} ${countryName} ${l.country === 'us' ? 'USA' : ''}`);
  return (group === 'All' || (group === 'USA' ? l.country === 'us' : l.region === group)) && words.split(/\s+/).every((w) => text.includes(plain(w)));
}
