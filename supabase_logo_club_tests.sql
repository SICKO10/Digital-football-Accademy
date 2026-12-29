-- Logo du club posé par Digital Football — TESTS SQL (bloc 7, PLAN-bannieres-club.md)
-- Aucun effet durable.
--
-- À lancer APRÈS supabase_logo_club.sql (vérification au vert). Si la fonction
-- manque, le fichier s'arrête au contrôle T00 sans rien faire.
--
-- Comment ça marche :
--  * Tout se passe dans un seul bloc qui se termine TOUJOURS par une erreur
--    volontaire « FIN_TEST » : les logos posés par les tests sont annulés.
--  * Aucun utilisateur n'est créé, aucun e-mail n'est envoyé, aucune image
--    n'est envoyée chez Cloudinary (les adresses de test sont fictives).
--  * Les droits sont testés comme le fait la vraie application : en se
--    présentant avec l'identité de chaque figurant (rôle « authenticated »
--    ou « anon » pour un visiteur).
--
-- Résultat : une ligne par test (ok = true), une ligne R00 « rien ne reste »
-- et une ligne TOTAL « N tests sur N réussis ». En cas d'échec, la colonne
-- detail dit lequel.
--
-- Figurants (mêmes comptes que les tests des photos et des couleurs, relus en
-- prod le 2026-12-29) : admin, club_a (club de test), staff_a, club_b, educ, joueur.

drop table if exists pg_temp.lt_resultats;
create temp table lt_resultats (n serial, test text not null, ok boolean not null, detail text);

do $$
declare
  v_admin   constant uuid := 'dcbdeaef-a2cb-4869-918f-c2282475c5ea';
  v_club_a  constant uuid := '0e341547-f2de-4ac2-9229-4a2b2711652b';
  v_staff_a constant uuid := 'a011f381-88c4-4799-a05b-aea76d527052';
  v_club_b  constant uuid := 'af8db5d3-ea32-4d9b-b5bf-fb6062505826';
  v_educ    constant uuid := '75df7fba-40e1-4c93-8902-91d7239c404c';
  v_joueur  constant uuid := '7caeb888-e2d7-4c5c-baf5-62f69217cc32';
  v_inconnu constant uuid := '00000000-0000-4000-8000-000000000001';

  v_base    constant text := 'https://res.cloudinary.com/dkz9ozvgc/image/upload/';
  v_bon_a   text;
  v_bon_a2  text;

  v_res     jsonb := '[]'::jsonb;
  v_ligne_a jsonb;
  v_ligne_b jsonb;
  v_ligne_j jsonb;
  v_n       bigint;
  v_txt     text;
  v_ret     jsonb;
  qui       text;
  essai     text;
