import { criarClienteServidor } from "@/lib/supabase/server";
import { hojeSaoPaulo } from "@/lib/tempo";
import { obterMetaAtiva, obterRefeicoesDoDia, obterTotaisPorDia, obterHistoricoPeso } from "@/lib/dados";
import BarraProgresso from "@/components/BarraProgresso";
import GraficoBarras from "@/components/GraficoBarras";
import GraficoPeso from "@/components/GraficoPeso";
import BotaoSair from "@/components/BotaoSair";

// Paleta categórica validada (dataviz skill) — slot 1 azul (calorias), slot 2
// verde (proteína). Trilha = mesmo hue num passo mais claro (meter spec).
const AZUL = "#2a78d6";
const AZUL_TRILHA = "#cde2fb";
const VERDE = "#008300";
const VERDE_TRILHA = "#bfe6bf";

const DIAS_GRAFICO = 14;
const DIAS_PESO = 60;

const NOMES_TIPO_REFEICAO: Record<string, string> = {
  cafe_da_manha: "Café da manhã",
  almoco: "Almoço",
  lanche: "Lanche",
  jantar: "Jantar",
  outro: "Outro",
};

function formatarDiaCurto(iso: string): string {
  const [, mes, dia] = iso.split("-");
  return `${dia}/${mes}`;
}

export default async function PaginaDashboard() {
  const supabase = await criarClienteServidor();
  const hoje = hojeSaoPaulo();

  const [meta, refeicoesHoje, totaisPorDia, historicoPeso] = await Promise.all([
    obterMetaAtiva(supabase, hoje),
    obterRefeicoesDoDia(supabase, hoje),
    obterTotaisPorDia(supabase, hoje, DIAS_GRAFICO),
    obterHistoricoPeso(supabase, hoje, DIAS_PESO),
  ]);

  const totalCaloriasHoje = refeicoesHoje.reduce((s, r) => s + Number(r.calorias), 0);
  const totalProteinaHoje = refeicoesHoje.reduce((s, r) => s + Number(r.proteina_g), 0);

  const pontosCalorias = totaisPorDia.map((t) => ({
    rotulo: formatarDiaCurto(t.dia),
    valor: t.total_calorias,
  }));
  const pontosProteina = totaisPorDia.map((t) => ({
    rotulo: formatarDiaCurto(t.dia),
    valor: t.total_proteina_g,
  }));

  return (
    <main className="mx-auto max-w-3xl px-4 py-8">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold text-neutral-900 dark:text-neutral-50">
            Diário alimentar
          </h1>
          <p className="text-sm text-neutral-500 dark:text-neutral-400">
            {new Date(`${hoje}T12:00:00`).toLocaleDateString("pt-BR", {
              day: "2-digit",
              month: "long",
              year: "numeric",
            })}
          </p>
        </div>
        <BotaoSair />
      </div>

      {!meta && (
        <p className="mb-6 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-800 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-300">
          Nenhuma meta definida ainda.
        </p>
      )}

      <section className="mb-8 grid grid-cols-1 gap-6 sm:grid-cols-2">
        <BarraProgresso
          rotulo="Calorias"
          atual={totalCaloriasHoje}
          meta={meta?.meta_calorias ?? 0}
          unidade="kcal"
          corCheia={AZUL}
          corTrilha={AZUL_TRILHA}
        />
        <BarraProgresso
          rotulo="Proteína"
          atual={totalProteinaHoje}
          meta={meta?.meta_proteina_g ?? 0}
          unidade="g"
          corCheia={VERDE}
          corTrilha={VERDE_TRILHA}
        />
      </section>

      <section className="mb-8">
        <h2 className="mb-3 text-sm font-semibold text-neutral-700 dark:text-neutral-300">
          Refeições de hoje
        </h2>
        {refeicoesHoje.length === 0 ? (
          <p className="text-sm text-neutral-500 dark:text-neutral-400">
            Nenhuma refeição registrada hoje.
          </p>
        ) : (
          <div className="overflow-x-auto rounded-lg border border-neutral-200 dark:border-neutral-800">
            <table className="w-full text-sm">
              <thead className="bg-neutral-50 text-left text-neutral-500 dark:bg-neutral-900 dark:text-neutral-400">
                <tr>
                  <th className="px-3 py-2 font-medium">Refeição</th>
                  <th className="px-3 py-2 font-medium">O que comeu</th>
                  <th className="px-3 py-2 text-right font-medium">Kcal</th>
                  <th className="px-3 py-2 text-right font-medium">Proteína (g)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800">
                {refeicoesHoje.map((r) => (
                  <tr key={r.id}>
                    <td className="px-3 py-2 text-neutral-700 dark:text-neutral-300">
                      {NOMES_TIPO_REFEICAO[r.tipo_refeicao] ?? r.tipo_refeicao}
                    </td>
                    <td className="px-3 py-2 text-neutral-900 dark:text-neutral-50">
                      {r.descricao}
                    </td>
                    <td className="px-3 py-2 text-right text-neutral-700 dark:text-neutral-300">
                      {Number(r.calorias).toLocaleString("pt-BR")}
                    </td>
                    <td className="px-3 py-2 text-right text-neutral-700 dark:text-neutral-300">
                      {Number(r.proteina_g).toLocaleString("pt-BR")}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="mb-8">
        <h2 className="mb-3 text-sm font-semibold text-neutral-700 dark:text-neutral-300">
          Calorias por dia
        </h2>
        <GraficoBarras
          pontos={pontosCalorias}
          meta={meta?.meta_calorias}
          corSerie={AZUL}
          unidade="kcal"
        />
      </section>

      <section className="mb-8">
        <h2 className="mb-3 text-sm font-semibold text-neutral-700 dark:text-neutral-300">
          Proteína por dia
        </h2>
        <GraficoBarras
          pontos={pontosProteina}
          meta={meta?.meta_proteina_g}
          corSerie={VERDE}
          unidade="g"
        />
      </section>

      <section className="mb-8">
        <h2 className="mb-3 text-sm font-semibold text-neutral-700 dark:text-neutral-300">
          Peso
        </h2>
        <GraficoPeso registros={historicoPeso} corSerie={AZUL} />
      </section>

      <section className="mb-8 rounded-md border border-neutral-200 px-3 py-2 text-sm text-neutral-500 dark:border-neutral-800 dark:text-neutral-400">
        A visão semana-a-semana com treinos do Hevy ainda não está disponível aqui — o
        dashboard web ainda não tem credencial própria do Hevy (ver docs/arquitetura-mystats.md,
        seção 6). Por enquanto, essa visão continua só via Claude.
      </section>

      <p className="text-xs text-neutral-400 dark:text-neutral-600">
        Calorias e proteína são estimativas, lançadas a partir do que você conta no chat/WhatsApp.
      </p>
    </main>
  );
}
