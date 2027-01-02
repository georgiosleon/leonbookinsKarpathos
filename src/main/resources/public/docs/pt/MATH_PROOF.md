# MATH_PROOF.md — Matemática do AssetFlow (Prova e exemplos)

Este documento explica os cálculos de dinheiro do AssetFlow, porque são consistentes e mostra exemplos concretos.

## 1. Modelo de dinheiro (fonte de verdade)
Tudo se baseia num único registo: `financial_lines`.

| Tipo | Significado | Direção | Impacto |
|---|---|---:|---|
| `PAYMENT` | Pagamento recebido | ↑ Entrada | recebido, saldo |
| `COST` | Custo da reserva | ↓ Saída | custos/lucro |
| `PASSTHROUGH` | Cobrado mas não é receita do proprietário | • Neutro | pass-through/lucro |
| `EXPENSE` | Despesa operacional do proprietário | ↓ Saída | despesas/lucro |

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
2. Pass-through não é receita do proprietário.
3. Sem dupla contagem.
4. Cálculo determinístico.
5. Previsão usa apenas saldos em dívida (Active/Paid, balance > 0).

## 4. Prova
`B = G - P` => `G = P + B`. Líquido: `N = G - PT - C - E`.

## 5. Exemplos
1. Sem pagamento: bruto 500 => saldo 500.
2. Parcial: 500-200 => saldo 300.
3. Múltiplos: 200+100+200 => saldo 0.
4. Em atraso: vencimento 2027-01-01, hoje 2027-01-02, saldo 200 => atraso.
5. Fallback chegada: sem vencimento => usa chegada.
6. Horizontes: 200(05/01)+300(10/01)+150(20/01) => 1S=200,2S=500,1M=650.
7. Custos: 500-40 => 460.
8. Pass-through: 510-10 => 500.
9. Completo: 1000-30-70-50 => 850 (saldo 200).
10. Vários ativos: 415+165=580.
11. Cancelada: excluída.
12. Fechada: bloqueia disponibilidade, não bookable.

## 6. Mapeamento
| Função | Matemática |
|---|---|
| Saldo | `gross - ΣPAYMENT` |
| Lucro | `gross - pass-throughs - costs - owner expenses` |
| Previsão | saldos em dívida Active/Paid, vencimento ou chegada |
| Atraso | `expectedDate < today` e `balance > 0` |

## 7. Verificação rápida
Somar PAYMENT/COST/PASSTHROUGH/EXPENSE e aplicar as fórmulas.
