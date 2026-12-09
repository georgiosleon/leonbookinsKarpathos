#!/usr/bin/env bash
set -euo pipefail

DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$DIR"

JAR=""
if [ -f "leonbookinsKarpathos-2.0.2.jar" ]; then
  JAR="leonbookinsKarpathos-2.0.2.jar"
else
  JAR="$(ls -1 leonbookinsKarpathos*.jar 2>/dev/null | head -n 1 || true)"
fi
if [ -z "$JAR" ]; then
  echo "ERROR: No JAR found in current dir ($DIR)."
  echo "Put leonbookinsKarpathos-2.0.2.jar in this folder and re-run."
  exit 1
fi

DB_FILE="./bookings.db"
if [ ! -f "$DB_FILE" ]; then
  echo "ERROR: Database file not found in current dir ($DIR): $DB_FILE"
  echo "Put bookings.db in this folder and re-run."
  exit 1
fi

JAVA_BIN=""
if [ -x "linux/bin/java" ]; then
  JAVA_BIN="linux/bin/java"
elif [ -x "bin/java" ]; then
  JAVA_BIN="bin/java"
else
  JAVA_BIN="$(find linux -type f -path '*/bin/java' 2>/dev/null | head -n 1 || true)"
fi
if [ -z "$JAVA_BIN" ]; then
  JAVA_BIN="$(find . -maxdepth 4 -type f -path '*/bin/java' 2>/dev/null | head -n 1 || true)"
fi
if [ -z "$JAVA_BIN" ]; then
  echo "ERROR: Portable Java 25 not found in $DIR"
  echo "Extract the Linux archive here first, e.g.:"
  echo "  mkdir -p linux && tar -xzf java25-jre-linux-x64.tar.gz -C linux"
  echo "Then re-run this script."
  exit 1
fi

JAVA_OPTS="${JAVA_OPTS:---enable-native-access=ALL-UNNAMED -Xms128m -Xmx512m -Dfile.encoding=UTF-8}"

echo ""
echo "  ======================================="
echo "   STARTED"
echo "   RUNING  OK  ...  O8os -  LEON 2026 C( ) -->>"
echo "  ======================================="
echo "  (logs: ./app.log)"
echo ""
exec "$JAVA_BIN" $JAVA_OPTS -jar "$JAR" >./app.log 2>&1
