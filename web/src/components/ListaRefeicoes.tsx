"use client";

import { useState, useTransition } from "react";
import { Clock, Dumbbell, Flame, MoreVertical, Pencil, Trash2 } from "lucide-react";

import type { Refeicao } from "@/lib/dados";
import { atualizarRefeicao, removerRefeicao } from "@/app/dashboard/actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const NOMES_TIPO: Record<string, string> = {
  cafe_da_manha: "Café da manhã",
  almoco: "Almoço",
  lanche: "Lanche",
  jantar: "Jantar",
  outro: "Outro",
};

function formatarHora(iso: string): string {
  return new Date(iso).toLocaleTimeString("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "America/Sao_Paulo",
  });
}

function itensMetricas(r: Refeicao) {
  return [
    { Icon: Clock, texto: formatarHora(r.registrado_em) },
    { Icon: Flame, texto: `${Number(r.calorias).toLocaleString("pt-BR")} kcal` },
    { Icon: Dumbbell, texto: `${Number(r.proteina_g).toLocaleString("pt-BR")} g` },
  ];
}

export default function ListaRefeicoes({ refeicoes }: { refeicoes: Refeicao[] }) {
  const [emEdicao, setEmEdicao] = useState<Refeicao | null>(null);
  const [emRemocao, setEmRemocao] = useState<Refeicao | null>(null);
  const [pendente, startTransition] = useTransition();

  if (refeicoes.length === 0) {
    return (
      <p className="text-sm" style={{ color: "var(--ink-muted)" }}>
        Nenhuma refeição registrada nesse dia — registre pelo chat ou pelo WhatsApp.
      </p>
    );
  }

  return (
    <>
      <ul>
        {refeicoes.map((r) => (
          <li key={r.id} className="space-y-1.5 py-1">
            <div className="flex flex-row gap-1.5 border rounded-lg p-3 justify-between">
              <div className="flex flex-col gap-1.5">
                <p className="line-clamp-2 text-sm text-[var(--ink)]" title={r.descricao}>
                  {r.descricao}
                </p>
                <div className="flex flex-row gap-2 items-center">
                  <Badge variant="outline" className="font-normal">
                    {NOMES_TIPO[r.tipo_refeicao] ?? r.tipo_refeicao}
                  </Badge>
                  <Badge variant="outline" className="font-normal" style={{ color: "var(--ink-muted)" }}>
                    {itensMetricas(r).map(({ Icon, texto }, i) => (
                      <span key={i} className="flex items-center gap-1">
                        <Icon className="size-3" />
                        {texto}
                      </span>
                    ))}
                  </Badge>
                </div>
              </div>
              <div className="flex items-start justify-between gap-2">
                <DropdownMenu>
                  <DropdownMenuTrigger
                    render={<Button variant="ghost" size="icon" />}
                  >
                    <MoreVertical className="size-4" />
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem onClick={() => setEmEdicao(r)}>
                      <Pencil className="size-4" /> Editar
                    </DropdownMenuItem>
                    <DropdownMenuItem variant="destructive" onClick={() => setEmRemocao(r)}>
                      <Trash2 className="size-4" /> Remover
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            </div>
          </li>
        ))}
      </ul>

      <Dialog open={emEdicao !== null} onOpenChange={(aberto) => !aberto && setEmEdicao(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Editar refeição</DialogTitle>
          </DialogHeader>
          {emEdicao && (
            <form
              action={(formData) =>
                startTransition(async () => {
                  await atualizarRefeicao(formData);
                  setEmEdicao(null);
                })
              }
              className="space-y-4"
            >
              <input type="hidden" name="id" value={emEdicao.id} />
              <div className="space-y-1.5">
                <Label htmlFor="descricao">O que comeu</Label>
                <Input id="descricao" name="descricao" defaultValue={emEdicao.descricao} required />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="calorias">Calorias (kcal)</Label>
                  <Input
                    id="calorias"
                    name="calorias"
                    type="number"
                    step="1"
                    defaultValue={emEdicao.calorias}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="proteina_g">Proteína (g)</Label>
                  <Input
                    id="proteina_g"
                    name="proteina_g"
                    type="number"
                    step="1"
                    defaultValue={emEdicao.proteina_g}
                    required
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="tipo_refeicao">Tipo</Label>
                <select
                  id="tipo_refeicao"
                  name="tipo_refeicao"
                  defaultValue={emEdicao.tipo_refeicao}
                  className="w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm"
                >
                  {Object.entries(NOMES_TIPO).map(([valor, rotulo]) => (
                    <option key={valor} value={valor}>
                      {rotulo}
                    </option>
                  ))}
                </select>
              </div>
              <DialogFooter>
                <Button type="submit" disabled={pendente}>
                  {pendente ? "Salvando…" : "Salvar"}
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>

      <AlertDialog open={emRemocao !== null} onOpenChange={(aberto) => !aberto && setEmRemocao(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remover refeição?</AlertDialogTitle>
            <AlertDialogDescription>
              {emRemocao && `"${emRemocao.descricao}" será removida. Essa ação não pode ser desfeita.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              disabled={pendente}
              onClick={() =>
                startTransition(async () => {
                  if (emRemocao) await removerRefeicao(emRemocao.id);
                  setEmRemocao(null);
                })
              }
            >
              Remover
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
