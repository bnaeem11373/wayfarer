// highmaps is Highcharts with the map plugin already attached. Importing
// `highcharts` plus `highcharts/modules/map` splits them into two copies
// under Vite, so geojson and mapChart never land on the instance the app uses.
import Highcharts from 'highcharts/highmaps';
import proj4 from 'proj4';

(globalThis as { proj4?: typeof proj4 }).proj4 = proj4;

export default Highcharts;
