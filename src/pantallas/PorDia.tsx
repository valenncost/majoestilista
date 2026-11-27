import { useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { api } from "@/lib/api";
import type { VisitaDia } from "@/lib/tipos";
import { cantidad, diaCorto, fechaConDia, hoyIso, mesAnio, aFecha, plata, sumarDias, textoPago } from "@/lib/util";
import { cn, ir } from "@/lib/navegacion";
import { Cargando, Inicial, Pantalla, Volver, orden } from "@/ui";

// Días pasados: quiénes vinieron y qué se usó
export function PorDia() {
  const [dia, setDia] = useState(() => sessionStorage.getItem("dia") || hoyIso());
  const [visitas, setVisitas] = useState<VisitaDia[] | null>(null);
  const [conVisitas, setConVisitas] = useState<Set<string>>(new Set());
  const hoy = hoyIso();

  // Semana de lunes a sábado del día elegido
  const semana = useMemo(() => {
    const f = aFecha(dia);
    const lunes = sumarDias(dia, -((f.getDay() + 6) % 7));
    return Array.from({ length: 6 }, (_, i) => sumarDias(lunes, i));
  }, [dia]);

  useEffect(() => {
    sessionStorage.setItem("dia", dia);
    setVisitas(null);
    api<VisitaDia[]>(`dia?fecha=${dia}`).then(setVisitas).catch(() => setVisitas([]));
  }, [dia]);
  useEffect(() => {
    api<{ fecha: string }[]>(`dias?desde=${semana[0]}&hasta=${semana[5]}`).then((r) => setConVisitas(new Set(r.map((x) => x.fecha)))).catch(() => {});
  }, [semana[0]]);

  const totalTintura = (visitas || []).flatMap((v) => v.items).filter((i) => i.unidad === "g").reduce((s, i) => s + i.cantidad, 0);

  return (
    <Pantalla>
      <div className="px-4 pt-[max(env(safe-area-inset-top),8px)]"><Volver a="/" texto="Clientas" /></div>
      <div className="entra flex items-end justify-between px-5 pb-4 pt-1">
        <div>
          <h1 className="text-[28px] leading-tight">Por día</h1>
          <p className="mt-1 text-[13px] text-gris">{mesAnio(dia)}</p>
        </div>
        <label className="text-[13px] font-semibold text-malva">
          <span className="sr-only">Elegir otro día</span>
          <input type="date" value={dia} max={hoy} onChange={(e) => e.target.value && setDia(e.target.value)}
            className="h-10 rounded-full border border-linea bg-white px-3 text-[13px]" />
        </label>
      </div>

      <div className="entra flex items-center gap-1.5 px-3 md:max-w-2xl" style={orden(1)}>
        <button onClick={() => setDia(sumarDias(semana[0], -7))} aria-label="Semana anterior" className="grid size-9 shrink-0 place-items-center text-gris"><ChevronLeft className="size-5" aria-hidden /></button>
        {semana.map((d) => {
          const futuro = d > hoy;
          return (
            <button key={d} onClick={() => setDia(d)} disabled={futuro} aria-pressed={d === dia}
              className={cn("flex h-[62px] flex-1 flex-col items-center justify-center rounded-2xl border text-[12px] transition-[background-color,color,border-color,transform] duration-200 active:scale-[0.94]",
                d === dia ? "border-tinta bg-tinta text-white/70" : "border-linea bg-white text-gris", futuro && "opacity-35")}>
              {diaCorto(d)}
              <span className={cn("cifra text-[17px] font-semibold", d === dia ? "text-white" : "text-tinta")}>{Number(d.slice(8))}</span>
              <span className={cn("mt-0.5 size-[5px] rounded-full", conVisitas.has(d) ? (d === dia ? "bg-white" : "bg-malva") : "bg-transparent")} />
            </button>
          );
        })}
        <button onClick={() => setDia(sumarDias(semana[0], 7) > hoy ? hoy : sumarDias(semana[0], 7))} disabled={semana[5] >= hoy} aria-label="Semana siguiente" className="grid size-9 shrink-0 place-items-center text-gris disabled:opacity-30"><ChevronRight className="size-5" aria-hidden /></button>
      </div>

      <h2 className="px-5 pt-5 text-[16px] font-semibold tracking-normal">{fechaConDia(dia)}</h2>
      {visitas && visitas.length > 0 && (
        <p className="px-5 pt-0.5 text-[13px] text-gris">
          {visitas.length === 1 ? "1 clienta" : `${visitas.length} clientas`}{totalTintura > 0 ? ` · ${cantidad(totalTintura, "g")} de tintura` : ""}
        </p>
      )}

      {!visitas && <Cargando filas={3} />}
      {visitas && visitas.length === 0 && <p className="entra px-5 py-8 text-[15px] text-gris">Ese día no hay visitas anotadas.</p>}
      <ul className="mt-2 md:grid md:grid-cols-2 md:gap-x-6 md:px-5">
        {(visitas || []).map((v, n) => (
          <li key={v.id} className="entra" style={orden(n)}>
            <button onClick={() => ir(`/clienta/${v.clienta_id}`)} className="flex w-full items-center gap-3 border-b border-linea px-5 py-3 text-left md:rounded-xl md:px-3 md:hover:bg-rosa/40">
              <Inicial nombre={v.nombre} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[16px] font-medium">{v.nombre}</span>
                <span className="block truncate text-[13px] text-gris">
                  {[v.servicio, v.items.map((i) => `${i.nombre} ${cantidad(i.cantidad, i.unidad)}`).join(" + ")].filter(Boolean).join(" · ") || "Visita"}
                </span>
              </span>
              {(v.cobro != null || v.pago) && (
                <span className="shrink-0 text-right">
                  {v.cobro != null && <span className="cifra block text-[15px] font-semibold">{plata(v.cobro)}</span>}
                  {v.pago && <span className="block text-[12px] text-gris">{textoPago(v.pago)}</span>}
                </span>
              )}
            </button>
          </li>
        ))}
      </ul>
    </Pantalla>
  );
}
