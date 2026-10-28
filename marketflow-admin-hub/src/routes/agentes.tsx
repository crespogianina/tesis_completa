import { usePanelSync } from "@/hooks/useLeadSync";
import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { Loader2, Plus, Pencil, ShieldCheck } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { fetchAgents, saveAgent, type Agent, type AgentInput } from "@/lib/api-agents";
import { SesionVencidaError, useSesion, type Rol } from "@/lib/auth";

export const Route = createFileRoute("/agentes")({
  head: () => ({ meta: [{ title: "Agentes · MarketFlow" }] }),
  component: AgentesPage,
});

const VACIO: AgentInput = {
  nombre: "",
  email: "",
  telefono: "",
  rol: "agente",
  activo: true,
  password: "",
};

function AgentesPage() {
  const { sesion } = useSesion();
  const esAdmin = sesion?.usuario.rol === "admin";
  const [agentes, setAgentes] = useState<Agent[]>([]);
  const [cargando, setCargando] = useState(true);
  const [editando, setEditando] = useState<AgentInput | null>(null);

  usePanelSync(
    async () => {
      setAgentes(await fetchAgents());
    },
    { resources: ["agentes"] },
  );

  const cargar = useCallback(async () => {
    setCargando(true);
    try {
      setAgentes(await fetchAgents());
    } catch (err) {
      if (!(err instanceof SesionVencidaError))
        toast.error(err instanceof Error ? err.message : "No se pudieron cargar los agentes.");
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    cargar();
  }, [cargar]);

  return (
    <div className="admin-page space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Agentes</h2>
          <p className="text-sm text-muted-foreground">
            Personas que reciben y gestionan los leads.{" "}
            {esAdmin
              ? "Como administrador podés crear usuarios y asignar leads a cualquiera."
              : "Solo un administrador puede crear o editar usuarios."}
          </p>
        </div>
        {esAdmin && (
          <Button onClick={() => setEditando({ ...VACIO })}>
            <Plus className="h-4 w-4 mr-1" /> Nuevo agente
          </Button>
        )}
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Equipo comercial</CardTitle>
          <CardDescription>
            {cargando ? "Cargando..." : `${agentes.length} usuario(s)`}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="table-scroll">
            <Table className="min-w-[850px]">
              <TableHeader>
                <TableRow>
                  <TableHead>Nombre</TableHead>
                  <TableHead>Contacto</TableHead>
                  <TableHead>Rol</TableHead>
                  <TableHead className="text-center">Leads activos</TableHead>
                  <TableHead>Estado</TableHead>
                  {esAdmin && <TableHead className="text-right">Acciones</TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {cargando ? (
                  <TableRow>
                    <TableCell colSpan={6} className="py-10 text-center">
                      <Loader2 className="mx-auto h-6 w-6 animate-spin text-muted-foreground" />
                    </TableCell>
                  </TableRow>
                ) : (
                  agentes.map((a) => (
                    <TableRow key={a.id} className={a.activo ? "" : "opacity-60"}>
                      <TableCell className="font-medium">{a.nombre}</TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        <div>{a.email}</div>
                        <div>{a.telefono ?? "—"}</div>
                      </TableCell>
                      <TableCell>
                        {a.rol === "admin" ? (
                          <Badge variant="outline" className="gap-1">
                            <ShieldCheck className="h-3 w-3" /> Administrador
                          </Badge>
                        ) : (
                          <Badge variant="outline">Agente</Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-center tabular-nums">{a.leads_activos}</TableCell>
                      <TableCell className="text-sm">
                        {!a.activo ? "Inactivo" : a.puede_ingresar ? "Activo" : "Sin contraseña"}
                      </TableCell>
                      {esAdmin && (
                        <TableCell className="text-right">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() =>
                              setEditando({
                                id: a.id,
                                nombre: a.nombre,
                                email: a.email,
                                telefono: a.telefono ?? "",
                                rol: a.rol,
                                activo: a.activo,
                                password: "",
                              })
                            }
                          >
                            <Pencil className="h-3.5 w-3.5 mr-1" /> Editar
                          </Button>
                        </TableCell>
                      )}
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {editando && (
        <AgenteDialog
          inicial={editando}
          esUnoMismo={editando.id === sesion?.usuario.id}
          onClose={() => setEditando(null)}
          onSaved={() => {
            setEditando(null);
            cargar();
          }}
        />
      )}
    </div>
  );
}

function AgenteDialog({
  inicial,
  esUnoMismo,
  onClose,
  onSaved,
}: {
  inicial: AgentInput;
  esUnoMismo: boolean;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [f, setF] = useState<AgentInput>(inicial);
  const [guardando, setGuardando] = useState(false);
  const nuevo = !inicial.id;
  const set = <K extends keyof AgentInput>(k: K, v: AgentInput[K]) =>
    setF((x) => ({ ...x, [k]: v }));

  async function guardar(e: React.FormEvent) {
    e.preventDefault();
    if (nuevo && (f.password ?? "").length < 8) {
      toast.error("La contraseña debe tener al menos 8 caracteres.");
      return;
    }
    setGuardando(true);
    try {
      await saveAgent({ ...f, nombre: f.nombre.trim(), email: f.email.trim() });
      toast.success(nuevo ? "Agente creado. Ya puede iniciar sesión." : "Cambios guardados.");
      onSaved();
    } catch (err) {
      if (!(err instanceof SesionVencidaError))
        toast.error(err instanceof Error ? err.message : "No se pudo guardar.");
      setGuardando(false);
    }
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-md">
        <form onSubmit={guardar} className="space-y-4">
          <DialogHeader>
            <DialogTitle>{nuevo ? "Nuevo agente" : "Editar agente"}</DialogTitle>
            <DialogDescription>
              {nuevo
                ? "Va a poder iniciar sesión con este email y contraseña."
                : "Dejá la contraseña vacía para no cambiarla."}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="ag-nombre">Nombre y apellido</Label>
            <Input
              id="ag-nombre"
              required
              value={f.nombre}
              onChange={(e) => set("nombre", e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="ag-email">Email</Label>
            <Input
              id="ag-email"
              type="email"
              required
              value={f.email}
              onChange={(e) => set("email", e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="ag-tel">Teléfono</Label>
            <Input
              id="ag-tel"
              value={f.telefono ?? ""}
              onChange={(e) => set("telefono", e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="ag-pass">{nuevo ? "Contraseña" : "Nueva contraseña"}</Label>
            <Input
              id="ag-pass"
              type="password"
              autoComplete="new-password"
              minLength={8}
              placeholder={nuevo ? "Mínimo 8 caracteres" : "Sin cambios"}
              value={f.password ?? ""}
              onChange={(e) => set("password", e.target.value)}
            />
          </div>
          <div className="flex items-center justify-between gap-4">
            <div className="space-y-2">
              <Label>Rol</Label>
              <Select
                value={f.rol}
                onValueChange={(v) => set("rol", v as Rol)}
                disabled={esUnoMismo}
              >
                <SelectTrigger className="w-[170px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="agente">Agente</SelectItem>
                  <SelectItem value="admin">Administrador</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="flex items-center gap-2 pt-6">
              <Switch
                id="ag-activo"
                checked={f.activo}
                onCheckedChange={(v) => set("activo", v)}
                disabled={esUnoMismo}
              />
              <Label htmlFor="ag-activo">Activo</Label>
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancelar
            </Button>
            <Button type="submit" disabled={guardando}>
              {guardando ? <Loader2 className="h-4 w-4 animate-spin" /> : "Guardar"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
