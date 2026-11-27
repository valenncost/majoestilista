import { useEffect, useState, type FormEvent } from "react";
import { Pencil, Trash2 } from "lucide-react";
import { api } from "@/lib/api";
import type { Clienta, Visita } from "@/lib/tipos";
import { cantidad, colorProducto, fechaCorta, fechaLarga, frecuenciaDias, linkWhatsApp, nombreProducto, plata, textoFrecuencia, textoPago } from "@/lib/util";
import { ir } from "@/lib/navegacion";
import { Boton, BotonFlotante, Campo, Cargando, CargandoFicha, Inicial, MensajeError, Pantalla, Punto, Volver, avisar, claseInput, orden } from "@/ui";

function IconoWhatsApp() {
  return (
    <svg viewBox="0 0 24 24" className="size-5" fill="currentColor" aria-hidden>
      <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm5.3 14.2c-.2.6-1.3 1.2-1.8 1.2-.5.1-1 .2-3.3-.7-2.8-1.1-4.5-4-4.7-4.2-.1-.2-1.1-1.5-1.1-2.9s.7-2 1-2.3c.2-.3.5-.3.7-.3h.5c.2 0 .4 0 .6.5l.8 2c.1.2.1.4 0 .5l-.4.6-.4.4c-.1.2-.3.3-.1.6.2.3.8 1.3 1.7 2.1 1.2 1 2.1 1.3 2.4 1.5.3.1.5.1.6-.1l.9-1.1c.2-.3.4-.2.7-.1l1.9.9c.3.1.5.2.5.3.1.2.1.7-.1 1.3z" />
    </svg>
  );
}

function Formula({ visita }: { visita: Visita }) {
  if (!visita.items.length) return null;
  return (
    <ul className="mt-3 flex flex-col gap-1.5">
      {visita.items.map((i, n) => (
        <li key={n} className="flex items-center gap-2.5 text-[14.5px]">
          <Punto color={colorProducto(i)} />
          <span className="min-w-0 flex-1 truncate">{nombreProducto(i)}</span>
          <span className="cifra font-semibold">{cantidad(i.cantidad, i.unidad)}</span>
        </li>
      ))}
    </ul>
  );
}

