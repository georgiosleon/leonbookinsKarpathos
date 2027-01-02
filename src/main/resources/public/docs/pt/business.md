# AssetFlow (Reservas Karpathos) — Guia de negócio e casos de uso

> **Resumo (pronto a apresentar):** O AssetFlow é um sistema simples e fiável de operação e dinheiro para pequenos negócios de aluguer que gerem **quartos, barcos e bicicletas** num só lugar. Regista reservas, pagamentos, custos, pass-through e despesas, e transforma-os em relatórios claros em que o proprietário pode confiar: *o que entrou, o que saiu, o que está em dívida e que dinheiro é esperado.*

## 1. O que é o produto
O **AssetFlow** ajuda um pequeno negócio a operar no dia a dia e a entender o dinheiro sem folhas de cálculo.

| O que gere | Exemplos |
|---|---|
| Ativos | Quartos/apartamentos, barcos, bicicletas |
| Reservas | Reservas de clientes com datas, preço, estado |
| Linhas financeiras | Pagamentos (entrada), custos (saída), pass-through (neutro), despesas (saída) |
| Relatórios | Resumo de reservas, lucro, previsão de recebimentos, relatórios legais de quartos (GR) |

**Princípio KISS:** um sistema, um fluxo de reserva, um registo financeiro, relatórios claros.

## 2. Objetivos
- Não perder reservas (dashboard + calendário)
- Saber quem deve (bruto/recebido/saldo)
- Saber que dinheiro vai entrar (previsão 1S/2S/3S/1M/2M/3M/6M/Tudo/Personalizado)
- Saber lucro real (separar receitas/custos/pass-through)
- Conformidade para quartos GR (STR/taxa turística/housekeeping)

## 3. Cenários chave
### A — Cliente reserva e paga depois
Criar ativo → criar reserva → registar pagamentos → saldo automático → previsão mostra quando o dinheiro é esperado.
### B — Operação do dia
Dashboard → chegadas/partidas/estadias/pendentes → housekeeping → abrir reserva.
### C — Quanto vai entrar?
Relatórios → Previsão de recebimentos → escolher horizonte → ver esperados/atrasos → exportar PDF.
### D — Ganhámos dinheiro?
Relatórios → Lucro → período/tipo de ativo → bruto, custos, pass-through, despesas, líquido antes de imposto.

## 4. Valor
| Problema | Sem sistema | Com AssetFlow |
|---|---|---|
| Informação dispersa | papel/folhas | uma ficha de reserva |
| Pagamentos esquecidos | controlo manual | saldo + atrasos |
| Incerteza de caixa | estimativa | previsão de recebimentos |
| Confusão de lucro | pass-through misturado | separação clara |

## 5. Relatórios e símbolos
- `↑` verde = entrada (ou esperada)
- `↓` vermelho = saída
- `•` cinzento = pass-through/neutro

## 6. Exemplo
- Bruto 500,00 €; pagamento 200,00 €; custo 25,00 €; pass-through 10,00 €
- Recebido = 200,00 €; Saldo = 300,00 € ↑; Líquido antes de imposto = 465,00 €

Previsão (hoje 2027-01-02): 300 € (2027-01-10) + 150 € (chegada 2027-01-20) => 1S=0, 2S=300, 1M=450.

## 7. Limites
- SQLite para uso simples/instância única.
- Schema via Hibernate `ddl-auto=update` (sem Flyway por agora).
- Previsão depende das datas de vencimento; sem vencimento usa chegada (estimativa).
