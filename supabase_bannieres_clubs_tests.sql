-- Bannières personnalisées du dashboard club — TESTS SQL (bloc 3, PLAN-bannieres-club.md)
-- Aucun effet durable.
--
-- À lancer APRÈS le bloc 0 (vérification 13/13). Si le stockage ou la fonction
-- de droits manque, le fichier s'arrête au contrôle T00 sans rien faire.
--
-- Comment ça marche :
--  * Tout se passe dans un seul bloc qui se termine TOUJOURS par une erreur
--    volontaire « FIN_TEST » : les 2 photos factices posées au début et tout
--    ce que les tests envoient, remplacent ou retirent sont annulés.
--  * Aucun vrai fichier n'est envoyé (lignes factices sans contenu), aucun
--    utilisateur n'est créé, aucun e-mail n'est envoyé. Les comptes de test
--    existants servent de « figurants » le temps d'un test.
--  * Les droits sont testés comme le fait la vraie application : en se
--    présentant avec l'identité de chaque figurant (rôle « authenticated »
--    ou « anon » pour un visiteur).
--
-- Résultat : la dernière requête affiche une ligne par test (ok = true), une
-- ligne R00 « rien ne reste en base » et une ligne TOTAL
-- « N tests sur N réussis ». En cas d'échec, la colonne detail dit lequel.
--
-- Figurants (lus en prod le 2026-12-29) :
--   admin    = compte admin Digital Football
--   club_a   = club de test (plan club)
--   staff_a  = directeur sportif du club de test
--   club_b   = second club de test (plan club), « l'autre club »
--   staff_b  = directeur sportif du second club (aussi éducateur de test)
--   educ     = éducateur de test (ni club, ni staff, ni admin)
--   joueur   = joueur de test (ni club, ni staff, ni admin ; plan non club)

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

  v_res     jsonb := '[]'::jsonb;
  v_init    bigint;
  v_avant   bigint;
  v_n       bigint;
  v_txt     text;

  -- Se présenter comme un utilisateur (null = visiteur non connecté).
  qui  text;
