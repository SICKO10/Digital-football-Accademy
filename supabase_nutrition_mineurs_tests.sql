-- Nutrition et mineurs — TESTS SQL (lot 6a, PLAN-dashboard-joueur.md)
-- Aucun effet durable.
--
-- À lancer APRÈS supabase_nutrition_mineurs.sql (vérification au vert). Si une
-- fonction manque, le fichier s'arrête au contrôle T00 sans rien faire.
--
-- Comment ça marche :
--  * Tout se passe dans un seul bloc qui se termine TOUJOURS par une erreur
--    volontaire « FIN_TEST » : le profil nutrition et les réglages créés par
--    les tests sont annulés.
--  * Aucun utilisateur n'est créé, aucun e-mail n'est envoyé.
--  * Les droits sont testés comme le fait la vraie application : en se
--    présentant avec l'identité de chaque figurant (rôle « authenticated »,
--    ou « anon » pour un visiteur).
--
-- Résultat : une ligne par test (ok = true), une ligne R00 « rien ne reste »
-- et une ligne TOTAL « N tests sur N réussis ». En cas d'échec, la colonne
-- detail dit lequel.
--
-- Figurants (relus en prod le 2026-12-29) :
--   educ   : éducateur de test (testfinal), accepté dans le club A
--   club_a : club de test ; staff_a : directeur sportif du club A (pas président)
--   club_b : un autre club
--   joueur : joueur affilié à educ, fiche d'effectif née en 2005 (majeur)
--   autre  : un joueur sans lien avec educ

drop table if exists pg_temp.nm_resultats;
create temp table nm_resultats (n serial, test text not null, ok boolean not null, detail text);

do $$
declare
  v_educ    constant uuid := '75df7fba-40e1-4c93-8902-91d7239c404c';
  v_club_a  constant uuid := '0e341547-f2de-4ac2-9229-4a2b2711652b';
  v_staff_a constant uuid := 'a011f381-88c4-4799-a05b-aea76d527052';
  v_club_b  constant uuid := 'af8db5d3-ea32-4d9b-b5bf-fb6062505826';
  v_joueur  constant uuid := '5e9dc7a1-7f35-4f55-87da-8c63ed60b703';
  v_autre   constant uuid := '7caeb888-e2d7-4c5c-baf5-62f69217cc32';

  v_res     jsonb := '[]'::jsonb;
  v_nb_reg  bigint;
  v_n       bigint;
  v_txt     text;
  v_etat    jsonb;
  qui       text;
