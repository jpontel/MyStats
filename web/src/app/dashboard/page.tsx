import { Dumbbell, Flame, Scale, Utensils } from "lucide-react";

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
import BotaoTema from "@/components/BotaoTema";
import FormularioMeta from "@/components/FormularioMeta";
import RestaurarGraficos from "@/components/RestaurarGraficos";
import CartaoWidget from "@/components/CartaoWidget";
import GradeWidgets from "@/components/GradeWidgets";
import { ConfiguracaoGraficosProvider } from "@/lib/configuracao-graficos";
import { WIDGETS_PADRAO } from "@/lib/widgets";

const DIAS_GRAFICO = 7;
const DIAS_PESO = 60;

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

  const nodePorId: Record<string, React.ReactNode> = {
    "meta-calorias": (
      <CartaoWidget id="meta-calorias" titulo="Resumo de calorias">
        <PainelMetaUnica
          rotulo="Calorias"
          atual={totalCalorias}
          meta={meta?.meta_calorias ?? 0}
          unidade="kcal"
          corCheia={AZUL}
          corTrilha={AZUL_TRILHA}
        />
      </CartaoWidget>
    ),
    "meta-proteina": (
      <CartaoWidget id="meta-proteina" titulo="Resumo de proteína">
        <PainelMetaUnica
          rotulo="Proteína"
          atual={totalProteina}
          meta={meta?.meta_proteina_g ?? 0}
          unidade="g"
          corCheia={VERDE}
          corTrilha={VERDE_TRILHA}
        />
      </CartaoWidget>
    ),
    ...(sugestao
      ? {
          sugestao: (
            <CartaoWidget id="sugestao" titulo="Sugestão de refeição">
              <BolhaSugestao sugestao={sugestao} />
            </CartaoWidget>
          ),
        }
      : {}),
    refeicoes: (
      <CartaoWidget id="refeicoes" titulo="Refeições" icone={<Utensils className="size-4 shrink-0" />} comCabecalho scroll>
        <ListaRefeicoes refeicoes={refeicoesDoDia} />
      </CartaoWidget>
    ),
    calorias: (
      <CartaoWidget id="calorias" titulo="Calorias" icone={<Flame className="size-4 shrink-0" />} comCabecalho>
        <GraficoBarras
          pontos={pontosCalorias}
          meta={meta?.meta_calorias}
          corSerie={AZUL}
          unidade="kcal"
          altura={176}
        />
      </CartaoWidget>
    ),
    proteina: (
      <CartaoWidget id="proteina" titulo="Proteínas" icone={<Dumbbell className="size-4 shrink-0" />} comCabecalho>
        <GraficoBarras
          pontos={pontosProteina}
          meta={meta?.meta_proteina_g}
          corSerie={VERDE}
          unidade="g"
          altura={176}
        />
      </CartaoWidget>
    ),
    peso: (
      <CartaoWidget id="peso" titulo="Peso" icone={<Scale className="size-4 shrink-0" />} comCabecalho>
        <GraficoPeso registros={historicoPeso} metaPesoKg={meta?.meta_peso_kg} corSerie={AZUL} altura={176} />
      </CartaoWidget>
    ),
  };
  const widgets = WIDGETS_PADRAO.filter((w) => w.id in nodePorId).map((w) => ({
    ...w,
    node: nodePorId[w.id],
  }));

  return (
    <ConfiguracaoGraficosProvider>
      <main className="mx-auto w-full max-w-7xl px-4 py-6 sm:py-10">
        <div className="mb-6 flex items-center justify-between">
          <div
            className="vidro-liquido flex flex-row w-full justify-end gap-2 rounded-2xl p-2.5"
            style={{ backdropFilter: "blur(20px) saturate(180%)" }}
          >
            <FormularioMeta meta={meta} />
            <BotaoTema />
            <BotaoConfiguracoes />
            <BotaoSair />
          </div>
        </div>

        {/* <div className="mb-6">
          <FiltroData dia={dia} hoje={hoje} />
        </div> */}

        {!meta && (
          <p className="mb-6 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-800">
            Nenhuma meta definida ainda.
          </p>
        )}

        <GradeWidgets widgets={widgets} />

        <div className="mt-6">
          <RestaurarGraficos graficos={WIDGETS_PADRAO} />
        </div>
      </main>
    </ConfiguracaoGraficosProvider>
  );
}
