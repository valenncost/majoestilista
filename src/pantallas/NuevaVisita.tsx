import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import type { Clienta, Pago } from "@/lib/tipos";
import { hoyIso, limpiarServicio } from "@/lib/util";
import { cn, ir } from "@/lib/navegacion";
import { Boton, Campo, Cargando, MensajeError, Pantalla, Volver, avisar, claseInput, orden } from "@/ui";

const SERVICIOS = ["Raíz", "Mechas", "Contorno mechas", "Balayage", "Contorno balayage", "Baño de color", "Corte"];

const formatoPlata = (n: number | null) => (n == null ? "" : n.toLocaleString("es-AR"));

// Nueva visita o editar una que ya está (si viene visitaId)
export function NuevaVisita({ clientaId, visitaId }: { clientaId: number; visitaId?: number }) {
  const [clienta, setClienta] = useState<Clienta | null>(null);
  const [fecha, setFecha] = useState(hoyIso());
  const [servicios, setServicios] = useState<string[]>([]);
  const [otro, setOtro] = useState("");
  const [notas, setNotas] = useState("");
  const [cobro, setCobro] = useState("");
  const [pago, setPago] = useState<Pago>("");
  const [error, setError] = useState("");
  const [guardando, setGuardando] = useState(false);
  const editando = visitaId != null;

  useEffect(() => {
    api<Clienta>(`clientas/${clientaId}`)
      .then((c) => {
        setClienta(c);
        if (!editando) return;
        const v = c.visitas.find((x) => x.id === visitaId);
        if (!v) return setError("No existe esa visita.");
        setFecha(v.fecha);
        const partes = limpiarServicio(v.servicio).split(" + ").filter(Boolean);
        const otros = partes.filter((s) => !SERVICIOS.includes(s));
        setServicios([...partes.filter((s) => SERVICIOS.includes(s)), ...(otros.length ? ["Otro"] : [])]);
        setOtro(otros.join(" + "));
        setNotas(v.notas);
        setCobro(formatoPlata(v.cobro));
        setPago(v.pago || "");
      })
      .catch((e) => setError(e.message));
  }, [clientaId, visitaId]);

  async function guardar() {
    setError("");
    const servicio = servicios.map((s) => (s === "Otro" ? otro.trim() : s)).filter(Boolean).join(" + ");
    if (!servicio && !notas.trim()) return setError("Elegí el servicio o escribí algo en notas.");
    setGuardando(true);
    try {
      const monto = cobro ? Number(cobro.replace(/\D/g, "")) : null;
      const datos = { clienta_id: clientaId, fecha, servicio, notas, cobro: monto, pago };
      if (editando) await api(`visitas/${visitaId}`, { metodo: "PUT", datos });
      else await api("visitas", { datos });
      avisar(editando ? "Cambios guardados" : "Visita guardada");
      ir(`/clienta/${clientaId}`, true);
    } catch (e) {
      setError((e as Error).message);
      setGuardando(false);
    }
  }

  if (error && !clienta) return <Pantalla><div className="px-5 pt-4"><Volver a={`/clienta/${clientaId}`} texto="Volver" /><p className="mt-6 text-[#a33a3a]">{error}</p></div></Pantalla>;
  if (!clienta) return <Pantalla angosta><Cargando filas={4} /></Pantalla>;

  return (
    <Pantalla angosta>
      <div className="px-4 pt-[max(env(safe-area-inset-top),8px)]">
        <Volver a={`/clienta/${clientaId}`} texto={clienta.nombre} />
      </div>
      <h1 className="entra px-5 pb-5 pt-1 text-[28px] leading-tight">{editando ? "Editar visita" : "Nueva visita"}</h1>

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

        <div className="entra grid grid-cols-1 gap-4 sm:grid-cols-[minmax(0,1fr)_auto]" style={orden(3)}>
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

        <div className="entra" style={orden(4)}>
          <Campo etiqueta="Notas">
            <textarea className={`${claseInput} h-32 resize-none py-3`} value={notas} onChange={(e) => setNotas(e.target.value)} placeholder="Qué usaste, tiempo de pose, cómo quedó…" />
          </Campo>
        </div>

        <MensajeError texto={error} />
        <Boton onClick={guardar} cargando={guardando}>{editando ? "Guardar cambios" : "Guardar visita"}</Boton>
      </div>
    </Pantalla>
  );
}
