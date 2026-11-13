import type { ApiLead } from "@/lib/api-leads";

// Pesos y umbrales del modelo de scoring (WF-2; tesis, sección 2.7). Si cambian allá, cambiarlos acá.
const PESOS = { intencion: 0.4, urgencia: 0.3, completitud: 0.3 } as const;
const dec = (n: number) =>
  n.toLocaleString("es-AR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const numero = (v: string | number | null | undefined) => {
  const n = v == null || v === "" ? NaN : Number(v);
  return Number.isFinite(n) ? n : null;
};

/** Desglose del score: muestra por qué el lead quedó en su prioridad, con los valores que usó WF-2. */
export function DesgloseScore({ lead }: { lead: ApiLead }) {
  const filas = [
    {
      nombre: "Intención",
      ayuda: "interés comercial explícito",
      valor: numero(lead.intencion),
      peso: PESOS.intencion,
    },
    {
      nombre: "Urgencia",
      ayuda: "cuándo necesita la operación",
      valor: numero(lead.urgencia),
      peso: PESOS.urgencia,
    },
    {
      nombre: "Completitud",
      ayuda: "datos de contacto e interés presentes",
      valor: numero(lead.completitud),
      peso: PESOS.completitud,
    },
  ];
  // Leads sin procesar por la IA (revisión manual) o anteriores a la columna completitud: no hay desglose.
  if (filas.some((f) => f.valor == null)) return null;
  const score = numero(lead.score);
  return (
    <section
      className="mt-4 rounded-xl border p-4 text-sm sm:p-5"
      aria-labelledby="desglose-score-titulo"
    >
      <h4 id="desglose-score-titulo" className="mb-3 text-base font-bold">
        Por qué esta prioridad
      </h4>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[420px] tabular-nums">
          <thead>
            <tr className="text-xs text-muted-foreground">
              <th className="pb-1 text-left font-normal">Componente</th>
              <th className="pb-1 text-right font-normal">Valor</th>
              <th className="pb-1 text-right font-normal">Peso</th>
              <th className="pb-1 text-right font-normal">Aporte</th>
            </tr>
          </thead>
          <tbody>
            {filas.map((f) => (
              <tr key={f.nombre}>
                <td className="py-0.5">
                  {f.nombre} <span className="text-xs text-muted-foreground">({f.ayuda})</span>
                </td>
                <td className="text-right">{dec(f.valor!)}</td>
                <td className="text-right">× {dec(f.peso)}</td>
                <td className="text-right">{dec(f.valor! * f.peso)}</td>
              </tr>
            ))}
            <tr className="border-t font-medium">
              <td colSpan={3} className="pt-1">
                Score
              </td>
              <td className="pt-1 text-right">{score != null ? dec(score) : "—"}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-xs text-muted-foreground">
        Prioridad alta con score ≥ 0,70; media entre 0,40 y 0,69; baja por debajo de 0,40.
      </p>
    </section>
  );
}