begin
  -- ── T00 : ce que les tests supposent doit exister ───────────────────────
  if to_regprocedure('public.admin_logo_club(uuid,text)') is null then
    raise exception 'T00 : supabase_logo_club.sql n''est pas appliqué. Rien n''a été fait.';
  end if;
  if (select count(*) from public.profiles
       where id in (v_club_a, v_club_b) and plan = 'club') <> 2
     or not exists (select 1 from public.profiles where id = v_joueur)
     or exists (select 1 from public.profiles where id = v_joueur and plan = 'club')
     or exists (select 1 from public.profiles where id = v_inconnu)
     or not exists (select 1 from public.admins_coach where user_id = v_admin)
     or exists (select 1 from public.admins_coach where user_id in (v_staff_a, v_educ, v_joueur, v_club_a, v_club_b))
     or not exists (select 1 from public.staff_club where user_id = v_staff_a and club_id = v_club_a and role is not null)
     or exists (select 1 from public.staff_club where user_id = v_admin and club_id = v_club_b) then
    raise exception 'T00 : les comptes de test ne sont plus dans l''état attendu. Rien n''a été fait. Envoie ce message à Claude.';
  end if;

  v_bon_a  := v_base || 'v1798000000/digital-football/' || v_club_a || '/avatar_club/avatar_club_1798000000_ab12cd.png';
  v_bon_a2 := v_base || 'digital-football/' || v_club_a || '/avatar_club/avatar_club_1798000001_zz9.jpg';

  select to_jsonb(p) into v_ligne_a from public.profiles p where id = v_club_a;
  select to_jsonb(p) into v_ligne_b from public.profiles p where id = v_club_b;
  select to_jsonb(p) into v_ligne_j from public.profiles p where id = v_joueur;

  begin
    -- ── L01 visiteur ─────────────────────────────────────────────────────
    perform set_config('request.jwt.claim.sub', '', true);
    perform set_config('request.jwt.claims', '', true);
    perform set_config('role', 'anon', true);
    begin
      perform public.admin_logo_club(v_club_a, v_bon_a);
      v_txt := 'OK (accepté)';
    exception when others then v_txt := sqlstate; end;
    perform set_config('role', 'postgres', true);
    v_res := v_res || jsonb_build_object('t', 'L01 visiteur : ne peut pas poser de logo', 'ok', v_txt = '42501', 'd', v_txt);

    -- ── L02 à L05 : club, staff, éducateur, joueur refusés ──────────────────
    for qui in
      select unnest(array['L02 compte club A (sur lui-même)|' || v_club_a, 'L03 staff du club A|' || v_staff_a,
                          'L04 éducateur|' || v_educ, 'L05 joueur|' || v_joueur])
    loop
      perform set_config('request.jwt.claim.sub', split_part(qui, '|', 2), true);
      perform set_config('request.jwt.claims',
        json_build_object('sub', split_part(qui, '|', 2), 'role', 'authenticated')::text, true);
      perform set_config('role', 'authenticated', true);
      begin
        perform public.admin_logo_club(v_club_a, v_bon_a);
        v_txt := 'OK (accepté)';
      exception when others then v_txt := sqlstate; end;
      perform set_config('role', 'postgres', true);
      v_res := v_res || jsonb_build_object('t', split_part(qui, '|', 1) || ' : ne peut pas utiliser l''outil du logo',
        'ok', v_txt = '42501'
              and (select to_jsonb(p) from public.profiles p where id = v_club_a) = v_ligne_a,
        'd', v_txt);
    end loop;

    -- Admin à partir d'ici.
    perform set_config('request.jwt.claim.sub', v_admin::text, true);
    perform set_config('request.jwt.claims', json_build_object('sub', v_admin, 'role', 'authenticated')::text, true);
    perform set_config('role', 'authenticated', true);

    -- ── L06 admin : pose le logo du club A, rien d'autre ne bouge ──────────
    begin
      v_ret := public.admin_logo_club(v_club_a, '  ' || v_bon_a || ' ');
      v_txt := 'OK';
    exception when others then v_txt := sqlstate || ' ' || sqlerrm; end;
    perform set_config('role', 'postgres', true);
    v_res := v_res || jsonb_build_object('t', 'L06 admin : pose le logo du club A (espaces retirés)',
      'ok', v_txt = 'OK'
            and (select avatar_url = v_bon_a from public.profiles where id = v_club_a)
            and v_ret = jsonb_build_object('avatar_url', v_bon_a),
      'd', v_txt);
    v_res := v_res || jsonb_build_object('t', 'L07 admin : aucune autre information du club A ne change',
      'ok', ((select to_jsonb(p) from public.profiles p where id = v_club_a) - 'avatar_url')
            = (v_ligne_a - 'avatar_url'),
      'd', 'colonnes comparées hors logo');
    v_res := v_res || jsonb_build_object('t', 'L08 admin : le club B n''est pas touché',
      'ok', (select to_jsonb(p) from public.profiles p where id = v_club_b) = v_ligne_b, 'd', '');
    perform set_config('role', 'authenticated', true);

    -- ── L09 admin : remplace le logo (adresse sans numéro de version, jpg) ──
    begin
      perform public.admin_logo_club(v_club_a, v_bon_a2);
      v_txt := 'OK';
    exception when others then v_txt := sqlstate || ' ' || sqlerrm; end;
    v_res := v_res || jsonb_build_object('t', 'L09 admin : remplace le logo du club A',
      'ok', v_txt = 'OK' and (select avatar_url = v_bon_a2 from public.profiles where id = v_club_a), 'd', v_txt);
    foreach essai in array array['webp', 'jpeg']
    loop
      begin
        perform public.admin_logo_club(v_club_a,
          v_base || 'v1/digital-football/' || v_club_a || '/avatar_club/avatar_club_1_a1.' || essai);
        v_txt := 'OK';
      exception when others then v_txt := sqlstate || ' ' || sqlerrm; end;
      v_res := v_res || jsonb_build_object('t', 'L09 format ' || essai || ' accepté', 'ok', v_txt = 'OK', 'd', v_txt);
    end loop;
    -- Logo de référence pour la suite.
    perform public.admin_logo_club(v_club_a, v_bon_a2);

    -- ── L10 admin refusé : adresses interdites ────────────────────────────
    for qui in
      select unnest(array[
        'L10a dossier du club B|'             || v_base || 'v1/digital-football/' || v_club_b || '/avatar_club/avatar_club_1_a1.png',
        'L10b autre usage (thème)|'           || v_base || 'v1/digital-football/' || v_club_a || '/theme/theme_1_a1.png',
        'L10c bon dossier, autre nom|'        || v_base || 'v1/digital-football/' || v_club_a || '/avatar_club/theme_1_a1.png',
        'L10d sous-dossier|'                  || v_base || 'v1/digital-football/' || v_club_a || '/avatar_club/x/avatar_club_1_a1.png',
        'L10e remontée de dossier|'           || v_base || 'v1/digital-football/' || v_club_a || '/avatar_club/../theme/avatar_club_1_a1.png',
        'L10f http sans s|'                   || replace(v_base, 'https://', 'http://') || 'v1/digital-football/' || v_club_a || '/avatar_club/avatar_club_1_a1.png',
        'L10g autre site|'                    || 'https://exemple.fr/image/upload/v1/digital-football/' || v_club_a || '/avatar_club/avatar_club_1_a1.png',
        'L10h faux domaine|'                  || 'https://res.cloudinary.com.exemple.fr/dkz9ozvgc/image/upload/v1/digital-football/' || v_club_a || '/avatar_club/avatar_club_1_a1.png',
        'L10i autre compte Cloudinary|'       || 'https://res.cloudinary.com/autrecompte/image/upload/v1/digital-football/' || v_club_a || '/avatar_club/avatar_club_1_a1.png',
        'L10j vidéo|'                         || 'https://res.cloudinary.com/dkz9ozvgc/video/upload/v1/digital-football/' || v_club_a || '/avatar_club/avatar_club_1_a1.png',
        'L10k transformation dans l''adresse|' || v_base || 'w_100/v1/digital-football/' || v_club_a || '/avatar_club/avatar_club_1_a1.png',
        'L10l avec requête ?|'                || v_base || 'v1/digital-football/' || v_club_a || '/avatar_club/avatar_club_1_a1.png?x=1',
        'L10m avec fragment #|'               || v_base || 'v1/digital-football/' || v_club_a || '/avatar_club/avatar_club_1_a1.png#x',
        'L10n format svg|'                    || v_base || 'v1/digital-football/' || v_club_a || '/avatar_club/avatar_club_1_a1.svg',
        'L10o format pdf|'                    || v_base || 'v1/digital-football/' || v_club_a || '/avatar_club/avatar_club_1_a1.pdf',
        'L10p format heic (illisible dans les navigateurs)|' || v_base || 'v1/digital-football/' || v_club_a || '/avatar_club/avatar_club_1_a1.heic',
        'L10q format gif|'                    || v_base || 'v1/digital-football/' || v_club_a || '/avatar_club/avatar_club_1_a1.gif',
        'L10r identifiant du club en majuscules|' || v_base || 'v1/digital-football/' || upper(v_club_a::text) || '/avatar_club/avatar_club_1_a1.png',
        'L10s retour à la ligne à la fin|'    || v_base || 'v1/digital-football/' || v_club_a || '/avatar_club/avatar_club_1_a1.png' || chr(10),
        'L10t deux adresses collées|'         || v_bon_a || v_bon_a,
        'L10u texte vide|',
        'L10v espaces seuls|   '])
    loop
      begin
        perform public.admin_logo_club(v_club_a, substr(qui, strpos(qui, '|') + 1));
        v_txt := 'OK (accepté)';
      exception when others then v_txt := sqlstate; end;
      v_res := v_res || jsonb_build_object('t', split_part(qui, '|', 1) || ' : refusé', 'ok', v_txt = '22023', 'd', v_txt);
    end loop;
    begin
      perform public.admin_logo_club(v_club_a, null);
      v_txt := 'OK (accepté)';
    exception when others then v_txt := sqlstate; end;
    v_res := v_res || jsonb_build_object('t', 'L10w adresse absente (null) : refusé', 'ok', v_txt = '22023', 'd', v_txt);
    perform set_config('role', 'postgres', true);
    v_res := v_res || jsonb_build_object('t', 'L10x après les refus, le logo du club A n''a pas bougé',
      'ok', (select avatar_url = v_bon_a2 from public.profiles where id = v_club_a), 'd', '');
    v_res := v_res || jsonb_build_object('t', 'L10y après les refus, le club B n''est pas touché',
      'ok', (select to_jsonb(p) from public.profiles p where id = v_club_b) = v_ligne_b, 'd', '');
    perform set_config('role', 'authenticated', true);

    -- ── L11 admin refusé : compte non club, compte inexistant, club absent ─
    for qui in
      select unnest(array['L11a compte joueur (pas un club)|' || v_joueur, 'L11b compte inexistant|' || v_inconnu])
    loop
      begin
        perform public.admin_logo_club(split_part(qui, '|', 2)::uuid,
          v_base || 'v1/digital-football/' || split_part(qui, '|', 2) || '/avatar_club/avatar_club_1_a1.png');
        v_txt := 'OK (accepté)';
      exception when others then v_txt := sqlstate; end;
      v_res := v_res || jsonb_build_object('t', split_part(qui, '|', 1) || ' : refusé même pour l''admin',
        'ok', v_txt = '22023', 'd', v_txt);
    end loop;
    begin
      perform public.admin_logo_club(null, v_bon_a);
      v_txt := 'OK (accepté)';
    exception when others then v_txt := sqlstate; end;
    v_res := v_res || jsonb_build_object('t', 'L11c club absent (null) : refusé', 'ok', v_txt = '22023', 'd', v_txt);
    perform set_config('role', 'postgres', true);
    v_res := v_res || jsonb_build_object('t', 'L11d le compte joueur n''a pas changé',
      'ok', (select to_jsonb(p) from public.profiles p where id = v_joueur) = v_ligne_j, 'd', '');

    -- ── L12 la table profiles n'est pas ouverte à l'admin ──────────────────
    perform set_config('role', 'authenticated', true);
    begin
      update public.profiles set avatar_url = v_base || 'v1/x.png' where id = v_club_b;
      get diagnostics v_n = row_count;
      v_txt := v_n || ' ligne(s) modifiée(s)';
    exception when others then v_txt := sqlstate; v_n := 0; end;
    perform set_config('role', 'postgres', true);
    v_res := v_res || jsonb_build_object('t', 'L12 admin : ne peut toujours pas écrire directement dans le profil d''un club',
      'ok', v_n = 0 and (select to_jsonb(p) from public.profiles p where id = v_club_b) = v_ligne_b, 'd', v_txt);

    raise exception 'FIN_TEST';
  exception when others then
    if sqlerrm <> 'FIN_TEST' then
      v_res := v_res || jsonb_build_object('t', 'ERREUR INATTENDUE', 'ok', false, 'd', sqlstate || ' ' || sqlerrm);
    end if;
  end;

  perform set_config('role', 'postgres', true);
  perform set_config('request.jwt.claim.sub', '', true);
  perform set_config('request.jwt.claims', '', true);

  insert into lt_resultats (test, ok, detail)
  select e->>'t', coalesce((e->>'ok')::boolean, false), e->>'d' from jsonb_array_elements(v_res) e;

  -- ── R00 rien ne reste ───────────────────────────────────────────────────
  insert into lt_resultats (test, ok, detail)
  values ('R00 rien ne reste en base',
          (select to_jsonb(p) from public.profiles p where id = v_club_a) = v_ligne_a
          and (select to_jsonb(p) from public.profiles p where id = v_club_b) = v_ligne_b
          and (select to_jsonb(p) from public.profiles p where id = v_joueur) = v_ligne_j,
          'profils des clubs de test et du joueur identiques à avant');
end $$;

-- Résultat
select test, ok, detail from (
  select n, test, ok, detail from lt_resultats
  union all
  select 1000, 'TOTAL', bool_and(ok),
         count(*) filter (where ok) || ' tests sur ' || count(*) || ' réussis'
  from lt_resultats
) x
order by n;
