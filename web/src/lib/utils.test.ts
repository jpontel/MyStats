import { test } from "node:test";
import assert from "node:assert/strict";
import { lerChaveSalva } from "./utils.ts";

test("retorna o padrão quando window é undefined (ambiente de servidor)", () => {
  assert.equal(lerChaveSalva("qualquer", (s) => s, "padrao"), "padrao");
});
