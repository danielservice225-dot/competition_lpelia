-- LPELIA ROBOTICS : inscription atomique d'une équipe de 2 à 5 candidats.
-- L'adresse e-mail n'est plus demandée ; le nom d'équipe est partagé par les cinq lignes.
alter table public.participants
  alter column email drop not null,
  add column if not exists team_name text not null default '';

create or replace function public.register_competition_team(
  p_student_class text,
  p_student_group text,
  p_team_name text,
  p_participants jsonb,
  p_equipment text default '',
  p_added_by_admin boolean default false
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_team_ref text := 'LPELIA-' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,10));
  v_member jsonb;
  v_count integer := 0;
  v_saved jsonb := '[]'::jsonb;
  v_row public.participants%rowtype;
  v_class public.competition_classes%rowtype;
  v_phone text;
  v_name text;
  v_team_name text := trim(coalesce(p_team_name,''));
begin
  if p_added_by_admin then
    if auth.uid() is null or not exists (
      select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin'
    ) then
      raise exception 'Accès administrateur requis.';
    end if;
  end if;

  if char_length(v_team_name) < 2 or char_length(v_team_name) > 60 then
    raise exception 'Le nom de l’équipe doit contenir entre 2 et 60 caractères.';
  end if;
  if jsonb_typeof(p_participants) <> 'array' or jsonb_array_length(p_participants) <> 5 then
    raise exception 'Une équipe doit contenir exactement 5 participants.';
  end if;
  if char_length(coalesce(trim(p_equipment),'')) > 160 then
    raise exception 'La description de l’équipement est trop longue.';
  end if;

  select * into v_class from public.competition_classes
   where class_name = trim(coalesce(p_student_class,''));
  if not found or not (trim(coalesce(p_student_group,'')) = any(v_class.allowed_groups)) then
    raise exception 'Classe ou groupe invalide.';
  end if;

  perform pg_advisory_xact_lock(hashtext(trim(p_student_class) || '|' || trim(p_student_group)));
  select count(*) into v_count from public.participants
   where student_class = trim(p_student_class) and student_group = trim(p_student_group);
  if v_count + 5 > 5 then
    raise exception 'Ce groupe contient déjà des inscriptions et ne peut plus accueillir une équipe complète de 5 participants.';
  end if;

  for v_member in select value from jsonb_array_elements(p_participants)
  loop
    v_name := trim(coalesce(v_member->>'full_name',''));
    v_phone := trim(coalesce(v_member->>'phone',''));

    if char_length(v_name) < 3 or char_length(v_name) > 120 then
      raise exception 'Chaque participant doit avoir un nom complet valide (3 à 120 caractères).';
    end if;
    if char_length(regexp_replace(v_phone, '[^0-9]', '', 'g')) < 8 or char_length(v_phone) > 30 then
      raise exception 'Chaque participant doit avoir un numéro de téléphone valide.';
    end if;

    insert into public.participants(
      full_name,email,phone,student_class,student_group,equipment,added_by_admin,team_reference,team_name
    ) values (
      v_name,null,v_phone,trim(p_student_class),trim(p_student_group),coalesce(trim(p_equipment),''),p_added_by_admin,v_team_ref,v_team_name
    ) returning * into v_row;

    v_saved := v_saved || jsonb_build_array(jsonb_build_object(
      'id',v_row.id,'reference_code',v_team_ref,'full_name',v_row.full_name,
      'phone',v_row.phone,'student_class',v_row.student_class,
      'student_group',v_row.student_group,'equipment',v_row.equipment,'created_at',v_row.created_at
    ));
  end loop;

  return jsonb_build_object(
    'team_reference',v_team_ref,'reference_code',v_team_ref,
    'team_name',v_team_name,
    'student_class',trim(p_student_class),'student_group',trim(p_student_group),
    'equipment',coalesce(trim(p_equipment),''),'created_at',now(),
    'participants',v_saved
  );
end;
$$;

