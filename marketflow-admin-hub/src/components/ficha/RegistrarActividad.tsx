import { useState } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  RESPUESTAS_CLIENTE,
  TIPOS_ACTIVIDAD,
  type RespuestaCliente,
  type TipoActividad,
} from "@/lib/lead-ui";

interface Props {
  onGuardar: (
    tipo: TipoActividad,
    respuesta: RespuestaCliente | null,
    texto: string,
  ) => Promise<boolean>;
}

/** Qué hizo el agente, cómo respondió el cliente y un comentario. Queda en el historial del lead. */
export function RegistrarActividad({ onGuardar }: Props) {
  const [tipo, setTipo] = useState<TipoActividad>("llamada");
  const [respuesta, setRespuesta] = useState<RespuestaCliente | null>(null);
  const [texto, setTexto] = useState("");
  const [guardando, setGuardando] = useState(false);
  const esNota = tipo === "nota";

  async function guardar() {
    if (!texto.trim()) return;
    setGuardando(true);
    try {
      if (await onGuardar(tipo, esNota ? null : respuesta, texto)) {
        setTexto("");
        setRespuesta(null);
      }
    } finally {
      setGuardando(false);
    }
  }

  return (
    <div className="space-y-3">
      <div>
        <p className="mb-1.5 text-xs font-medium text-muted-foreground">¿Qué hiciste?</p>
        <div className="flex flex-wrap gap-1.5">
          {TIPOS_ACTIVIDAD.map((t) => (
            <Chip key={t.value} activo={tipo === t.value} onClick={() => setTipo(t.value)}>
              {t.label}
            </Chip>
          ))}
        </div>
      </div>
      {!esNota && (
        <div>
          <p className="mb-1.5 text-xs font-medium text-muted-foreground">
            ¿Cómo respondió el cliente? (opcional)
          </p>
          <div className="flex flex-wrap gap-1.5">
            {RESPUESTAS_CLIENTE.map((r) => (
              <Chip
                key={r.value}
                activo={respuesta === r.value}
                activoClase={r.clase}
                onClick={() => setRespuesta(respuesta === r.value ? null : r.value)}
              >
                {r.label}
              </Chip>
            ))}
          </div>
        </div>
      )}
      <Textarea
        rows={3}
        maxLength={1900}
        placeholder={
          esNota
            ? "Ej.: Prefiere que lo llamen después de las 18 h."
            : "Ej.: Le interesó el depto de Godoy Cruz, coordinamos visita el sábado 10 h."
        }
        value={texto}
        onChange={(e) => setTexto(e.target.value)}
      />
      <Button className="w-full" onClick={guardar} disabled={!texto.trim() || guardando}>
        {guardando ? <Loader2 className="h-4 w-4 animate-spin" /> : "Registrar en el historial"}
      </Button>
    </div>
  );
}

function Chip({
  activo,
  activoClase,
  onClick,
  children,
}: {
  activo: boolean;
  activoClase?: string;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={activo}
      className={`rounded-full border px-3 py-1 text-xs transition-colors ${
        activo
          ? activoClase
            ? `border-transparent font-medium ${activoClase}`
            : "border-foreground bg-foreground text-background"
          : "hover:bg-muted"
      }`}
    >
      {children}
    </button>
  );
}
