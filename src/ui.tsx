import { useEffect, useState, type ReactNode } from "react";
import { ChevronLeft, Package, Users, X } from "lucide-react";
import { cn, ir, useRuta } from "@/lib/navegacion";

// ---------- estructura ----------

export const ANCHO = "max-w-lg md:max-w-3xl lg:max-w-5xl";

export function Pantalla({ children, conTabs = false, angosta = false, className }: { children: ReactNode; conTabs?: boolean; angosta?: boolean; className?: string }) {
  return (
    <div className={cn("mx-auto min-h-svh w-full bg-fondo md:px-4", angosta ? "max-w-lg" : ANCHO, conTabs ? "pb-44" : "pb-32", className)}>
      {children}
    </div>
  );
}

export function Volver({ a, texto }: { a: string; texto: string }) {
  return (
    <button onClick={() => ir(a)} className="-ml-1 flex h-11 items-center gap-0.5 pr-3 text-[15px] font-medium text-malva">
      <ChevronLeft className="size-5" aria-hidden />
      {texto}
    </button>
  );
}

export function Encabezado({ titulo, bajada, logo, derecha }: { titulo: string; bajada?: string; logo?: boolean; derecha?: ReactNode }) {
  return (
    <header className="flex items-center gap-3 px-5 pb-4 pt-[max(env(safe-area-inset-top),16px)]">
      {logo && <img src="/logo-majos.png" alt="" width={42} height={42} className="size-[42px] shrink-0 rounded-full" />}
      <div className="min-w-0">
        <h1 className="text-[32px] leading-none">{titulo}</h1>
        {bajada && <p className="mt-1 text-[13px] text-gris">{bajada}</p>}
      </div>
      {derecha && <div className="ml-auto flex shrink-0 items-center gap-2">{derecha}</div>}
    </header>
  );
}

export function Tabs() {
  const ruta = useRuta();
  const enStock = ruta.startsWith("/stock");
  const tab = (activo: boolean, a: string, Icono: typeof Users, texto: string) => (
    <button
      onClick={() => ir(a)}
      aria-current={activo ? "page" : undefined}
      className={cn("flex flex-1 flex-col items-center gap-1 pt-2.5 text-[12px] font-medium transition-colors", activo ? "text-tinta" : "text-gris")}
    >
      <Icono className="size-6" strokeWidth={activo ? 2.2 : 1.8} aria-hidden />
      {texto}
    </button>
  );
  return (
    <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-linea bg-white/95 pb-[max(env(safe-area-inset-bottom),10px)] backdrop-blur" aria-label="Secciones">
      <div className={cn("mx-auto flex", ANCHO)}>
        {tab(!enStock, "/", Users, "Clientas")}
        {tab(enStock, "/stock", Package, "Stock")}
      </div>
    </nav>
  );
}

// ---------- controles ----------

export function Boton({
  children, onClick, variante = "tinta", tipo = "button", disabled, className, cargando,
}: {
  children: ReactNode; onClick?: () => void; variante?: "tinta" | "rosa" | "borde" | "peligro";
  tipo?: "button" | "submit"; disabled?: boolean; className?: string; cargando?: boolean;
}) {
  const estilos = {
    tinta: "bg-tinta text-white",
    rosa: "bg-rosa text-malva",
    borde: "border border-linea bg-white text-tinta",
    peligro: "border border-linea bg-white text-[#a33a3a]",
  }[variante];
  return (
    <button
      type={tipo}
      onClick={onClick}
      disabled={disabled || cargando}
      className={cn(
        "flex h-12 items-center justify-center gap-2 rounded-2xl px-5 text-[15px] font-semibold transition-[transform,opacity] duration-150 ease-[var(--ease-salida)] active:scale-[0.97] disabled:opacity-50",
        estilos, className,
      )}
    >
      {cargando ? "Guardando…" : children}
    </button>
  );
}

export function BotonFlotante({ children, onClick, conTabs = true }: { children: ReactNode; onClick: () => void; conTabs?: boolean }) {
  return (
    <div className={cn("pointer-events-none fixed inset-x-0 z-20", conTabs ? "bottom-[92px]" : "bottom-6")}>
      <div className={cn("mx-auto flex justify-end px-5 md:px-9", ANCHO)}>
        <button
          onClick={onClick}
          className="pointer-events-auto flex h-14 items-center gap-2 rounded-full bg-tinta px-6 text-[15px] font-semibold text-white shadow-[0_10px_24px_rgba(30,26,28,.28)] transition-transform duration-150 ease-[var(--ease-salida)] active:scale-[0.97]"
        >
          {children}
        </button>
      </div>
    </div>
  );
}

