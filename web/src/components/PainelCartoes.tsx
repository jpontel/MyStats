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
 * Orquestra o drag-and-drop de um GRUPO de cards (ex.: coluna da esquerda,
 * coluna da direita) — cada instância só reordena dentro do seu próprio
 * `cartoes`, sem mexer na posição dos ids de outros grupos dentro da `ordem`
 * global compartilhada. Só arrasta com modoEdicao ligado (ver
 * CartaoArrastavel) — "segurar apertado" é o delay/tolerance do sensor
 * abaixo, não uma alça separada.
 */
export default function PainelCartoes({ cartoes }: { cartoes: Cartao[] }) {
  const { ordem, ocultos, reordenar } = useConfiguracaoGraficos();

  const sensores = useSensors(
    useSensor(PointerSensor, { activationConstraint: { delay: 250, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const idsDoGrupo = new Set(cartoes.map((c) => c.id));
  const idsVisiveis = ordem.filter((id) => idsDoGrupo.has(id) && !ocultos.has(id));
  const porId = new Map(cartoes.map((c) => [c.id, c.node]));

  function aoSoltar(evento: DragEndEvent) {
    const { active, over } = evento;
    if (!over || active.id === over.id) return;
    const antigo = idsVisiveis.indexOf(String(active.id));
    const novo = idsVisiveis.indexOf(String(over.id));
    if (antigo === -1 || novo === -1) return;

    const novaOrdemVisivel = arrayMove(idsVisiveis, antigo, novo);
    const ocultosDoGrupo = ordem.filter((id) => idsDoGrupo.has(id) && ocultos.has(id));
    const novoGrupoCompleto = [...novaOrdemVisivel, ...ocultosDoGrupo];

    // Substitui, nas MESMAS posições, só os ids deste grupo — preserva a
    // ordem relativa de todo o resto (outros grupos não são afetados).
    let ponteiro = 0;
    const novaOrdemGlobal = ordem.map((id) =>
      idsDoGrupo.has(id) ? novoGrupoCompleto[ponteiro++] : id,
    );
    reordenar(novaOrdemGlobal);
  }

  return (
    <DndContext sensors={sensores} onDragEnd={aoSoltar}>
      <SortableContext items={idsVisiveis} strategy={verticalListSortingStrategy}>
        <div className="space-y-4">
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
