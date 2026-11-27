import { useEffect, useMemo, useState } from "react";
import { Minus, Plus, Search, X } from "lucide-react";
import { api } from "@/lib/api";
import type { Clienta, Pago, Producto } from "@/lib/tipos";
import { cantidad, colorProducto, fechaCorta, hoyIso, nombreProducto, sinTildes, totalStock } from "@/lib/util";
import { cn, ir } from "@/lib/navegacion";
import { Boton, Campo, Cargando, Hoja, MensajeError, Pantalla, Punto, Volver, avisar, claseInput, orden } from "@/ui";

const SERVICIOS = ["Tintura", "Raíz", "Mechas", "Baño de color", "Decoloración", "Corte", "Tratamiento"];

type Linea = { producto_id: number; cantidad: number };

const paso = (p: Producto) => (p.unidad === "ml" ? 10 : 5);
const inicial = (p: Producto) => (p.unidad === "ml" ? 60 : 30);

export function NuevaVisita({ clientaId, repetir }: { clientaId: number; repetir?: number }) {
  const [clienta, setClienta] = useState<Clienta | null>(null);
  const [productos, setProductos] = useState<Producto[] | null>(null);
  const [fecha, setFecha] = useState(hoyIso());
  const [servicios, setServicios] = useState<string[]>([]);
  const [otro, setOtro] = useState("");
  const [lineas, setLineas] = useState<Linea[]>([]);
  const [notas, setNotas] = useState("");
  const [cobro, setCobro] = useState("");
  const [pago, setPago] = useState<Pago>("");
  const [elegir, setElegir] = useState(false);
  const [buscar, setBuscar] = useState("");
  const [error, setError] = useState("");
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    Promise.all([api<Clienta>(`clientas/${clientaId}`), api<Producto[]>("productos")])
      .then(([c, p]) => {
        setClienta(c);
        setProductos(p);
        if (repetir) {
          const v = c.visitas.find((x) => x.id === repetir);
          if (v) usarVisita(v.id, c, p);
        }
      })
      .catch((e) => setError(e.message));
  }, [clientaId, repetir]);

  function usarVisita(visitaId: number, c = clienta, p = productos) {
    const v = c?.visitas.find((x) => x.id === visitaId);
    if (!v || !p) return;
    const activos = new Set(p.map((x) => x.id));
    setLineas(v.items.filter((i) => i.producto_id && activos.has(i.producto_id)).map((i) => ({ producto_id: i.producto_id!, cantidad: i.cantidad })));
    const conocidos = v.servicio.split(" + ").filter((s) => SERVICIOS.includes(s));
    const otros = v.servicio.split(" + ").filter((s) => s && !SERVICIOS.includes(s));
    setServicios([...conocidos, ...(otros.length ? ["Otro"] : [])]);
    setOtro(otros.join(" + "));
  }

  const porId = useMemo(() => new Map((productos || []).map((p) => [p.id, p])), [productos]);
  const ultimaConFormula = clienta?.visitas.find((v) => v.items.length > 0);

  const disponibles = useMemo(() => {
    const q = sinTildes(buscar.trim().toLowerCase());
    const usados = new Set(lineas.map((l) => l.producto_id));
    return (productos || []).filter((p) => !usados.has(p.id) && (!q || sinTildes(`${p.marca} ${p.nombre} ${p.descripcion}`.toLowerCase()).includes(q)));
  }, [productos, buscar, lineas]);

  const cambiar = (id: number, delta: number) =>
    setLineas((ls) => ls.map((l) => (l.producto_id === id ? { ...l, cantidad: Math.max(0, Math.round((l.cantidad + delta) * 10) / 10) } : l)));
  const fijar = (id: number, valor: string) =>
    setLineas((ls) => ls.map((l) => (l.producto_id === id ? { ...l, cantidad: Math.max(0, Number(valor.replace(",", ".")) || 0) } : l)));

  async function guardar() {
    setError("");
    const servicio = servicios.map((s) => (s === "Otro" ? otro.trim() : s)).filter(Boolean).join(" + ");
    if (!servicio && !lineas.length) return setError("Elegí el servicio o cargá lo que usaste.");
    setGuardando(true);
    try {
      const monto = cobro ? Number(cobro.replace(/\D/g, "")) : null;
      await api("visitas", { datos: { clienta_id: clientaId, fecha, servicio, notas, cobro: monto, pago, items: lineas.filter((l) => l.cantidad > 0) } });
      avisar("Visita guardada");
      ir(`/clienta/${clientaId}`, true);
    } catch (e) {
      setError((e as Error).message);
      setGuardando(false);
    }
  }

  if (error && !clienta) return <Pantalla><div className="px-5 pt-4"><Volver a={`/clienta/${clientaId}`} texto="Volver" /><p className="mt-6 text-[#a33a3a]">{error}</p></div></Pantalla>;
  if (!clienta || !productos) return <Pantalla angosta><Cargando filas={4} /></Pantalla>;

  return (
    <Pantalla angosta>
      <div className="px-4 pt-[max(env(safe-area-inset-top),8px)]">
        <Volver a={`/clienta/${clientaId}`} texto={clienta.nombre} />
      </div>
      <h1 className="entra px-5 pb-5 pt-1 text-[28px] leading-tight">Nueva visita</h1>

      <div className="flex flex-col gap-5 px-5">
        <div className="entra" style={orden(1)}>
        <Campo etiqueta="Fecha">
          <input type="date" className={claseInput} value={fecha} max={hoyIso()} onChange={(e) => setFecha(e.target.value || hoyIso())} />
        </Campo>
        </div>

        <div className="entra" style={orden(2)}>
          <p className="mb-2 text-[13px] font-medium text-gris">Servicio</p>
          <div className="flex flex-wrap gap-2">
            {[...SERVICIOS, "Otro"].map((s) => {
              const on = servicios.includes(s);
              return (
                <button key={s} onClick={() => setServicios((v) => (on ? v.filter((x) => x !== s) : [...v, s]))} aria-pressed={on}
                  className={cn("h-10 rounded-full border px-4 text-[14px] transition-[background-color,color,border-color,transform] duration-150 active:scale-[0.95]", on ? "border-tinta bg-tinta text-white" : "border-linea bg-white")}>
                  {s}
                </button>
              );
            })}
          </div>
          {servicios.includes("Otro") && (
            <input className={`${claseInput} despliega mt-2.5`} value={otro} onChange={(e) => setOtro(e.target.value)} placeholder="¿Qué servicio?" />
          )}
        </div>

        <div className="entra" style={orden(3)}>
          <div className="mb-2 flex items-baseline justify-between">
            <p className="text-[13px] font-medium text-gris">Qué usó</p>
            {ultimaConFormula && !repetir && lineas.length === 0 && (
              <button onClick={() => usarVisita(ultimaConFormula.id)} className="text-[13px] font-semibold text-malva">
                Usar la del {fechaCorta(ultimaConFormula.fecha)}
              </button>
            )}
          </div>
          <div className="rounded-[20px] border border-linea bg-white px-4">
            {lineas.map((l) => {
              const p = porId.get(l.producto_id);
              if (!p) return null;
              const queda = totalStock(p) - l.cantidad;
              return (
                <div key={l.producto_id} className="despliega flex items-center gap-2.5 border-b border-linea py-3">
                  <Punto color={colorProducto(p)} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[15px] font-medium">{nombreProducto(p)}</p>
                    <p className={cn("truncate text-[12px]", queda < 0 ? "text-alerta" : "text-gris")}>
                      {queda < 0 ? `Solo quedan ${cantidad(totalStock(p), p.unidad)}` : `Quedan ${cantidad(totalStock(p), p.unidad)}`}
                    </p>
                  </div>
                  <div className="flex items-center gap-1">
                    <button onClick={() => cambiar(p.id, -paso(p))} aria-label={`Menos ${p.nombre}`} className="grid size-9 place-items-center rounded-xl bg-rosa text-malva"><Minus className="size-4" aria-hidden /></button>
                    <label className="flex w-[64px] items-baseline justify-center gap-0.5">
                      <span className="sr-only">Cantidad de {p.nombre}</span>
                      <input inputMode="decimal" value={String(l.cantidad).replace(".", ",")} onChange={(e) => fijar(p.id, e.target.value)}
                        className="cifra w-9 bg-transparent text-right text-[16px] font-semibold outline-none" />
                      <span className="text-[13px] font-semibold">{p.unidad}</span>
                    </label>
                    <button onClick={() => cambiar(p.id, paso(p))} aria-label={`Más ${p.nombre}`} className="grid size-9 place-items-center rounded-xl bg-rosa text-malva"><Plus className="size-4" aria-hidden /></button>
                    <button onClick={() => setLineas((ls) => ls.filter((x) => x.producto_id !== p.id))} aria-label={`Sacar ${p.nombre}`} className="grid size-9 place-items-center text-gris"><X className="size-4" aria-hidden /></button>
                  </div>
                </div>
              );
            })}
            <button onClick={() => { setBuscar(""); setElegir(true); }} className="flex h-12 w-full items-center gap-2 text-[14px] font-semibold text-malva">
              <Plus className="size-4" aria-hidden /> Agregar producto del stock
            </button>
          </div>
          {lineas.length > 0 && <p className="mt-1.5 text-[12.5px] text-gris">Al guardar, se descuenta del tubo abierto. Si no alcanza, se abre el siguiente.</p>}
        </div>

        <div className="entra grid grid-cols-1 gap-4 sm:grid-cols-[minmax(0,1fr)_auto]" style={orden(4)}>
          <Campo etiqueta="Cuánto le cobraste">
            <span className="relative block">
              <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[16px] text-gris">$</span>
              <input className={`${claseInput} cifra pl-8`} inputMode="numeric" value={cobro} placeholder="0"
                onChange={(e) => { const d = e.target.value.replace(/\D/g, "").slice(0, 9); setCobro(d ? Number(d).toLocaleString("es-AR") : ""); }} />
            </span>
          </Campo>
          <div>
            <p className="mb-1.5 text-[13px] font-medium text-gris">Cómo pagó</p>
            <div className="flex h-12 gap-1 rounded-2xl border border-linea bg-white p-1" role="group" aria-label="Cómo pagó">
              {(["efectivo", "transferencia"] as const).map((x) => (
                <button key={x} type="button" aria-pressed={pago === x} onClick={() => setPago(pago === x ? "" : x)}
                  className={cn("flex-1 rounded-xl px-3.5 text-[14px] font-medium transition-[background-color,color,transform] duration-150 active:scale-[0.96]", pago === x ? "bg-tinta text-white" : "text-gris")}>
                  {x === "efectivo" ? "Efectivo" : "Transferencia"}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="entra" style={orden(5)}>
        <Campo etiqueta="Notas">
          <textarea className={`${claseInput} h-24 resize-none py-3`} value={notas} onChange={(e) => setNotas(e.target.value)} placeholder="Tiempo de pose, cómo quedó…" />
        </Campo>
        </div>

        <MensajeError texto={error} />
        <Boton onClick={guardar} cargando={guardando}>Guardar visita</Boton>
      </div>

      <Hoja abierta={elegir} alCerrar={() => setElegir(false)} titulo="Elegí del stock">
        {productos.length === 0 ? (
          <div className="py-6 text-center">
            <p className="text-[15px] text-gris">Todavía no cargaste productos en el stock.</p>
            <Boton variante="borde" className="mx-auto mt-4" onClick={() => ir("/stock/nuevo")}>Cargar productos</Boton>
          </div>
        ) : (
          <>
            <label className="sticky top-0 z-10 flex h-12 items-center gap-2.5 rounded-2xl border border-linea bg-white px-4">
              <Search className="size-[18px] text-gris" aria-hidden />
              <span className="sr-only">Buscar producto</span>
              <input value={buscar} onChange={(e) => setBuscar(e.target.value)} placeholder="Buscar tono o marca…" className="w-full bg-transparent text-[16px] outline-none" />
            </label>
            <ul className="mt-2">
              {disponibles.map((p) => (
                <li key={p.id}>
                  <button onClick={() => { setLineas((ls) => [...ls, { producto_id: p.id, cantidad: inicial(p) }]); setElegir(false); }}
                    className="flex w-full items-center gap-3 border-b border-linea py-3 text-left">
                    <Punto color={colorProducto(p)} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[15px] font-medium">{nombreProducto(p)}</span>
                      <span className="block truncate text-[12.5px] text-gris">{p.descripcion ? `${p.descripcion} · ` : ""}{cantidad(totalStock(p), p.unidad)}</span>
                    </span>
                  </button>
                </li>
              ))}
              {disponibles.length === 0 && <li className="py-6 text-center text-[14px] text-gris">No hay productos con ese nombre.</li>}
            </ul>
          </>
        )}
      </Hoja>
    </Pantalla>
  );
}
