import { Lightbulb } from "lucide-react";

import type { Sugestao } from "@/lib/dados";

function formatarHora(horaDecimal: number): string {
  const h = Math.floor(horaDecimal);
  const m = Math.round((horaDecimal - h) * 60);
  return `${String(h).padStart(2, "0")}h${m > 0 ? String(m).padStart(2, "0") : ""}`;
}

/**
 * Sugestão de próxima refeição — painel sólido com gradiente claro (não é
 * vidro, é um conteúdo diferente: dica, não fato registrado). Ver web/DESIGN.md.
 */
export default function BolhaSugestao({ sugestao }: { sugestao: Sugestao }) {
  const { comidasTypicas, faltamCalorias, faltamProteina, horaAtual, pertoDeDormir } = sugestao;
  const metaBatida = faltamCalorias <= 0 && faltamProteina <= 0;

  return (
    <div
      className="relative flex h-full flex-col overflow-hidden rounded-2xl p-6 shadow-[0_12px_28px_rgba(255,154,97,0.2)]"
      style={{ background: "linear-gradient(135deg, #ffd9bf, #ffb98a)", color: "var(--ink)" }}
    >
      <div className="flex items-center gap-2">
        <Lightbulb className="size-5" style={{ color: "var(--sugestao)" }} />
        <h3 className="text-sm font-semibold">O que comer agora?</h3>
      </div>

      {metaBatida ? (
        <p className="mt-2 text-sm font-medium">
          Meta de hoje batida — se ainda quiser comer algo agora, vai de leve. 🎉
        </p>
      ) : (
        <>
          <p className="mt-2 text-sm font-medium">
            Faltam {faltamCalorias.toLocaleString("pt-BR")} kcal e {faltamProteina.toLocaleString("pt-BR")} g de
            proteína pra bater a meta de hoje.
          </p>
          {comidasTypicas.length > 0 ? (
            <p className="mt-2 text-sm" style={{ color: "var(--ink-muted)" }}>
              Por volta de {formatarHora(horaAtual)}, você costuma comer: {comidasTypicas.join(" ou ")}.
            </p>
          ) : (
            <p className="mt-2 text-sm" style={{ color: "var(--ink-muted)" }}>
              Ainda não tenho histórico suficiente nesse horário pra sugerir algo específico.
            </p>
          )}
          {pertoDeDormir && (
            <p className="mt-2 text-xs" style={{ color: "var(--ink-muted)" }}>
              Já é tarde pra sua rotina — talvez valha ir de algo mais leve antes de dormir.
            </p>
          )}
        </>
      )}
    </div>
  );
}
