-- Identité du club et filtre des bannières — TESTS SQL (bloc 4, PLAN-bannieres-club.md)
-- Aucun effet durable.
--
-- À lancer APRÈS supabase_bannieres_reglages.sql (vérification au vert). Si la
-- fonction ou la table manque, le fichier s'arrête au contrôle T00 sans rien faire.
--
-- Comment ça marche :
--  * Tout se passe dans un seul bloc qui se termine TOUJOURS par une erreur
--    volontaire « FIN_TEST » : les couleurs changées et les réglages posés par
--    les tests sont annulés.
--  * Aucun utilisateur n'est créé, aucun e-mail n'est envoyé. Les comptes de
--    test existants servent de « figurants » le temps d'un test.
--  * Les droits sont testés comme le fait la vraie application : en se
--    présentant avec l'identité de chaque figurant (rôle « authenticated »
--    ou « anon » pour un visiteur).
--
-- Résultat : une ligne par test (ok = true), une ligne R00 « rien ne reste »
-- et une ligne TOTAL « N tests sur N réussis ». En cas d'échec, la colonne
-- detail dit lequel.
--
-- Figurants (mêmes comptes que les tests des photos, lus en prod le 2026-12-29) :
--   admin, club_a (club de test), staff_a, club_b, staff_b, educ, joueur.

drop table if exists pg_temp.bt_resultats;
create temp table bt_resultats (n serial, test text not null, ok boolean not null, detail text);

do $$
declare
  v_admin   constant uuid := 'dcbdeaef-a2cb-4869-918f-c2282475c5ea';
  v_club_a  constant uuid := '0e341547-f2de-4ac2-9229-4a2b2711652b';
  v_staff_a constant uuid := 'a011f381-88c4-4799-a05b-aea76d527052';
  v_club_b  constant uuid := 'af8db5d3-ea32-4d9b-b5bf-fb6062505826';
  v_staff_b constant uuid := '9f30757b-0125-4206-8218-22d8743d9029';
  v_educ    constant uuid := '75df7fba-40e1-4c93-8902-91d7239c404c';
  v_joueur  constant uuid := '7caeb888-e2d7-4c5c-baf5-62f69217cc32';
  v_inconnu constant uuid := '00000000-0000-4000-8000-000000000001';

  v_res     jsonb := '[]'::jsonb;
  v_init    bigint;
  v_ligne_a jsonb;
  v_ligne_b jsonb;
  v_ligne_j jsonb;
  v_n       bigint;
  v_m       bigint;
  v_txt     text;
  v_ret     jsonb;
  v_date    timestamptz;
  qui       text;
  essai     text;
