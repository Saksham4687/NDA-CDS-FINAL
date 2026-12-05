-- ============================================================================
-- NDACDS – Optional Academic Structure Seed (Subjects & Topics)
-- NOTE: No fake student accounts, rankings, or exam results are seeded.
-- ============================================================================

INSERT INTO public.subjects (name, code, description) VALUES
  ('Mathematics', 'NDA-MATH', 'Algebra, Matrices, Trigonometry, Calculus, Vectors, and Probability for NDA & CDS'),
  ('General Ability Test (GAT) - English', 'GAT-ENG', 'Grammar, Vocabulary, Comprehension, Spot the Error, and Sentence Arrangement'),
  ('Physics', 'GAT-PHY', 'Mechanics, Optics, Electricity, Magnetism, Thermodynamics, and Modern Physics'),
  ('Chemistry', 'GAT-CHEM', 'Atomic Structure, Chemical Bonding, Acids & Bases, and Carbon Compounds'),
  ('Biology & Environmental Science', 'GAT-BIO', 'Cell Biology, Human Physiology, Nutrition, Diseases, Ecology & Biodiversity'),
  ('Geography & Climatology', 'GEO-CLIM', 'Physical Geography, Climatology, Pressure Belts, Cyclones, and World Climates'),
  ('Indian Polity & Constitution', 'POLITY', 'Constitutional Framework, Fundamental Rights, Parliament, Judiciary & Defence Administration'),
  ('Indian & Modern History', 'HISTORY', 'Ancient & Medieval India, 1857 Revolt, Freedom Struggle, and Art & Culture'),
  ('Indian Economy', 'ECON', 'Monetary Policy, RBI, Fiscal Deficit, Five-Year Plans, Budget & International Institutions'),
  ('General Knowledge & Current Affairs', 'GAT-GK', 'Defence Exercises, Indian Armed Forces, Awards, Summits & Static GK'),
  ('Reasoning & Military Aptitude', 'AFCAT-REAS', 'Verbal & Non-Verbal Reasoning, Spatial Ability, and Quantitative Aptitude'),
  ('SSB & OIR Intelligence', 'SSB-OIR', 'Officer Intelligence Rating (OIR) Verbal & Non-Verbal Reasoning, Cubes, Clocks & Logical Deduction')
ON CONFLICT (name) DO NOTHING;

-- Seed initial topics for Mathematics and GAT
INSERT INTO public.topics (subject_id, unit, name, description)
SELECT s.id, t.unit, t.name, t.description
FROM public.subjects s
CROSS JOIN (VALUES
  ('Algebra', 'Quadratic Equations & Complex Numbers', 'Roots, discriminant, Argand plane, and De Moivre theorem'),
  ('Algebra', 'Matrices & Determinants', 'Types of matrices, inverse, rank, and system of linear equations'),
  ('Trigonometry', 'Trigonometric Ratios & Identities', 'Heights & distances, inverse trigonometric functions'),
  ('Calculus', 'Differential & Integral Calculus', 'Limits, continuity, derivatives, maxima-minima, and definite integrals'),
  ('Coordinate Geometry', 'Straight Lines & Conic Sections', 'Circles, parabola, ellipse, and hyperbola'),
  ('Statistics & Probability', 'Probability & Permutations', 'Bayes theorem, conditional probability, mean & variance')
) AS t(unit, name, description)
WHERE s.code = 'NDA-MATH'
ON CONFLICT (subject_id, unit, name) DO NOTHING;

INSERT INTO public.topics (subject_id, unit, name, description)
SELECT s.id, t.unit, t.name, t.description
FROM public.subjects s
CROSS JOIN (VALUES
  ('Grammar', 'Spotting Errors & Sentence Improvement', 'Parts of speech, subject-verb agreement, tenses, and prepositions'),
  ('Vocabulary', 'Synonyms, Antonyms & Idioms', 'High-frequency UPSC NDA/CDS vocabulary and phrases'),
  ('Comprehension', 'Reading Comprehension & Cloze Test', 'Inference, main idea, and contextual vocabulary')
) AS t(unit, name, description)
WHERE s.code = 'GAT-ENG'
ON CONFLICT (subject_id, unit, name) DO NOTHING;

INSERT INTO public.topics (subject_id, unit, name, description)
SELECT s.id, t.unit, t.name, t.description
FROM public.subjects s
CROSS JOIN (VALUES
  ('Indian Polity', 'Constitution & Fundamental Rights', 'Preamble, Fundamental Rights, DPSP, Parliament, and Defence structure'),
  ('Geography', 'Indian & World Geography', 'Rivers, climate, monsoon, soil, and strategic passes'),
  ('History', 'Modern Indian History & Freedom Struggle', '1857 revolt, INC sessions, Gandhian era, and independence')
) AS t(unit, name, description)
WHERE s.code = 'GAT-GK'
ON CONFLICT (subject_id, unit, name) DO NOTHING;
