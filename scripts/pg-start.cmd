@echo off
REM ── Start the portable (Docker-free) PostgreSQL for OSWAT ──────────────
REM No admin rights, no installer, no Docker. Run this, then `npm run dev`.
set PGROOT=C:\Users\pc\oswat-pg
set PGBIN=%PGROOT%\pgsql\bin
set PGDATA=%PGROOT%\data

if not exist "%PGBIN%\pg_ctl.exe" (
  echo [ERROR] Portable Postgres not found at %PGBIN%
  echo Extract postgresql binaries into %PGROOT%\pgsql first.
  exit /b 1
)

if not exist "%PGDATA%\PG_VERSION" (
  echo [init] First run - creating data directory...
  "%PGBIN%\initdb.exe" -D "%PGDATA%" -U postgres --auth-local=trust --auth-host=trust -E UTF8
)

echo [start] Launching PostgreSQL on port 5432...
"%PGBIN%\pg_ctl.exe" -D "%PGDATA%" -l "%PGROOT%\pg.log" -o "-p 5432" start

echo [db] Ensuring 'oswat' database exists...
"%PGBIN%\psql.exe" -U postgres -h localhost -p 5432 -tc "SELECT 1 FROM pg_database WHERE datname='oswat'" | findstr "1" >nul || "%PGBIN%\createdb.exe" -U postgres -h localhost -p 5432 oswat

echo.
echo PostgreSQL is running. DATABASE_URL=postgresql://postgres@localhost:5432/oswat?schema=public
echo Stop it with: scripts\pg-stop.cmd
