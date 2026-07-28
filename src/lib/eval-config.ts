// Configuração central dos critérios de avaliação SENAI LAB Avalia.
// MVP: 6 critérios fixos, pesos iguais. Estrutura pronta para virar configurável.

export interface Criterion {
  key:
    | "score_innovation"
    | "score_creativity"
    | "score_alignment"
    | "score_prototype"
    | "score_presentation"
    | "score_posture";
  label: string;
  description: string;
  weight: number;
}

export const CRITERIA: Criterion[] = [
  {
    key: "score_innovation",
    label: "Inovação",
    description: "Grau de inovação da solução apresentada.",
    weight: 1,
  },
  {
    key: "score_creativity",
    label: "Criatividade da Solução",
    description: "Originalidade e criatividade da proposta.",
    weight: 1,
  },
  {
    key: "score_alignment",
    label: "Alinhamento ao Problema",
    description: "Aderência da solução ao problema proposto.",
    weight: 1,
  },
  {
    key: "score_prototype",
    label: "Qualidade do Protótipo",
    description: "Funcionamento, acabamento e construção do protótipo.",
    weight: 1,
  },
  {
    key: "score_presentation",
    label: "Clareza e Objetividade",
    description: "Comunicação, domínio e organização da apresentação.",
    weight: 1,
  },
  {
    key: "score_posture",
    label: "Postura Profissional",
    description: "Postura e conduta da equipe durante a apresentação.",
    weight: 1,
  },
];

export function computeAverage(scores: Record<string, number | null | undefined>): number {
  let total = 0;
  let weightSum = 0;
  for (const c of CRITERIA) {
    const v = scores[c.key];
    if (typeof v === "number" && !Number.isNaN(v)) {
      total += v * c.weight;
      weightSum += c.weight;
    }
  }
  return weightSum > 0 ? total / weightSum : 0;
}

/** Fingerprint simples salvo no navegador para impedir dupla avaliação. */
export function getEvaluatorFingerprint(): string {
  if (typeof window === "undefined") return "";
  const key = "senailab_evaluator_fp";
  let fp = window.localStorage.getItem(key);
  if (!fp) {
    fp = crypto.randomUUID();
    window.localStorage.setItem(key, fp);
  }
  return fp;
}
