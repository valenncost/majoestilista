// API del Fichero MajoS (Cloudflare Pages Functions + D1)
// Un solo usuario: la dueña. Login con contraseña y cookie firmada.

interface Env {
  DB: D1Database;
}

type Ctx = EventContext<Env, string, unknown>;

const DIAS_SESION = 90;
const ITERACIONES = 10000; // PBKDF2 (bajo por el límite de CPU del plan gratis; hay bloqueo por intentos)
const MAX_FALLOS = 5;
const MINUTOS_BLOQUEO = 15;

// ---------- utilidades ----------

const json = (datos: unknown, estado = 200, extra: Record<string, string> = {}) =>
  new Response(JSON.stringify(datos), {
    status: estado,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...extra },
  });

const error = (mensaje: string, estado = 400) => json({ error: mensaje }, estado);

const hex = (buf: ArrayBuffer) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
const deHex = (s: string) => new Uint8Array(s.match(/.{2}/g)!.map((h) => parseInt(h, 16)));

async function sha256(texto: string) {
  return hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(texto)));
}

async function hashPassword(password: string, salHex?: string) {
  const sal = salHex ? deHex(salHex) : crypto.getRandomValues(new Uint8Array(16));
  const clave = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: sal, iterations: ITERACIONES }, clave, 256);
  return { sal: hex(sal.buffer as ArrayBuffer), hash: hex(bits) };
}

function igualSeguro(a: string, b: string) {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

async function leerConfig(db: D1Database) {
  const { results } = await db.prepare("SELECT clave, valor FROM config").all<{ clave: string; valor: string }>();
  return Object.fromEntries(results.map((r) => [r.clave, r.valor])) as Record<string, string>;
}

const ponerConfig = (db: D1Database, clave: string, valor: string) =>
  db.prepare("INSERT INTO config (clave, valor) VALUES (?, ?) ON CONFLICT(clave) DO UPDATE SET valor = excluded.valor").bind(clave, valor);

async function secretoSesion(db: D1Database, cfg: Record<string, string>) {
  if (cfg.secreto_sesion) return cfg.secreto_sesion;
  const s = hex(crypto.getRandomValues(new Uint8Array(32)).buffer as ArrayBuffer);
  await ponerConfig(db, "secreto_sesion", s).run();
  return s;
}

async function firmar(secreto: string, dato: string) {
  const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(secreto), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return hex(await crypto.subtle.sign("HMAC", k, new TextEncoder().encode(dato)));
}

async function cookieSesion(secreto: string) {
  const vence = Date.now() + DIAS_SESION * 864e5;
  const valor = `${vence}.${await firmar(secreto, String(vence))}`;
  return `sesion=${valor}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${DIAS_SESION * 86400}`;
}

async function sesionValida(req: Request, secreto: string | undefined) {
  if (!secreto) return false;
  const m = (req.headers.get("cookie") || "").match(/(?:^|;\s*)sesion=([^;]+)/);
  if (!m) return false;
  const [vence, firma] = m[1].split(".");
  if (!vence || !firma || Number(vence) < Date.now()) return false;
  return igualSeguro(firma, await firmar(secreto, vence));
}

const texto = (v: unknown, max = 500) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const numero = (v: unknown) => (typeof v === "number" && isFinite(v) ? v : typeof v === "string" && v.trim() !== "" && isFinite(Number(v)) ? Number(v) : NaN);
const esFecha = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s);

// ---------- stock: un tubo abierto por vez ----------

type Producto = {
  id: number; tipo: string; marca: string; nombre: string; descripcion: string;
  unidad: string; tamano: number; abierto: number; cerrados: number; minimo: number; activo: number;
};

const redondear = (n: number) => Math.round(n * 100) / 100;

// Descuenta del tubo abierto; si no alcanza, abre el siguiente cerrado.
function descontar(p: Producto, cantidad: number) {
  let abierto = p.abierto - cantidad;
  let cerrados = p.cerrados;
  while (abierto < 0 && cerrados > 0) {
    cerrados--;
    abierto += p.tamano;
  }
  return { abierto: redondear(Math.max(0, abierto)), cerrados };
}

// Devuelve al stock (cuando se borra una visita).
function devolver(p: Producto, cantidad: number) {
  let abierto = p.abierto + cantidad;
  let cerrados = p.cerrados;
  while (abierto > p.tamano) {
    abierto -= p.tamano;
    cerrados++;
  }
  return { abierto: redondear(abierto), cerrados };
}