begin
  -- ── T00 : ce que les tests supposent doit exister ───────────────────────
  if to_regprocedure('public.admin_identite_club(uuid,text,text)') is null
     or to_regclass('public.bannieres_clubs_reglages') is null then
    raise exception 'T00 : supabase_bannieres_reglages.sql n''est pas appliqué. Rien n''a été fait.';
  end if;
  if (select count(*) from public.profiles
       where id in (v_club_a, v_club_b) and plan = 'club') <> 2
     or not exists (select 1 from public.profiles where id = v_joueur)
     or exists (select 1 from public.profiles where id = v_joueur and plan = 'club')
     or exists (select 1 from public.profiles where id = v_inconnu)
     or not exists (select 1 from public.admins_coach where user_id = v_admin)
     or exists (select 1 from public.admins_coach where user_id in (v_staff_a, v_staff_b, v_educ, v_joueur, v_club_a, v_club_b))
     or not exists (select 1 from public.staff_club where user_id = v_staff_a and club_id = v_club_a and role is not null)
     or not exists (select 1 from public.staff_club where user_id = v_staff_b and club_id = v_club_b and role is not null)
     or exists (select 1 from public.staff_club where user_id = v_educ and role is not null and club_id in (v_club_a, v_club_b))
     or exists (select 1 from public.staff_club where user_id = v_staff_a and club_id = v_club_b)
     or exists (select 1 from public.staff_club where user_id = v_staff_b and club_id = v_club_a) then
    raise exception 'T00 : les comptes de test ne sont plus dans l''état attendu. Rien n''a été fait. Envoie ce message à Claude.';
  end if;

  select count(*) into v_init from public.bannieres_clubs_reglages;
  select to_jsonb(p) into v_ligne_a from public.profiles p where id = v_club_a;
  select to_jsonb(p) into v_ligne_b from public.profiles p where id = v_club_b;
  select to_jsonb(p) into v_ligne_j from public.profiles p where id = v_joueur;

  begin
    -- Réglages factices posés par le rôle d'origine (hors droits des figurants).
    delete from public.bannieres_clubs_reglages where club_id in (v_club_a, v_club_b);
    insert into public.bannieres_clubs_reglages (club_id, rubrique, mode, couleur, intensite) values
      (v_club_a, '*', 'personnalise', null, 30),
      (v_club_b, 'profil', 'aucun', null, null);

    -- ════════════ 1. COULEURS DU CLUB (fonction admin_identite_club) ════════════

    -- ── I01 visiteur ─────────────────────────────────────────────────────
    perform set_config('request.jwt.claim.sub', '', true);
    perform set_config('request.jwt.claims', '', true);
    perform set_config('role', 'anon', true);
    begin
      perform public.admin_identite_club(v_club_a, '#112233', '#445566');
      v_txt := 'OK (accepté)';
    exception when others then v_txt := sqlstate; end;
    perform set_config('role', 'postgres', true);
    v_res := v_res || jsonb_build_object('t', 'I01 visiteur : ne peut pas changer les couleurs', 'ok', v_txt = '42501', 'd', v_txt);

    -- ── I02 à I05 : club, staff, éducateur, joueur refusés ──────────────────
    for qui in
      select unnest(array['I02 compte club A (sur lui-même)|' || v_club_a, 'I03 staff du club A|' || v_staff_a,
                          'I04 éducateur|' || v_educ, 'I05 joueur|' || v_joueur])
    loop
      perform set_config('request.jwt.claim.sub', split_part(qui, '|', 2), true);
      perform set_config('request.jwt.claims',
        json_build_object('sub', split_part(qui, '|', 2), 'role', 'authenticated')::text, true);
      perform set_config('role', 'authenticated', true);
      begin
        perform public.admin_identite_club(v_club_a, '#112233', '#445566');
        v_txt := 'OK (accepté)';
      exception when others then v_txt := sqlstate; end;
      perform set_config('role', 'postgres', true);
      v_res := v_res || jsonb_build_object('t', split_part(qui, '|', 1) || ' : ne peut pas utiliser l''outil des couleurs',
        'ok', v_txt = '42501'
              and (select to_jsonb(p) from public.profiles p where id = v_club_a) = v_ligne_a,
        'd', v_txt);
    end loop;

    -- Admin à partir d'ici.
    perform set_config('request.jwt.claim.sub', v_admin::text, true);
    perform set_config('request.jwt.claims', json_build_object('sub', v_admin, 'role', 'authenticated')::text, true);
    perform set_config('role', 'authenticated', true);

    -- ── I06 admin : pose les couleurs du club A, rien d'autre ne bouge ─────
    begin
      v_ret := public.admin_identite_club(v_club_a, ' #AABBCC ', '#ddeeff');
      v_txt := 'OK';
    exception when others then v_txt := sqlstate || ' ' || sqlerrm; end;
    perform set_config('role', 'postgres', true);
    v_res := v_res || jsonb_build_object('t', 'I06 admin : pose les 2 couleurs du club A (écrites en minuscules)',
      'ok', v_txt = 'OK'
            and (select couleur_principale = '#aabbcc' and couleur_secondaire = '#ddeeff'
                   from public.profiles where id = v_club_a)
            and v_ret = jsonb_build_object('couleur_principale', '#aabbcc', 'couleur_secondaire', '#ddeeff'),
      'd', v_txt);
    v_res := v_res || jsonb_build_object('t', 'I07 admin : aucune autre information du club A ne change',
      'ok', ((select to_jsonb(p) from public.profiles p where id = v_club_a) - 'couleur_principale' - 'couleur_secondaire')
            = (v_ligne_a - 'couleur_principale' - 'couleur_secondaire'),
      'd', 'colonnes comparées hors couleurs');
    v_res := v_res || jsonb_build_object('t', 'I08 admin : le club B n''est pas touché',
      'ok', (select to_jsonb(p) from public.profiles p where id = v_club_b) = v_ligne_b, 'd', '');
    perform set_config('role', 'authenticated', true);

    -- ── I09 admin refusé : compte non club, compte inexistant ───────────────
    for qui in
      select unnest(array['I09a compte joueur (pas un club)|' || v_joueur, 'I09b compte inexistant|' || v_inconnu])
    loop
      begin
        perform public.admin_identite_club(split_part(qui, '|', 2)::uuid, '#112233', '#445566');
        v_txt := 'OK (accepté)';
      exception when others then v_txt := sqlstate; end;
      v_res := v_res || jsonb_build_object('t', split_part(qui, '|', 1) || ' : refusé même pour l''admin',
        'ok', v_txt = '22023', 'd', v_txt);
    end loop;
    perform set_config('role', 'postgres', true);
    v_res := v_res || jsonb_build_object('t', 'I09c le compte joueur n''a pas changé',
      'ok', (select to_jsonb(p) from public.profiles p where id = v_joueur) = v_ligne_j, 'd', '');
    perform set_config('role', 'authenticated', true);

    -- ── I10 admin refusé : couleurs mal écrites ─────────────────────────────
    foreach essai in array array['red', '#12345', '#1234567', '#gg0000', '', '#123456;x', '112233']
    loop
      begin
        perform public.admin_identite_club(v_club_a, essai, '#445566');
        v_txt := 'OK (accepté)';
      exception when others then v_txt := sqlstate; end;
      v_res := v_res || jsonb_build_object('t', 'I10 couleur « ' || essai || ' » refusée', 'ok', v_txt = '22023', 'd', v_txt);
    end loop;
    begin
      perform public.admin_identite_club(v_club_a, '#112233', null);
      v_txt := 'OK (accepté)';
    exception when others then v_txt := sqlstate; end;
    v_res := v_res || jsonb_build_object('t', 'I10 couleur secondaire vide refusée', 'ok', v_txt = '22023', 'd', v_txt);
    perform set_config('role', 'postgres', true);

    -- ════════════ 2. RÉGLAGES DU VOILE (table bannieres_clubs_reglages) ════════════

    -- ── F01 visiteur : ni lecture ni écriture ────────────────────────────────
    perform set_config('request.jwt.claim.sub', '', true);
    perform set_config('request.jwt.claims', '', true);
    perform set_config('role', 'anon', true);
    begin
      select count(*) into v_n from public.bannieres_clubs_reglages;
      v_txt := 'OK (' || v_n || ' lignes lues)';
    exception when others then v_txt := sqlstate; end;
    v_res := v_res || jsonb_build_object('t', 'F01a visiteur : lecture refusée', 'ok', v_txt = '42501', 'd', v_txt);
    begin
      insert into public.bannieres_clubs_reglages (club_id, rubrique, mode) values (v_club_a, 'planning', 'aucun');
      v_txt := 'OK (accepté)';
    exception when others then v_txt := sqlstate; end;
    perform set_config('role', 'postgres', true);
    v_res := v_res || jsonb_build_object('t', 'F01b visiteur : écriture refusée', 'ok', v_txt = '42501', 'd', v_txt);

    -- ── F02 à F06 : qui voit quoi ────────────────────────────────────────
    for qui in
      select unnest(array['F02 compte club A|' || v_club_a || '|a',
                          'F03 compte club B|' || v_club_b || '|b',
                          'F04 staff du club A|' || v_staff_a || '|a',
                          'F05 staff du club B|' || v_staff_b || '|b',
                          'F06a éducateur sans lien|' || v_educ || '|-',
                          'F06b joueur|' || v_joueur || '|-',
                          'F06c admin|' || v_admin || '|ab'])
    loop
      perform set_config('request.jwt.claim.sub', split_part(qui, '|', 2), true);
      perform set_config('request.jwt.claims',
        json_build_object('sub', split_part(qui, '|', 2), 'role', 'authenticated')::text, true);
      perform set_config('role', 'authenticated', true);
      select count(*) filter (where club_id = v_club_a), count(*) filter (where club_id = v_club_b)
        into v_n, v_m
        from public.bannieres_clubs_reglages;
      perform set_config('role', 'postgres', true);
      v_res := v_res || jsonb_build_object(
        't', split_part(qui, '|', 1) || ' : ' ||
             case split_part(qui, '|', 3) when 'a' then 'voit le réglage du club A, pas celui du club B'
                                          when 'b' then 'voit le réglage du club B, pas celui du club A'
                                          when 'ab' then 'voit les réglages des 2 clubs'
                                          else 'ne voit aucun réglage' end,
        'ok', case split_part(qui, '|', 3) when 'a' then (v_n = 1 and v_m = 0)
                                           when 'b' then (v_n = 0 and v_m = 1)
                                           when 'ab' then (v_n = 1 and v_m = 1)
                                           else (v_n = 0 and v_m = 0) end,
        'd', 'club A : ' || v_n || ', club B : ' || v_m);
    end loop;

    -- ── F07 à F10 : club, staff, éducateur, joueur ne peuvent rien écrire ───
    for qui in
      select unnest(array['F07 compte club A|' || v_club_a, 'F08 staff du club A|' || v_staff_a,
                          'F09 éducateur|' || v_educ, 'F10 joueur|' || v_joueur])
    loop
      perform set_config('request.jwt.claim.sub', split_part(qui, '|', 2), true);
      perform set_config('request.jwt.claims',
        json_build_object('sub', split_part(qui, '|', 2), 'role', 'authenticated')::text, true);
      perform set_config('role', 'authenticated', true);
      begin
        insert into public.bannieres_clubs_reglages (club_id, rubrique, mode) values (v_club_a, 'planning', 'aucun');
        v_txt := 'OK (accepté)';
      exception when others then v_txt := sqlstate; end;
      update public.bannieres_clubs_reglages set intensite = 90 where club_id = v_club_a;
      get diagnostics v_n = row_count;
      delete from public.bannieres_clubs_reglages where club_id = v_club_a;
      get diagnostics v_m = row_count;
      perform set_config('role', 'postgres', true);
      v_res := v_res || jsonb_build_object('t', split_part(qui, '|', 1) || ' : ne peut ni ajouter, ni modifier, ni retirer',
        'ok', v_txt = '42501' and v_n = 0 and v_m = 0
              and (select count(*) from public.bannieres_clubs_reglages
                    where club_id = v_club_a and rubrique = '*' and intensite = 30) = 1,
        'd', 'ajout ' || v_txt || ', modifiés ' || v_n || ', retirés ' || v_m);
    end loop;

    -- ── F11 club A ne peut pas écrire chez le club B ───────────────────────
    perform set_config('request.jwt.claim.sub', v_club_a::text, true);
    perform set_config('request.jwt.claims', json_build_object('sub', v_club_a, 'role', 'authenticated')::text, true);
    perform set_config('role', 'authenticated', true);
    begin
      insert into public.bannieres_clubs_reglages (club_id, rubrique, mode) values (v_club_b, 'planning', 'aucun');
      v_txt := 'OK (accepté)';
    exception when others then v_txt := sqlstate; end;
    update public.bannieres_clubs_reglages set mode = 'standard' where club_id = v_club_b;
    get diagnostics v_n = row_count;
    perform set_config('role', 'postgres', true);
    v_res := v_res || jsonb_build_object('t', 'F11 club A : ne peut rien écrire chez le club B',
      'ok', v_txt = '42501' and v_n = 0, 'd', 'ajout ' || v_txt || ', modifiés ' || v_n);

    -- Admin à partir d'ici.
    perform set_config('request.jwt.claim.sub', v_admin::text, true);
    perform set_config('request.jwt.claims', json_build_object('sub', v_admin, 'role', 'authenticated')::text, true);
    perform set_config('role', 'authenticated', true);

    -- ── F12 admin : ajoute, modifie, remplace, retire ──────────────────────
    begin
      insert into public.bannieres_clubs_reglages (club_id, rubrique, mode, couleur, intensite, modifie_le)
      values (v_club_a, 'planning', 'personnalise', '#ff0000', 60, '2000-01-01');
      v_txt := 'OK';
    exception when others then v_txt := sqlstate || ' ' || sqlerrm; end;
    select modifie_le into v_date from public.bannieres_clubs_reglages where club_id = v_club_a and rubrique = 'planning';
    v_res := v_res || jsonb_build_object('t', 'F12a admin : ajoute un réglage de rubrique (date posée par le serveur)',
      'ok', v_txt = 'OK' and v_date > '2020-01-01', 'd', v_txt);

    update public.bannieres_clubs_reglages set intensite = 0 where club_id = v_club_a and rubrique = 'planning';
    get diagnostics v_n = row_count;
    v_res := v_res || jsonb_build_object('t', 'F12b admin : modifie l''intensité (0 accepté)', 'ok', v_n = 1, 'd', v_n || ' ligne(s)');

    begin
      insert into public.bannieres_clubs_reglages (club_id, rubrique, mode, couleur, intensite)
      values (v_club_a, 'planning', 'aucun', null, null)
      on conflict (club_id, rubrique) do update
        set mode = excluded.mode, couleur = excluded.couleur, intensite = excluded.intensite;
      v_txt := 'OK';
    exception when others then v_txt := sqlstate || ' ' || sqlerrm; end;
    v_res := v_res || jsonb_build_object('t', 'F12c admin : remplace un réglage existant (enregistrer à la place)',
      'ok', v_txt = 'OK' and (select mode from public.bannieres_clubs_reglages
                               where club_id = v_club_a and rubrique = 'planning') = 'aucun',
      'd', v_txt);

    begin
      insert into public.bannieres_clubs_reglages (club_id, rubrique, mode) values (v_club_b, 'taches', 'standard');
      v_txt := 'OK';
    exception when others then v_txt := sqlstate || ' ' || sqlerrm; end;
    v_res := v_res || jsonb_build_object('t', 'F12d admin : écrit aussi chez le club B', 'ok', v_txt = 'OK', 'd', v_txt);

    delete from public.bannieres_clubs_reglages where club_id = v_club_a and rubrique = 'planning';
    get diagnostics v_n = row_count;
    v_res := v_res || jsonb_build_object('t', 'F12e admin : retire un réglage (retour au standard)', 'ok', v_n = 1, 'd', v_n || ' ligne(s)');

    -- ── F13 admin refusé : valeurs interdites ──────────────────────────────
    for qui in
      select unnest(array[
        'F13a rubrique mon-club (photo seule, sans voile)|mon-club|aucun||',
        'F13b rubrique inconnue|accueil|aucun||',
        'F13c mode inconnu|planning|flou||',
        'F13d couleur mal écrite|planning|personnalise|red|50',
        'F13e couleur en majuscules (le site doit écrire en minuscules)|planning|personnalise|#FF0000|50',
        'F13f intensité 101|planning|personnalise||101',
        'F13g intensité négative|planning|personnalise||-1',
        'F13h personnalisé sans intensité|planning|personnalise|#ff0000|',
        'F13i standard avec une couleur|planning|standard|#ff0000|',
        'F13j aucun avec une intensité|planning|aucun||40'])
    loop
      begin
        insert into public.bannieres_clubs_reglages (club_id, rubrique, mode, couleur, intensite)
        values (v_club_a, split_part(qui, '|', 2), split_part(qui, '|', 3),
                nullif(split_part(qui, '|', 4), ''), nullif(split_part(qui, '|', 5), '')::smallint);
        v_txt := 'OK (accepté)';
      exception when others then v_txt := sqlstate; end;
      v_res := v_res || jsonb_build_object('t', split_part(qui, '|', 1) || ' : refusé', 'ok', v_txt = '23514', 'd', v_txt);
    end loop;

    -- ── F14 admin refusé : compte non club, compte inexistant, doublon ──────
    for qui in
      select unnest(array['F14a compte joueur (pas un club)|' || v_joueur, 'F14b compte inexistant|' || v_inconnu])
    loop
      begin
        insert into public.bannieres_clubs_reglages (club_id, rubrique, mode) values (split_part(qui, '|', 2)::uuid, '*', 'aucun');
        v_txt := 'OK (accepté)';
      exception when others then v_txt := sqlstate; end;
      v_res := v_res || jsonb_build_object('t', split_part(qui, '|', 1) || ' : refusé même pour l''admin',
        'ok', v_txt in ('42501', '23503'), 'd', v_txt);
    end loop;
    begin
      update public.bannieres_clubs_reglages set club_id = v_joueur where club_id = v_club_a and rubrique = '*';
      v_txt := 'OK (accepté)';
    exception when others then v_txt := sqlstate; end;
    v_res := v_res || jsonb_build_object('t', 'F14c déplacer un réglage vers un compte non club : refusé',
      'ok', v_txt = '42501', 'd', v_txt);
    begin
      insert into public.bannieres_clubs_reglages (club_id, rubrique, mode) values (v_club_a, '*', 'aucun');
      v_txt := 'OK (accepté)';
    exception when others then v_txt := sqlstate; end;
    v_res := v_res || jsonb_build_object('t', 'F14d deux réglages pour la même rubrique : refusé',
      'ok', v_txt = '23505', 'd', v_txt);
    perform set_config('role', 'postgres', true);

    raise exception 'FIN_TEST';
  exception when others then
    if sqlerrm <> 'FIN_TEST' then
      v_res := v_res || jsonb_build_object('t', 'ERREUR INATTENDUE', 'ok', false, 'd', sqlstate || ' ' || sqlerrm);
    end if;
  end;

  perform set_config('role', 'postgres', true);
  perform set_config('request.jwt.claim.sub', '', true);
  perform set_config('request.jwt.claims', '', true);

  insert into bt_resultats (test, ok, detail)
  select e->>'t', coalesce((e->>'ok')::boolean, false), e->>'d' from jsonb_array_elements(v_res) e;

  -- ── R00 rien ne reste ───────────────────────────────────────────────────
  select count(*) into v_n from public.bannieres_clubs_reglages;
  insert into bt_resultats (test, ok, detail)
  values ('R00 rien ne reste en base',
          v_n = v_init
          and (select to_jsonb(p) from public.profiles p where id = v_club_a) = v_ligne_a
          and (select to_jsonb(p) from public.profiles p where id = v_club_b) = v_ligne_b
          and (select to_jsonb(p) from public.profiles p where id = v_joueur) = v_ligne_j,
          v_n || ' réglage(s) comme avant (' || v_init || '), couleurs des clubs de test inchangées');
end $$;

-- Résultat
select test, ok, detail from (
  select n, test, ok, detail from bt_resultats
  union all
  select 1000, 'TOTAL', bool_and(ok),
         count(*) filter (where ok) || ' tests sur ' || count(*) || ' réussis'
  from bt_resultats
) x
order by n;