-- Désactiver les anciennes signatures qui exigeaient les e-mails.
revoke all on function public.register_competition_team(text,text,jsonb,text,boolean) from public, anon, authenticated;
revoke all on function public.register_competition_team(jsonb,text,text,text) from public, anon, authenticated;
revoke all on function public.register_competition_team(text,text,text,jsonb,text,boolean) from public;
grant execute on function public.register_competition_team(text,text,text,jsonb,text,boolean) to anon, authenticated;

notify pgrst, 'reload schema';

 
-- Sélection des compétiteurs pour chaque équipe.
alter table public.participants
  add column if not exists is_competitor boolean not null default false;

create or replace function public.register_competition_team(
  p_student_class text,
  p_student_group text,
  p_team_name text,
  p_participants jsonb,
  p_equipment text default '',
  p_added_by_admin boolean default false
) returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_team_ref text := 'LPELIA-' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,10));
  v_member jsonb;
  v_remaining integer := 0;
  v_competitor_count integer := 0;
  v_required_competitors integer;
  v_is_competitor boolean;
  v_saved jsonb := '[]'::jsonb;
  v_id uuid;
  v_reference_code text;
  v_created_at timestamptz;
  v_class public.competition_classes%rowtype;
  v_phone text;
  v_name text;
  v_team_name text := trim(coalesce(p_team_name,''));
begin
  if p_added_by_admin then
    if auth.uid() is null or not exists (
      select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin'
    ) then
      raise exception 'Accès administrateur requis.';
    end if;
  end if;

  if char_length(v_team_name) < 2 or char_length(v_team_name) > 60 then
    raise exception 'Le nom de l’équipe doit contenir entre 2 et 60 caractères.';
  end if;
  if jsonb_typeof(p_participants) <> 'array' or jsonb_array_length(p_participants) <> 5 then
    raise exception 'Une équipe doit contenir exactement 5 participants.';
  end if;
  if char_length(coalesce(trim(p_equipment),'')) > 160 then
    raise exception 'La description de l’équipement est trop longue.';
  end if;

  select * into v_class from public.competition_classes
   where class_name = trim(coalesce(p_student_class,''));
  if not found or not (trim(coalesce(p_student_group,'')) = any(v_class.allowed_groups)) then
    raise exception 'Classe ou groupe invalide.';
  end if;

  v_required_competitors := case when trim(p_student_class) in ('1BT','2BT') then 2 else 3 end;
  select count(*) into v_competitor_count
  from jsonb_array_elements(p_participants) as x(value)
  where coalesce((x.value->>'is_competitor')::boolean,false);
  if v_competitor_count <> v_required_competitors then
    raise exception 'Pour la classe %, il faut sélectionner exactement % compétiteur(s).',trim(p_student_class),v_required_competitors;
  end if;

  perform pg_advisory_xact_lock(hashtext(trim(p_student_class) || '|' || trim(p_student_group)));
  select coalesce(max(a.remaining),0) into v_remaining
    from public.get_public_group_availability() a
   where a.student_class = trim(p_student_class)
     and a.student_group = trim(p_student_group);
  if v_remaining < 5 then
    raise exception 'Ce groupe contient déjà des inscriptions et ne peut plus accueillir une équipe complète de 5 participants.';
  end if;

  for v_member in select value from jsonb_array_elements(p_participants)
  loop
    v_name := trim(coalesce(v_member->>'full_name',''));
    v_phone := trim(coalesce(v_member->>'phone',''));
    v_is_competitor := coalesce((v_member->>'is_competitor')::boolean,false);
    v_id := gen_random_uuid();
    v_reference_code := 'LP-' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,8));
    v_created_at := now();

    if char_length(v_name) < 3 or char_length(v_name) > 120 then
      raise exception 'Chaque participant doit avoir un nom complet valide (3 à 120 caractères).';
    end if;
    if char_length(regexp_replace(v_phone, '[^0-9]', '', 'g')) < 8 or char_length(v_phone) > 30 then
      raise exception 'Chaque participant doit avoir un numéro de téléphone valide.';
    end if;

    insert into public.participants(
      id,reference_code,full_name,email,phone,student_class,student_group,equipment,
      added_by_admin,team_reference,team_name,is_competitor,created_at
    ) values (
      v_id,v_reference_code,v_name,null,v_phone,trim(p_student_class),trim(p_student_group),
      coalesce(trim(p_equipment),''),p_added_by_admin,v_team_ref,v_team_name,v_is_competitor,v_created_at
    );

    v_saved := v_saved || jsonb_build_array(jsonb_build_object(
      'id',v_id,'reference_code',v_team_ref,'full_name',v_name,
      'phone',v_phone,'is_competitor',v_is_competitor,
      'student_class',trim(p_student_class),'student_group',trim(p_student_group),
      'equipment',coalesce(trim(p_equipment),''),'created_at',v_created_at
    ));
  end loop;

  return jsonb_build_object(
    'team_reference',v_team_ref,'reference_code',v_team_ref,
    'team_name',v_team_name,
    'student_class',trim(p_student_class),'student_group',trim(p_student_group),
    'equipment',coalesce(trim(p_equipment),''),'created_at',now(),
    'required_competitors',v_required_competitors,
    'participants',v_saved
  );
