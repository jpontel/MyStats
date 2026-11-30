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
  rectSortingStrategy,
  sortableKeyboardCoordinates,
} from "@dnd-kit/sortable";

import CartaoArrastavel from "@/components/CartaoArrastavel";
import { useConfiguracaoGraficos } from "@/lib/configuracao-graficos";
import type { TamanhoWidget } from "@/lib/widgets";

type Widget = { id: string; titulo: string; tamanho: TamanhoWidget; node: React.ReactNode };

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
      <SortableContext items={ordemVisivel} strategy={rectSortingStrategy}>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {ordemVisivel.map((id) => (
            <CartaoArrastavel key={id} id={id} tamanho={porId.get(id)!.tamanho}>
              {porId.get(id)!.node}
            </CartaoArrastavel>
          ))}
        </div>
      </SortableContext>

      <DragOverlay>
        {idAtivo ? <div style={{ width: larguraAtiva ?? undefined }}>{porId.get(idAtivo)?.node}</div> : null}
      </DragOverlay>
    </DndContext>
  );
}
