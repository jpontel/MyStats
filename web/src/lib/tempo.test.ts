import { test } from "node:test";
import assert from "node:assert/strict";
import { diaEmSaoPaulo, hojeSaoPaulo, diasAtras, limitesDoDia, formatarHoraDecimal, formatarHoraISO } from "./tempo.ts";

test("diaEmSaoPaulo converte um instante UTC para a data civil em São Paulo", () => {
  // 2026-03-10T02:30:00Z = 2026-03-09T23:30:00-03:00 em São Paulo
  assert.equal(diaEmSaoPaulo(new Date("2026-03-10T02:30:00Z")), "2026-03-09");
});

test("hojeSaoPaulo delega para diaEmSaoPaulo com a hora atual", () => {
  assert.equal(hojeSaoPaulo(), diaEmSaoPaulo(new Date()));
});

test("diasAtras soma dias negativos e subtrai dias positivos", () => {
  assert.equal(diasAtras("2026-03-10", 1), "2026-03-09");
  assert.equal(diasAtras("2026-03-10", -1), "2026-03-11");
});

test("limitesDoDia gera início e fim do dia com offset -03:00", () => {
  assert.deepEqual(limitesDoDia("2026-03-10"), {
    inicio: "2026-03-10T00:00:00-03:00",
    fim: "2026-03-10T23:59:59.999-03:00",
  });
});

test("formatarHoraDecimal omite minutos quando são 00", () => {
  assert.equal(formatarHoraDecimal(14), "14h");
});

test("formatarHoraDecimal mostra minutos quando presentes", () => {
  assert.equal(formatarHoraDecimal(14.5), "14h30");
});

test("formatarHoraISO formata um timestamp ISO como HH:MM em São Paulo", () => {
  assert.equal(formatarHoraISO("2026-03-10T17:30:00Z"), "14:30");
});
