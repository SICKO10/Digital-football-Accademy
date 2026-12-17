-- Ajoute l'éducateur de test (testfinal@gmail.com) aux testeurs des Avantages,
-- pour essayer la carte en production pendant que l'interrupteur reste éteint.
-- Les testeurs déjà présents sont gardés. Déjà testeur : sans effet.

begin;

do $$
declare
  v_id uuid;
begin
  select p.id into v_id from public.profiles p where p.email = 'testfinal@gmail.com' and p.plan = 'educateur';
  if v_id is null then
    raise exception 'ARRÊT : compte éducateur de test introuvable. Rien n''a été modifié.';
  end if;
  if (select count(*) from public.sponsor_reglages) <> 1 then
    raise exception 'ARRÊT : sponsor_reglages ne contient pas une seule ligne. Rien n''a été modifié.';
  end if;
  update public.sponsor_reglages r
     set testeurs = array_append(r.testeurs, v_id)
   where not (v_id = any (r.testeurs));
  if (select avantages_actifs from public.sponsor_reglages) is distinct from false then
    raise exception 'ARRÊT : l''interrupteur n''est plus éteint. Rien n''a été modifié.';
  end if;
  raise notice 'Éducateur de test ajouté aux testeurs (% testeurs au total).',
    (select cardinality(testeurs) from public.sponsor_reglages);
end $$;

commit;
