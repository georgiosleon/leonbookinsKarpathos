# AssetFlow (Reservas Karpathos)

**Reservas simples. Dinheiro claro. Decisões seguras.**

AssetFlow é uma app prática para reservas e gestão financeira de pequenos negócios de aluguer de **quartos, barcos e bicicletas**.

## Início rápido
```bash
mvn clean package
java -jar target/leonbookinsKarpathos-2.0.2.jar
```
Abrir: <http://localhost:8080>

## Destaques
- Um sistema para quartos, barcos e bicicletas
- Dashboard/calendário, chegadas/partidas
- Registo financeiro único: pagamentos, custos, pass-through, despesas
- Relatórios: reservas, lucro, previsão de recebimentos

## Fórmulas
```text
recebido = Σ pagamentos
saldo = bruto - recebido
líquido antes de imposto = bruto - pass-through - custos - despesas
```