// ---------- esquema ----------

// Columnas que se sumaron después de la primera versión. Se agregan solas
// la primera vez que hace falta, así no hay que correr migraciones a mano.
let esquemaListo = false;
async function asegurarEsquema(db: D1Database) {
  if (esquemaListo) return;
  const { results } = await db.prepare("PRAGMA table_info(visitas)").all<{ name: string }>();
  const hay = new Set(results.map((c) => c.name));
  const ops: D1PreparedStatement[] = [];
  if (!hay.has("cobro")) ops.push(db.prepare("ALTER TABLE visitas ADD COLUMN cobro REAL"));
  if (!hay.has("pago")) ops.push(db.prepare("ALTER TABLE visitas ADD COLUMN pago TEXT NOT NULL DEFAULT ''"));
  // Gastos del local (luz, productos, alquiler...)
  ops.push(db.prepare(`CREATE TABLE IF NOT EXISTS gastos (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    fecha TEXT NOT NULL,
    categoria TEXT NOT NULL DEFAULT 'Otro',
    detalle TEXT NOT NULL DEFAULT '',
    monto REAL NOT NULL CHECK (monto >= 0),
    creado TEXT NOT NULL DEFAULT (datetime('now'))
  )`));
  ops.push(db.prepare("CREATE INDEX IF NOT EXISTS gastos_fecha ON gastos (fecha)"));
  await db.batch(ops);
  esquemaListo = true;
}

const PAGOS = ["efectivo", "transferencia"];
const CATEGORIAS = ["Productos", "Luz", "Alquiler", "Agua y gas", "Internet y celu", "Herramientas", "Otro"];

function leerGasto(b: Record<string, unknown>) {
  const fecha = texto(b.fecha, 10);
  const monto = numero(b.monto);
  const cat = texto(b.categoria, 40);
  if (!esFecha(fecha)) return { error: "La fecha no es válida." };
  if (!(monto > 0 && monto < 1e10)) return { error: "Poné cuánto gastaste." };
  return { fecha, monto: Math.round(monto), categoria: CATEGORIAS.includes(cat) ? cat : "Otro", detalle: texto(b.detalle, 200) };
}

// ---------- rutas ----------

export const onRequest = async (ctx: Ctx) => {
  try {
    return await manejar(ctx);
  } catch (e) {
    console.error(e);
    return error("Algo falló. Probá de nuevo.", 500);
  }
};

