import { test } from "node:test";
import assert from "node:assert/strict";
import { resolverOrdem, WIDGETS_PADRAO, type WidgetDef } from "./widgets.ts";

test("sem ordem salva, usa a ordem padrão do registro", () => {
  assert.deepEqual(
    resolverOrdem(null, WIDGETS_PADRAO),
    WIDGETS_PADRAO.map((w) => w.id),
  );
});

test("widget novo no registro, ausente da ordem salva, entra no final", () => {
  const registro: WidgetDef[] = [
    { id: "a", titulo: "A", tamanho: "sm" },
    { id: "b", titulo: "B", tamanho: "sm" },
  ];
  assert.deepEqual(resolverOrdem(["a"], registro), ["a", "b"]);
});

test("id salvo que não existe mais no registro é descartado", () => {
  const registro: WidgetDef[] = [{ id: "a", titulo: "A", tamanho: "sm" }];
  assert.deepEqual(resolverOrdem(["fantasma", "a"], registro), ["a"]);
});

test("ordem salva válida é preservada tal qual", () => {
  const registro: WidgetDef[] = [
    { id: "a", titulo: "A", tamanho: "sm" },
    { id: "b", titulo: "B", tamanho: "sm" },
  ];
  assert.deepEqual(resolverOrdem(["b", "a"], registro), ["b", "a"]);
});
