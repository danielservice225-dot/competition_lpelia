-- LPELIA ROBOTICS: inscription atomique d'une équipe de cinq candidats.
-- La colonne team_reference existait déjà sur public.participants.
alter table public.participants add column if not exists team_reference text;

create or replace function public.register_competition_team(
  p_student_class text,
  p_student_group text,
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
  v_email text;
  v_phone text;
  v_name text;
begin
  if p_added_by_admin then
    if auth.uid() is null or not exists (
      select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin'
    ) then
      raise exception 'Accès administrateur requis.';
    end if;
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
    v_email := lower(trim(coalesce(v_member->>'email','')));
    v_phone := trim(coalesce(v_member->>'phone',''));

    if char_length(v_name) < 3 or char_length(v_name) > 120 then
      raise exception 'Chaque participant doit avoir un nom complet valide (3 à 120 caractères).';
    end if;
    if char_length(v_email) < 5 or char_length(v_email) > 160
       or v_email !~* '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]{2,}$' then
      raise exception 'Chaque participant doit avoir une adresse e-mail valide.';
    end if;
    if char_length(regexp_replace(v_phone, '[^0-9]', '', 'g')) < 8 or char_length(v_phone) > 30 then
      raise exception 'Chaque participant doit avoir un numéro de téléphone valide.';
    end if;

    insert into public.participants(
      full_name,email,phone,student_class,student_group,equipment,added_by_admin,team_reference
    ) values (
      v_name,v_email,v_phone,trim(p_student_class),trim(p_student_group),coalesce(trim(p_equipment),''),p_added_by_admin,v_team_ref
    ) returning * into v_row;

    v_saved := v_saved || jsonb_build_array(jsonb_build_object(
      'id',v_row.id,'reference_code',v_team_ref,'full_name',v_row.full_name,
      'email',v_row.email,'phone',v_row.phone,'student_class',v_row.student_class,
      'student_group',v_row.student_group,'equipment',v_row.equipment,'created_at',v_row.created_at
    ));
  end loop;

  return jsonb_build_object(
    'team_reference',v_team_ref,'reference_code',v_team_ref,
    'student_class',trim(p_student_class),'student_group',trim(p_student_group),
    'equipment',coalesce(trim(p_equipment),''),'created_at',now(),
    'participants',v_saved
  );
end;
$$;

revoke all on function public.register_competition_team(text,text,jsonb,text,boolean) from public;
grant execute on function public.register_competition_team(text,text,jsonb,text,boolean) to anon, authenticated;
