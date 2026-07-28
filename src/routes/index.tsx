import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, QrCode, ShieldCheck } from "lucide-react";
import { SenaiLogo } from "@/components/senai-logo";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "SENAI LAB Avalia — Sistema de Avaliação Digital de Projetos" },
      {
        name: "description",
        content: "Sistema interno de avaliação digital de projetos do SENAI LAB.",
      },
      { property: "og:title", content: "SENAI LAB Avalia" },
      { property: "og:description", content: "Sistema de Avaliação Digital de Projetos" },
    ],
  }),
  component: Home,
});

function Home() {
  return (
    <div className="flex min-h-screen items-center justify-center gradient-hero px-6 py-12">
      <div className="w-full max-w-xl text-center">
        <SenaiLogo className="mx-auto scale-125" />
        <h1 className="mt-10 font-display text-4xl font-bold tracking-tight text-foreground md:text-5xl">
          SENAI LAB <span className="text-gradient-primary">Avalia</span>
        </h1>
        <p className="mt-3 text-base text-muted-foreground md:text-lg">
          Sistema de Avaliação Digital de Projetos
        </p>

        <div className="mt-12 grid gap-4 sm:grid-cols-2">
          <Link
            to="/auth"
            className="glass-panel group flex flex-col items-center justify-center gap-3 rounded-2xl p-8 shadow-card transition hover:shadow-elegant"
          >
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl gradient-primary text-primary-foreground shadow-elegant">
              <ShieldCheck className="h-7 w-7" />
            </div>
            <div className="font-display text-lg font-semibold">Entrar como Administrador</div>
            <span className="inline-flex items-center gap-1 text-xs font-medium text-primary">
              Acessar painel <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-0.5" />
            </span>
          </Link>

          <Link
            to="/avaliar"
            className="glass-panel group flex flex-col items-center justify-center gap-3 rounded-2xl p-8 shadow-card transition hover:shadow-elegant"
          >
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-accent text-accent-foreground shadow-elegant">
              <QrCode className="h-7 w-7" />
            </div>
            <div className="font-display text-lg font-semibold">Avaliar Projeto</div>
            <span className="inline-flex items-center gap-1 text-xs font-medium text-primary">
              Escanear QR Code <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-0.5" />
            </span>
          </Link>
        </div>

        <p className="mt-12 text-xs text-muted-foreground">
          © {new Date().getFullYear()} SENAI LAB · Uso interno em eventos
        </p>
      </div>
    </div>
  );
}