end;
$$;

revoke all on function public.register_competition_participant(text,text,text,text,text,text) from public, anon, authenticated;
revoke all on function public.register_competition_team(text,text,jsonb,text,boolean) from public, anon, authenticated;
revoke all on function public.register_competition_team(jsonb,text,text,text) from public, anon, authenticated;
revoke all on function public.register_competition_team(text,text,text,jsonb,text,boolean) from public;
grant execute on function public.register_competition_team(text,text,text,jsonb,text,boolean) to anon, authenticated;

notify pgrst, 'reload schema';


-- Correctif : normaliser la classe et le groupe avant validation.
create or replace function public.register_competition_team(
  p_student_class text,
  p_student_group text,
  p_team_name text,
  p_participants jsonb,
  p_equipment text default '',
  p_added_by_admin boolean default false
) returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_class_name text := upper(btrim(coalesce(p_student_class,'')));
  v_group_name text := upper(btrim(coalesce(p_student_group,'')));
  v_team_ref text := 'LPELIA-' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,10));
  v_member jsonb;
  v_remaining integer := 0;
  v_competitor_count integer := 0;
  v_required_competitors integer;
  v_is_competitor boolean;
  v_saved jsonb := '[]'::jsonb;
  v_id uuid;
  v_reference_code text;
  v_created_at timestamptz;
  v_phone text;
  v_name text;
  v_team_name text := btrim(coalesce(p_team_name,''));
