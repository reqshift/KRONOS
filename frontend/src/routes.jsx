import Home from './pages/Home';

/**
 * Every page is one entry: { path, element, roles?, menu?: { role?, label, order } }.
 * `roles` limits who may open the page; `menu` puts it in the side menu (for that role).
 * Stories add their pages here.
 */
export const routes = [
  { path: '/', element: <Home />, menu: { label: 'Home', order: 0 } },
];
