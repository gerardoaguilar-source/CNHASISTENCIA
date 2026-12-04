import {
  historialAlumno, historialAusencias, justificadosEnPeriodo, perfilActual,
} from "@/lib/datos";
import { hoy, sumarDias } from "@/lib/fechas";
import { pdfHistorial, pdfHistorialAlumno } from "@/lib/pdf/historial";
import type { Nivel } from "@/lib/tipos";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * El nombre del archivo viaja en un encabezado que solo acepta letras
 * sencillas: se manda una versión sin acentos y, aparte, el nombre completo.
 */
function descarga(pdf: Uint8Array, nombre: string): Response {
  const sencillo = nombre
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^A-Za-z0-9 ._()-]/g, "")
    .replace(/\s+/g, " ").trim() || "Historial de faltas.pdf";
  const completo = encodeURIComponent(nombre)
    .replace(/['()*]/g, (c) => "%" + c.charCodeAt(0).toString(16).toUpperCase());
  return new Response(Buffer.from(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition":
        `attachment; filename="${sencillo}"; filename*=UTF-8''${completo}`,
      "Cache-Control": "no-store",
    },
  });
}

/**
 * Descarga el historial de faltas en PDF, para el periodo indicado:
 *  - sin más datos: Secundaria y Preparatoria juntas, en un solo archivo;
 *  - con `nivel`: solo ese nivel;
 *  - con `alumno` (su id): solo ese alumno.
 */
export async function GET(req: Request) {
  const perfil = await perfilActual();
  if (!perfil) return new Response("Sesión no válida.", { status: 401 });

  const url = new URL(req.url);
  const valida = (s: string | null) => (s && /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : null);
  const hasta = valida(url.searchParams.get("hasta")) ?? hoy();
  const desde = valida(url.searchParams.get("desde")) ?? sumarDias(hasta, -29);
  const n = url.searchParams.get("nivel");
  const nivel: Nivel | null = n === "secundaria" || n === "preparatoria" ? n : null;
  const alumnoId = url.searchParams.get("alumno");

  // El escudo es un archivo público de la app; si no se puede leer, el PDF
  // sale igual, sin escudo.
  let escudo: Uint8Array | null = null;
  try {
    const r = await fetch(new URL("/escudo-cnh.png", url.origin));
    if (r.ok) escudo = new Uint8Array(await r.arrayBuffer());
  } catch {
    escudo = null;
  }

  /* ---------- Un solo alumno ---------- */
  if (alumnoId) {
    const h = await historialAlumno(alumnoId, desde, hasta);
    if (!h) return new Response("No se encontró al alumno.", { status: 404 });
    const pdf = await pdfHistorialAlumno({
      alumno: {
        nombre: h.alumno.nombre_completo, grupo: h.alumno.grupo_nombre,
        nivel: h.alumno.nivel, activo: h.alumno.activo,
      },
      filas: h.filas, permisos: h.permisos,
      desde, hasta, generado: hoy(), escudo,
    });
    return descarga(pdf, `Historial de faltas ${h.alumno.nombre_completo} ${desde} a ${hasta}.pdf`);
  }

  /* ---------- Los dos niveles, o uno solo ---------- */
  const [filas, permisos] = await Promise.all([
    historialAusencias(desde, hasta),
    justificadosEnPeriodo(desde, hasta),
  ]);
  const justificados = permisos.map((j) => ({
    alumno: j.alumno_nombre,
    grupo: j.grupo_nombre,
    nivel: j.nivel,
    fecha_inicio: j.fecha_inicio,
    fecha_fin: j.fecha_fin,
    motivo: j.motivo,
  }));

  const pdf = await pdfHistorial({ filas, justificados, nivel, desde, hasta, generado: hoy(), escudo });

  const etiqueta = nivel === "secundaria" ? " Secundaria" : nivel === "preparatoria" ? " Preparatoria" : "";
  return descarga(pdf, `Historial de faltas CNH${etiqueta} ${desde} a ${hasta}.pdf`);
}
