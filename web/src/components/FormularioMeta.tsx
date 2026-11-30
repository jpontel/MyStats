"use client";

import { useState, useTransition } from "react";
import { Target } from "lucide-react";

import type { Meta } from "@/lib/dados";
import { definirMeta } from "@/app/dashboard/actions";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export default function FormularioMeta({ meta }: { meta: Meta }) {
  const [aberto, setAberto] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [pendente, startTransition] = useTransition();

  return (
    <>
      <Button variant="outline" size="sm" onClick={() => setAberto(true)}>
        <Target className="size-4" /> {meta ? "Editar meta" : "Definir meta"}
      </Button>

      <Dialog
        open={aberto}
        onOpenChange={(novoAberto) => {
          setAberto(novoAberto);
          if (!novoAberto) setErro(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{meta ? "Editar meta" : "Definir meta"}</DialogTitle>
          </DialogHeader>
          <form
            action={(formData) =>
              startTransition(async () => {
                setErro(null);
                try {
                  await definirMeta(formData);
                  setAberto(false);
                } catch (e) {
                  setErro(e instanceof Error ? e.message : "Não foi possível salvar a meta.");
                }
              })
            }
            className="space-y-4"
          >
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="calorias">Calorias (kcal)</Label>
                <Input
                  id="calorias"
                  name="calorias"
                  type="number"
                  step="1"
                  defaultValue={meta?.meta_calorias}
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
                  defaultValue={meta?.meta_proteina_g}
                  required
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="peso_kg">Peso-alvo (kg)</Label>
                <Input
                  id="peso_kg"
                  name="peso_kg"
                  type="number"
                  step="0.1"
                  defaultValue={meta?.meta_peso_kg ?? ""}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="peso_meta_data">Data-alvo</Label>
                <Input
                  id="peso_meta_data"
                  name="peso_meta_data"
                  type="date"
                  defaultValue={meta?.peso_meta_data ?? ""}
                />
              </div>
            </div>
            {erro && <p className="text-sm text-destructive">{erro}</p>}
            <DialogFooter>
              <Button type="submit" disabled={pendente}>
                {pendente ? "Salvando…" : "Salvar"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
