# AssetFlow (Rezervări Karpathos)

**Rezervări simple. Bani clari. Decizii sigure.**

AssetFlow este o aplicație practică pentru rezervări și bani, pentru afaceri mici de închiriere de **camere, bărci și biciclete**.

## Start rapid
```bash
mvn clean package
java -jar target/leonbookinsKarpathos-2.0.2.jar
```
Deschide: <http://localhost:8080>

## Puncte cheie
- Un sistem pentru camere, bărci și biciclete
- Panou/calendar, sosiri/plecări
- Registru financiar unic: plăți, costuri, sume de tranzit, cheltuieli
- Rapoarte: rezervări, profit, prognoză încasări

## Formule
```text
încasat = Σ plăți
sold = brut - încasat
net înainte de taxe = brut - tranzit - costuri - cheltuieli
```
