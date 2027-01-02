# AssetFlow (Reservas Karpathos)

**Reservas simples. Dinero claro. Decisiones seguras.**

AssetFlow es una app práctica para gestionar reservas y dinero en pequeños negocios de alquiler de **habitaciones, barcos y bicicletas**.

## Inicio rápido
```bash
mvn clean package
java -jar target/leonbookinsKarpathos-2.0.2.jar
```
Abrir: <http://localhost:8080>

## Puntos clave
- Un sistema para habitaciones, barcos y bicicletas
- Panel/calendario, llegadas/salidas
- Libro financiero único: pagos, costes, importes de paso, gastos
- Informes: reservas, beneficio, previsión de cobros, informes legales (habitaciones)

## Fórmulas
```text
recibido = Σ pagos
saldo = bruto - recibido
neto antes de impuestos = bruto - paso - costes - gastos
```