begin
  if p_added_by_admin then
    if auth.uid() is null or not exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin') then
      raise exception 'Accès administrateur requis.';
    end if;
  end if;
  if char_length(v_team_name) < 2 or char_length(v_team_name) > 60 then
    raise exception 'Le nom de l’équipe doit contenir entre 2 et 60 caractères.';
  end if;
  if jsonb_typeof(p_participants) <> 'array' or jsonb_array_length(p_participants) <> 5 then
    raise exception 'Une équipe doit contenir exactement 5 participants.';
  end if;
  if char_length(btrim(coalesce(p_equipment,''))) > 160 then
    raise exception 'La description de l’équipement est trop longue.';
  end if;
  if not exists (
    select 1 from public.competition_classes c
    where upper(btrim(c.class_name)) = v_class_name
      and exists (select 1 from unnest(c.allowed_groups) g where upper(btrim(g)) = v_group_name)
  ) then
    raise exception 'Classe ou groupe invalide (classe reçue: "%", groupe reçu: "%").',v_class_name,v_group_name;
  end if;
  v_required_competitors := case when v_class_name in ('1BT','2BT') then 2 else 3 end;
  select count(*) into v_competitor_count from jsonb_array_elements(p_participants) as x(value)
   where coalesce((x.value->>'is_competitor')::boolean,false);
  if v_competitor_count <> v_required_competitors then
    raise exception 'Pour la classe %, il faut sélectionner exactement % compétiteur(s).',v_class_name,v_required_competitors;
  end if;
  perform pg_advisory_xact_lock(hashtext(v_class_name || '|' || v_group_name));
  select coalesce(max(a.remaining),0) into v_remaining from public.get_public_group_availability() a
   where upper(btrim(a.student_class)) = v_class_name and upper(btrim(a.student_group)) = v_group_name;
  if v_remaining < 5 then raise exception 'Ce groupe ne dispose plus de cinq places libres. Choisis un autre groupe.'; end if;
  for v_member in select value from jsonb_array_elements(p_participants) loop
    v_name := btrim(coalesce(v_member->>'full_name',''));
    v_phone := btrim(coalesce(v_member->>'phone',''));
    v_is_competitor := coalesce((v_member->>'is_competitor')::boolean,false);
    v_id := gen_random_uuid();
    v_reference_code := 'LP-' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,8));
    v_created_at := now();
    if char_length(v_name) < 3 or char_length(v_name) > 120 then raise exception 'Chaque participant doit avoir un nom complet valide (3 à 120 caractères).'; end if;
    if char_length(regexp_replace(v_phone, '[^0-9]', '', 'g')) < 8 or char_length(v_phone) > 30 then raise exception 'Chaque participant doit avoir un numéro de téléphone valide.'; end if;
    insert into public.participants(id,reference_code,full_name,email,phone,student_class,student_group,equipment,added_by_admin,team_reference,team_name,is_competitor,created_at)
    values(v_id,v_reference_code,v_name,null,v_phone,v_class_name,v_group_name,btrim(coalesce(p_equipment,'')),p_added_by_admin,v_team_ref,v_team_name,v_is_competitor,v_created_at);
    v_saved := v_saved || jsonb_build_array(jsonb_build_object('id',v_id,'reference_code',v_team_ref,'full_name',v_name,'phone',v_phone,'is_competitor',v_is_competitor,'student_class',v_class_name,'student_group',v_group_name,'equipment',btrim(coalesce(p_equipment,'')),'created_at',v_created_at));
  end loop;
  return jsonb_build_object('team_reference',v_team_ref,'reference_code',v_team_ref,'team_name',v_team_name,'student_class',v_class_name,'student_group',v_group_name,'equipment',btrim(coalesce(p_equipment,'')),'created_at',now(),'required_competitors',v_required_competitors,'participants',v_saved);
end;
$$;
notify pgrst, 'reload schema';


-- Les téléphones peuvent être partagés (parent, responsable ou téléphone familial).
-- On conserve un index de recherche, mais pas une contrainte UNIQUE globale.
drop index if exists public.participants_phone_normalized_uidx;
drop index if exists public.participants_phone_unique;
create index if not exists participants_phone_normalized_idx
  on public.participants using btree (regexp_replace(phone, '[^0-9]', '', 'g'));


-- Mise à jour : accepter une équipe de 2 à 5 participants.
-- Le groupe conserve une capacité maximale de 5 inscriptions.
create or replace function public.register_competition_team(
  p_student_class text,p_student_group text,p_team_name text,p_participants jsonb,
  p_equipment text default '',p_added_by_admin boolean default false
) returns jsonb
language plpgsql security invoker set search_path = '' as $$
declare
  v_class_name text := upper(btrim(coalesce(p_student_class,'')));
  v_group_name text := upper(btrim(coalesce(p_student_group,'')));
  v_team_ref text := 'LPELIA-' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,10));
  v_member jsonb; v_remaining integer := 0; v_competitor_count integer := 0;
  v_required_competitors integer; v_participant_count integer; v_is_competitor boolean;
  v_saved jsonb := '[]'::jsonb; v_id uuid; v_reference_code text;
  v_created_at timestamptz; v_phone text; v_name text;
  v_team_name text := btrim(coalesce(p_team_name,''));
