import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { CalendarDays, Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { AdminShell } from "@/components/admin-shell";
import { ImageUpload } from "@/components/image-upload";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

export const Route = createFileRoute("/_authenticated/events")({
  head: () => ({ meta: [{ title: "Eventos — SENAI LAB Avalia" }] }),
  component: EventsPage,
});

interface EventRow {
  id: string;
  name: string;
  description: string | null;
  event_date: string | null;
  location: string | null;
  image_url: string | null;
  status: string;
}

function EventsPage() {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<EventRow | null>(null);

  const { data: events = [], isLoading } = useQuery({
    queryKey: ["events"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("events")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as EventRow[];
    },
  });

  const del = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("events").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Evento removido");
      qc.invalidateQueries({ queryKey: ["events"] });
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Falha ao remover"),
  });

  return (
    <AdminShell title="Eventos">
      <div className="mb-6 flex items-center justify-between">
        <p className="text-sm text-muted-foreground">
          Cadastre e organize edições da Feira, MECTI, Saga SENAI e outros eventos.
        </p>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button className="gradient-primary text-primary-foreground shadow-elegant hover:opacity-90">
              <Plus className="mr-2 h-4 w-4" /> Novo evento
            </Button>
          </DialogTrigger>
          <EventDialogContent onClose={() => setOpen(false)} />
        </Dialog>
      </div>

      {isLoading ? (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-40 animate-pulse rounded-2xl bg-card/60" />
          ))}
        </div>
      ) : events.length === 0 ? (
        <EmptyState />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {events.map((ev) => (
            <div key={ev.id} className="glass-panel rounded-2xl p-5 shadow-card">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl gradient-primary text-primary-foreground">
                  <CalendarDays className="h-5 w-5" />
                </div>
                <div className="flex-1">
                  <h3 className="font-display text-lg font-semibold">{ev.name}</h3>
                  <p className="text-xs text-muted-foreground">
                    {ev.event_date
                      ? new Date(ev.event_date).toLocaleDateString("pt-BR")
                      : "Sem data"}
                    {ev.location && ` · ${ev.location}`}
                  </p>
                </div>
              </div>
              {ev.description && (
                <p className="mt-3 line-clamp-3 text-sm text-muted-foreground">
                  {ev.description}
                </p>
              )}
              <div className="mt-4 flex items-center justify-between">
                <span className="rounded-full bg-accent/30 px-2.5 py-1 text-xs font-medium text-primary">
                  {ev.status}
                </span>
                <div className="flex gap-1">
                  <Button variant="ghost" size="sm" onClick={() => setEditing(ev)}>
                    <Pencil className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      if (confirm("Remover este evento?")) del.mutate(ev.id);
                    }}
                  >
                    <Trash2 className="h-4 w-4 text-destructive" />
                  </Button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        {editing && <EventDialogContent event={editing} onClose={() => setEditing(null)} />}
      </Dialog>
    </AdminShell>
  );
}

function EventDialogContent({ onClose, event }: { onClose: () => void; event?: EventRow }) {
  const qc = useQueryClient();
  const [form, setForm] = useState({
    name: event?.name ?? "",
    description: event?.description ?? "",
    event_date: event?.event_date ?? "",
    location: event?.location ?? "",
    image_url: event?.image_url ?? "",
    status: event?.status ?? "active",
  });

  const save = useMutation({
    mutationFn: async () => {
      const payload = {
        name: form.name,
        description: form.description || null,
        event_date: form.event_date || null,
        location: form.location || null,
        image_url: form.image_url || null,
        status: form.status || "active",
      };
      if (event) {
        const { error } = await supabase.from("events").update(payload).eq("id", event.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("events").insert(payload);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      toast.success(event ? "Evento atualizado" : "Evento criado");
      qc.invalidateQueries({ queryKey: ["events"] });
      onClose();
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Erro"),
  });

  return (
    <DialogContent className="sm:max-w-lg">
      <DialogHeader>
        <DialogTitle>{event ? "Editar evento" : "Novo evento"}</DialogTitle>
      </DialogHeader>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate();
        }}
        className="space-y-4"
      >
        <Field label="Nome do evento *" required value={form.name} onChange={(v) => setForm({ ...form, name: v })} />
        <div>
          <Label>Descrição</Label>
          <Textarea
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            rows={3}
          />
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <div>
            <Label>Data</Label>
            <Input
              type="date"
              value={form.event_date ?? ""}
              onChange={(e) => setForm({ ...form, event_date: e.target.value })}
            />
          </div>
          <Field label="Local" value={form.location} onChange={(v) => setForm({ ...form, location: v })} />
        </div>
        <ImageUpload
          label="Banner do evento"
          value={form.image_url || null}
          onChange={(url) => setForm({ ...form, image_url: url ?? "" })}
          folder="events"
          aspect="banner"
        />
        {event && (
          <div>
            <Label>Status</Label>
            <Select value={form.status} onValueChange={(v) => setForm({ ...form, status: v })}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="active">Ativo</SelectItem>
                <SelectItem value="archived">Arquivado</SelectItem>
              </SelectContent>
            </Select>
          </div>
        )}
        <DialogFooter>
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" disabled={save.isPending} className="gradient-primary text-primary-foreground">
            {save.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {event ? "Salvar alterações" : "Criar evento"}
          </Button>
        </DialogFooter>
      </form>
    </DialogContent>
  );
}

function Field({
  label,
  value,
  onChange,
  required,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  required?: boolean;
}) {
  return (
    <div className="space-y-1.5">
      <Label>{label}</Label>
      <Input value={value} onChange={(e) => onChange(e.target.value)} required={required} />
    </div>
  );
}

function EmptyState() {
  return (
    <div className="glass-panel rounded-2xl p-12 text-center shadow-card">
      <CalendarDays className="mx-auto h-10 w-10 text-muted-foreground" />
      <h3 className="mt-3 font-display text-lg font-semibold">Nenhum evento cadastrado</h3>
      <p className="mt-1 text-sm text-muted-foreground">
        Clique em "Novo evento" para começar.
      </p>
    </div>
  );
}
