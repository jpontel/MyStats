"use client";

import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";

import CartaoArrastavel from "@/components/CartaoArrastavel";
import { useConfiguracaoGraficos } from "@/lib/configuracao-graficos";

type Cartao = { id: string; node: React.ReactNode };

/**
 * Orquestra o drag-and-drop dos cards. Só arrasta com modoEdicao ligado
 * (ver CartaoArrastavel) — "segurar apertado" é o delay/tolerance do sensor
 * abaixo, não uma alça separada.
 */
export default function PainelCartoes({ cartoes }: { cartoes: Cartao[] }) {
  const { ordem, ocultos, reordenar } = useConfiguracaoGraficos();

  const sensores = useSensors(
    useSensor(PointerSensor, { activationConstraint: { delay: 250, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const idsVisiveis = ordem.filter((id) => !ocultos.has(id) && cartoes.some((c) => c.id === id));
  const porId = new Map(cartoes.map((c) => [c.id, c.node]));

  function aoSoltar(evento: DragEndEvent) {
    const { active, over } = evento;
    if (!over || active.id === over.id) return;
    const antigo = idsVisiveis.indexOf(String(active.id));
    const novo = idsVisiveis.indexOf(String(over.id));
    if (antigo === -1 || novo === -1) return;
    const novaOrdemVisivel = arrayMove(idsVisiveis, antigo, novo);
    const ocultosNaOrdem = ordem.filter((id) => ocultos.has(id));
    reordenar([...novaOrdemVisivel, ...ocultosNaOrdem]);
  }

  return (
    <DndContext sensors={sensores} onDragEnd={aoSoltar}>
      <SortableContext items={idsVisiveis} strategy={verticalListSortingStrategy}>
        <div className="space-y-6">
          {idsVisiveis.map((id) => (
            <CartaoArrastavel key={id} id={id}>
              {porId.get(id)}
            </CartaoArrastavel>
          ))}
        </div>
      </SortableContext>
    </DndContext>
  );
}
