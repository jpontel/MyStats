import { criarClienteServidor } from "@/lib/supabase/server";
import { hojeSaoPaulo } from "@/lib/tempo";
import {
  obterMetaAtiva,
  obterRefeicoesDoDia,
  obterTotaisPorDia,
  obterHistoricoPeso,
  obterSugestaoProximaRefeicao,
  obterNomeUsuario,
} from "@/lib/dados";
import FiltroData from "@/components/FiltroData";
import { PainelMetaUnica, AZUL, AZUL_TRILHA, VERDE, VERDE_TRILHA } from "@/components/PainelMetas";
import BolhaSugestao from "@/components/BolhaSugestao";
import ListaRefeicoes from "@/components/ListaRefeicoes";
import GraficoBarras from "@/components/GraficoBarras";
import GraficoPeso from "@/components/GraficoPeso";
import BotaoSair from "@/components/BotaoSair";
import BotaoConfiguracoes from "@/components/BotaoConfiguracoes";
import SecaoGrafico from "@/components/SecaoGrafico";
import ControleOcultar from "@/components/ControleOcultar";
import RestaurarGraficos from "@/components/RestaurarGraficos";
import CardColapsavel from "@/components/CardColapsavel";
import PainelCartoes from "@/components/PainelCartoes";
import { ConfiguracaoGraficosProvider } from "@/lib/configuracao-graficos";

const DIAS_GRAFICO = 7;
const DIAS_PESO = 60;

const GRAFICOS = [
  { id: "meta-calorias", titulo: "Resumo de calorias" },
  { id: "meta-proteina", titulo: "Resumo de proteína" },
  { id: "sugestao", titulo: "Sugestão de refeição" },
  { id: "calorias", titulo: "Calorias por dia" },
  { id: "proteina", titulo: "Proteínas por dia" },
  { id: "peso", titulo: "Peso" },
];

function formatarDiaCurto(iso: string): string {
  const [, mes, dia] = iso.split("-");
  return `${dia}/${mes}`;
}

type Props = {
  searchParams: Promise<{ dia?: string }>;
};

export default async function PaginaDashboard({ searchParams }: Props) {
  const supabase = await criarClienteServidor();
  const hoje = hojeSaoPaulo();
  const { dia: diaParam } = await searchParams;
  const dia = diaParam && diaParam <= hoje ? diaParam : hoje;
  const ehHoje = dia === hoje;

  const [meta, refeicoesDoDia, totaisPorDia, historicoPeso, nome] = await Promise.all([
    obterMetaAtiva(supabase, dia),
    obterRefeicoesDoDia(supabase, dia),
    obterTotaisPorDia(supabase, dia, DIAS_GRAFICO),
    obterHistoricoPeso(supabase, hoje, DIAS_PESO),
    obterNomeUsuario(supabase),
  ]);

  const totalCalorias = refeicoesDoDia.reduce((s, r) => s + Number(r.calorias), 0);
  const totalProteina = refeicoesDoDia.reduce((s, r) => s + Number(r.proteina_g), 0);

  const sugestao = ehHoje
    ? await obterSugestaoProximaRefeicao(
        supabase,
        hoje,
        (meta?.meta_calorias ?? 0) - totalCalorias,
        (meta?.meta_proteina_g ?? 0) - totalProteina,
      )
    : null;

  const pontosCalorias = totaisPorDia.map((t) => ({
    rotulo: formatarDiaCurto(t.dia),
    valor: t.total_calorias,
  }));
  const pontosProteina = totaisPorDia.map((t) => ({
    rotulo: formatarDiaCurto(t.dia),
    valor: t.total_proteina_g,
  }));

  return (
    <ConfiguracaoGraficosProvider>
      <main className="mx-auto max-w-5xl px-4 py-6 sm:py-10">
        <div className="mb-6 flex items-center justify-between">
          <h1 className="text-lg font-semibold text-[var(--ink)]">Olá, {nome ?? "você"}!</h1>
          <div className="flex items-center gap-2">
            <BotaoConfiguracoes />
            <BotaoSair />
          </div>
        </div>

        <div className="mb-6">
          <FiltroData dia={dia} hoje={hoje} />
        </div>

        {!meta && (
          <p className="mb-6 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-800">
            Nenhuma meta definida ainda.
          </p>
        )}

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-[360px_1fr]">
          <div className="lg:sticky lg:top-10 lg:self-start">
            <PainelCartoes
              cartoes={[
                {
                  id: "meta-calorias",
                  node: (
                    <ControleOcultar id="meta-calorias" titulo="Calorias">
                      <PainelMetaUnica
                        rotulo="Calorias"
                        atual={totalCalorias}
                        meta={meta?.meta_calorias ?? 0}
                        unidade="kcal"
                        corCheia={AZUL}
                        corTrilha={AZUL_TRILHA}
                      />
                    </ControleOcultar>
                  ),
                },
                {
                  id: "meta-proteina",
                  node: (
                    <ControleOcultar id="meta-proteina" titulo="Proteína">
                      <PainelMetaUnica
                        rotulo="Proteína"
                        atual={totalProteina}
                        meta={meta?.meta_proteina_g ?? 0}
                        unidade="g"
                        corCheia={VERDE}
                        corTrilha={VERDE_TRILHA}
                      />
                    </ControleOcultar>
                  ),
                },
                ...(sugestao
                  ? [
                      {
                        id: "sugestao",
                        node: (
                          <ControleOcultar id="sugestao" titulo="Sugestão de refeição">
                            <BolhaSugestao sugestao={sugestao} />
                          </ControleOcultar>
                        ),
                      },
                    ]
                  : []),
              ]}
            />
          </div>

          <div className="space-y-6">
            <PainelCartoes
              cartoes={[
                {
                  id: "refeicoes",
                  node: (
                    <CardColapsavel titulo="Refeições">
                      <ListaRefeicoes refeicoes={refeicoesDoDia} />
                    </CardColapsavel>
                  ),
                },
                {
                  id: "calorias",
                  node: (
                    <SecaoGrafico id="calorias" titulo="Calorias">
                      <GraficoBarras
                        pontos={pontosCalorias}
                        meta={meta?.meta_calorias}
                        corSerie={AZUL}
                        unidade="kcal"
                      />
                    </SecaoGrafico>
                  ),
                },
                {
                  id: "proteina",
                  node: (
                    <SecaoGrafico id="proteina" titulo="Proteínas">
                      <GraficoBarras
                        pontos={pontosProteina}
                        meta={meta?.meta_proteina_g}
                        corSerie={VERDE}
                        unidade="g"
                      />
                    </SecaoGrafico>
                  ),
                },
                {
                  id: "peso",
                  node: (
                    <SecaoGrafico id="peso" titulo="Peso">
                      <GraficoPeso registros={historicoPeso} corSerie={AZUL} />
                    </SecaoGrafico>
                  ),
                },
              ]}
            />

            <RestaurarGraficos graficos={GRAFICOS} />
          </div>
        </div>
      </main>
    </ConfiguracaoGraficosProvider>
  );
}
