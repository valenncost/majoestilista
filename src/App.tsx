import { useEffect, useState } from "react";
import { api, cuandoVenzaLaSesion } from "@/lib/api";
import { useRuta } from "@/lib/navegacion";
import { vigilarVersion } from "@/lib/version";
import { Avisos } from "@/ui";
import { Acceso } from "@/pantallas/Acceso";
import { Clientas } from "@/pantallas/Clientas";
import { FichaClienta, FormClienta } from "@/pantallas/Clienta";
import { NuevaVisita } from "@/pantallas/NuevaVisita";
import { Estadisticas } from "@/pantallas/Estadisticas";
import { PorDia } from "@/pantallas/PorDia";
import { Gastos } from "@/pantallas/Gastos";

type Estado = { configurada: boolean; logueada: boolean } | null;

export default function App() {
  const [estado, setEstado] = useState<Estado>(null);
  const [sinConexion, setSinConexion] = useState(false);
  const [nueva, setNueva] = useState(false);
  useEffect(() => vigilarVersion(() => setNueva(true)), []);
  const ruta = useRuta();

  const revisar = () =>
    api<NonNullable<Estado>>("estado")
      .then((e) => { setEstado(e); setSinConexion(false); })
      .catch(() => setSinConexion(true));

  useEffect(() => {
    revisar();
    cuandoVenzaLaSesion(() => setEstado((e) => (e ? { ...e, logueada: false } : e)));
  }, []);

  if (sinConexion)
    return (
      <main className="mx-auto flex min-h-svh max-w-sm flex-col items-center justify-center px-6 text-center">
        <p className="text-[24px] font-bold tracking-tight">No hay conexión</p>
        <p className="mt-2 text-[15px] text-gris">Revisá internet y volvé a intentar.</p>
        <button onClick={revisar} className="mt-6 h-12 rounded-2xl bg-tinta px-6 font-semibold text-white">Reintentar</button>
      </main>
    );
  if (!estado) return null;
  if (!estado.logueada) return <Acceso configurada={estado.configurada} alEntrar={() => setEstado({ configurada: true, logueada: true })} />;

  const [camino] = ruta.split("?");
  const p = camino.split("/").filter(Boolean);
  let pantalla;
  if (p[0] === "clienta" && p[1] === "nueva") pantalla = <FormClienta />;
  else if (p[0] === "clienta" && p[1] && p[2] === "editar") pantalla = <FormClienta id={Number(p[1])} />;
  else if (p[0] === "clienta" && p[1] && p[2] === "visita") pantalla = <NuevaVisita key={p[3] || "nueva"} clientaId={Number(p[1])} visitaId={p[3] ? Number(p[3]) : undefined} />;
  else if (p[0] === "clienta" && p[1]) pantalla = <FichaClienta key={p[1]} id={Number(p[1])} />;
  else if (p[0] === "estadisticas") pantalla = <Estadisticas />;
  else if (p[0] === "dia") pantalla = <PorDia />;
  else if (p[0] === "gastos") pantalla = <Gastos />;
  else pantalla = <Clientas alSalir={() => setEstado({ configurada: true, logueada: false })} />;

  return (
    <>
      <div key={camino}>{pantalla}</div>
      <Avisos />
      {nueva && (
        <div className="fixed inset-x-0 top-0 z-[70] flex justify-center px-4 pt-[max(env(safe-area-inset-top),10px)]">
          <button onClick={() => location.reload()} className="despliega flex h-11 items-center gap-2 rounded-full bg-tinta px-5 text-[14px] font-semibold text-white shadow-lg">
            Hay una versión nueva · Tocá para actualizar
          </button>
        </div>
      )}
    </>
  );
}
