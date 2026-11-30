#!/bin/zsh
# Banc local : décision réservée au club (faux comptes, base jetable « banc_discipline »).
# Démarrer une base : initdb -D <dossier>/data -U postgres -A trust
#   puis pg_ctl -D <dossier>/data -o "-p 54329 -k /tmp -c listen_addresses=127.0.0.1" -l log.txt start
# Lancer : ./run_decision.sh (recrée la base, applique setup.sql puis les blocs 1, 2b et 8, lance tests_decision.sql, affiche le score).
cd "${0:A:h}"
p() { psql -h 127.0.0.1 -p 54329 -U postgres -v ON_ERROR_STOP=1 -q "$@"; }
p -c "drop database if exists banc_discipline" -c "create database banc_discipline" >/dev/null
p -d banc_discipline -f setup.sql >/dev/null \
 && p -d banc_discipline -f ~/digital-football/supabase_discipline_bloc1.sql >/dev/null \
 && p -d banc_discipline -f ~/digital-football/supabase_discipline_bloc2b.sql >/dev/null \
 && p -d banc_discipline -f ~/digital-football/supabase_discipline_bloc8.sql >/dev/null \
 && p -d banc_discipline -f ~/digital-football/supabase_discipline_decision_club.sql >/dev/null || { echo APPLY_FAIL; exit 1; }
p -d banc_discipline -f tests_decision.sql 2>&1 | grep -v "^NOTICE" | cat
