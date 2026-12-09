@echo off
setlocal EnableExtensions

cd /d "%~dp0"

set "JAR="
if exist "leonbookinsKarpathos-2.0.2.jar" (
  set "JAR=leonbookinsKarpathos-2.0.2.jar"
) else (
  for %%F in (leonbookinsKarpathos*.jar) do (
    if not defined JAR set "JAR=%%F"
  )
)

if not defined JAR (
  echo ERROR: No JAR found in current dir (%CD%).
  echo Put leonbookinsKarpathos-2.0.2.jar in this folder and re-run.
  exit /b 1
)

if not exist ".\bookings.db" (
  echo ERROR: Database file not found in current dir (%CD%): .\bookings.db
  echo Put bookings.db in this folder and re-run.
  exit /b 1
)

set "JAVA_BIN="
if exist "windows\bin\java.exe" set "JAVA_BIN=windows\bin\java.exe"
if not defined JAVA_BIN (
  for /r "windows" %%F in (java.exe) do (
    if not defined JAVA_BIN set "JAVA_BIN=%%F"
  )
)
if not defined JAVA_BIN if exist "bin\java.exe" set "JAVA_BIN=bin\java.exe"
if not defined JAVA_BIN (
  for /r "." %%F in (java.exe) do (
    if not defined JAVA_BIN set "JAVA_BIN=%%F"
  )
)

if not defined JAVA_BIN (
  echo ERROR: Portable Java 25 not found in %CD%
  echo Extract the Windows archive here first, e.g.:
  echo   mkdir windows ^& tar -xf java25-jre-windows-x64.zip -C windows
  echo ^(or use Windows "Extract All" into windows^)
  exit /b 1
)

if not defined JAVA_OPTS set "JAVA_OPTS=--enable-native-access=ALL-UNNAMED -Xms128m -Xmx512m -Dfile.encoding=UTF-8"

echo.
echo   =======================================
echo    STARTED
echo    RUNING  OK  ...  O8os -  LEON 2026 C( ) --^>^>
echo   =======================================
echo   (logs: .\app.log)
echo.

"%JAVA_BIN%" %JAVA_OPTS% -jar "%JAR%" >.\app.log 2>&1
