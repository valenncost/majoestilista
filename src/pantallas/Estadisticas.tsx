import { useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { ir } from "@/lib/navegacion";
import { api } from "@/lib/api";
import type { Gasto, Pago } from "@/lib/tipos";
import { finDeMes, hoyIso, limpiarServicio, moverMes, nombreMes, plata } from "@/lib/util";
import { Cargando, Encabezado, Pantalla, Tabs, orden } from "@/ui";

type Fila = { fecha: string; servicio: string; cobro: number | null; pago: Pago; clienta_id: number };

const MESES_CORTOS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

const plataCorta = (n: number) => (n >= 1e6 ? `$${(n / 1e6).toFixed(1).replace(".", ",")}M` : n >= 1000 ? `$${Math.round(n / 1000)}k` : `$${n}`);

export function Estadisticas() {
  const mesHoy = hoyIso().slice(0, 7);
  const [mes, setMes] = useState(() => sessionStorage.getItem("mes-estad") || mesHoy);
  const [filas, setFilas] = useState<Fila[] | null>(null);
  const [gastos, setGastos] = useState<Gasto[] | null>(null);
  const [nuevas, setNuevas] = useState(0);
  const [error, setError] = useState("");
  const desde6 = moverMes(mes, -5);

  useEffect(() => {
    sessionStorage.setItem("mes-estad", mes);
    setFilas(null);
    setGastos(null);
    api<Fila[]>(`estadisticas?desde=${desde6}-01&hasta=${finDeMes(mes)}`).then(setFilas).catch((e) => setError(e.message));
    api<Gasto[]>(`gastos?desde=${desde6}-01&hasta=${finDeMes(mes)}`).then(setGastos).catch(() => setGastos([]));
    api<unknown[]>(`nuevas?desde=${mes}-01&hasta=${finDeMes(mes)}`).then((r) => setNuevas(r.length)).catch(() => setNuevas(0));
  }, [mes]);

  const datos = useMemo(() => {
    if (!filas || !gastos) return null;
    const gastoDe = (m: string) => gastos.filter((g) => g.fecha.startsWith(m)).reduce((s, g) => s + g.monto, 0);
    const delMes = filas.filter((f) => f.fecha.startsWith(mes));
    const total = delMes.reduce((s, f) => s + (f.cobro || 0), 0);
    const efectivo = delMes.filter((f) => f.pago === "efectivo").reduce((s, f) => s + (f.cobro || 0), 0);
    const transferencia = delMes.filter((f) => f.pago === "transferencia").reduce((s, f) => s + (f.cobro || 0), 0);
    const conCobro = delMes.filter((f) => f.cobro != null && f.cobro > 0);
    const clientas = new Set(delMes.map((f) => f.clienta_id)).size;

    const porServicio = new Map<string, { veces: number }>();
    for (const f of delMes) {
      for (const s of (limpiarServicio(f.servicio) || "Sin servicio").split(" + ")) {
        const x = porServicio.get(s) || { veces: 0 };
        x.veces++;
        porServicio.set(s, x);
      }
    }
    const servicios = [...porServicio.entries()].sort((a, b) => b[1].veces - a[1].veces);

    const meses = Array.from({ length: 6 }, (_, i) => {
      const m = moverMes(desde6, i);
      return { mes: m, total: filas.filter((f) => f.fecha.startsWith(m)).reduce((s, f) => s + (f.cobro || 0), 0), gastos: gastoDe(m) };
    });

    const porCategoria = new Map<string, number>();
    for (const g of gastos.filter((g) => g.fecha.startsWith(mes))) porCategoria.set(g.categoria, (porCategoria.get(g.categoria) || 0) + g.monto);

    return {
      gastado: gastoDe(mes), categorias: [...porCategoria.entries()].sort((a, b) => b[1] - a[1]),
      total, efectivo, transferencia, visitas: delMes.length, clientas,
      promedio: conCobro.length ? Math.round(conCobro.reduce((s, f) => s + (f.cobro || 0), 0) / conCobro.length) : 0,
      sinCobro: delMes.length - conCobro.length, servicios, meses,
    };
  }, [filas, gastos, mes]);

  const maxMes = datos ? Math.max(1, ...datos.meses.map((m) => Math.max(m.total, m.gastos))) : 1;
  const quedo = datos ? datos.total - datos.gastado : 0;
  const sinPago = datos ? datos.total - datos.efectivo - datos.transferencia : 0;

  return (
    <Pantalla conTabs>
      <Encabezado titulo="Estadísticas" bajada="Plata, gastos y visitas de cada mes" logo />

      <div className="entra flex items-center justify-between px-3 md:max-w-xl" style={orden(1)}>
        <button onClick={() => setMes(moverMes(mes, -1))} aria-label="Mes anterior" className="grid size-11 place-items-center text-gris"><ChevronLeft className="size-5" aria-hidden /></button>
        <p className="text-[17px] font-semibold">{nombreMes(mes)}</p>
        <button onClick={() => setMes(moverMes(mes, 1))} disabled={mes >= mesHoy} aria-label="Mes siguiente" className="grid size-11 place-items-center text-gris disabled:opacity-30"><ChevronRight className="size-5" aria-hidden /></button>
      </div>

      {error && <p className="px-5 py-6 text-[15px] text-[#a33a3a]">{error}</p>}
      {!datos && !error && <Cargando filas={3} />}

      {datos && (
        <div className="flex flex-col gap-3 px-5 pt-2 md:grid md:grid-cols-2 md:items-start">
          <section className="entra rounded-[22px] bg-tinta px-5 py-5 text-white" style={orden(2)}>
            <p className="text-[13px] text-white/60">Cobrado en el mes</p>
            <p className="cifra mt-1 text-[36px] font-semibold leading-none">{plata(datos.total)}</p>
            {datos.total > 0 && (
              <>
                <div className="mt-4 flex h-2.5 overflow-hidden rounded-full bg-white/15">
                  <span className="bg-[#e7b9cf]" style={{ width: `${(datos.efectivo / datos.total) * 100}%` }} />
                  <span className="bg-white" style={{ width: `${(datos.transferencia / datos.total) * 100}%` }} />
                </div>
                <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-[13px]">
                  <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-full bg-[#e7b9cf]" />Efectivo <b className="cifra font-semibold">{plata(datos.efectivo)}</b></span>
                  <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-full bg-white" />Transferencia <b className="cifra font-semibold">{plata(datos.transferencia)}</b></span>
                  {sinPago > 0 && <span className="text-white/60">Sin forma de pago {plata(sinPago)}</span>}
                </div>
              </>
            )}
            <div className="mt-4 grid grid-cols-2 gap-3 border-t border-white/15 pt-4">
              <button onClick={() => ir("/gastos")} className="text-left">
                <p className="text-[13px] text-white/60">Gastos</p>
                <p className="cifra mt-0.5 text-[20px] font-semibold">− {plata(datos.gastado)}</p>
              </button>
              <div>
                <p className="text-[13px] text-white/60">Te quedó</p>
                <p className={`cifra mt-0.5 text-[20px] font-semibold ${quedo < 0 ? "text-[#f3a6a6]" : "text-[#e7b9cf]"}`}>{quedo < 0 ? `− ${plata(-quedo)}` : plata(quedo)}</p>
              </div>
            </div>
          </section>

          <div className="entra grid grid-cols-2 gap-2.5 sm:grid-cols-4" style={orden(3)}>
            {[
              ["Visitas", String(datos.visitas)],
              ["Clientas", String(datos.clientas)],
              ["Nuevas", String(nuevas)],
              ["Promedio", datos.promedio ? plata(datos.promedio) : "—"],
            ].map(([t, v]) => (
              <div key={t} className="rounded-2xl border border-linea bg-white px-3.5 py-3">
                <p className="text-[12px] text-gris">{t}</p>
                <p className="cifra mt-0.5 truncate text-[18px] font-semibold">{v}</p>
              </div>
            ))}
            {datos.sinCobro > 0 && (
              <p className="col-span-2 -mt-0.5 sm:col-span-4 text-[12.5px] text-gris">
                {datos.sinCobro === 1 ? "1 visita no tiene cobro anotado." : `${datos.sinCobro} visitas no tienen cobro anotado.`}
              </p>
            )}
          </div>

          <section className="entra rounded-[20px] border border-linea bg-white p-4" style={orden(4)}>
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-[15px] font-semibold tracking-normal">Últimos 6 meses</h2>
              <span className="flex gap-3 text-[12px] text-gris">
                <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-malva" />Cobrado</span>
                <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-gris/35" />Gastos</span>
              </span>
            </div>
            <div className="mt-4 flex h-36 items-end gap-2">
              {datos.meses.map((m) => (
                <button key={m.mes} onClick={() => setMes(m.mes)} className="flex h-full flex-1 flex-col items-center justify-end gap-1.5" aria-label={`${nombreMes(m.mes)}: cobrado ${plata(m.total)}, gastos ${plata(m.gastos)}`}>
                  <span className="cifra text-[10.5px] text-gris">{m.total ? plataCorta(m.total) : ""}</span>
                  <span className="flex h-full w-full max-w-12 items-end justify-center gap-[3px]">
                    <span className={`w-3/5 rounded-t-lg transition-[height] duration-300 ${m.mes === mes ? "bg-malva" : "bg-rosa-2"}`}
                      style={{ height: `${Math.max(m.total ? 4 : 2, (m.total / maxMes) * 100)}%` }} />
                    <span className="w-2/5 rounded-t-md bg-gris/35 transition-[height] duration-300"
                      style={{ height: `${m.gastos ? Math.max(3, (m.gastos / maxMes) * 100) : 0}%` }} />
                  </span>
                  <span className={`text-[12px] ${m.mes === mes ? "font-semibold text-tinta" : "text-gris"}`}>{MESES_CORTOS[Number(m.mes.slice(5)) - 1]}</span>
                </button>
              ))}
            </div>
          </section>

          <section className="entra rounded-[20px] border border-linea bg-white px-4 pb-1 pt-4" style={orden(5)}>
            <h2 className="text-[15px] font-semibold tracking-normal">Por servicio</h2>
            {datos.servicios.length === 0 && <p className="py-4 text-[14px] text-gris">Este mes no hay visitas anotadas.</p>}
            <ul className="mt-1">
              {datos.servicios.map(([s, x]) => (
                <li key={s} className="flex items-center gap-3 border-b border-linea py-3 last:border-0">
                  <span className="min-w-0 flex-1 truncate text-[15px]">{s}</span>
                  <span className="cifra text-[14.5px] font-semibold">{x.veces === 1 ? "1 vez" : `${x.veces} veces`}</span>
                </li>
              ))}
            </ul>
          </section>

          {datos.categorias.length > 0 && (
            <section className="entra rounded-[20px] border border-linea bg-white px-4 pb-1 pt-4" style={orden(6)}>
              <h2 className="text-[15px] font-semibold tracking-normal">En qué se fue la plata</h2>
              <ul className="mt-1">
                {datos.categorias.map(([c, n]) => (
                  <li key={c} className="border-b border-linea py-3 last:border-0">
                    <div className="flex items-center gap-3">
                      <span className="min-w-0 flex-1 truncate text-[15px]">{c}</span>
                      <span className="cifra text-[14.5px] font-semibold">{plata(n)}</span>
                    </div>
                    <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-rosa">
                      <span className="block h-full rounded-full bg-malva" style={{ width: `${(n / datos.gastado) * 100}%` }} />
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}

      <Tabs />
    </Pantalla>
  );
}