begin
  -- ── T00 : ce que les tests supposent doit exister ───────────────────────
  if to_regprocedure('public.nutrition_etat_chiffres(uuid)') is null
     or to_regprocedure('public.nutrition_regler_chiffres(uuid,boolean)') is null
     or to_regprocedure('public.joueur_est_mineur(uuid)') is null
     or to_regclass('public.nutrition_reglages_joueur') is null then
    raise exception 'T00 : supabase_nutrition_mineurs.sql n''est pas appliqué. Rien n''a été fait.';
  end if;
  if not exists (select 1 from public.affiliations
                  where joueur_id = v_joueur and educateur_id = v_educ and statut = 'accepte')
     or not exists (select 1 from public.club_educateurs
                     where club_id = v_club_a and educateur_id = v_educ and statut = 'accepte')
     or exists (select 1 from public.staff_club
                 where club_id = v_club_a and user_id = v_staff_a and role = 'president')
     or exists (select 1 from public.affiliations
                 where joueur_id = v_joueur and educateur_id in (v_staff_a, v_club_b, v_autre))
     or exists (select 1 from public.nutrition_profil where joueur_id = v_joueur)
     or exists (select 1 from public.nutrition_reglages_joueur where joueur_id = v_joueur)
     or public.joueur_est_mineur(v_joueur) <> 'non' then
    raise exception 'T00 : les comptes de test ne sont plus dans l''état attendu. Rien n''a été fait. Envoie ce message à Claude.';
  end if;
  select count(*) into v_nb_reg from public.nutrition_reglages_joueur;

  begin
    -- ── N01-N02 visiteur ───────────────────────────────────────────────────
    perform set_config('request.jwt.claim.sub', '', true);
    perform set_config('request.jwt.claims', '', true);
    perform set_config('role', 'anon', true);
    begin perform public.nutrition_etat_chiffres(v_joueur); v_txt := 'OK';
    exception when others then v_txt := sqlstate; end;
    perform set_config('role', 'postgres', true);
    v_res := v_res || jsonb_build_object('t', 'N01 visiteur : ne lit pas l''état d''un joueur', 'ok', v_txt = '42501', 'd', v_txt);

    perform set_config('role', 'anon', true);
    begin perform public.nutrition_regler_chiffres(v_joueur, true); v_txt := 'OK';
    exception when others then v_txt := sqlstate; end;
    perform set_config('role', 'postgres', true);
    v_res := v_res || jsonb_build_object('t', 'N02 visiteur : ne règle rien', 'ok', v_txt = '42501', 'd', v_txt);

    -- ── à partir d'ici, on se présente comme le joueur ─────────────────────
    perform set_config('request.jwt.claim.sub', v_joueur::text, true);
    perform set_config('request.jwt.claims', json_build_object('sub', v_joueur, 'role', 'authenticated')::text, true);
    perform set_config('role', 'authenticated', true);

    -- N03 la fonction interne n'est appelable par personne
    begin perform public.joueur_est_mineur(v_joueur); v_txt := 'OK';
    exception when others then v_txt := sqlstate; end;
    v_res := v_res || jsonb_build_object('t', 'N03 compte connecté : ne peut pas appeler joueur_est_mineur', 'ok', v_txt = '42501', 'd', v_txt);

    -- N04 majeur d'après la fiche d'effectif : chiffres visibles
    v_etat := public.nutrition_etat_chiffres();
    v_res := v_res || jsonb_build_object('t', 'N04 joueur majeur (fiche 2005) : chiffres visibles',
      'ok', v_etat = '{"mineur":"non","reactive":false,"visibles":true}'::jsonb, 'd', v_etat::text);

    -- N05 âge Nutrition 15 ans + fiche 21 ans : le plus jeune gagne
    perform set_config('role', 'postgres', true);
    insert into public.nutrition_profil (joueur_id, age) values (v_joueur, 15);
    perform set_config('role', 'authenticated', true);
    v_etat := public.nutrition_etat_chiffres(v_joueur);
    v_res := v_res || jsonb_build_object('t', 'N05 âge saisi 15 ans contre fiche 21 ans : mineur, chiffres cachés',
      'ok', v_etat = '{"mineur":"oui","reactive":false,"visibles":false}'::jsonb, 'd', v_etat::text);

    -- N06 le joueur ne se réactive pas lui-même
    begin perform public.nutrition_regler_chiffres(v_joueur, true); v_txt := 'OK';
    exception when others then v_txt := sqlstate; end;
    v_res := v_res || jsonb_build_object('t', 'N06 joueur : ne peut pas réactiver ses propres chiffres', 'ok', v_txt = '42501', 'd', v_txt);

    -- N07 ni écrire dans la table directement
    begin
      insert into public.nutrition_reglages_joueur (joueur_id, chiffres_autorises) values (v_joueur, true);
      v_txt := 'OK';
    exception when others then v_txt := sqlstate; end;
    v_res := v_res || jsonb_build_object('t', 'N07 joueur : pas d''écriture directe dans la table', 'ok', v_txt = '42501', 'd', v_txt);

    -- ── N08-N10 personnes sans droit ───────────────────────────────────────
    foreach qui in array array['N08 autre joueur|' || v_autre, 'N09 directeur sportif du club (pas président)|' || v_staff_a,
                               'N10 autre club|' || v_club_b]
    loop
      perform set_config('request.jwt.claim.sub', split_part(qui, '|', 2), true);
      perform set_config('request.jwt.claims',
        json_build_object('sub', split_part(qui, '|', 2), 'role', 'authenticated')::text, true);
      begin perform public.nutrition_etat_chiffres(v_joueur); v_txt := 'OK';
      exception when others then v_txt := sqlstate; end;
      v_res := v_res || jsonb_build_object('t', split_part(qui, '|', 1) || ' : ne lit pas l''état du joueur', 'ok', v_txt = '42501', 'd', v_txt);
      begin perform public.nutrition_regler_chiffres(v_joueur, true); v_txt := 'OK';
      exception when others then v_txt := sqlstate; end;
      v_res := v_res || jsonb_build_object('t', split_part(qui, '|', 1) || ' : ne règle pas les chiffres du joueur', 'ok', v_txt = '42501', 'd', v_txt);
    end loop;

    -- ── N11-N12 l'éducateur affilié ────────────────────────────────────────
    perform set_config('request.jwt.claim.sub', v_educ::text, true);
    perform set_config('request.jwt.claims', json_build_object('sub', v_educ, 'role', 'authenticated')::text, true);
    v_etat := public.nutrition_etat_chiffres(v_joueur);
    v_res := v_res || jsonb_build_object('t', 'N11 éducateur : lit l''état (mineur, chiffres cachés)',
      'ok', v_etat = '{"mineur":"oui","reactive":false,"visibles":false}'::jsonb, 'd', v_etat::text);

    begin v_etat := public.nutrition_regler_chiffres(v_joueur, true); v_txt := v_etat::text;
    exception when others then v_txt := sqlstate || ' ' || sqlerrm; v_etat := null; end;
    perform set_config('role', 'postgres', true);
    v_res := v_res || jsonb_build_object('t', 'N12 éducateur : réactive les chiffres, signé de son nom',
      'ok', v_etat = '{"mineur":"oui","reactive":true,"visibles":true}'::jsonb
            and exists (select 1 from public.nutrition_reglages_joueur
                         where joueur_id = v_joueur and chiffres_autorises and decide_par = v_educ),
      'd', v_txt);

    -- N13 le joueur voit maintenant ses chiffres ; N14 il lit sa ligne, l'autre joueur non
    perform set_config('request.jwt.claim.sub', v_joueur::text, true);
    perform set_config('request.jwt.claims', json_build_object('sub', v_joueur, 'role', 'authenticated')::text, true);
    perform set_config('role', 'authenticated', true);
    v_etat := public.nutrition_etat_chiffres();
    v_res := v_res || jsonb_build_object('t', 'N13 joueur : chiffres visibles après réactivation',
      'ok', v_etat = '{"mineur":"oui","reactive":true,"visibles":true}'::jsonb, 'd', v_etat::text);
    select count(*) into v_n from public.nutrition_reglages_joueur where joueur_id = v_joueur;
    v_txt := v_n::text;
    perform set_config('request.jwt.claim.sub', v_autre::text, true);
    perform set_config('request.jwt.claims', json_build_object('sub', v_autre, 'role', 'authenticated')::text, true);
    select count(*) into v_n from public.nutrition_reglages_joueur where joueur_id = v_joueur;
    v_res := v_res || jsonb_build_object('t', 'N14 le joueur lit son réglage, l''autre joueur ne le voit pas',
      'ok', v_txt = '1' and v_n = 0, 'd', 'joueur ' || v_txt || ', autre ' || v_n);

    -- ── N15 le club du joueur coupe les chiffres ───────────────────────────
    perform set_config('request.jwt.claim.sub', v_club_a::text, true);
    perform set_config('request.jwt.claims', json_build_object('sub', v_club_a, 'role', 'authenticated')::text, true);
    begin v_etat := public.nutrition_regler_chiffres(v_joueur, false); v_txt := v_etat::text;
    exception when others then v_txt := sqlstate || ' ' || sqlerrm; v_etat := null; end;
    perform set_config('role', 'postgres', true);
    v_res := v_res || jsonb_build_object('t', 'N15 club du joueur : coupe les chiffres, signé du club',
      'ok', v_etat = '{"mineur":"oui","reactive":false,"visibles":false}'::jsonb
            and exists (select 1 from public.nutrition_reglages_joueur
                         where joueur_id = v_joueur and not chiffres_autorises and decide_par = v_club_a),
      'd', v_txt);

    -- N16 l'éducateur ne modifie pas la table en direct
    perform set_config('request.jwt.claim.sub', v_educ::text, true);
    perform set_config('request.jwt.claims', json_build_object('sub', v_educ, 'role', 'authenticated')::text, true);
    perform set_config('role', 'authenticated', true);
    begin
      update public.nutrition_reglages_joueur set chiffres_autorises = true where joueur_id = v_joueur;
      get diagnostics v_n = row_count;
      v_txt := v_n || ' ligne(s)';
    exception when others then v_txt := sqlstate; end;
    perform set_config('role', 'postgres', true);
    v_res := v_res || jsonb_build_object('t', 'N16 éducateur : pas de modification directe de la table',
      'ok', v_txt = '42501'
            and exists (select 1 from public.nutrition_reglages_joueur where joueur_id = v_joueur and not chiffres_autorises),
      'd', v_txt);

    -- N17 un âge absurde est ignoré : on retombe sur la fiche (21 ans)
    update public.nutrition_profil set age = 150 where joueur_id = v_joueur;
    v_txt := public.joueur_est_mineur(v_joueur);
    v_res := v_res || jsonb_build_object('t', 'N17 âge saisi 150 ans ignoré : la fiche d''effectif décide (majeur)',
      'ok', v_txt = 'non', 'd', v_txt);

    -- N18 âge saisi 17 ans : mineur même si la fiche dit 21
    update public.nutrition_profil set age = 17 where joueur_id = v_joueur;
    v_txt := public.joueur_est_mineur(v_joueur);
    v_res := v_res || jsonb_build_object('t', 'N18 âge saisi 17 ans : mineur', 'ok', v_txt = 'oui', 'd', v_txt);

    raise exception 'FIN_TEST';
  exception when others then
    if sqlerrm <> 'FIN_TEST' then
      v_res := v_res || jsonb_build_object('t', 'ERREUR INATTENDUE', 'ok', false, 'd', sqlstate || ' ' || sqlerrm);
    end if;
  end;

  perform set_config('role', 'postgres', true);
  perform set_config('request.jwt.claim.sub', '', true);
  perform set_config('request.jwt.claims', '', true);

  insert into nm_resultats (test, ok, detail)
  select e->>'t', coalesce((e->>'ok')::boolean, false), e->>'d' from jsonb_array_elements(v_res) e;

  -- ── R00 rien ne reste ───────────────────────────────────────────────────
  insert into nm_resultats (test, ok, detail)
  values ('R00 rien ne reste en base',
          not exists (select 1 from public.nutrition_profil where joueur_id = v_joueur)
          and not exists (select 1 from public.nutrition_reglages_joueur where joueur_id = v_joueur)
          and (select count(*) from public.nutrition_reglages_joueur) = v_nb_reg,
          'pas de profil nutrition ni de réglage laissé pour le joueur de test');
end $$;

-- Résultat
select test, ok, detail from (
  select n, test, ok, detail from nm_resultats
  union all
  select 1000, 'TOTAL', bool_and(ok),
         count(*) filter (where ok) || ' tests sur ' || count(*) || ' réussis'
  from nm_resultats
) x
order by n;
