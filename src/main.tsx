import './lib/highcharts-setup';
import { createRoot } from 'react-dom/client';
import App from '@root/App';

createRoot(document.querySelector('#root')!).render(<App />);