export function Campo({ etiqueta, children, ayuda }: { etiqueta: string; children: ReactNode; ayuda?: string }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[13px] font-medium text-gris">{etiqueta}</span>
      {children}
      {ayuda && <span className="mt-1.5 block text-[12.5px] text-gris">{ayuda}</span>}
    </label>
  );
}

export const claseInput =
  "h-12 w-full rounded-2xl border border-linea bg-white px-4 text-[16px] outline-none transition-colors placeholder:text-gris/70 focus:border-malva";

export function MensajeError({ texto }: { texto: string }) {
  if (!texto) return null;
  return <p role="alert" className="rounded-2xl bg-[#fbe9e9] px-4 py-3 text-[14px] text-[#a33a3a]">{texto}</p>;
}

// Hoja que sube desde abajo (para elegir productos, compras, ajustes)
export function Hoja({ abierta, alCerrar, titulo, children }: { abierta: boolean; alCerrar: () => void; titulo: string; children: ReactNode }) {
  useEffect(() => {
    if (!abierta) return;
    const tecla = (e: KeyboardEvent) => e.key === "Escape" && alCerrar();
    window.addEventListener("keydown", tecla);
    document.body.style.overflow = "hidden";
    return () => { window.removeEventListener("keydown", tecla); document.body.style.overflow = ""; };
  }, [abierta, alCerrar]);
  if (!abierta) return null;
  return (
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label={titulo}>
      <div className="absolute inset-0 bg-black/35 animate-[aparecer_200ms_var(--ease-salida)]" onClick={alCerrar} />
      <div className="absolute inset-x-0 bottom-0 mx-auto flex max-h-[88svh] max-w-lg flex-col rounded-t-[28px] md:bottom-auto md:top-1/2 md:-translate-y-1/2 md:rounded-[28px] bg-fondo pb-[max(env(safe-area-inset-bottom),16px)] animate-[subir_320ms_var(--ease-cajon)]">
        <div className="flex items-center justify-between px-5 pb-2 pt-4">
          <h2 className="text-[26px]">{titulo}</h2>
          <button onClick={alCerrar} aria-label="Cerrar" className="grid size-11 place-items-center rounded-full text-gris">
            <X className="size-5" aria-hidden />
          </button>
        </div>
        <div className="overflow-y-auto px-5 pb-2">{children}</div>
      </div>
    </div>
  );
}

// Aviso chiquito abajo ("Visita guardada")
let mostrarAviso: (t: string) => void = () => {};
export const avisar = (t: string) => mostrarAviso(t);
export function Avisos() {
  const [texto, setTexto] = useState("");
  useEffect(() => {
    let t: number;
    mostrarAviso = (s) => { setTexto(s); clearTimeout(t); t = window.setTimeout(() => setTexto(""), 2600); };
  }, []);
  if (!texto) return null;
  return (
    <div role="status" className="fixed bottom-[104px] left-1/2 z-[60] rounded-full bg-tinta px-5 py-3 text-[14px] font-medium text-white shadow-lg animate-[aviso_220ms_var(--ease-salida)]">
      {texto}
    </div>
  );
}

export function Cargando() {
  return <p className="px-5 py-10 text-center text-[15px] text-gris">Cargando…</p>;
}

export function Punto({ color }: { color: string }) {
  return <span className="inline-block size-4 shrink-0 rounded-full shadow-[inset_0_0_0_1px_rgba(0,0,0,.08)]" style={{ background: color }} />;
}

export function Inicial({ nombre, grande }: { nombre: string; grande?: boolean }) {
  const ini = nombre.trim().split(/\s+/).slice(0, 2).map((p) => p[0]?.toUpperCase() || "").join("");
  return (
    <span className={cn("grid shrink-0 place-items-center rounded-full bg-rosa font-semibold text-malva", grande ? "size-[60px] text-[20px]" : "size-[42px] text-[15px]")}>
      {ini}
    </span>
  );
}
