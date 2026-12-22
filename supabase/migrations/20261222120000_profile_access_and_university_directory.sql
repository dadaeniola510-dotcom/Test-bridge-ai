-- TASKBRIDGE AI: repair authenticated profile access and classify the NUC university directory.
-- Existing RLS policies remain the authority for which rows each signed-in role may read/update.
GRANT USAGE ON SCHEMA private TO authenticated;
GRANT EXECUTE ON FUNCTION private.has_role(text[]) TO authenticated;
GRANT UPDATE ON TABLE public.profiles TO authenticated;

ALTER TABLE public.universities
  ADD COLUMN IF NOT EXISTS ownership text NOT NULL DEFAULT 'Private'
  CHECK (ownership IN ('Federal','State','Private'));

UPDATE public.universities
SET ownership = CASE
 WHEN name ~* '^(Federal |Alvan Ikoku Federal|Tai Solarin Federal|Adeyemi Federal|Alex Ekwueme|David Nweze Umahi|Abubakar Tafawa Balewa|Ahmadu Bello|Bayero University|Michael Okpara|Modibbo Adama|National Open University|Nigeria Police Academy|Nigerian Defence Academy|Nnamdi Azikiwe|Obafemi Awolowo|University of Abuja|Joseph Sarwuan Tarka|University of Benin|University of Calabar|University of Ibadan|University of Ilorin|University of Jos|University of Lagos|University of Maiduguri|University of Nigeria|University of Port|University of Uyo|Usmanu Danfodiyo|Nigerian Maritime|Nigerian Army|Air Force Institute|Admiralty University|African Aviation and Aerospace|National University of Science|University of Maritime Studies|Armed Forces College)'
 THEN 'Federal'
 WHEN name ~* '^(Rivers State University|Ambrose Alli University|Abia State University|Ekiti State University|Enugu State University|Olabisi Onabanjo University|Lagos State University|Ladoke Akintola University|Rev\.? Fr\.? Moses Orshio Adasu|Delta State University|Imo State University|Adekunle Ajasin University|Prince Abubakar Audu University|Chukwuemeka Odumegwu Ojukwu University|Ebonyi State University|Aliko Dangote University|Niger Delta University|Adamawa State University|Nasarawa State University|University of Cross River State|Gombe State University|Kaduna State University|Ibrahim Badamasi Babangida University|Plateau State University|Yobe State University|Kebbi State University|Umar Musa Yar|Umaru Musa Yar|Osun State University|Olusegun Agagu University|Taraba State University|Kwara State University|Sokoto State University|Akwa Ibom State University|Ignatius Ajuru University|Bauchi State University|Northwest University|First Technical University|Sule Lamido University|University of Medical Sciences|Edo State University|Kingsley Ozumba|University of Africa|Bayelsa Medical University|University of Agriculture and Environmental Sciences|Confluence University|Bamidele Olumilua|University of Delta|Delta University of Science|Dennis Osadebe University|Shehu Shagari University|State University of Medical|University of Ilesa|Emmanuel Alayande|Kogi State University|Abdulkadir Kure University|Abdulsalam Abubakar University|Cross River University|Benue State University|University of Aeronautics and Aerospace Engineering|University of Innovation|Jigawa State University|Kashim Ibrahim University)'
 THEN 'State'
 ELSE 'Private'
END;

CREATE INDEX IF NOT EXISTS universities_active_ownership_name_idx
ON public.universities (is_active, ownership, name);
