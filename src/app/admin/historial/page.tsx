import Link from "next/link";
import { redirect } from "next/navigation";
import ConsultaAlumno from "@/components/ConsultaAlumno";
import DescargarPdf from "@/components/DescargarPdf";
import Encabezado from "@/components/Encabezado";
import {
  historialAlumno, historialAusencias, perfilActual, type HistorialDeAlumno,
} from "@/lib/datos";
import { fechaLarga, fechaNumerica, hoy, sumarDias } from "@/lib/fechas";
import { NIVELES, type Nivel } from "@/lib/tipos";

export const metadata = { title: "Historial" };
export const dynamic = "force-dynamic";

const ETIQUETA: Record<string, string> = {
  ausente: "Falta",
  justificado: "Con permiso",
  retardo: "Retardo",
};

type Fila = Awaited<ReturnType<typeof historialAusencias>>[number];

/** Resumen y tabla de un solo nivel. */
function SeccionNivel({ titulo, filas }: { titulo: string; filas: Fila[] }) {
  const faltas = filas.filter((f) => f.estatus === "ausente").length;
  const permisos = filas.filter((f) => f.estatus === "justificado").length;
  const retardos = filas.filter((f) => f.estatus === "retardo").length;
  const avisados = filas.filter((f) => f.notificado).length;
  const alumnos = new Set(
    filas.filter((f) => f.estatus === "ausente").map((f) => `${f.grupo}|${f.alumno}`)
  ).size;

  return (
    <section style={{ marginBottom: 30 }}>
      <h2 style={{ fontSize: 18, fontWeight: 680, margin: "0 0 10px" }}>{titulo}</h2>

      <div className="resumen">
        <span className="chip rojo">
          <i className="punto" />{faltas} {faltas === 1 ? "falta" : "faltas"}
        </span>
        <span className="chip gris">
          <i className="punto" />{alumnos} {alumnos === 1 ? "alumno con falta" : "alumnos con falta"}
        </span>
        <span className="chip verde">
          <i className="punto" />{avisados} con aviso enviado
        </span>
        {permisos > 0 && (
          <span className="chip gris"><i className="punto" />{permisos} con permiso</span>
        )}
        {retardos > 0 && (
          <span className="chip gris">
            <i className="punto" />{retardos} {retardos === 1 ? "retardo" : "retardos"}
          </span>
        )}
      </div>

      {filas.length === 0 ? (
        <div className="tarjeta">
          <div className="vacio">No hay faltas registradas en {titulo} en este periodo.</div>
        </div>
      ) : (
        <div className="tabla-marco">
          <div className="tabla-scroll">
            <table className="tabla">
              <thead>
                <tr>
                  <th>Fecha</th><th>Alumno</th><th>Grupo</th>
                  <th>Estatus</th><th>Aviso a padres</th>
                </tr>
              </thead>
              <tbody>
                {filas.map((f, i) => (
                  <tr key={`${f.fecha}-${f.alumno}-${i}`}>
                    <td className="nowrap">{fechaNumerica(f.fecha)}</td>
                    <td>{f.alumno}</td>
                    <td className="nowrap">{f.grupo}</td>
                    <td className="nowrap">{ETIQUETA[f.estatus] ?? f.estatus}</td>
                    <td style={{ fontSize: 12.5 }}>
                      {f.notificado ? (
                        <>
                          <span style={{ color: "var(--verde-700)", fontWeight: 600 }}>✓ enviado</span>
                          {f.correos.length > 0 && (
                            <div style={{ color: "var(--gris-500)" }}>{f.correos.join(", ")}</div>
                          )}
                        </>
                      ) : (
                        <span style={{ color: "var(--gris-500)" }}>—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
}

/** Faltas de un solo alumno en el periodo: cuántas, en qué fechas, y su PDF. */
function ResultadoAlumno({
  consulta, desde, hasta,
}: {
  consulta: HistorialDeAlumno; desde: string; hasta: string;
}) {
  const { alumno, filas, permisos } = consulta;
  const faltas = filas.filter((f) => f.estatus === "ausente").length;
  const conPermiso = filas.filter((f) => f.estatus === "justificado").length;
  const retardos = filas.filter((f) => f.estatus === "retardo").length;
  const avisados = filas.filter((f) => f.notificado).length;
  const dia = (iso: string) => {
    const d = fechaLarga(iso).split(" ")[0] ?? "";
    return d.charAt(0).toUpperCase() + d.slice(1);
  };

  return (
    <div style={{ marginTop: 16 }}>
      <p style={{ fontSize: 15, fontWeight: 650, margin: "0 0 10px" }}>
        {faltas} {faltas === 1 ? "falta" : "faltas"} del {fechaNumerica(desde)} al{" "}
        {fechaNumerica(hasta)}
      </p>

      <div className="resumen">
        <span className="chip rojo">
          <i className="punto" />{faltas} {faltas === 1 ? "falta" : "faltas"}
        </span>
        <span className="chip verde">
          <i className="punto" />{avisados} con aviso enviado
        </span>
        {conPermiso > 0 && (
          <span className="chip gris">
            <i className="punto" />{conPermiso} {conPermiso === 1 ? "día" : "días"} con permiso
          </span>
        )}
        {retardos > 0 && (
          <span className="chip gris">
            <i className="punto" />{retardos} {retardos === 1 ? "retardo" : "retardos"}
          </span>
        )}
      </div>

      {filas.length === 0 ? (
        <p style={{ fontSize: 13.5, color: "var(--gris-500)", margin: "0 0 14px" }}>
          No tiene faltas registradas en este periodo.
        </p>
      ) : (
        <div className="tabla-marco" style={{ marginBottom: 14 }}>
          <div className="tabla-scroll">
            <table className="tabla">
              <thead>
                <tr>
                  <th>Fecha</th><th>Día</th><th>Estatus</th><th>Aviso a padres</th>
                </tr>
              </thead>
              <tbody>
                {filas.map((f) => (
                  <tr key={f.fecha}>
                    <td className="nowrap">{fechaNumerica(f.fecha)}</td>
                    <td className="nowrap">{dia(f.fecha)}</td>
                    <td className="nowrap">{ETIQUETA[f.estatus] ?? f.estatus}</td>
                    <td style={{ fontSize: 12.5 }}>
                      {f.notificado ? (
                        <>
                          <span style={{ color: "var(--verde-700)", fontWeight: 600 }}>✓ enviado</span>
                          {f.correos.length > 0 && (
                            <div style={{ color: "var(--gris-500)" }}>{f.correos.join(", ")}</div>
                          )}
                        </>
                      ) : (
                        <span style={{ color: "var(--gris-500)" }}>—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {permisos.length > 0 && (
        <div style={{ fontSize: 13, margin: "0 0 14px" }}>
          <div style={{ fontWeight: 620, marginBottom: 4 }}>Permisos en el periodo</div>
          {permisos.map((j, i) => (
            <div key={`${j.fecha_inicio}-${i}`} style={{ color: "var(--gris-700)" }}>
              {j.fecha_inicio === j.fecha_fin
                ? fechaNumerica(j.fecha_inicio)
                : `${fechaNumerica(j.fecha_inicio)} al ${fechaNumerica(j.fecha_fin)}`}
              {j.motivo ? ` — ${j.motivo}` : ""}
            </div>
          ))}
        </div>
      )}

      <DescargarPdf
        href={`/admin/historial/pdf?desde=${desde}&hasta=${hasta}&alumno=${encodeURIComponent(alumno.id)}`}
        nombre={`Historial de faltas ${alumno.nombre_completo} ${desde} a ${hasta}.pdf`}
      >
        Descargar PDF de este alumno
      </DescargarPdf>
    </div>
  );
}

export default async function Historial({
  searchParams,
}: {
  searchParams: Promise<{ desde?: string; hasta?: string; nivel?: string; alumno?: string }>;
}) {
  const perfil = await perfilActual();
  if (!perfil) redirect("/salir");

  const { desde: d, hasta: h, nivel: n, alumno: a } = await searchParams;
  const valida = (s?: string) => (s && /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : null);
  const hasta = valida(h) ?? hoy();
  const desde = valida(d) ?? sumarDias(hasta, -29);
  const soloNivel: Nivel | null =
    n === "secundaria" || n === "preparatoria" ? n : null;

  // El alumno de "Consulta de alumno" viaja por su id, nunca por su nombre.
  const alumnoId = typeof a === "string" && /^[A-Za-z0-9-]{1,64}$/.test(a) ? a : null;

  const [filas, consulta] = await Promise.all([
    historialAusencias(desde, hasta),
    alumnoId
      ? historialAlumno(alumnoId, desde, hasta).catch(() => null)
      : Promise.resolve(null),
  ]);
  const visibles = NIVELES.filter((x) => !soloNivel || x.valor === soloNivel);

  const vinculo = (nivel: Nivel | null) =>
    `/admin/historial?desde=${desde}&hasta=${hasta}${nivel ? `&nivel=${nivel}` : ""}` +
    (alumnoId ? `&alumno=${alumnoId}` : "");

  return (
    <>
      <Encabezado />
      <main className="hoja">
        <nav className="migas">
          <Link href="/">Inicio</Link>
          <span className="sep">›</span>
          <Link href="/admin">Administración</Link>
          <span className="sep">›</span>
          <span>Historial</span>
        </nav>

        <h1 className="titulo">Historial de faltas</h1>
        <p className="entrada">
          Del {fechaNumerica(desde)} al {fechaNumerica(hasta)}. Secundaria y
          Preparatoria se muestran por separado, cada una con sus propios datos.
        </p>

        <form className="tarjeta" method="get">
          {soloNivel && <input type="hidden" name="nivel" value={soloNivel} />}
          {alumnoId && <input type="hidden" name="alumno" value={alumnoId} />}
          <div className="fila-campos">
            <div className="campo" style={{ marginBottom: 0 }}>
              <label className="etiqueta" htmlFor="desde">Desde</label>
              <input id="desde" name="desde" type="date" className="control" defaultValue={desde} />
            </div>
            <div className="campo" style={{ marginBottom: 0 }}>
              <label className="etiqueta" htmlFor="hasta">Hasta</label>
              <input id="hasta" name="hasta" type="date" className="control" defaultValue={hasta} />
            </div>
          </div>
          <button className="btn btn-principal btn-ancho" style={{ marginTop: 14 }}>
            Ver periodo
          </button>
        </form>

        <div className="tarjeta" style={{ marginBottom: 22 }}>
          <h2>Consulta de alumno</h2>
          <p className="sub">
            Escribe el nombre de un alumno para ver cuántas faltas tuvo del{" "}
            {fechaNumerica(desde)} al {fechaNumerica(hasta)} y bajar su PDF. Para
            otro periodo, cambia las fechas de arriba y toca “Ver periodo”.
          </p>
          <ConsultaAlumno
            desde={desde}
            hasta={hasta}
            nivel={soloNivel}
            elegido={consulta ? consulta.alumno : null}
          />
          {alumnoId && !consulta && (
            <div className="aviso-caja error" style={{ margin: "12px 0 0" }}>
              No se encontró a ese alumno. Búscalo de nuevo por su nombre.
            </div>
          )}
          {consulta && <ResultadoAlumno consulta={consulta} desde={desde} hasta={hasta} />}
        </div>

        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 22 }}>
          <Link
            className={`btn btn-chico ${soloNivel === null ? "btn-principal" : "btn-neutro"}`}
            href={vinculo(null)}
          >
            Ambos niveles
          </Link>
          {NIVELES.map((x) => (
            <Link
              key={x.valor}
              className={`btn btn-chico ${soloNivel === x.valor ? "btn-principal" : "btn-neutro"}`}
              href={vinculo(x.valor)}
            >
              Solo {x.nombre}
            </Link>
          ))}
        </div>

        <div className="tarjeta" style={{ marginBottom: 22 }}>
          <div style={{ display: "grid", gap: 8 }}>
            <div>
              <DescargarPdf
                href={`/admin/historial/pdf?desde=${desde}&hasta=${hasta}`}
                nombre={`Historial de faltas CNH ${desde} a ${hasta}.pdf`}
              >
                Descargar PDF (Secundaria y Preparatoria)
              </DescargarPdf>
            </div>
            {NIVELES.map((x) => (
              <div key={x.valor}>
                <DescargarPdf
                  secundario
                  href={`/admin/historial/pdf?desde=${desde}&hasta=${hasta}&nivel=${x.valor}`}
                  nombre={`Historial de faltas CNH ${x.nombre} ${desde} a ${hasta}.pdf`}
                >
                  Descargar PDF solo {x.nombre}
                </DescargarPdf>
              </div>
            ))}
          </div>
          <p style={{ fontSize: 12.5, color: "var(--gris-500)", margin: "10px 0 0" }}>
            Los dos niveles en un solo archivo, o cada nivel por separado, del{" "}
            {fechaNumerica(desde)} al {fechaNumerica(hasta)}. Para un solo alumno,
            usa “Consulta de alumno”.
          </p>
        </div>

        {visibles.map((x) => (
          <SeccionNivel
            key={x.valor}
            titulo={x.nombre}
            filas={filas.filter((f) => f.nivel === x.valor)}
          />
        ))}
      </main>
    </>
  );
}