begin
  if p_added_by_admin and (auth.uid() is null or not exists(select 1 from public.profiles p where p.id=auth.uid() and p.role='admin')) then raise exception 'Accès administrateur requis.'; end if;
  if char_length(v_team_name)<2 or char_length(v_team_name)>60 then raise exception 'Le nom de l’équipe doit contenir entre 2 et 60 caractères.'; end if;
  if jsonb_typeof(p_participants)<>'array' then raise exception 'Les participants doivent être transmis sous forme de liste.'; end if;
  v_participant_count := jsonb_array_length(p_participants);
  if v_participant_count<2 or v_participant_count>5 then raise exception 'Une équipe doit contenir entre 2 et 5 participants.'; end if;
  if char_length(btrim(coalesce(p_equipment,'')))>160 then raise exception 'La description de l’équipement est trop longue.'; end if;
  if not exists(select 1 from public.competition_classes c where upper(btrim(c.class_name))=v_class_name and exists(select 1 from unnest(c.allowed_groups) g where upper(btrim(g))=v_group_name)) then raise exception 'Classe ou groupe invalide.'; end if;
  v_required_competitors := least(case when v_class_name in ('1BT','2BT') then 2 else 3 end,v_participant_count);
  select count(*) into v_competitor_count from jsonb_array_elements(p_participants) x(value) where coalesce((x.value->>'is_competitor')::boolean,false);
  if v_competitor_count<>v_required_competitors then raise exception 'Pour cette équipe de % participant(s) en classe %, il faut sélectionner exactement % compétiteur(s).',v_participant_count,v_class_name,v_required_competitors; end if;
  perform pg_advisory_xact_lock(hashtext(v_class_name||'|'||v_group_name));
  select coalesce(max(a.remaining),0) into v_remaining from public.get_public_group_availability() a where upper(btrim(a.student_class))=v_class_name and upper(btrim(a.student_group))=v_group_name;
  if v_remaining<v_participant_count then raise exception 'Ce groupe ne dispose plus d’assez de places. Il reste % place(s).',v_remaining; end if;
  for v_member in select value from jsonb_array_elements(p_participants) loop
    v_name:=btrim(coalesce(v_member->>'full_name','')); v_phone:=btrim(coalesce(v_member->>'phone','')); v_is_competitor:=coalesce((v_member->>'is_competitor')::boolean,false);
    v_id:=gen_random_uuid(); v_reference_code:='LP-'||upper(substr(replace(gen_random_uuid()::text,'-',''),1,8)); v_created_at:=now();
    if char_length(v_name)<3 or char_length(v_name)>120 then raise exception 'Chaque participant doit avoir un nom complet valide (3 à 120 caractères).'; end if;
    if char_length(regexp_replace(v_phone,'[^0-9]','','g'))<8 or char_length(v_phone)>30 then raise exception 'Chaque participant doit avoir un numéro de téléphone valide.'; end if;
    insert into public.participants(id,reference_code,full_name,email,phone,student_class,student_group,equipment,added_by_admin,team_reference,team_name,is_competitor,created_at)
    values(v_id,v_reference_code,v_name,null,v_phone,v_class_name,v_group_name,btrim(coalesce(p_equipment,'')),p_added_by_admin,v_team_ref,v_team_name,v_is_competitor,v_created_at);
    v_saved:=v_saved||jsonb_build_array(jsonb_build_object('id',v_id,'reference_code',v_reference_code,'full_name',v_name,'phone',v_phone,'is_competitor',v_is_competitor,'student_class',v_class_name,'student_group',v_group_name,'equipment',btrim(coalesce(p_equipment,'')),'created_at',v_created_at));
  end loop;
  return jsonb_build_object('team_reference',v_team_ref,'reference_code',v_team_ref,'team_name',v_team_name,'student_class',v_class_name,'student_group',v_group_name,'equipment',btrim(coalesce(p_equipment,'')),'created_at',now(),'required_competitors',v_required_competitors,'participants',v_saved);
end; $$;
notify pgrst,'reload schema';
