# MATH_PROOF.md — Matemáticas de AssetFlow (Prueba y ejemplos)

Este documento explica los cálculos de dinero de AssetFlow, por qué son consistentes y muestra ejemplos concretos.

## 1. Modelo de dinero (fuente de verdad)
Todo se basa en un solo libro mayor: `financial_lines`.

| Tipo | Significado | Dirección | Impacto |
|---|---|---:|---|
| `PAYMENT` | Pago recibido | ↑ Entrada | recibido, saldo |
| `COST` | Coste de la reserva (comisión/limpieza...) | ↓ Salida | costes/beneficio |
| `PASSTHROUGH` | Cobrado pero no es ingreso del propietario | • Neutro | pass-through/beneficio |
| `EXPENSE` | Gasto operativo del propietario | ↓ Salida | gastos/beneficio |

## 2. Fórmulas
```text
receivedTotal     = Σ(PAYMENT)
costsTotal        = Σ(COST)
passThroughTotal  = Σ(PASSTHROUGH)
ownerExpenses     = Σ(EXPENSE)

balance           = grossTotal - receivedTotal
netBeforeOwnerTax = grossTotal - passThroughTotal - costsTotal - ownerExpenses
```

## 3. Invariantes
1. `grossTotal = receivedTotal + balance`
2. El pass-through no es ingreso del propietario.
3. Sin doble conteo por tipo.
4. Cálculo determinista.
5. La previsión usa solo saldos pendientes (Active/Paid, balance > 0).

## 4. Prueba
Sea `G=grossTotal`, `P=receivedTotal`, `B=balance`. `B = G - P` => `G = P + B`. Cada euro es recibido o pendiente. Neto: `N = G - PT - C - E`.

## 5. Ejemplos
1. **Sin pago:** bruto 500 => recibido 0, saldo 500.
2. **Parcial:** bruto 500, pago 200 => saldo 300.
3. **Múltiples pagos:** 200+100+200 => saldo 0.
4. **Atrasado:** hoy 2027-01-02, vencimiento 2027-01-01, saldo 200 => atrasado.
5. **Fallback llegada:** sin vencimiento, llegada 2027-01-20 => fecha esperada=llegada (estimación).
6. **Horizontes:** 200 (2027-01-05), 300 (2027-01-10), 150 (2027-01-20) => 1S=200, 2S=500, 1M=650.
7. **Costes:** bruto 500, recibido 500, costes 40 => neto 460.
8. **Pass-through:** bruto 510, recibido 510, pass-through 10 => neto 500.
9. **Profit completo:** bruto 1000, recibido 800, costes 70, pass-through 30, gastos 50 => saldo 200, neto 850.
10. **Varios activos:** netos 415+165=580; verificación 700-10-55-55=580.
11. **Cancelada:** excluida de previsión/totales bookable.
12. **Cerrada:** bloquea disponibilidad, no es ingreso bookable.

## 6. Mapeo
| Función | Matemática |
|---|---|
| Saldo | `gross - ΣPAYMENT` |
| Profit | `gross - pass-throughs - costs - owner expenses` |
| Previsión | saldos pendientes Active/Paid, vencimiento o llegada |
| Atrasado | `expectedDate < today` y `balance > 0` |

## 7. Verificación rápida
Suma PAYMENT=recibido; gross-recibido=saldo; sumas COST/PASSTHROUGH/EXPENSE; neto = gross-pass-through-costes-gastos.