async function manejar({ request, env, params }: Ctx): Promise<Response> {
  const db = env.DB;
  const metodo = request.method;
  const partes = (Array.isArray(params.ruta) ? params.ruta : [params.ruta]).filter(Boolean) as string[];
  const ruta = partes.join("/");
  const cuerpo = async () => {
    try { return (await request.json()) as Record<string, unknown>; } catch { return {}; }
  };

  const cfg = await leerConfig(db);
  const configurada = !!cfg.password_hash;

  // --- acceso ---
  if (ruta === "estado" && metodo === "GET") {
    return json({ configurada, logueada: configurada && (await sesionValida(request, cfg.secreto_sesion)) });
  }

  if (ruta === "configurar" && metodo === "POST") {
    if (configurada) return error("La contraseña ya está creada.", 409);
    const b = await cuerpo();
    const codigo = texto(b.codigo, 40).toUpperCase();
    const password = typeof b.password === "string" ? b.password : "";
    if (!cfg.codigo_hash || !igualSeguro(await sha256(codigo), cfg.codigo_hash)) return error("El código no es correcto.", 403);
    if (password.length < 6) return error("La contraseña tiene que tener al menos 6 caracteres.");
    const { sal, hash } = await hashPassword(password);
    const secreto = await secretoSesion(db, cfg);
    await db.batch([
      ponerConfig(db, "password_hash", hash),
      ponerConfig(db, "password_sal", sal),
      db.prepare("DELETE FROM config WHERE clave = 'codigo_hash'"),
    ]);
    return json({ ok: true }, 200, { "set-cookie": await cookieSesion(secreto) });
  }

  if (ruta === "entrar" && metodo === "POST") {
    if (!configurada) return error("Primero hay que crear la contraseña.", 409);
    const bloqueo = Number(cfg.bloqueo_hasta || 0);
    if (bloqueo > Date.now()) {
      const min = Math.ceil((bloqueo - Date.now()) / 60000);
      return error(`Demasiados intentos. Probá de nuevo en ${min} min.`, 429);
    }
    const b = await cuerpo();
    const password = typeof b.password === "string" ? b.password : "";
    const { hash } = await hashPassword(password, cfg.password_sal);
    if (!igualSeguro(hash, cfg.password_hash)) {
      const fallos = Number(cfg.fallos || 0) + 1;
      const ops = [ponerConfig(db, "fallos", String(fallos >= MAX_FALLOS ? 0 : fallos))];
      if (fallos >= MAX_FALLOS) ops.push(ponerConfig(db, "bloqueo_hasta", String(Date.now() + MINUTOS_BLOQUEO * 60000)));
      await db.batch(ops);
      return error("Contraseña incorrecta.", 401);
    }
    await db.batch([ponerConfig(db, "fallos", "0"), ponerConfig(db, "bloqueo_hasta", "0")]);
    const secreto = await secretoSesion(db, cfg);
    return json({ ok: true }, 200, { "set-cookie": await cookieSesion(secreto) });
  }

  if (ruta === "salir" && metodo === "POST") {
    return json({ ok: true }, 200, { "set-cookie": "sesion=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0" });
  }

  // --- de acá en adelante, solo con sesión ---
  if (!(await sesionValida(request, cfg.secreto_sesion))) return error("Tenés que entrar de nuevo.", 401);
  await asegurarEsquema(db);

  // Clientas
  if (ruta === "clientas" && metodo === "GET") {
    const { results } = await db.prepare(`
      SELECT c.id, c.nombre, c.telefono,
        COUNT(v.id) AS visitas, MAX(v.fecha) AS ultima, MIN(v.fecha) AS primera,
        (SELECT servicio FROM visitas WHERE clienta_id = c.id ORDER BY fecha DESC, id DESC LIMIT 1) AS ultimo_servicio
      FROM clientas c LEFT JOIN visitas v ON v.clienta_id = c.id
      GROUP BY c.id`).all();
    return json(results);
  }

  if (ruta === "clientas" && metodo === "POST") {
    const b = await cuerpo();
    const nombre = texto(b.nombre, 120);
    if (!nombre) return error("Falta el nombre.");
    const r = await db.prepare("INSERT INTO clientas (nombre, telefono, notas) VALUES (?, ?, ?) RETURNING id")
      .bind(nombre, texto(b.telefono, 40), texto(b.notas, 2000)).first<{ id: number }>();
    return json({ id: r!.id }, 201);
  }

  let m = ruta.match(/^clientas\/(\d+)$/);
  if (m) {
    const id = Number(m[1]);
    if (metodo === "GET") {
      const clienta = await db.prepare("SELECT id, nombre, telefono, notas FROM clientas WHERE id = ?").bind(id).first();
      if (!clienta) return error("No existe esa clienta.", 404);
      const { results: visitas } = await db.prepare("SELECT id, fecha, servicio, notas, cobro, pago FROM visitas WHERE clienta_id = ? ORDER BY fecha DESC, id DESC").bind(id).all();
      return json({ ...clienta, visitas });
    }
    if (metodo === "PUT") {
      const b = await cuerpo();
      const nombre = texto(b.nombre, 120);
      if (!nombre) return error("Falta el nombre.");
      await db.prepare("UPDATE clientas SET nombre = ?, telefono = ?, notas = ? WHERE id = ?")
        .bind(nombre, texto(b.telefono, 40), texto(b.notas, 2000), id).run();
      return json({ ok: true });
    }
    if (metodo === "DELETE") {
      await db.batch([
        db.prepare("DELETE FROM visita_items WHERE visita_id IN (SELECT id FROM visitas WHERE clienta_id = ?)").bind(id),
        db.prepare("DELETE FROM visitas WHERE clienta_id = ?").bind(id),
        db.prepare("DELETE FROM clientas WHERE id = ?").bind(id),
      ]);
      return json({ ok: true });
    }
  }

  // Visitas
  if (ruta === "visitas" && metodo === "POST") {
    const b = await cuerpo();
    const clientaId = numero(b.clienta_id);
    const fecha = texto(b.fecha, 10);
    if (!Number.isInteger(clientaId)) return error("Falta la clienta.");
    if (!esFecha(fecha)) return error("La fecha no es válida.");
    const existe = await db.prepare("SELECT id FROM clientas WHERE id = ?").bind(clientaId).first();
    if (!existe) return error("No existe esa clienta.", 404);

    const pedidos = (Array.isArray(b.items) ? b.items : [])
      .map((i: any) => ({ producto_id: numero(i?.producto_id), cantidad: numero(i?.cantidad) }))
      .filter((i) => Number.isInteger(i.producto_id) && i.cantidad > 0);

    // Junta cantidades del mismo producto y calcula el stock nuevo
    const porProducto = new Map<number, number>();
    for (const i of pedidos) porProducto.set(i.producto_id, (porProducto.get(i.producto_id) || 0) + i.cantidad);
    const productos = new Map<number, Producto>();
    for (const pid of porProducto.keys()) {
      const p = await db.prepare("SELECT * FROM productos WHERE id = ?").bind(pid).first<Producto>();
      if (!p) return error("Uno de los productos ya no existe.", 404);
      productos.set(pid, p);
    }

    const monto = numero(b.cobro);
    const cobro = isFinite(monto) && monto >= 0 && monto < 1e9 ? Math.round(monto) : null;
    const pago = PAGOS.includes(texto(b.pago, 20)) ? texto(b.pago, 20) : "";
    const visita = await db.prepare("INSERT INTO visitas (clienta_id, fecha, servicio, notas, cobro, pago) VALUES (?, ?, ?, ?, ?, ?) RETURNING id")
      .bind(clientaId, fecha, texto(b.servicio, 60), texto(b.notas, 2000), cobro, pago).first<{ id: number }>();
    const ops: D1PreparedStatement[] = [];
    for (const i of pedidos) {
      const p = productos.get(i.producto_id)!;
      ops.push(db.prepare("INSERT INTO visita_items (visita_id, producto_id, nombre, marca, cantidad, unidad) VALUES (?, ?, ?, ?, ?, ?)")
        .bind(visita!.id, p.id, p.nombre, p.marca, redondear(i.cantidad), p.unidad));
    }
    for (const [pid, total] of porProducto) {
      const nuevo = descontar(productos.get(pid)!, total);
      ops.push(db.prepare("UPDATE productos SET abierto = ?, cerrados = ? WHERE id = ?").bind(nuevo.abierto, nuevo.cerrados, pid));
    }
    if (ops.length) await db.batch(ops);
    return json({ id: visita!.id }, 201);
  }

  m = ruta.match(/^visitas\/(\d+)$/);
  // Editar una visita (fecha, servicio, cobro, pago y notas)
  if (m && metodo === "PUT") {
    const id = Number(m[1]);
    const b = await cuerpo();
    const fecha = texto(b.fecha, 10);
    if (!esFecha(fecha)) return error("La fecha no es válida.");
    const existe = await db.prepare("SELECT id FROM visitas WHERE id = ?").bind(id).first();
    if (!existe) return error("No existe esa visita.", 404);
    const monto = numero(b.cobro);
    const cobro = isFinite(monto) && monto >= 0 && monto < 1e9 ? Math.round(monto) : null;
    const pago = PAGOS.includes(texto(b.pago, 20)) ? texto(b.pago, 20) : "";
    await db.prepare("UPDATE visitas SET fecha = ?, servicio = ?, notas = ?, cobro = ?, pago = ? WHERE id = ?")
      .bind(fecha, texto(b.servicio, 60), texto(b.notas, 2000), cobro, pago, id).run();
    return json({ ok: true });
  }
  if (m && metodo === "DELETE") {
    const id = Number(m[1]);
    const { results: items } = await db.prepare("SELECT producto_id, cantidad FROM visita_items WHERE visita_id = ?").bind(id).all<{ producto_id: number | null; cantidad: number }>();
    const ops: D1PreparedStatement[] = [];
    const porProducto = new Map<number, number>();
    for (const i of items) if (i.producto_id) porProducto.set(i.producto_id, (porProducto.get(i.producto_id) || 0) + i.cantidad);
    for (const [pid, total] of porProducto) {
      const p = await db.prepare("SELECT * FROM productos WHERE id = ?").bind(pid).first<Producto>();
      if (!p) continue;
      const nuevo = devolver(p, total);
      ops.push(db.prepare("UPDATE productos SET abierto = ?, cerrados = ? WHERE id = ?").bind(nuevo.abierto, nuevo.cerrados, pid));
    }
    ops.push(db.prepare("DELETE FROM visita_items WHERE visita_id = ?").bind(id));
    ops.push(db.prepare("DELETE FROM visitas WHERE id = ?").bind(id));
    await db.batch(ops);
    return json({ ok: true });
  }

  // Por día
  if (ruta === "dia" && metodo === "GET") {
    const fecha = new URL(request.url).searchParams.get("fecha") || "";
    if (!esFecha(fecha)) return error("La fecha no es válida.");
    const { results: visitas } = await db.prepare(`
      SELECT v.id, v.fecha, v.servicio, v.notas, v.cobro, v.pago, c.id AS clienta_id, c.nombre
      FROM visitas v JOIN clientas c ON c.id = v.clienta_id WHERE v.fecha = ? ORDER BY v.id`).bind(fecha).all();
    return json(visitas);
  }

  if (ruta === "dias" && metodo === "GET") {
    const u = new URL(request.url).searchParams;
    const desde = u.get("desde") || "", hasta = u.get("hasta") || "";
    if (!esFecha(desde) || !esFecha(hasta)) return error("Fechas no válidas.");
    const { results } = await db.prepare("SELECT fecha, COUNT(*) AS cantidad FROM visitas WHERE fecha BETWEEN ? AND ? GROUP BY fecha").bind(desde, hasta).all();
    return json(results);
  }

  // Estadísticas: visitas con cobro entre dos fechas (el resto se calcula en la app)
  if (ruta === "estadisticas" && metodo === "GET") {
    const u = new URL(request.url).searchParams;
    const desde = u.get("desde") || "", hasta = u.get("hasta") || "";
    if (!esFecha(desde) || !esFecha(hasta)) return error("Fechas no válidas.");
    const { results } = await db.prepare("SELECT fecha, servicio, cobro, pago, clienta_id FROM visitas WHERE fecha BETWEEN ? AND ? ORDER BY fecha").bind(desde, hasta).all();
    return json(results);
  }

  // Clientas nuevas: las que tuvieron su primera visita entre dos fechas
  if (ruta === "nuevas" && metodo === "GET") {
    const u = new URL(request.url).searchParams;
    const desde = u.get("desde") || "", hasta = u.get("hasta") || "";
    if (!esFecha(desde) || !esFecha(hasta)) return error("Fechas no válidas.");
    const { results } = await db.prepare("SELECT clienta_id, MIN(fecha) AS primera FROM visitas GROUP BY clienta_id HAVING primera BETWEEN ? AND ?").bind(desde, hasta).all();
    return json(results);
  }

  // Gastos
  if (ruta === "gastos" && metodo === "GET") {
    const u = new URL(request.url).searchParams;
    const desde = u.get("desde") || "", hasta = u.get("hasta") || "";
    if (!esFecha(desde) || !esFecha(hasta)) return error("Fechas no válidas.");
    const { results } = await db.prepare("SELECT id, fecha, categoria, detalle, monto FROM gastos WHERE fecha BETWEEN ? AND ? ORDER BY fecha DESC, id DESC").bind(desde, hasta).all();
    return json(results);
  }
  if (ruta === "gastos" && metodo === "POST") {
    const g = leerGasto(await cuerpo());
    if ("error" in g) return error(g.error!);
    const r = await db.prepare("INSERT INTO gastos (fecha, categoria, detalle, monto) VALUES (?, ?, ?, ?) RETURNING id")
      .bind(g.fecha, g.categoria, g.detalle, g.monto).first<{ id: number }>();
    return json({ id: r!.id }, 201);
  }
  m = ruta.match(/^gastos\/(\d+)$/);
  if (m && metodo === "PUT") {
    const g = leerGasto(await cuerpo());
    if ("error" in g) return error(g.error!);
    await db.prepare("UPDATE gastos SET fecha = ?, categoria = ?, detalle = ?, monto = ? WHERE id = ?")
      .bind(g.fecha, g.categoria, g.detalle, g.monto, Number(m[1])).run();
    return json({ ok: true });
  }
  if (m && metodo === "DELETE") {
    await db.prepare("DELETE FROM gastos WHERE id = ?").bind(Number(m[1])).run();
    return json({ ok: true });
  }

  // Stock (ya no se usa en la app; queda por los datos viejos)
  if (ruta === "productos" && metodo === "GET") {
    const { results } = await db.prepare("SELECT * FROM productos WHERE activo = 1 ORDER BY tipo, marca COLLATE NOCASE, nombre COLLATE NOCASE").all();
    return json(results);
  }

  const leerProducto = (b: Record<string, unknown>) => {
    const tipo = ["tintura", "oxidante", "otro"].includes(b.tipo as string) ? (b.tipo as string) : "tintura";
    const unidad = b.unidad === "ml" ? "ml" : "g";
    const tamano = numero(b.tamano);
    const minimo = numero(b.minimo);
    return {
      tipo, unidad,
      marca: texto(b.marca, 60), nombre: texto(b.nombre, 60), descripcion: texto(b.descripcion, 120),
      tamano: tamano > 0 ? tamano : unidad === "ml" ? 1000 : 60,
      minimo: minimo >= 0 ? minimo : unidad === "ml" ? 200 : 30,
    };
  };

  if (ruta === "productos" && metodo === "POST") {
    const b = await cuerpo();
    const p = leerProducto(b);
    if (!p.nombre) return error("Falta el nombre o tono.");
    const cerrados = Math.max(0, Math.floor(numero(b.cerrados) || 0));
    const r = await db.prepare(`INSERT INTO productos (tipo, marca, nombre, descripcion, unidad, tamano, abierto, cerrados, minimo)
      VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?) RETURNING id`)
      .bind(p.tipo, p.marca, p.nombre, p.descripcion, p.unidad, p.tamano, cerrados, p.minimo).first<{ id: number }>();
    return json({ id: r!.id }, 201);
  }

  m = ruta.match(/^productos\/(\d+)(?:\/(compra|ajuste))?$/);
  if (m) {
    const id = Number(m[1]);
    const accion = m[2];
    const actual = await db.prepare("SELECT * FROM productos WHERE id = ?").bind(id).first<Producto>();
    if (!actual) return error("No existe ese producto.", 404);
    const b = metodo === "DELETE" ? {} : await cuerpo();

    if (accion === "compra" && metodo === "POST") {
      const tubos = Math.floor(numero(b.tubos));
      if (!(tubos > 0 && tubos <= 500)) return error("Poné cuántos compraste.");
      await db.prepare("UPDATE productos SET cerrados = cerrados + ? WHERE id = ?").bind(tubos, id).run();
      return json({ ok: true });
    }
    if (accion === "ajuste" && metodo === "POST") {
      const abierto = numero(b.abierto), cerrados = Math.floor(numero(b.cerrados));
      if (!(abierto >= 0 && abierto <= actual.tamano)) return error(`Lo del abierto tiene que estar entre 0 y ${actual.tamano}.`);
      if (!(cerrados >= 0)) return error("Los cerrados tienen que ser 0 o más.");
      await db.prepare("UPDATE productos SET abierto = ?, cerrados = ? WHERE id = ?").bind(redondear(abierto), cerrados, id).run();
      return json({ ok: true });
    }
    if (!accion && metodo === "PUT") {
      const p = leerProducto(b);
      if (!p.nombre) return error("Falta el nombre o tono.");
      await db.prepare("UPDATE productos SET tipo = ?, marca = ?, nombre = ?, descripcion = ?, unidad = ?, tamano = ?, minimo = ?, abierto = MIN(abierto, ?) WHERE id = ?")
        .bind(p.tipo, p.marca, p.nombre, p.descripcion, p.unidad, p.tamano, p.minimo, p.tamano, id).run();
      return json({ ok: true });
    }
    if (!accion && metodo === "DELETE") {
      await db.prepare("UPDATE productos SET activo = 0 WHERE id = ?").bind(id).run();
      return json({ ok: true });
    }
  }

  // Copia de seguridad
  if (ruta === "copia" && metodo === "GET") {
    const [c, v, i, p, g] = await db.batch([
      db.prepare("SELECT * FROM clientas"), db.prepare("SELECT * FROM visitas"),
      db.prepare("SELECT * FROM visita_items"), db.prepare("SELECT * FROM productos"),
      db.prepare("SELECT * FROM gastos"),
    ]);
    const hoy = new Date().toISOString().slice(0, 10);
    return json({ fecha: hoy, clientas: c.results, visitas: v.results, items: i.results, productos: p.results, gastos: g.results }, 200, {
      "content-disposition": `attachment; filename="fichero-majos-${hoy}.json"`,
    });
  }

  return error("No encontrado.", 404);
}
