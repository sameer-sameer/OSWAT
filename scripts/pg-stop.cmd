@echo off
REM ── Stop the portable PostgreSQL for OSWAT ────────────────────────────
set PGROOT=C:\Users\pc\oswat-pg
set PGBIN=%PGROOT%\pgsql\bin
set PGDATA=%PGROOT%\data
"%PGBIN%\pg_ctl.exe" -D "%PGDATA%" stop
echo PostgreSQL stopped.
