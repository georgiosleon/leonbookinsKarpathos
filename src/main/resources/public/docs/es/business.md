# AssetFlow (Reservas Karpathos) — Guía de negocio y casos de uso

> **Resumen (listo para presentar):** AssetFlow es un sistema simple y confiable de operación y dinero para pequeños negocios de alquiler que gestionan **habitaciones, barcos y bicicletas** en un solo lugar. Registra reservas, pagos, costes, importes de paso y gastos, y los convierte en informes claros en los que el propietario puede confiar: *qué entró, qué salió, qué se debe y qué dinero se espera.*

---

## 1. Qué es el producto

**AssetFlow** ayuda a un pequeño negocio a operar cada día y entender su dinero sin hojas de cálculo.

| Qué gestionas | Ejemplos |
|---|---|
| Activos | Habitaciones/apartamentos, barcos, bicicletas |
| Reservas | Reservas de clientes con fechas, precio, estado |
| Líneas financieras | Pagos (entrada), costes (salida), pass-through (neutro), gastos (salida) |
| Informes | Resumen de reservas, beneficio, previsión de cobros, informes legales de habitaciones (GR) |

**Principio KISS:** un sistema, un flujo de reserva, un libro financiero, informes claros.

---

## 2. Objetivos

| Objetivo | Qué consigue | Cómo lo soporta |
|---|---|---|
| No perder reservas | Saber quién llega/sale | Panel + calendario |
| Saber quién debe | Bruto/recibido/saldo | Finanzas de reserva + “Necesita atención” |
| Saber qué dinero llegará | Previsión de saldos pendientes | Previsión de cobros (1S/2S/3S/1M/2M/3M/6M/Todo/Personalizado) |
| Saber el beneficio real | Separar ingresos/costes/paso | Informe de beneficio |
| Cumplimiento (habitaciones GR) | Informes legales/operativos | STR / tasa turística / limpieza |

---

## 3. Interesados

| Rol | Necesidad | Pantallas principales |
|---|---|---|
| Propietario | Beneficio, entradas, atrasos | Panel, Informes |
| Gestor/Operador | Operación diaria | Panel, Reservas, Calendario |
| Contable | Totales exactos, exportaciones | Informes, Gastos, PDF |

---

## 4. Escenarios clave

### Escenario A — “El cliente reserva y paga después”
1. Crear activo (habitación/barco/bicicleta).
2. Crear reserva (cliente, fechas, total bruto, vencimiento).
3. Registrar pagos cuando llegan.
4. El sistema calcula el saldo automáticamente.
5. La previsión de cobros muestra cuándo se espera el dinero.

### Escenario B — “Operación del día”
1. Abrir panel.
2. Revisar llegadas/salidas/estancias/pendientes.
3. Actualizar limpieza.
4. Abrir reserva para pago/detalles.

### Escenario C — “¿Cuánto dinero va a entrar?”
1. Informes → Previsión de cobros.
2. Elegir horizonte (1S/2S/3S/1M/2M/3M/6M/Todo/Personalizado).
3. Revisar entrada esperada, atrasos, lista.
4. Exportar PDF.

### Escenario D — “¿Ganamos dinero?”
1. Informes → Beneficio.
2. Elegir periodo/tipo de activo.
3. Revisar bruto, costes, pass-through, gastos, neto antes de impuestos.

---

## 5. Valor

| Problema | Sin sistema | Con AssetFlow |
|---|---|---|
| Información dispersa | papeles/hojas de cálculo | una ficha de reserva |
| Pagos olvidados | control manual | saldo + atrasos |
| Incertitud de caja | estimación | previsión de cobros |
| Confusión de beneficio | pass-through mezclado | separación clara |
| Varios tipos de alquiler | herramientas distintas | un solo sistema |

---

## 6. Informes

| Informe | Pregunta | Significado del dinero |
|---|---|---|
| Reservas | ¿Qué reservas hubo? | bruto/recibido/saldo |
| Previsión de cobros | ¿Qué dinero se espera? | saldos pendientes |
| Beneficio | ¿Qué ganamos realmente? | bruto - pass-through - costes - gastos |
| Legales (habitaciones) | ¿Qué hay que declarar? | importes legales de habitaciones |

### Símbolos de dinero
- `↑` verde = entrada (o entrada esperada)
- `↓` rojo = salida
- `•` gris = pass-through/neutro (no es ingreso del propietario)

---

## 7. Ejemplo (Apéndice A)

### Ejemplo 1 — Habitación con pago parcial
- Bruto: **500,00 €**
- Pago: **200,00 €**
- Coste (comisión): **25,00 €**
- Pass-through (tasa turística): **10,00 €** (neutro)

**Cálculo:**
- Recibido = 200,00 €
- Saldo (esperado) = 500,00 € − 200,00 € = **300,00 €** ↑
- Neto antes de impuestos = 500,00 € − 10,00 € − 25,00 € − 0,00 € = **465,00 €**

### Ejemplo 2 — Previsión de cobros
Hoy = 2027-01-02. Saldo 300 € con vencimiento 2027-01-10, otro 150 € (sin vencimiento, llegada 2027-01-20).

- 1S (hasta 2027-01-09): 0 €
- 2S (hasta 2027-01-16): 300 €
- 1M (hasta 2027-02-02): 450 €

---

## 8. Límites (honestos)
- SQLite es adecuado para uso simple/de una sola instancia.
- El esquema lo gestiona Hibernate `ddl-auto=update` (aún sin Flyway).
- La previsión depende de la calidad de las fechas de vencimiento; si falta, se usa la llegada (estimación).
