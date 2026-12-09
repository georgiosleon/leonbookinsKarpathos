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
if [ -x "macos/Contents/Home/bin/java" ]; then
  JAVA_BIN="macos/Contents/Home/bin/java"
elif [ -x "macos-aarch64/Contents/Home/bin/java" ]; then
  JAVA_BIN="macos-aarch64/Contents/Home/bin/java"
elif [ -x "macos-x64/Contents/Home/bin/java" ]; then
  JAVA_BIN="macos-x64/Contents/Home/bin/java"
elif [ -x "Contents/Home/bin/java" ]; then
  JAVA_BIN="Contents/Home/bin/java"
elif [ -x "bin/java" ]; then
  JAVA_BIN="bin/java"
else
  JAVA_BIN="$(find macos macos-aarch64 macos-x64 -type f -path '*/Contents/Home/bin/java' 2>/dev/null | head -n 1 || true)"
fi
if [ -z "$JAVA_BIN" ]; then
  JAVA_BIN="$(find . -maxdepth 5 -type f \( -path '*/Contents/Home/bin/java' -o -path '*/bin/java' \) 2>/dev/null | head -n 1 || true)"
fi
if [ -z "$JAVA_BIN" ]; then
  echo "ERROR: Portable Java 25 not found in $DIR"
  echo "Extract the macOS archive here first (pick your Mac type):"
  echo "  mkdir -p macos && tar -xzf java25-jre-macos-aarch64.tar.gz -C macos  # Apple Silicon"
  echo "  mkdir -p macos && tar -xzf java25-jre-macos-x64.tar.gz -C macos      # Intel Mac"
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
