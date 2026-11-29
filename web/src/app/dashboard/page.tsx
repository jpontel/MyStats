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
import PainelMetas from "@/components/PainelMetas";
import BolhaSugestao from "@/components/BolhaSugestao";
import ListaRefeicoes from "@/components/ListaRefeicoes";
import GraficoBarras from "@/components/GraficoBarras";
import GraficoPeso from "@/components/GraficoPeso";
import BotaoSair from "@/components/BotaoSair";
import BotaoConfiguracoes from "@/components/BotaoConfiguracoes";
import SecaoGrafico from "@/components/SecaoGrafico";
import RestaurarGraficos from "@/components/RestaurarGraficos";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfiguracaoGraficosProvider } from "@/lib/configuracao-graficos";

const AZUL = "#1E8FD5";
const VERDE = "#2FAE66";

const DIAS_GRAFICO = 14;
const DIAS_PESO = 60;

const GRAFICOS = [
  { id: "calorias", titulo: "Calorias por dia" },
  { id: "proteina", titulo: "Proteína por dia" },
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
    obterTotaisPorDia(supabase, hoje, DIAS_GRAFICO),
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
          <div className="space-y-6 lg:sticky lg:top-10 lg:self-start">
            <PainelMetas
              totalCalorias={totalCalorias}
              metaCalorias={meta?.meta_calorias ?? 0}
              totalProteina={totalProteina}
              metaProteina={meta?.meta_proteina_g ?? 0}
            />
            {sugestao && <BolhaSugestao sugestao={sugestao} />}
          </div>

          <div className="space-y-6">
            <Card
              className="rounded-2xl border backdrop-blur-xl"
              style={{ background: "var(--glass-surface)", borderColor: "var(--glass-border)" }}
            >
              <CardHeader>
                <CardTitle style={{ color: "var(--ink)" }}>
                  {ehHoje ? "Refeições de hoje" : "Refeições do dia"}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ListaRefeicoes refeicoes={refeicoesDoDia} />
              </CardContent>
            </Card>

            <SecaoGrafico id="calorias" titulo="Calorias por dia">
              <GraficoBarras pontos={pontosCalorias} meta={meta?.meta_calorias} corSerie={AZUL} unidade="kcal" />
            </SecaoGrafico>

            <SecaoGrafico id="proteina" titulo="Proteína por dia">
              <GraficoBarras pontos={pontosProteina} meta={meta?.meta_proteina_g} corSerie={VERDE} unidade="g" />
            </SecaoGrafico>

            <SecaoGrafico id="peso" titulo="Peso">
              <GraficoPeso registros={historicoPeso} corSerie={AZUL} />
            </SecaoGrafico>

            <RestaurarGraficos graficos={GRAFICOS} />
          </div>
        </div>
      </main>
    </ConfiguracaoGraficosProvider>
  );
}
