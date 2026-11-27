-- Fichero MajoS: esquema inicial
CREATE TABLE IF NOT EXISTS config (
  clave TEXT PRIMARY KEY,
  valor TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS clientas (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nombre TEXT NOT NULL,
  telefono TEXT NOT NULL DEFAULT '',
  notas TEXT NOT NULL DEFAULT '',
  creada TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS productos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  tipo TEXT NOT NULL DEFAULT 'tintura' CHECK (tipo IN ('tintura','oxidante','otro')),
  marca TEXT NOT NULL DEFAULT '',
  nombre TEXT NOT NULL,
  descripcion TEXT NOT NULL DEFAULT '',
  unidad TEXT NOT NULL DEFAULT 'g' CHECK (unidad IN ('g','ml')),
  tamano REAL NOT NULL DEFAULT 60 CHECK (tamano > 0),
  abierto REAL NOT NULL DEFAULT 0 CHECK (abierto >= 0),
  cerrados INTEGER NOT NULL DEFAULT 0 CHECK (cerrados >= 0),
  minimo REAL NOT NULL DEFAULT 30,
  activo INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS visitas (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  clienta_id INTEGER NOT NULL REFERENCES clientas(id) ON DELETE CASCADE,
  fecha TEXT NOT NULL,
  servicio TEXT NOT NULL DEFAULT '',
  notas TEXT NOT NULL DEFAULT '',
  creada TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS visitas_clienta ON visitas (clienta_id, fecha);
CREATE INDEX IF NOT EXISTS visitas_fecha ON visitas (fecha);

CREATE TABLE IF NOT EXISTS visita_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  visita_id INTEGER NOT NULL REFERENCES visitas(id) ON DELETE CASCADE,
  producto_id INTEGER REFERENCES productos(id),
  nombre TEXT NOT NULL,
  marca TEXT NOT NULL DEFAULT '',
  cantidad REAL NOT NULL CHECK (cantidad > 0),
  unidad TEXT NOT NULL DEFAULT 'g'
);
CREATE INDEX IF NOT EXISTS items_visita ON visita_items (visita_id);

-- Código de un solo uso para crear la contraseña la primera vez (se guarda solo el hash)
INSERT OR IGNORE INTO config (clave, valor) VALUES ('codigo_hash', '2aa2c55b713084217fcda177fe49a76d8deff023f9844d8134ee60a19b175422');
