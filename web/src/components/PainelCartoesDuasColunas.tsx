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
  type DragOverEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";

import CartaoArrastavel from "@/components/CartaoArrastavel";
import ColunaDroppable from "@/components/ColunaDroppable";
import { useConfiguracaoGraficos } from "@/lib/configuracao-graficos";

type Cartao = { id: string; node: React.ReactNode };

type Props = {
  colEsquerda: Cartao[];
  colDireita: Cartao[];
  classNameEsquerda?: string;
  classNameDireita?: string;
};

/**
 * Um único DndContext cobrindo as DUAS colunas — permite arrastar um card de
 * uma coluna pra outra (não só reordenar dentro da mesma). O "ghost" que
 * segue o dedo/mouse é renderizado num DragOverlay com a largura ORIGINAL
 * travada (medida no início do arrasto), pra não esticar/encolher ao passar
 * por cima de uma coluna mais larga ou mais estreita que a de origem.
 */
export default function PainelCartoesDuasColunas({
  colEsquerda,
  colDireita,
  classNameEsquerda,
  classNameDireita,
}: Props) {
  const { colunas, ocultos, setColunas } = useConfiguracaoGraficos();
  const [idAtivo, setIdAtivo] = useState<string | null>(null);
  const [larguraAtiva, setLarguraAtiva] = useState<number | null>(null);

  const porId = new Map([...colEsquerda, ...colDireita].map((c) => [c.id, c.node]));

  const sensores = useSensors(
    useSensor(PointerSensor, { activationConstraint: { delay: 250, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  function colunaDoId(id: string): string | undefined {
    if (id in colunas) return id;
    return Object.keys(colunas).find((chave) => colunas[chave].includes(id));
  }

  function idsVisiveis(chave: string): string[] {
    return (colunas[chave] ?? []).filter((id) => !ocultos.has(id) && porId.has(id));
  }

  function aoIniciar(evento: DragStartEvent) {
    setIdAtivo(String(evento.active.id));
    setLarguraAtiva(evento.active.rect.current.initial?.width ?? null);
  }

  // Durante o arrasto, se o card passar por cima de OUTRA coluna, já move ele
  // pra lá (visualmente) — padrão recomendado do dnd-kit pra múltiplos
  // containers. Reordenar dentro da MESMA coluna fica só pro final (aoSoltar).
  function aoPassarPorCima(evento: DragOverEvent) {
    const { active, over } = evento;
    if (!over) return;
    const idDoAtivo = String(active.id);
    const idDoAlvo = String(over.id);
    if (idDoAtivo === idDoAlvo) return;

    const colunaOrigem = colunaDoId(idDoAtivo);
    const colunaDestino = colunaDoId(idDoAlvo);
    if (!colunaOrigem || !colunaDestino || colunaOrigem === colunaDestino) return;

    setColunas((atual) => {
      const origem = atual[colunaOrigem].filter((id) => id !== idDoAtivo);
      const destino = [...atual[colunaDestino]];
      const indiceAlvo = idDoAlvo in atual ? destino.length : destino.indexOf(idDoAlvo);
      destino.splice(indiceAlvo === -1 ? destino.length : indiceAlvo, 0, idDoAtivo);
      return { ...atual, [colunaOrigem]: origem, [colunaDestino]: destino };
    });
  }

  function aoSoltar(evento: DragEndEvent) {
    setIdAtivo(null);
    setLarguraAtiva(null);
    const { active, over } = evento;
    if (!over) return;
    const idDoAtivo = String(active.id);
    const idDoAlvo = String(over.id);
    const coluna = colunaDoId(idDoAtivo);
    if (!coluna) return;

    const itens = colunas[coluna];
    const antigo = itens.indexOf(idDoAtivo);
    const novo = itens.indexOf(idDoAlvo);
    if (antigo === -1 || novo === -1 || antigo === novo) return;

    setColunas((atual) => ({ ...atual, [coluna]: arrayMove(atual[coluna], antigo, novo) }));
  }

  return (
    <DndContext
      sensors={sensores}
      collisionDetection={closestCenter}
      onDragStart={aoIniciar}
      onDragOver={aoPassarPorCima}
      onDragEnd={aoSoltar}
    >
      <ColunaDroppable id="esquerda" className={classNameEsquerda}>
        <SortableContext items={idsVisiveis("esquerda")} strategy={verticalListSortingStrategy}>
          <div className="space-y-4">
            {idsVisiveis("esquerda").map((id) => (
              <CartaoArrastavel key={id} id={id}>
                {porId.get(id)}
              </CartaoArrastavel>
            ))}
          </div>
        </SortableContext>
      </ColunaDroppable>

      <ColunaDroppable id="direita" className={classNameDireita}>
        <SortableContext items={idsVisiveis("direita")} strategy={verticalListSortingStrategy}>
          <div className="space-y-4">
            {idsVisiveis("direita").map((id) => (
              <CartaoArrastavel key={id} id={id}>
                {porId.get(id)}
              </CartaoArrastavel>
            ))}
          </div>
        </SortableContext>
      </ColunaDroppable>

      <DragOverlay>
        {idAtivo ? <div style={{ width: larguraAtiva ?? undefined }}>{porId.get(idAtivo)}</div> : null}
      </DragOverlay>
    </DndContext>
  );
}
