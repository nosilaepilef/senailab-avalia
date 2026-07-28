import { createFileRoute } from "@tanstack/react-router";
import { FileBarChart } from "lucide-react";
import { AdminShell } from "@/components/admin-shell";

export const Route = createFileRoute("/_authenticated/reports")({
  head: () => ({ meta: [{ title: "Relatórios — SENAI LAB Avalia" }] }),
  component: ReportsPage,
});

function ReportsPage() {
  return (
    <AdminShell title="Relatórios">
      <div className="glass-panel mx-auto max-w-2xl rounded-2xl p-10 text-center shadow-card">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl gradient-primary text-primary-foreground shadow-elegant">
          <FileBarChart className="h-7 w-7" />
        </div>
        <h2 className="mt-4 font-display text-xl font-semibold">Relatórios em breve</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          Aqui você poderá exportar relatórios consolidados de eventos, projetos, avaliadores e
          ranking em PDF e Excel. Enquanto isso, use o botão de exportar CSV disponível na
          página de Ranking.
        </p>
      </div>
    </AdminShell>
  );
}
