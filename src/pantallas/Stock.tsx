import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Package, Pencil, Search, Trash2 } from "lucide-react";
import { api } from "@/lib/api";
import type { Producto } from "@/lib/tipos";
import { cantidad, colorProducto, detalleStock, nombreProducto, quedaPoco, sinTildes, totalStock } from "@/lib/util";
import { cn, ir } from "@/lib/navegacion";
import { Boton, BotonFlotante, Campo, Cargando, Encabezado, Hoja, MensajeError, Pantalla, Punto, Tabs, Volver, avisar, claseInput, orden } from "@/ui";

const GRUPOS: { tipo: Producto["tipo"]; titulo: string }[] = [
  { tipo: "tintura", titulo: "Tinturas" },
  { tipo: "oxidante", titulo: "Oxidantes" },
  { tipo: "otro", titulo: "Otros" },
];

export function Stock() {
  const [productos, setProductos] = useState<Producto[] | null>(null);
  const [error, setError] = useState("");
  const [buscar, setBuscar] = useState("");
  const [compra, setCompra] = useState<Producto | null>(null);
  const [ajuste, setAjuste] = useState<Producto | null>(null);

  const cargar = () => api<Producto[]>("productos").then(setProductos).catch((e) => setError(e.message));
  useEffect(() => { cargar(); }, []);

  const filtrados = useMemo(() => {
    const q = sinTildes(buscar.trim().toLowerCase());
    return (productos || []).filter((p) => !q || sinTildes(`${p.marca} ${p.nombre} ${p.descripcion}`.toLowerCase()).includes(q));
  }, [productos, buscar]);
  const pocos = (productos || []).filter(quedaPoco);

  return (
    <Pantalla conTabs>
      <Encabezado titulo="Stock" logo bajada={productos ? (productos.length === 1 ? "1 producto" : `${productos.length} productos`) : undefined} />

      {productos && productos.length > 0 && (
        <div className="px-5 md:max-w-xl">
          <label className="flex h-12 items-center gap-2.5 rounded-2xl border border-linea bg-white px-4 focus-within:border-malva">
            <Search className="size-[18px] text-gris" aria-hidden />
            <span className="sr-only">Buscar producto</span>
            <input value={buscar} onChange={(e) => setBuscar(e.target.value)} type="search" placeholder="Buscar tono o marca…" className="h-full w-full bg-transparent text-[16px] outline-none placeholder:text-gris/70" />
          </label>
          {pocos.length > 0 && !buscar && (
            <p className="mt-3 rounded-2xl bg-alerta-f px-4 py-3 text-[14px] font-medium text-alerta">
              {pocos.length === 1 ? "1 producto se está terminando" : `${pocos.length} productos se están terminando`}
            </p>
          )}
        </div>
      )}

      {error && <p className="px-5 py-6 text-[#a33a3a]">{error}</p>}
      {!productos && !error && <Cargando />}

      {productos && productos.length === 0 && (
        <div className="entra mx-5 mt-4 rounded-3xl border border-linea bg-white px-6 py-10 text-center">
          <Package className="mx-auto size-8 text-malva" aria-hidden />
          <p className="mt-3 text-[20px] font-bold tracking-tight">Cargá tus tinturas</p>
          <p className="mt-2 text-[15px] text-gris">Cada tono con su tamaño de tubo y cuántos tenés. Después se descuenta solo con cada visita.</p>
        </div>
      )}

      {GRUPOS.map((g) => {
        // Lo que se está terminando, primero
        const items = filtrados.filter((p) => p.tipo === g.tipo).sort((a, b) => Number(quedaPoco(b)) - Number(quedaPoco(a)));
        if (!items.length) return null;
        return (
          <section key={g.tipo} className="px-5">
            <h2 className="pb-2 pt-5 text-[13px] font-semibold tracking-normal text-gris">{g.titulo}</h2>
            <ul className="grid gap-2 md:grid-cols-2 md:gap-3">
              {items.map((p, n) => {
                const total = totalStock(p);
                const poco = quedaPoco(p);
                const lleno = Math.max(p.minimo * 3, p.tamano * 3);
                return (
                  <li key={p.id} className="entra rounded-[18px] border border-linea bg-white px-4 py-3.5" style={orden(n + 2)}>
                    <div className="flex items-center gap-2.5">
                      <Punto color={colorProducto(p)} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[15.5px] font-medium">{nombreProducto(p)}</p>
                        <p className="truncate text-[12.5px] text-gris">{[p.descripcion, `${p.tipo === "oxidante" ? "botella" : "tubo"} ${cantidad(p.tamano, p.unidad)}`].filter(Boolean).join(" · ")}</p>
                      </div>
                      <div className="text-right">
                        <p className={cn("cifra text-[16px] font-semibold", poco && "text-alerta")}>{cantidad(total, p.unidad)}</p>
                        <p className="text-[12px] text-gris">{detalleStock(p)}</p>
                      </div>
                    </div>
                    <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-rosa">
                      <div className={cn("llena h-full rounded-full", poco ? "bg-alerta" : "bg-malva")} style={{ ...orden(n + 2), width: `${Math.min(100, Math.max(total > 0 ? 4 : 0, (total / lleno) * 100))}%` }} />
                    </div>
                    <div className="mt-3 flex gap-2">
                      <button onClick={() => setCompra(p)} className="h-9 flex-1 rounded-xl bg-tinta text-[13px] font-semibold text-white">+ Cargar compra</button>
                      <button onClick={() => setAjuste(p)} className="h-9 flex-1 rounded-xl border border-linea text-[13px] font-semibold">Ajustar</button>
                      <button onClick={() => ir(`/stock/${p.id}`)} aria-label={`Editar ${nombreProducto(p)}`} className="grid h-9 w-10 place-items-center rounded-xl border border-linea text-gris">
                        <Pencil className="size-4" aria-hidden />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}

      <HojaCompra p={compra} alCerrar={() => setCompra(null)} alGuardar={() => { setCompra(null); cargar(); }} />
      <HojaAjuste p={ajuste} alCerrar={() => setAjuste(null)} alGuardar={() => { setAjuste(null); cargar(); }} />

      <BotonFlotante onClick={() => ir("/stock/nuevo")}><span className="text-[20px] leading-none">+</span> Nuevo producto</BotonFlotante>
      <Tabs />
    </Pantalla>
  );
}

function HojaCompra({ p: elegido, alCerrar, alGuardar }: { p: Producto | null; alCerrar: () => void; alGuardar: () => void }) {
  // Guarda el último producto para que la hoja pueda bajar animada al cerrarse
  const [ultimo, setUltimo] = useState<Producto | null>(null);
  if (elegido && elegido !== ultimo) setUltimo(elegido);
  const p = elegido || ultimo;
  const [tubos, setTubos] = useState(1);
  const [error, setError] = useState("");
  const [guardando, setGuardando] = useState(false);
  useEffect(() => { setTubos(1); setError(""); setGuardando(false); }, [p?.id]);
  if (!p) return null;
  const envase = p.tipo === "oxidante" ? ["botella", "botellas"] : ["tubo", "tubos"];
  async function guardar(e: FormEvent) {
    e.preventDefault();
    setGuardando(true);
    try {
      await api(`productos/${p!.id}/compra`, { datos: { tubos } });
      avisar(`Sumaste ${tubos} ${tubos === 1 ? envase[0] : envase[1]}`);
      alGuardar();
    } catch (err) { setError((err as Error).message); setGuardando(false); }
  }
  return (
    <Hoja abierta={!!elegido} alCerrar={alCerrar} titulo="Cargar compra">
      <form onSubmit={guardar} className="flex flex-col gap-4 pb-2">
        <p className="text-[15px] text-gris">{nombreProducto(p)} · {envase[0]} de {cantidad(p.tamano, p.unidad)}</p>
        <div className="flex items-center justify-center gap-5 py-2">
          <button type="button" onClick={() => setTubos((t) => Math.max(1, t - 1))} className="grid size-14 place-items-center rounded-2xl bg-rosa text-[24px] text-malva" aria-label="Uno menos">−</button>
          <div className="text-center">
            <p key={tubos} className="crece cifra text-[44px] font-semibold leading-none">{tubos}</p>
            <p className="mt-1 text-[13px] text-gris">{tubos === 1 ? envase[0] : envase[1]} cerrad{tubos === 1 ? (envase[0] === "tubo" ? "o" : "a") : (envase[0] === "tubo" ? "os" : "as")}</p>
          </div>
          <button type="button" onClick={() => setTubos((t) => t + 1)} className="grid size-14 place-items-center rounded-2xl bg-rosa text-[24px] text-malva" aria-label="Uno más">+</button>
        </div>
        <MensajeError texto={error} />
        <Boton tipo="submit" cargando={guardando}>Sumar al stock</Boton>
      </form>
    </Hoja>
  );
}

function HojaAjuste({ p: elegido, alCerrar, alGuardar }: { p: Producto | null; alCerrar: () => void; alGuardar: () => void }) {
  // Guarda el último producto para que la hoja pueda bajar animada al cerrarse
  const [ultimo, setUltimo] = useState<Producto | null>(null);
  if (elegido && elegido !== ultimo) setUltimo(elegido);
  const p = elegido || ultimo;
  const [abierto, setAbierto] = useState("0");
  const [cerrados, setCerrados] = useState("0");
  const [error, setError] = useState("");
  const [guardando, setGuardando] = useState(false);
  useEffect(() => {
    if (p) { setAbierto(String(p.abierto).replace(".", ",")); setCerrados(String(p.cerrados)); setError(""); setGuardando(false); }
  }, [p?.id]);
  if (!p) return null;
  async function guardar(e: FormEvent) {
    e.preventDefault();
    setGuardando(true);
    try {
      await api(`productos/${p!.id}/ajuste`, { datos: { abierto: Number(abierto.replace(",", ".")), cerrados: Number(cerrados) } });
      avisar("Stock corregido");
      alGuardar();
    } catch (err) { setError((err as Error).message); setGuardando(false); }
  }
  return (
    <Hoja abierta={!!elegido} alCerrar={alCerrar} titulo="Ajustar stock">
      <form onSubmit={guardar} className="flex flex-col gap-4 pb-2">
        <p className="text-[15px] text-gris">Poné lo que tenés de verdad de {nombreProducto(p)}.</p>
        <Campo etiqueta={`Lo que queda en el abierto (${p.unidad})`} ayuda={`Entre 0 y ${cantidad(p.tamano, p.unidad)}.`}>
          <input className={claseInput} inputMode="decimal" value={abierto} onChange={(e) => setAbierto(e.target.value)} />
        </Campo>
        <Campo etiqueta={p.tipo === "oxidante" ? "Botellas cerradas" : "Tubos cerrados"}>
          <input className={claseInput} inputMode="numeric" value={cerrados} onChange={(e) => setCerrados(e.target.value.replace(/\D/g, ""))} />
        </Campo>
        <MensajeError texto={error} />
        <Boton tipo="submit" cargando={guardando}>Guardar</Boton>
      </form>
    </Hoja>
  );
}

export function FormProducto({ id }: { id?: number }) {
  const [tipo, setTipo] = useState<Producto["tipo"]>("tintura");
  const [marca, setMarca] = useState("");
  const [nombre, setNombre] = useState("");
  const [descripcion, setDescripcion] = useState("");
  const [tamano, setTamano] = useState("60");
  const [minimo, setMinimo] = useState("30");
  const [cerrados, setCerrados] = useState("1");
  const [error, setError] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [listo, setListo] = useState(!id);

  useEffect(() => {
    if (!id) return;
    api<Producto[]>("productos").then((ps) => {
      const p = ps.find((x) => x.id === id);
      if (!p) return setError("No existe ese producto.");
      setTipo(p.tipo); setMarca(p.marca); setNombre(p.nombre); setDescripcion(p.descripcion);
      setTamano(String(p.tamano)); setMinimo(String(p.minimo)); setListo(true);
    }).catch((e) => setError(e.message));
  }, [id]);

  const unidad = tipo === "oxidante" ? "ml" : "g";
  function cambiarTipo(t: Producto["tipo"]) {
    setTipo(t);
    if (!id) {
      if (t === "oxidante") { setTamano("1000"); setMinimo("200"); }
      else if (tipo === "oxidante") { setTamano("60"); setMinimo("30"); }
    }
  }

  async function guardar(e: FormEvent) {
    e.preventDefault();
    setError("");
    setGuardando(true);
    const datos = { tipo, marca, nombre, descripcion, unidad, tamano: Number(tamano.replace(",", ".")), minimo: Number(minimo.replace(",", ".")), cerrados: Number(cerrados) };
    try {
      if (id) await api(`productos/${id}`, { metodo: "PUT", datos });
      else await api("productos", { datos });
      avisar(id ? "Producto guardado" : "Producto cargado");
      ir("/stock", true);
    } catch (err) { setError((err as Error).message); setGuardando(false); }
  }

  async function borrar() {
    if (!id || !confirm("¿Sacar este producto del stock? Las visitas viejas lo siguen mostrando.")) return;
    await api(`productos/${id}`, { metodo: "DELETE" });
    avisar("Producto sacado");
    ir("/stock", true);
  }

  const envase = tipo === "oxidante" ? "botella" : "tubo";

  return (
    <Pantalla angosta>
      <div className="px-4 pt-[max(env(safe-area-inset-top),8px)]"><Volver a="/stock" texto="Stock" /></div>
      <h1 className="entra px-5 pb-5 pt-1 text-[28px] leading-tight">{id ? "Editar producto" : "Nuevo producto"}</h1>
      {error && !listo && <p className="px-5 text-[#a33a3a]">{error}</p>}
      {listo && (
        <form onSubmit={guardar} className="entra flex flex-col gap-4 px-5" style={orden(1)}>
          <div>
            <p className="mb-2 text-[13px] font-medium text-gris">Tipo</p>
            <div className="flex gap-2">
              {(["tintura", "oxidante", "otro"] as const).map((t) => (
                <button type="button" key={t} onClick={() => cambiarTipo(t)} aria-pressed={tipo === t}
                  className={cn("h-10 flex-1 rounded-full border text-[14px] capitalize", tipo === t ? "border-tinta bg-tinta text-white" : "border-linea bg-white")}>
                  {t === "otro" ? "Otro" : t === "tintura" ? "Tintura" : "Oxidante"}
                </button>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Campo etiqueta="Marca"><input className={claseInput} value={marca} onChange={(e) => setMarca(e.target.value)} placeholder="Koleston" /></Campo>
            <Campo etiqueta={tipo === "tintura" ? "Tono" : "Nombre"}>
              <input className={claseInput} value={nombre} onChange={(e) => setNombre(e.target.value)} required placeholder={tipo === "tintura" ? "7/1" : tipo === "oxidante" ? "20 vol" : "Decolorante"} />
            </Campo>
          </div>
          <Campo etiqueta="Descripción (opcional)"><input className={claseInput} value={descripcion} onChange={(e) => setDescripcion(e.target.value)} placeholder={tipo === "tintura" ? "Rubio ceniza" : ""} /></Campo>
          <div className="grid grid-cols-2 gap-3">
            <Campo etiqueta={`Tamaño del ${envase} (${unidad})`}><input className={claseInput} inputMode="decimal" value={tamano} onChange={(e) => setTamano(e.target.value)} required /></Campo>
            <Campo etiqueta={`Avisar con menos de (${unidad})`}><input className={claseInput} inputMode="decimal" value={minimo} onChange={(e) => setMinimo(e.target.value)} /></Campo>
          </div>
          {!id && (
            <Campo etiqueta={`¿Cuántos ${envase}s cerrados tenés?`}>
              <input className={claseInput} inputMode="numeric" value={cerrados} onChange={(e) => setCerrados(e.target.value.replace(/\D/g, ""))} />
            </Campo>
          )}
          <MensajeError texto={error} />
          <Boton tipo="submit" cargando={guardando} className="mt-1">{id ? "Guardar" : "Cargar producto"}</Boton>
          {id && <Boton variante="peligro" onClick={borrar}><Trash2 className="size-4" aria-hidden /> Sacar del stock</Boton>}
        </form>
      )}
    </Pantalla>
  );
}
