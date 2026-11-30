"use client";

import { useState } from "react";
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  type SortingStrategy,
} from "@dnd-kit/sortable";

import CartaoArrastavel from "@/components/CartaoArrastavel";
import { useConfiguracaoGraficos } from "@/lib/configuracao-graficos";
import type { TamanhoWidget } from "@/lib/widgets";

type Widget = { id: string; titulo: string; tamanho: TamanhoWidget; node: React.ReactNode };

/**
 * `rectSortingStrategy` do dnd-kit calcula transform (incluindo escala) pros
 * vizinhos "abrirem espaço" durante o arrasto, assumindo itens do mesmo
 * tamanho — nosso grid mistura "sm"/"md", e isso infla o vizinho ao arrastar
 * por cima de um widget de tamanho diferente. Sem estratégia de prévia, os
 * vizinhos só reordenam de fato ao soltar (`aoSoltar`), nunca durante o hold.
 */
const semPreviaDeReordenar: SortingStrategy = () => null;

/**
 * Grid único e reordenável — substitui o antigo painel de 2 colunas fixas.
 * Não existe mais "coluna": é uma lista plana (`ordem`) e o CSS Grid
 * responsivo decide quantas colunas cabem na tela.
 */
export default function GradeWidgets({ widgets }: { widgets: Widget[] }) {
  const { ordem, ocultos, setOrdem } = useConfiguracaoGraficos();
  const [idAtivo, setIdAtivo] = useState<string | null>(null);
  const [larguraAtiva, setLarguraAtiva] = useState<number | null>(null);

  const porId = new Map(widgets.map((w) => [w.id, w]));
  const ordemVisivel = ordem.filter((id) => !ocultos.has(id) && porId.has(id));

  const sensores = useSensors(
    useSensor(PointerSensor, { activationConstraint: { delay: 250, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  function aoIniciar(evento: DragStartEvent) {
    setIdAtivo(String(evento.active.id));
    setLarguraAtiva(evento.active.rect.current.initial?.width ?? null);
  }

  function aoSoltar(evento: DragEndEvent) {
    setIdAtivo(null);
    setLarguraAtiva(null);
    const { active, over } = evento;
    if (!over || active.id === over.id) return;
    const idDoAtivo = String(active.id);
    const idDoAlvo = String(over.id);
    setOrdem((atual) => arrayMove(atual, atual.indexOf(idDoAtivo), atual.indexOf(idDoAlvo)));
  }

  return (
    <DndContext
      sensors={sensores}
      collisionDetection={closestCenter}
      onDragStart={aoIniciar}
      onDragEnd={aoSoltar}
    >
      <SortableContext items={ordemVisivel} strategy={semPreviaDeReordenar}>
        <div className="grid grid-cols-1 auto-rows-[120px] grid-flow-row-dense gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {ordemVisivel.map((id) => (
            <CartaoArrastavel key={id} id={id} tamanho={porId.get(id)!.tamanho}>
              {porId.get(id)!.node}
            </CartaoArrastavel>
          ))}
        </div>
      </SortableContext>

      <DragOverlay>
        {idAtivo ? (
          <div
            style={
              {
                width: larguraAtiva ?? undefined,
                "--glass-surface": "var(--card)",
                "--glass-border": "var(--border)",
              } as React.CSSProperties
            }
            // O ghost precisa de fundo opaco: o vidro fosco (backdrop-blur)
            // amostra o que está atrás dele, e como o DragOverlay segue o
            // cursor com transform a cada frame, essa amostra fica sempre
            // desatualizada — resultado é uma mancha borrada em vez do card.
            className="[&_.cartao-vidro]:[backdrop-filter:none]"
          >
            {porId.get(idAtivo)?.node}
          </div>
        ) : null}
      </DragOverlay>
    </DndContext>
  );
}
