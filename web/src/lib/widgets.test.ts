import { test } from "node:test";
import assert from "node:assert/strict";
import { TAMANHO_GRID, parsearOrdem, resolverOrdem, WIDGETS_PADRAO, type WidgetDef } from "./widgets.ts";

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

test("parsearOrdem aceita um array de strings válido", () => {
  assert.deepEqual(parsearOrdem('["a","b"]'), ["a", "b"]);
});

test("parsearOrdem retorna null pra JSON malformado", () => {
  assert.equal(parsearOrdem("não é json"), null);
});

test("parsearOrdem retorna null pra JSON válido mas de formato incompatível (ex: {esquerda,direita} antigo)", () => {
  assert.equal(parsearOrdem('{"esquerda":["a"],"direita":["b"]}'), null);
});

test("parsearOrdem retorna null pra um array que não é só de strings", () => {
  assert.equal(parsearOrdem("[1,2,3]"), null);
});

test("TAMANHO_GRID mapeia cada categoria pra largura e altura em quadrantes", () => {
  assert.equal(TAMANHO_GRID.sm, "col-span-1 row-span-1");
  assert.equal(TAMANHO_GRID.faixa, "col-span-1 sm:col-span-2 row-span-1");
  assert.equal(TAMANHO_GRID.grafico, "col-span-1 sm:col-span-2 row-span-2");
  assert.equal(TAMANHO_GRID.lista, "col-span-1 sm:col-span-2 row-span-3");
});
