"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { accionBuscarAlumnosConsulta } from "@/app/admin/acciones";
import { etiquetaNivel, type Nivel } from "@/lib/tipos";

interface Hallazgo {
  id: string;
  nombre_completo: string;
  grupo_nombre: string;
  nivel: Nivel | null;
  activo: boolean;
}

/**
 * Buscador de "Consulta de alumno" en el historial de faltas.
 *
 * Se escribe el nombre, se elige al alumno de la lista (con su grupo, para no
 * confundirlo con otro que se llame igual) y la página vuelve a cargarse con
 * ese alumno: sus faltas del periodo y el botón para bajar su PDF se muestran
 * debajo, en la misma tarjeta.
 */
export default function ConsultaAlumno({
  desde, hasta, nivel, elegido,
}: {
  desde: string;
  hasta: string;
  /** Filtro de nivel que tiene la página; solo se conserva en la dirección. */
  nivel: Nivel | null;
  elegido: Hallazgo | null;
}) {
  const router = useRouter();
  const [texto, setTexto] = useState("");
  const [hallazgos, setHallazgos] = useState<Hallazgo[]>([]);
  const [buscando, setBuscando] = useState(false);
  const turno = useRef(0);
  const espera = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (espera.current) clearTimeout(espera.current);
    };
  }, []);

  const liga = (alumnoId: string | null) =>
    `/admin/historial?desde=${desde}&hasta=${hasta}` +
    (nivel ? `&nivel=${nivel}` : "") +
    (alumnoId ? `&alumno=${encodeURIComponent(alumnoId)}` : "");

  function escribir(valor: string) {
    setTexto(valor);
    if (espera.current) clearTimeout(espera.current);
    const miTurno = ++turno.current;
    if (valor.trim().length < 2) {
      setHallazgos([]);
      setBuscando(false);
      return;
    }
    setBuscando(true);
    // Espera un momento a que la persona termine de escribir.
    espera.current = setTimeout(async () => {
      let r: Hallazgo[] = [];
      try {
        r = await accionBuscarAlumnosConsulta(valor);
      } catch {
        r = [];
      }
      if (miTurno !== turno.current) return; // ya se escribió otra cosa
      setHallazgos(r);
      setBuscando(false);
    }, 250);
  }

  function elegir(h: Hallazgo) {
    turno.current++;
    setTexto("");
    setHallazgos([]);
    setBuscando(false);
    router.push(liga(h.id), { scroll: false });
  }

  const detalle = (h: Hallazgo) =>
    [h.grupo_nombre, h.nivel ? etiquetaNivel(h.nivel) : "", h.activo ? "" : "Dado de baja"]
      .filter(Boolean).join(" · ");

  if (elegido) {
    return (
      <div className="seleccionado">
        <div>
          <div className="n">{elegido.nombre_completo}</div>
          <div className="g">{detalle(elegido)}</div>
        </div>
        <button
          type="button" className="btn btn-neutro btn-chico"
          onClick={() => router.push(liga(null), { scroll: false })}
        >
          Buscar otro
        </button>
      </div>
    );
  }

  return (
    <div className="campo" style={{ marginBottom: 0 }}>
      <label className="etiqueta" htmlFor="consulta-alumno">Alumno</label>
      <input
        id="consulta-alumno" className="control" value={texto} autoComplete="off"
        onChange={(e) => escribir(e.target.value)}
        placeholder="Escribe apellido o nombre…"
      />
      {texto.trim().length >= 2 && (
        <div className="resultado-busqueda" style={{ marginTop: 6 }}>
          {buscando && <button type="button" disabled>Buscando…</button>}
          {!buscando && hallazgos.length === 0 && (
            <button type="button" disabled>Sin resultados</button>
          )}
          {!buscando && hallazgos.map((h) => (
            <button key={h.id} type="button" onClick={() => elegir(h)}>
              <div>{h.nombre_completo}</div>
              <div className="g">{detalle(h)}</div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
