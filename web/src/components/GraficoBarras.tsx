"use client";

import { useState } from "react";

type Ponto = { rotulo: string; valor: number };

type Props = {
  pontos: Ponto[];
  meta?: number;
  corSerie: string;
  unidade: string;
  altura?: number;
};

/**
 * Gráfico de barras de série única — sem legenda (dataviz: 1 série não precisa).
 * `altura` é a altura RENDERIZADA fixa em px (não escala com a largura do
 * card) — preserveAspectRatio="none" deixa a largura livre pra se adaptar
 * ao grid responsivo sem inflar a altura em cards muito largos.
 */
export default function GraficoBarras({ pontos, meta, corSerie, unidade, altura = 260 }: Props) {
  const [hover, setHover] = useState<{ indice: number; xBorda: number; yTopo: number } | null>(null);

  const maiorValor = Math.max(...pontos.map((p) => p.valor), meta ?? 0, 1);
  const escalaMax = maiorValor * 1.15;
  const largura = 600;
  const margemEsq = 8;
  const margemDir = 8;
  const alturaUtil = altura - 36;
  const larguraUtil = largura - margemEsq - margemDir;
  const passo = larguraUtil / pontos.length;
  const larguraBarra = Math.min(24, passo - 6);

  const y = (valor: number) => alturaUtil - (valor / escalaMax) * alturaUtil;

  return (
    <div className="relative w-full" style={{ height: altura }}>
      <svg
        viewBox={`0 0 ${largura} ${altura}`}
        preserveAspectRatio="none"
        className="h-full w-full"
        role="img"
      >
        {/* gridline da base, hairline recessivo */}
        <line
          x1={margemEsq}
          y1={alturaUtil}
          x2={largura - margemDir}
          y2={alturaUtil}
          stroke="currentColor"
          strokeWidth={1}
          className="text-neutral-200 dark:text-neutral-800"
        />
        {meta !== undefined && (
          <>
            <line
              x1={margemEsq}
              y1={y(meta)}
              x2={largura - margemDir}
              y2={y(meta)}
              stroke="currentColor"
              strokeWidth={1}
              strokeDasharray="4 3"
              className="text-neutral-400 dark:text-neutral-600"
            />
            <text
              x={margemEsq}
              y={Math.max(13, y(meta) - 7)}
              fontSize={13}
              className="fill-neutral-500 dark:fill-neutral-400"
            >
              Meta: {meta.toLocaleString("pt-BR")} {unidade}
            </text>
          </>
        )}
        {pontos.map((p, i) => {
          const x = margemEsq + i * passo + (passo - larguraBarra) / 2;
          const h = Math.max(0, (p.valor / escalaMax) * alturaUtil);
          const topo = alturaUtil - h;
          return (
            <g
              key={p.rotulo}
              onMouseEnter={() => setHover({ indice: i, xBorda: x + larguraBarra, yTopo: topo })}
              onMouseLeave={() => setHover((v) => (v?.indice === i ? null : v))}
            >
              <rect
                x={x}
                y={topo}
                width={larguraBarra}
                height={Math.max(h, 1)}
                rx={4}
                fill={corSerie}
                opacity={hover === null || hover.indice === i ? 1 : 0.55}
              />
              <rect
                x={x}
                y={0}
                width={larguraBarra}
                height={altura}
                fill="transparent"
                style={{ cursor: "default" }}
              />
              <text
                x={x + larguraBarra / 2}
                y={altura - 6}
                textAnchor="middle"
                fontSize={13}
                className="fill-neutral-500 dark:fill-neutral-400"
              >
                {p.rotulo}
              </text>
            </g>
          );
        })}
      </svg>
      {hover !== null && (
        <div
          className="pointer-events-none absolute whitespace-nowrap rounded-md border border-neutral-200 bg-white px-2.5 py-1.5 text-sm shadow-sm dark:border-neutral-700 dark:bg-neutral-900"
          style={{
            left: `${(hover.xBorda / largura) * 100}%`,
            top: `${(hover.yTopo / altura) * 100}%`,
            transform: "translate(8px, -50%)",
          }}
        >
          <div className="font-medium text-neutral-900 dark:text-neutral-50">
            {pontos[hover.indice].valor.toLocaleString("pt-BR")} {unidade}
          </div>
          <div className="text-neutral-500 dark:text-neutral-400">{pontos[hover.indice].rotulo}</div>
        </div>
      )}
    </div>
  );
}
