import { createFileRoute } from "@tanstack/react-router";
import { ProjectEvaluation } from "@/components/project-evaluation";

export const Route = createFileRoute("/avaliar_/$token")({
  head: () => ({
    meta: [
      { title: "Avaliar projeto — SENAI LAB Avalia" },
      { name: "description", content: "Avalie este projeto da Feira SENAI LAB." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Page,
});

function Page() {
  const { token } = Route.useParams();
  return <ProjectEvaluation token={token} />;
}
