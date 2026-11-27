import type { Producto } from "./tipos";

// ---------- fechas ----------
const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const MESES_CORTOS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
const DIAS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
const DIAS_CORTOS = ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"];

export const aFecha = (iso: string) => {
  const [a, m, d] = iso.split("-").map(Number);
  return new Date(a, m - 1, d);
};
export const aIso = (f: Date) =>
  `${f.getFullYear()}-${String(f.getMonth() + 1).padStart(2, "0")}-${String(f.getDate()).padStart(2, "0")}`;
export const hoyIso = () => aIso(new Date());
export const sumarDias = (iso: string, n: number) => { const f = aFecha(iso); f.setDate(f.getDate() + n); return aIso(f); };
export const diasEntre = (a: string, b: string) => Math.round((aFecha(b).getTime() - aFecha(a).getTime()) / 864e5);

export const fechaCorta = (iso: string) => { const f = aFecha(iso); return `${f.getDate()} ${MESES_CORTOS[f.getMonth()]}`; };
export const fechaLarga = (iso: string) => {
  const f = aFecha(iso);
  const anio = f.getFullYear() !== new Date().getFullYear() ? ` de ${f.getFullYear()}` : "";
  return `${f.getDate()} de ${MESES[f.getMonth()]}${anio}`;
};
export const fechaConDia = (iso: string) => { const f = aFecha(iso); return `${DIAS[f.getDay()][0].toUpperCase()}${DIAS[f.getDay()].slice(1)} ${fechaLarga(iso)}`; };
export const diaCorto = (iso: string) => DIAS_CORTOS[aFecha(iso).getDay()];
export const mesAnio = (iso: string) => { const f = aFecha(iso); return `${MESES[f.getMonth()][0].toUpperCase()}${MESES[f.getMonth()].slice(1)} ${f.getFullYear()}`; };

// Cada cuánto viene, en días (promedio entre la primera y la última visita)
export function frecuenciaDias(primera: string | null, ultima: string | null, visitas: number) {
  if (!primera || !ultima || visitas < 2) return null;
  const d = diasEntre(primera, ultima) / (visitas - 1);
  return d >= 1 ? d : null;
}
export function textoFrecuencia(dias: number) {
  if (dias < 10) return `${Math.round(dias)} días`;
  const sem = Math.round(dias / 7);
  if (sem < 9) return `${sem} semanas`;
  const meses = Math.round(dias / 30);
  return meses === 1 ? "1 mes" : `${meses} meses`;
}
// "Hace X sem" cuando ya pasó bastante más de lo que suele tardar en volver
export function avisoAusencia(primera: string | null, ultima: string | null, visitas: number) {
  const f = frecuenciaDias(primera, ultima, visitas);
  if (!f || !ultima) return null;
  const pasaron = diasEntre(ultima, hoyIso());
  if (pasaron < Math.max(f * 1.3, f + 7)) return null;
  return pasaron < 14 ? `Hace ${pasaron} días` : `Hace ${Math.round(pasaron / 7)} sem`;
}

// ---------- nombres ----------
export const sinTildes = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "");
export const letraDe = (nombre: string) => {
  const l = nombre.trim().charAt(0).toUpperCase();
  if (l === "Ñ") return "Ñ";
  const base = sinTildes(l);
  return /[A-Z]/.test(base) ? base : "#";
};
export const iniciales = (nombre: string) =>
  nombre.trim().split(/\s+/).slice(0, 2).map((p) => p[0]?.toUpperCase() || "").join("");
export const ordenar = <T extends { nombre: string }>(lista: T[]) =>
  [...lista].sort((a, b) => a.nombre.localeCompare(b.nombre, "es", { sensitivity: "base" }));

// ---------- WhatsApp (números de Argentina) ----------
export function numeroWhatsApp(tel: string) {
  let d = tel.replace(/\D/g, "");
  if (!d) return null;
  if (d.startsWith("00")) d = d.slice(2);
  if (d.startsWith("54")) {
    d = d.slice(2);
    if (d.startsWith("9")) d = d.slice(1);
  }
  if (d.startsWith("0")) d = d.slice(1);
  // Saca el 15 después de la característica (2, 3 o 4 cifras)
  if (d.length === 12) {
    for (const largo of [2, 3, 4]) {
      if (d.slice(largo, largo + 2) === "15") { d = d.slice(0, largo) + d.slice(largo + 2); break; }
    }
  }
  if (d.length !== 10) return null;
  return `549${d}`;
}
export const linkWhatsApp = (tel: string) => {
  const n = numeroWhatsApp(tel);
  return n ? `https://wa.me/${n}` : null;
};

// ---------- stock ----------
export const cantidad = (n: number, unidad: string) => `${Number.isInteger(n) ? n : n.toFixed(1).replace(".", ",")} ${unidad}`;
export const totalStock = (p: Producto) => p.abierto + p.cerrados * p.tamano;
export const quedaPoco = (p: Producto) => totalStock(p) <= p.minimo;
export function detalleStock(p: Producto) {
  const partes: string[] = [];
  if (p.abierto > 0) partes.push(`abierto ${cantidad(p.abierto, p.unidad)}`);
  partes.push(p.cerrados === 1 ? "1 cerrado" : `${p.cerrados} cerrados`);
  return partes.join(" · ");
}
export const nombreProducto = (p: { marca: string; nombre: string }) => [p.marca, p.nombre].filter(Boolean).join(" ");

// Color aproximado según la altura del tono (7/1 → 7, rubio medio)
const ALTURAS = ["#1b1612", "#231b16", "#33261d", "#432f22", "#563c2a", "#6b4c34", "#86613f", "#a17a52", "#bd9a6c", "#d8bb8d", "#e9d4ae"];
export function colorProducto(p: { tipo?: string | null; nombre: string }) {
  if (p.tipo === "oxidante") return "#ece7de";
  const m = p.nombre.match(/^\s*(\d{1,2})/);
  if (!m) return "#d9c7d1";
  const n = Math.min(10, Math.max(1, Number(m[1])));
  return ALTURAS[n];
}

// Plata: 25000 → "$ 25.000"
export const plata = (n: number) => `$ ${Math.round(n).toLocaleString("es-AR")}`;
export const textoPago = (p: string) => (p === "efectivo" ? "Efectivo" : p === "transferencia" ? "Transferencia" : "");
