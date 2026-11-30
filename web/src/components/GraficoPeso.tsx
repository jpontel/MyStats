"use client";

import { useState } from "react";

import type { RegistroPeso } from "@/lib/dados";

type Props = {
  registros: RegistroPeso[];
  corSerie: string;
  altura?: number;
};

/**
 * `altura` é a altura RENDERIZADA fixa em px (não escala com a largura do
 * card) — ver GraficoBarras.
 */
export default function GraficoPeso({ registros, corSerie, altura = 220 }: Props) {
  const [hover, setHover] = useState<number | null>(null);

  if (registros.length === 0) {
    return (
      <p className="text-sm text-neutral-500 dark:text-neutral-400">
        Nenhum peso registrado ainda.
      </p>
    );
  }

  const valores = registros.map((r) => Number(r.peso_kg));
  const min = Math.min(...valores);
  const max = Math.max(...valores);
  const folga = (max - min || 1) * 0.2;
  const escalaMin = min - folga;
  const escalaMax = max + folga;

  const largura = 600;
  const margem = 24;
  const alturaUtil = altura - 24;
  const larguraUtil = largura - margem * 2;

  const x = (i: number) =>
    registros.length === 1 ? largura / 2 : margem + (i / (registros.length - 1)) * larguraUtil;
  const y = (valor: number) =>
    alturaUtil - ((valor - escalaMin) / (escalaMax - escalaMin)) * alturaUtil + 8;

  const pontosLinha = registros.map((r, i) => `${x(i)},${y(Number(r.peso_kg))}`).join(" ");

  return (
    <div className="relative w-full" style={{ height: altura }}>
      <svg
        viewBox={`0 0 ${largura} ${altura}`}
        preserveAspectRatio="none"
        className="h-full w-full"
        role="img"
      >
        <polyline points={pontosLinha} fill="none" stroke={corSerie} strokeWidth={2} />
        {registros.map((r, i) => (
          <g key={r.registrado_em} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
            <circle cx={x(i)} cy={y(Number(r.peso_kg))} r={5} fill={corSerie} className="stroke-white dark:stroke-neutral-900" strokeWidth={2} />
            <circle cx={x(i)} cy={y(Number(r.peso_kg))} r={12} fill="transparent" />
          </g>
        ))}
      </svg>
      {hover !== null && (
        <div
          className="pointer-events-none absolute -top-2 -translate-y-full rounded-md border border-neutral-200 bg-white px-2.5 py-1.5 text-sm shadow-sm dark:border-neutral-700 dark:bg-neutral-900"
          style={{ left: `${(x(hover) / largura) * 100}%`, transform: "translate(-50%, -100%)" }}
        >
          <div className="font-medium text-neutral-900 dark:text-neutral-50">
            {Number(registros[hover].peso_kg).toLocaleString("pt-BR")} kg
          </div>
          <div className="text-neutral-500 dark:text-neutral-400">
            {new Date(`${registros[hover].registrado_em}T12:00:00`).toLocaleDateString("pt-BR")}
          </div>
        </div>
      )}
    </div>
  );
}
