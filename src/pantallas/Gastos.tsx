import { useCallback, useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { api } from "@/lib/api";
import type { Gasto } from "@/lib/tipos";
import { fechaCorta, fechaLarga, finDeMes, hoyIso, moverMes, nombreMes, plata } from "@/lib/util";
import { cn } from "@/lib/navegacion";
import { Boton, BotonFlotante, Campo, Cargando, Encabezado, Hoja, MensajeError, Pantalla, Tabs, avisar, claseInput, orden } from "@/ui";

export const CATEGORIAS = ["Productos", "Luz", "Alquiler", "Agua y gas", "Internet y celu", "Herramientas", "Otro"];

// Gastos del local: se anotan a mano y se restan en Estadísticas
export function Gastos() {
  const mesHoy = hoyIso().slice(0, 7);
  const [mes, setMes] = useState(() => sessionStorage.getItem("mes-gastos") || mesHoy);
  const [gastos, setGastos] = useState<Gasto[] | null>(null);
  const [error, setError] = useState("");
  const [abierto, setAbierto] = useState<Gasto | "nuevo" | null>(null);

  const cargar = useCallback(() => {
    api<Gasto[]>(`gastos?desde=${mes}-01&hasta=${finDeMes(mes)}`).then(setGastos).catch((e) => setError(e.message));
  }, [mes]);

  useEffect(() => {
    sessionStorage.setItem("mes-gastos", mes);
    setGastos(null);
    cargar();
  }, [mes]);

  const total = (gastos || []).reduce((s, g) => s + g.monto, 0);
  const porCategoria = useMemo(() => {
    const m = new Map<string, number>();
    for (const g of gastos || []) m.set(g.categoria, (m.get(g.categoria) || 0) + g.monto);
    return [...m.entries()].sort((a, b) => b[1] - a[1]);
  }, [gastos]);

  return (
    <Pantalla conTabs>
      <Encabezado titulo="Gastos" bajada="Luz, productos, alquiler y todo lo que sale" logo />

      <div className="entra flex items-center justify-between px-3 md:max-w-xl" style={orden(1)}>
        <button onClick={() => setMes(moverMes(mes, -1))} aria-label="Mes anterior" className="grid size-11 place-items-center text-gris"><ChevronLeft className="size-5" aria-hidden /></button>
        <p className="text-[17px] font-semibold">{nombreMes(mes)}</p>
        <button onClick={() => setMes(moverMes(mes, 1))} disabled={mes >= mesHoy} aria-label="Mes siguiente" className="grid size-11 place-items-center text-gris disabled:opacity-30"><ChevronRight className="size-5" aria-hidden /></button>
      </div>

      {error && <p className="px-5 py-6 text-[15px] text-[#a33a3a]">{error}</p>}
      {!gastos && !error && <Cargando filas={3} />}

      {gastos && (
        <div className="flex flex-col gap-3 px-5 pt-2 md:grid md:grid-cols-2 md:items-start">
          <section className="entra rounded-[22px] bg-tinta px-5 py-5 text-white" style={orden(2)}>
            <p className="text-[13px] text-white/60">Gastado en el mes</p>
            <p className="cifra mt-1 text-[36px] font-semibold leading-none">{plata(total)}</p>
            {porCategoria.length > 0 && (
              <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-[13px]">
                {porCategoria.map(([c, n]) => (
                  <span key={c}>{c} <b className="cifra font-semibold">{plata(n)}</b></span>
                ))}
              </div>
            )}
          </section>

          <section className="entra rounded-[20px] border border-linea bg-white px-4 pb-1 pt-4" style={orden(3)}>
            <h2 className="text-[15px] font-semibold tracking-normal">Anotados</h2>
            {gastos.length === 0 && <p className="py-4 text-[14px] text-gris">Este mes no hay gastos anotados.</p>}
            <ul className="mt-1">
              {gastos.map((g) => (
                <li key={g.id}>
                  <button onClick={() => setAbierto(g)} className="flex w-full items-center gap-3 border-b border-linea py-3 text-left last:border-0">
                    <span className="w-14 shrink-0 text-[13px] text-gris">{fechaCorta(g.fecha)}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[15px]">{g.categoria}</span>
                      {g.detalle && <span className="block truncate text-[13px] text-gris">{g.detalle}</span>}
                    </span>
                    <span className="cifra text-[15px] font-semibold">{plata(g.monto)}</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        </div>
      )}

      <BotonFlotante onClick={() => setAbierto("nuevo")}><Plus className="size-5" aria-hidden /> Anotar gasto</BotonFlotante>
      <FormGasto
        gasto={abierto}
        mes={mes}
        alCerrar={() => setAbierto(null)}
        alGuardar={() => { setAbierto(null); cargar(); }}
      />
      <Tabs />
    </Pantalla>
  );
}

function FormGasto({ gasto, mes, alCerrar, alGuardar }: { gasto: Gasto | "nuevo" | null; mes: string; alCerrar: () => void; alGuardar: () => void }) {
  const editando = gasto && gasto !== "nuevo" ? gasto : null;
  const [monto, setMonto] = useState("");
  const [categoria, setCategoria] = useState("Productos");
  const [detalle, setDetalle] = useState("");
  const [fecha, setFecha] = useState(hoyIso());
  const [error, setError] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [borrar, setBorrar] = useState(false);

  useEffect(() => {
    if (!gasto) return;
    setError(""); setGuardando(false); setBorrar(false);
    if (gasto === "nuevo") {
      setMonto(""); setCategoria("Productos"); setDetalle("");
      // Si está mirando un mes pasado, propone el último día de ese mes
      setFecha(mes === hoyIso().slice(0, 7) ? hoyIso() : finDeMes(mes));
    } else {
      setMonto(gasto.monto.toLocaleString("es-AR")); setCategoria(gasto.categoria); setDetalle(gasto.detalle); setFecha(gasto.fecha);
    }
  }, [gasto]);

  async function guardar() {
    setError("");
    const n = Number(monto.replace(/\D/g, ""));
    if (!n) return setError("Poné cuánto gastaste.");
    setGuardando(true);
    try {
      const datos = { monto: n, categoria, detalle, fecha };
      if (editando) await api(`gastos/${editando.id}`, { metodo: "PUT", datos });
      else await api("gastos", { datos });
      avisar(editando ? "Cambios guardados" : "Gasto anotado");
      alGuardar();
    } catch (e) {
      setError((e as Error).message);
      setGuardando(false);
    }
  }

  async function eliminar() {
    if (!editando) return;
    if (!borrar) return setBorrar(true);
    setGuardando(true);
    try {
      await api(`gastos/${editando.id}`, { metodo: "DELETE" });
      avisar("Gasto borrado");
      alGuardar();
    } catch (e) {
      setError((e as Error).message);
      setGuardando(false);
    }
  }

  return (
    <Hoja abierta={!!gasto} alCerrar={alCerrar} titulo={editando ? "Editar gasto" : "Anotar gasto"}>
      <div className="flex flex-col gap-4 pb-2">
        <Campo etiqueta="Cuánto">
          <span className="relative block">
            <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[16px] text-gris">$</span>
            <input className={`${claseInput} cifra pl-8`} inputMode="numeric" value={monto} placeholder="0" autoFocus={!editando}
              onChange={(e) => { const d = e.target.value.replace(/\D/g, "").slice(0, 10); setMonto(d ? Number(d).toLocaleString("es-AR") : ""); }} />
          </span>
        </Campo>

        <div>
          <p className="mb-2 text-[13px] font-medium text-gris">En qué</p>
          <div className="flex flex-wrap gap-2">
            {CATEGORIAS.map((c) => (
              <button key={c} type="button" onClick={() => setCategoria(c)} aria-pressed={categoria === c}
                className={cn("h-10 rounded-full border px-4 text-[14px] transition-[background-color,color,border-color,transform] duration-150 active:scale-[0.95]", categoria === c ? "border-tinta bg-tinta text-white" : "border-linea bg-white")}>
                {c}
              </button>
            ))}
          </div>
        </div>

        <Campo etiqueta="Detalle (opcional)">
          <input className={claseInput} value={detalle} onChange={(e) => setDetalle(e.target.value)} placeholder="Ej: 3 tinturas, oxidante, factura de luz…" />
        </Campo>

        <Campo etiqueta="Fecha" ayuda={fecha !== hoyIso() ? fechaLarga(fecha) : undefined}>
          <input type="date" className={claseInput} value={fecha} max={hoyIso()} onChange={(e) => setFecha(e.target.value || hoyIso())} />
        </Campo>

        <MensajeError texto={error} />
        <Boton onClick={guardar} cargando={guardando}>{editando ? "Guardar cambios" : "Anotar gasto"}</Boton>
        {editando && (
          <Boton variante="peligro" onClick={eliminar} disabled={guardando}>{borrar ? "Tocá de nuevo para borrarlo" : "Borrar gasto"}</Boton>
        )}
      </div>
    </Hoja>
  );
}
