# KRONOS frontend

React 18 + Vite + React Router. The dev server proxies `/api` to the backend on port 3000.

```sh
npm install
npm run dev      # http://127.0.0.1:5173
npm run build
```

Layout:

```
src/main.jsx          entry: router + providers
src/App.jsx           builds the routes from src/routes.jsx
src/routes.jsx        one entry per page: { path, element, roles?, menu? } — stories add their pages here
src/api.js            fetch wrapper: { data } / { error: { code, message, details } } envelope, Bearer token
src/components/       Layout (top bar + role menu), PageHeader, ErrorBanner, Empty, Loading, StatusChip, StatCard, ThemeToggle
src/pages/<area>/     one file per page
src/lib/format.js     small display helpers
src/styles.css        design tokens (light/dark theme) and components; use the CSS variables, not raw colours
```