begin
  -- ── T00 : ce que les tests supposent doit exister ───────────────────────
  if to_regprocedure('public.secu_banniere_club(text,boolean)') is null
     or not exists (select 1 from storage.buckets where id = 'bannieres-clubs') then
    raise exception 'T00 : le bloc 0 n''est pas appliqué (stockage ou fonction absents). Rien n''a été fait.';
  end if;
  if (select count(*) from public.profiles
       where id in (v_club_a, v_club_b) and plan = 'club') <> 2
     or exists (select 1 from public.profiles where id = v_joueur and plan = 'club')
     or not exists (select 1 from public.admins_coach where user_id = v_admin)
     or exists (select 1 from public.admins_coach where user_id in (v_staff_a, v_staff_b, v_educ, v_joueur, v_club_a, v_club_b))
     or not exists (select 1 from public.staff_club where user_id = v_staff_a and club_id = v_club_a and role is not null)
     or not exists (select 1 from public.staff_club where user_id = v_staff_b and club_id = v_club_b and role is not null)
     or exists (select 1 from public.staff_club where user_id = v_educ and role is not null and club_id in (v_club_a, v_club_b))
     or exists (select 1 from public.staff_club where user_id = v_staff_a and club_id = v_club_b)
     or exists (select 1 from public.staff_club where user_id = v_staff_b and club_id = v_club_a) then
    raise exception 'T00 : les comptes de test ne sont plus dans l''état attendu. Rien n''a été fait. Envoie ce message à Claude.';
  end if;

  select count(*) into v_init from storage.objects where bucket_id = 'bannieres-clubs';

  begin
    -- Photos factices posées par le rôle d'origine (hors droits des figurants).
    insert into storage.objects (bucket_id, name) values
      ('bannieres-clubs', 'club/' || v_club_a || '/profil.webp'),
      ('bannieres-clubs', 'club/' || v_club_b || '/profil.webp');

    -- Supabase interdit toute suppression directe dans le stockage (garde-fou
    -- avant les règles d'accès). On le lève pour cette seule transaction de test,
    -- afin de tester le droit de retrait : les règles d'accès, elles, restent actives.
    perform set_config('storage.allow_delete_query', 'true', true);

    -- ── T01 visiteur non connecté ─────────────────────────────────────────
    perform set_config('role', 'anon', true);
    select count(*) into v_n from storage.objects where bucket_id = 'bannieres-clubs';
    v_res := v_res || jsonb_build_object('t', 'T01a visiteur : ne voit aucune photo', 'ok', v_n = 0, 'd', v_n || ' ligne(s) vue(s)');
    begin
      insert into storage.objects (bucket_id, name) values ('bannieres-clubs', 'club/' || v_club_a || '/planning.webp');
      v_txt := 'OK (envoi accepté)';
    exception when others then v_txt := sqlstate; end;
    v_res := v_res || jsonb_build_object('t', 'T01b visiteur : envoi refusé', 'ok', v_txt = '42501', 'd', v_txt);
    perform set_config('role', 'postgres', true);

    -- ── T02 à T06 : qui voit quoi ─────────────────────────────────────────
    for qui in
      select unnest(array['T02 compte club A|' || v_club_a || '|a',
                          'T03 compte club B|' || v_club_b || '|b',
                          'T04 staff du club A|' || v_staff_a || '|a',
                          'T05 staff du club B|' || v_staff_b || '|b',
                          'T06a éducateur sans lien|' || v_educ || '|-',
                          'T06b joueur|' || v_joueur || '|-'])
    loop
      perform set_config('request.jwt.claim.sub', split_part(qui, '|', 2), true);
      perform set_config('request.jwt.claims',
        json_build_object('sub', split_part(qui, '|', 2), 'role', 'authenticated')::text, true);
      perform set_config('role', 'authenticated', true);
      select count(*) filter (where name like 'club/' || v_club_a || '/%'),
             count(*) filter (where name like 'club/' || v_club_b || '/%')
        into v_n, v_avant
        from storage.objects where bucket_id = 'bannieres-clubs';
      perform set_config('role', 'postgres', true);
      v_res := v_res || jsonb_build_object(
        't', split_part(qui, '|', 1) || ' : ' ||
             case split_part(qui, '|', 3) when 'a' then 'voit la photo du club A, pas celle du club B'
                                          when 'b' then 'voit la photo du club B, pas celle du club A'
                                          else 'ne voit aucune photo' end,
        'ok', case split_part(qui, '|', 3) when 'a' then (v_n = 1 and v_avant = 0)
                                           when 'b' then (v_n = 0 and v_avant = 1)
                                           else (v_n = 0 and v_avant = 0) end,
        'd', 'club A : ' || v_n || ', club B : ' || v_avant);
    end loop;
    select count(*) into v_avant from storage.objects where bucket_id = 'bannieres-clubs';  -- état de référence avant les tentatives d'écriture

    -- ── T07 à T09 : un club, son staff, un éducateur, un joueur ne peuvent rien écrire ──
    for qui in
      select unnest(array['T07 compte club A|' || v_club_a, 'T08 staff du club A|' || v_staff_a,
                          'T09a éducateur|' || v_educ, 'T09b joueur|' || v_joueur])
    loop
      perform set_config('request.jwt.claim.sub', split_part(qui, '|', 2), true);
      perform set_config('request.jwt.claims',
        json_build_object('sub', split_part(qui, '|', 2), 'role', 'authenticated')::text, true);
      perform set_config('role', 'authenticated', true);
      -- envoi dans son propre dossier
      begin
        insert into storage.objects (bucket_id, name) values ('bannieres-clubs', 'club/' || v_club_a || '/planning.webp');
        v_txt := 'OK (envoi accepté)';
      exception when others then v_txt := sqlstate; end;
      v_res := v_res || jsonb_build_object('t', split_part(qui, '|', 1) || ' : envoi dans son dossier refusé', 'ok', v_txt = '42501', 'd', v_txt);
      -- remplacement : 0 ligne touchée
      update storage.objects set name = 'club/' || v_club_a || '/taches.webp'
       where bucket_id = 'bannieres-clubs' and name = 'club/' || v_club_a || '/profil.webp';
      get diagnostics v_n = row_count;
      v_res := v_res || jsonb_build_object('t', split_part(qui, '|', 1) || ' : remplacement refusé', 'ok', v_n = 0, 'd', v_n || ' ligne(s) modifiée(s)');
      -- retrait : 0 ligne touchée
      delete from storage.objects
       where bucket_id = 'bannieres-clubs' and name = 'club/' || v_club_a || '/profil.webp';
      get diagnostics v_n = row_count;
      v_res := v_res || jsonb_build_object('t', split_part(qui, '|', 1) || ' : retrait refusé', 'ok', v_n = 0, 'd', v_n || ' ligne(s) supprimée(s)');
      perform set_config('role', 'postgres', true);
    end loop;
    -- envoi dans le dossier de l'AUTRE club (club A vers B)
    perform set_config('request.jwt.claim.sub', v_club_a::text, true);
    perform set_config('request.jwt.claims', json_build_object('sub', v_club_a, 'role', 'authenticated')::text, true);
    perform set_config('role', 'authenticated', true);
    begin
      insert into storage.objects (bucket_id, name) values ('bannieres-clubs', 'club/' || v_club_b || '/planning.webp');
      v_txt := 'OK (envoi accepté)';
    exception when others then v_txt := sqlstate; end;
    perform set_config('role', 'postgres', true);
    v_res := v_res || jsonb_build_object('t', 'T10 club A : envoi dans le dossier du club B refusé', 'ok', v_txt = '42501', 'd', v_txt);

    select count(*) into v_n from storage.objects where bucket_id = 'bannieres-clubs';
    v_res := v_res || jsonb_build_object('t', 'T11 après toutes ces tentatives : rien n''a été ajouté, modifié ni retiré',
                                         'ok', v_n = v_avant, 'd', v_n || ' ligne(s), attendu ' || v_avant);

    -- ── T12 l'admin : voit tout, envoie, remplace, retire ─────────────────
    perform set_config('request.jwt.claim.sub', v_admin::text, true);
    perform set_config('request.jwt.claims', json_build_object('sub', v_admin, 'role', 'authenticated')::text, true);
    perform set_config('role', 'authenticated', true);
    select count(*) into v_n from storage.objects
     where bucket_id = 'bannieres-clubs' and name in ('club/' || v_club_a || '/profil.webp', 'club/' || v_club_b || '/profil.webp');
    v_res := v_res || jsonb_build_object('t', 'T12a admin : voit les photos des 2 clubs', 'ok', v_n = 2, 'd', v_n || ' sur 2');
    begin
      insert into storage.objects (bucket_id, name) values ('bannieres-clubs', 'club/' || v_club_a || '/planning.webp');
      v_txt := 'OK';
    exception when others then v_txt := sqlstate; end;
    v_res := v_res || jsonb_build_object('t', 'T12b admin : envoi dans un club payant accepté', 'ok', v_txt = 'OK', 'd', v_txt);
    update storage.objects set name = 'club/' || v_club_a || '/taches.webp'
     where bucket_id = 'bannieres-clubs' and name = 'club/' || v_club_a || '/planning.webp';
    get diagnostics v_n = row_count;
    v_res := v_res || jsonb_build_object('t', 'T12c admin : remplacement accepté', 'ok', v_n = 1, 'd', v_n || ' ligne(s)');
    delete from storage.objects where bucket_id = 'bannieres-clubs' and name = 'club/' || v_club_a || '/taches.webp';
    get diagnostics v_n = row_count;
    v_res := v_res || jsonb_build_object('t', 'T12d admin : retrait accepté', 'ok', v_n = 1, 'd', v_n || ' ligne(s)');

    -- ── T13 l'admin lui-même ne peut pas sortir du cadre prévu ───────────
    for qui in
      select unnest(array[
        'T13a nom de rubrique inconnu|club/' || v_club_a || '/inconnu.webp',
        'T13b mauvaise extension|club/' || v_club_a || '/profil.png',
        'T13c sous-dossier en trop|club/' || v_club_a || '/autre/profil.webp',
        'T13d mauvais dossier racine|autre/' || v_club_a || '/profil.webp',
        'T13e identifiant de club mal formé|club/pas-un-identifiant/profil.webp',
        'T13f dossier d''un compte qui n''est pas un club|club/' || v_joueur || '/profil.webp',
        'T13g dossier d''un compte qui n''existe pas|club/00000000-0000-0000-0000-000000000000/profil.webp',
        'T13h fichier à la racine|profil.webp'])
    loop
      begin
        insert into storage.objects (bucket_id, name) values ('bannieres-clubs', split_part(qui, '|', 2));
        v_txt := 'OK (envoi accepté)';
      exception when others then v_txt := sqlstate; end;
      v_res := v_res || jsonb_build_object('t', split_part(qui, '|', 1) || ' : refusé même pour l''admin', 'ok', v_txt = '42501', 'd', v_txt);
    end loop;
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
  select e->>'t', (e->>'ok')::boolean, e->>'d' from jsonb_array_elements(v_res) e;

  -- ── R00 rien ne reste ───────────────────────────────────────────────────
  select count(*) into v_n from storage.objects where bucket_id = 'bannieres-clubs';
  insert into bt_resultats (test, ok, detail)
  values ('R00 rien ne reste en base', v_n = v_init,
          v_n || ' photo(s) dans le stockage, comme avant (' || v_init || ')');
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