export function FichaClienta({ id }: { id: number }) {
  const [c, setC] = useState<Clienta | null>(null);
  const [error, setError] = useState("");
  const [abierta, setAbierta] = useState<number | null>(null);

  const cargar = () => api<Clienta>(`clientas/${id}`).then(setC).catch((e) => setError(e.message));
  useEffect(() => { cargar(); }, [id]);

  async function borrarVisita(v: Visita) {
    if (!confirm(`¿Borrar la visita del ${fechaLarga(v.fecha)}? Lo que se usó vuelve al stock.`)) return;
    await api(`visitas/${v.id}`, { metodo: "DELETE" });
    avisar("Visita borrada");
    cargar();
  }

  if (error) return <Pantalla><div className="px-5 pt-4"><Volver a="/" texto="Clientas" /><p className="mt-6 text-[#a33a3a]">{error}</p></div></Pantalla>;
  if (!c) return <Pantalla><CargandoFicha /></Pantalla>;

  const ultima = c.visitas[0];
  const primera = c.visitas[c.visitas.length - 1];
  const frec = frecuenciaDias(primera?.fecha ?? null, ultima?.fecha ?? null, c.visitas.length);
  const wa = c.telefono ? linkWhatsApp(c.telefono) : null;

  return (
    <Pantalla>
      <div className="flex items-center justify-between px-4 pt-[max(env(safe-area-inset-top),8px)]">
        <Volver a="/" texto="Clientas" />
        <button onClick={() => ir(`/clienta/${c.id}/editar`)} className="flex h-11 items-center gap-1.5 px-2 text-[14px] font-medium text-gris">
          <Pencil className="size-4" aria-hidden /> Editar
        </button>
      </div>

      <div className="md:grid md:grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)] md:items-start md:gap-8">
      <div className="md:sticky md:top-4">
      <div className="flex items-center gap-3.5 px-5 pb-4 pt-1">
        <Inicial nombre={c.nombre} grande />
        <div className="min-w-0">
          <h1 className="entra text-[26px] leading-[1.1]" style={orden(1)}>{c.nombre}</h1>
          {c.telefono && <p className="entra mt-0.5 text-[14px] text-gris" style={orden(2)}>{c.telefono}</p>}
        </div>
      </div>

      {wa && (
        <a href={wa} target="_blank" rel="noopener" style={orden(3)} className="entra mx-5 mb-3 flex h-12 items-center justify-center gap-2 rounded-2xl bg-wa text-[15px] font-semibold text-white active:scale-[0.98] transition-transform">
          <IconoWhatsApp /> WhatsApp
        </a>
      )}
      {c.telefono && !wa && <p className="mx-5 mb-3 text-[13px] text-gris">El teléfono no parece completo para armar el WhatsApp. Revisalo en Editar.</p>}

      <div className="entra grid grid-cols-2 gap-2.5 px-5" style={orden(4)}>
        <div className="rounded-2xl border border-linea bg-white px-4 py-3">
          <p className="text-[12px] text-gris">Última visita</p>
          <p className="mt-0.5 text-[19px] font-semibold">{ultima ? fechaCorta(ultima.fecha) : "—"}</p>
        </div>
        <div className="rounded-2xl border border-linea bg-white px-4 py-3">
          <p className="text-[12px] text-gris">Viene cada</p>
          <p className="mt-0.5 text-[19px] font-semibold">{frec ? textoFrecuencia(frec) : "—"}</p>
        </div>
      </div>

      {c.notas && <p style={orden(5)} className="entra mx-5 mt-2.5 whitespace-pre-line rounded-2xl bg-rosa px-4 py-3 text-[14px] text-[#4b3a43]">{c.notas}</p>}

      </div>
      <div>
      <div className="entra flex items-baseline justify-between px-5 pb-2 pt-6 md:pt-2" style={orden(5)}>
        <h2 className="text-[16px] font-semibold tracking-normal">Visitas</h2>
        <span className="text-[13px] text-gris">{c.visitas.length === 1 ? "1 en total" : `${c.visitas.length} en total`}</span>
      </div>

      {c.visitas.length === 0 && (
        <p style={orden(6)} className="entra mx-5 rounded-2xl border border-dashed border-rosa-2 px-5 py-8 text-center text-[15px] text-gris">
          Todavía no tiene visitas. Tocá "Nueva visita" para anotar la primera.
        </p>
      )}

      <ul className="flex flex-col gap-2.5 px-5">
        {c.visitas.map((v, n) => {
          const expandida = n === 0 || abierta === v.id;
          return (
            <li key={v.id} className="entra rounded-[20px] border border-linea bg-white p-4" style={orden(6 + n)}>
              <button className="flex w-full items-start justify-between gap-3 text-left" onClick={() => n !== 0 && setAbierta(abierta === v.id ? null : v.id)} aria-expanded={expandida}>
                <span className="min-w-0">
                  <span className="block text-[15px] font-semibold">{fechaLarga(v.fecha)}</span>
                  <span className="block text-[13px] text-gris">
                    {v.servicio || "Visita"}
                    {!expandida && v.items.length > 0 && ` · ${v.items.map((i) => `${i.nombre} ${cantidad(i.cantidad, i.unidad)}`).join(" + ")}`}
                  </span>
                </span>
                {v.cobro != null && (
                  <span className="shrink-0 text-right">
                    <span className="cifra block text-[15px] font-semibold">{plata(v.cobro)}</span>
                    {v.pago && <span className="block text-[12px] text-gris">{textoPago(v.pago)}</span>}
                  </span>
                )}
                {v.cobro == null && v.pago && <span className="shrink-0 text-[12px] text-gris">{textoPago(v.pago)}</span>}
              </button>
              {expandida && (
                <div className={n === 0 ? undefined : "despliega"}>
                  <Formula visita={v} />
                  {v.notas && <p className="mt-2.5 whitespace-pre-line text-[14px] text-gris">{v.notas}</p>}
                  <div className="mt-3.5 flex gap-2">
                    {v.items.length > 0 && (
                      <Boton variante="rosa" className="h-11 flex-1 text-[14px]" onClick={() => ir(`/clienta/${c.id}/visita?repetir=${v.id}`)}>
                        Repetir esta fórmula
                      </Boton>
                    )}
                    <button onClick={() => borrarVisita(v)} aria-label={`Borrar visita del ${fechaLarga(v.fecha)}`} className="grid size-11 place-items-center rounded-2xl border border-linea text-gris">
                      <Trash2 className="size-[18px]" aria-hidden />
                    </button>
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </ul>
      </div>
      </div>

      <BotonFlotante conTabs={false} onClick={() => ir(`/clienta/${c.id}/visita`)}><span className="text-[20px] leading-none">+</span> Nueva visita</BotonFlotante>
    </Pantalla>
  );
}

export function FormClienta({ id }: { id?: number }) {
  const [nombre, setNombre] = useState("");
  const [telefono, setTelefono] = useState("");
  const [notas, setNotas] = useState("");
  const [error, setError] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [listo, setListo] = useState(!id);

  useEffect(() => {
    if (!id) return;
    api<Clienta>(`clientas/${id}`).then((c) => { setNombre(c.nombre); setTelefono(c.telefono); setNotas(c.notas); setListo(true); })
      .catch((e) => setError(e.message));
  }, [id]);

  async function guardar(e: FormEvent) {
    e.preventDefault();
    setError("");
    setGuardando(true);
    try {
      const datos = { nombre, telefono, notas };
      if (id) {
        await api(`clientas/${id}`, { metodo: "PUT", datos });
        avisar("Cambios guardados");
        ir(`/clienta/${id}`, true);
      } else {
        const r = await api<{ id: number }>("clientas", { datos });
        avisar("Clienta cargada");
        ir(`/clienta/${r.id}`, true);
      }
    } catch (err) {
      setError((err as Error).message);
      setGuardando(false);
    }
  }

  async function borrar() {
    if (!id || !confirm(`¿Borrar a ${nombre} y todas sus visitas? No se puede deshacer.`)) return;
    await api(`clientas/${id}`, { metodo: "DELETE" });
    avisar("Clienta borrada");
    ir("/", true);
  }

  const wa = telefono ? linkWhatsApp(telefono) : null;

  return (
    <Pantalla angosta>
      <div className="px-4 pt-[max(env(safe-area-inset-top),8px)]">
        <Volver a={id ? `/clienta/${id}` : "/"} texto={id ? "Volver" : "Clientas"} />
      </div>
      <h1 className="entra px-5 pb-5 pt-1 text-[28px] leading-tight">{id ? "Editar clienta" : "Nueva clienta"}</h1>
      {!listo ? <Cargando /> : (
        <form onSubmit={guardar} className="entra flex flex-col gap-4 px-5" style={orden(1)}>
          <Campo etiqueta="Nombre y apellido">
            <input className={claseInput} value={nombre} onChange={(e) => setNombre(e.target.value)} required autoFocus={!id} autoCapitalize="words" placeholder="Claudia Acosta" />
          </Campo>
          <Campo etiqueta="Teléfono" ayuda={telefono ? (wa ? "Listo: se arma el botón de WhatsApp." : "Poné el número con característica, ej. 291 445 1203.") : "Con el teléfono se arma solo el botón de WhatsApp."}>
            <input className={claseInput} value={telefono} onChange={(e) => setTelefono(e.target.value)} inputMode="tel" autoComplete="off" placeholder="291 445 1203" />
          </Campo>
          <Campo etiqueta="Notas">
            <textarea className={`${claseInput} h-28 resize-none py-3`} value={notas} onChange={(e) => setNotas(e.target.value)} placeholder="Alergias, tipo de pelo, lo que prefiere…" />
          </Campo>
          <MensajeError texto={error} />
          <Boton tipo="submit" cargando={guardando} className="mt-1">{id ? "Guardar cambios" : "Cargar clienta"}</Boton>
          {id && <Boton variante="peligro" onClick={borrar}><Trash2 className="size-4" aria-hidden /> Borrar clienta</Boton>}
        </form>
      )}
    </Pantalla>
  );
}
