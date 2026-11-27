export type ClientaResumen = {
  id: number; nombre: string; telefono: string; visitas: number;
  ultima: string | null; primera: string | null; ultimo_servicio: string | null;
};
export type Item = { visita_id: number; producto_id: number | null; nombre: string; marca: string; cantidad: number; unidad: string; tipo?: string | null };
export type Visita = { id: number; fecha: string; servicio: string; notas: string; items: Item[] };
export type Clienta = { id: number; nombre: string; telefono: string; notas: string; visitas: Visita[] };
export type Producto = {
  id: number; tipo: "tintura" | "oxidante" | "otro"; marca: string; nombre: string; descripcion: string;
  unidad: "g" | "ml"; tamano: number; abierto: number; cerrados: number; minimo: number;
};
export type VisitaDia = { id: number; fecha: string; servicio: string; notas: string; clienta_id: number; nombre: string; items: Item[] };
