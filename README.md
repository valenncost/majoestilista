# Fichero MajoS

Fichero online de clientas para MajoS Estilista Colorista: clientas de la A a la Z, visitas con lo que se usó, stock de tinturas en gramos (un tubo abierto por vez) y vista por día.

- Front: Vite + React + Tailwind.
- API: Cloudflare Pages Functions (`functions/api`).
- Base: Cloudflare D1 (`migrations/`).
- Login: una contraseña. La primera vez se crea con un código de un solo uso (en la base solo queda su hash).

## Desarrollo
```
npm install
npx wrangler d1 migrations apply majoestilista --local
npm run build && npx wrangler pages dev dist
```

## Producción
Cloudflare Pages conectado a este repo (build `npm run build`, salida `dist`). La base D1 `majoestilista` está en `wrangler.toml`.
Copia de seguridad: menú ⋯ → "Descargar copia" (JSON con todo).

Web hecha por Cono.
