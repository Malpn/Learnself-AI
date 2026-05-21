-- ═══════════════════════════════════════════════════════════
-- LEARNSELF AI — BEHAVIORAL INTELLIGENCE SCHEMA
-- Complete signal detection, qualification, and fingerprint system
-- Run in Supabase SQL Editor
-- ═══════════════════════════════════════════════════════════

-- ── RAW SIGNAL DETECTIONS ──
CREATE TABLE IF NOT EXISTS public.signal_detections (
  id                UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  user_id           UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  signal_type       TEXT NOT NULL,
  -- Types: time_spent | format_chosen | clarity_response | topic_revisit |
  --        ai_question | persistence | connection_made | pace_pattern |
  --        peak_hour | cultural_mention | creative_activity | external_data |
  --        arena_applied | suggestion_response | community_engage
  raw_value         JSONB NOT NULL,           -- the raw measurement
  topic             TEXT,
  subject           TEXT,
  semester          INTEGER,
  context_type      TEXT,                     -- 'voluntary' | 'triggered' | 'pressure'
  context_detail    JSONB,                    -- time_of_day, days_to_deadline, etc.
  academic_week     INTEGER,
  is_voluntary      BOOLEAN DEFAULT false,    -- most important qualifier
  created_at        TIMESTAMPTZ DEFAULT now()
);

-- ── QUALIFIED SIGNALS ──
CREATE TABLE IF NOT EXISTS public.qualified_signals (
  id                UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  user_id           UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  signal_category   TEXT NOT NULL,
  -- Categories: learning_style | curiosity_domain | persistence_pattern |
  --             creative_identity | career_signal | cultural_interest |
  --             peak_performance | connection_thinking
  signal_label      TEXT NOT NULL,           -- human readable e.g. 'Systems Thinker'
  evidence          JSONB DEFAULT '[]',       -- array of raw signal IDs that qualify this
  frequency_count   INTEGER DEFAULT 1,
  voluntary_count   INTEGER DEFAULT 0,       -- how many were voluntary
  cross_signal_count INTEGER DEFAULT 0,      -- how many different detectors agree
  persistence_score INTEGER DEFAULT 0,       -- 0-100, how hard was friction overcome
  context_score     INTEGER DEFAULT 0,       -- 0-100, how voluntary/contextually strong
  convergence_score INTEGER DEFAULT 0,       -- 0-100, how many detectors agree
  confidence_score  INTEGER DEFAULT 0,       -- 0-100, final qualification score
  weight            NUMERIC DEFAULT 1.0,     -- fingerprint impact weight
  decay_factor      NUMERIC DEFAULT 0.95,    -- weekly decay for old signals
  first_seen        TIMESTAMPTZ DEFAULT now(),
  last_seen         TIMESTAMPTZ DEFAULT now(),
  is_disconfirmed   BOOLEAN DEFAULT false,   -- challenged by opposing signals
  disconfirm_count  INTEGER DEFAULT 0,
  updated_at        TIMESTAMPTZ DEFAULT now()
);

-- ── STUDENT FINGERPRINT ──
CREATE TABLE IF NOT EXISTS public.fingerprint_v2 (
  id                     UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  user_id                UUID REFERENCES public.profiles(id) ON DELETE CASCADE UNIQUE,
  -- Learning style dimensions (0-100)
  visual_score           INTEGER DEFAULT 50,
  video_score            INTEGER DEFAULT 50,
  interactive_score      INTEGER DEFAULT 50,
  story_score            INTEGER DEFAULT 50,
  realworld_score        INTEGER DEFAULT 50,
  text_score             INTEGER DEFAULT 50,
  -- Cognitive dimensions (0-100)
  systems_thinking       INTEGER DEFAULT 50,
  curiosity_depth        INTEGER DEFAULT 50,
  persistence_score      INTEGER DEFAULT 50,
  connection_making      INTEGER DEFAULT 50,
  -- Identity dimensions (0-100)
  creative_identity      INTEGER DEFAULT 50,
  cultural_breadth       INTEGER DEFAULT 50,
  intrinsic_motivation   INTEGER DEFAULT 50,
  -- Performance dimensions
  peak_hour_morning      BOOLEAN DEFAULT false,
  peak_hour_evening      BOOLEAN DEFAULT false,
  avg_session_depth      NUMERIC DEFAULT 0,  -- minutes per topic
  -- Derived labels
  primary_learning_type  TEXT,
  cognitive_style        TEXT,
  identity_signals       JSONB DEFAULT '[]',
  career_signals         JSONB DEFAULT '[]',
  cultural_signals       JSONB DEFAULT '[]',
  -- Metadata
  confidence_level       TEXT DEFAULT 'building',  -- 'building'|'emerging'|'established'|'confirmed'
  sessions_analysed      INTEGER DEFAULT 0,
  voluntary_sessions     INTEGER DEFAULT 0,
  weeks_observed         INTEGER DEFAULT 0,
  last_updated           TIMESTAMPTZ DEFAULT now()
);

-- ── OBSERVATION SESSIONS ──
CREATE TABLE IF NOT EXISTS public.observation_sessions (
  id                UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  user_id           UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  topic             TEXT,
  subject           TEXT,
  semester          INTEGER,
  -- Measurements
  duration_seconds  INTEGER DEFAULT 0,
  formats_tried     TEXT[] DEFAULT '{}',
  format_sequence   JSONB DEFAULT '[]',      -- order formats were tried
  clarity_response  TEXT,                    -- 'yes'|'sort'|'no'|null
  clarity_attempts  INTEGER DEFAULT 1,       -- how many formats before clarity
  revisit_count     INTEGER DEFAULT 0,       -- times returned to this topic
  ai_questions      INTEGER DEFAULT 0,       -- questions asked to tutor
  ai_question_depth TEXT DEFAULT 'surface',  -- 'surface'|'structural'|'philosophical'
  scrolled_beyond   BOOLEAN DEFAULT false,   -- went beyond required content
  time_of_day       INTEGER,                 -- hour 0-23
  day_of_week       INTEGER,                 -- 0=Mon, 6=Sun
  days_to_deadline  INTEGER DEFAULT 999,     -- academic pressure context
  was_voluntary     BOOLEAN DEFAULT false,
  -- Derived scores
  engagement_score  INTEGER DEFAULT 0,       -- 0-100
  depth_score       INTEGER DEFAULT 0,       -- 0-100
  created_at        TIMESTAMPTZ DEFAULT now()
);

-- ── CULTURAL & CREATIVE SIGNALS ──
CREATE TABLE IF NOT EXISTS public.cultural_signals (
  id                UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  user_id           UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  source            TEXT NOT NULL,           -- 'conversation'|'ai_tutor'|'self_declared'|'external'
  interest_area     TEXT NOT NULL,           -- 'music'|'film'|'writing'|'sport'|'cooking'|etc
  signal_type       TEXT NOT NULL,           -- 'consumption'|'engagement'|'creation'|'persistence'
  -- Tier weights
  tier              INTEGER DEFAULT 1,       -- 1=consumption, 2=engagement, 3=creation, 4=persistence
  detail            TEXT,
  confirmed_by_user BOOLEAN DEFAULT false,
  weight            NUMERIC DEFAULT 1.0,
  created_at        TIMESTAMPTZ DEFAULT now()
);

-- ── EXTERNAL DATA CONNECTIONS (optional, user consent) ──
CREATE TABLE IF NOT EXISTS public.external_connections (
  id                UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  user_id           UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  platform          TEXT NOT NULL,           -- 'youtube'|'github'|'spotify'|'google'
  connected         BOOLEAN DEFAULT false,
  connected_at      TIMESTAMPTZ,
  disconnected_at   TIMESTAMPTZ,
  last_synced       TIMESTAMPTZ,
  consent_given     BOOLEAN DEFAULT false,
  consent_text      TEXT,                    -- exact consent shown to user
  data_summary      JSONB DEFAULT '{}',      -- aggregated signals only, not raw data
  created_at        TIMESTAMPTZ DEFAULT now()
);

-- ── INSIGHTS DELIVERED ──
CREATE TABLE IF NOT EXISTS public.insights (
  id                UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  user_id           UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  insight_type      TEXT NOT NULL,           -- 'monthly'|'semester'|'milestone'|'career'
  title             TEXT NOT NULL,
  body              TEXT NOT NULL,
  confidence_score  INTEGER DEFAULT 0,
  evidence_summary  JSONB DEFAULT '[]',
  student_response  TEXT,                    -- 'confirmed'|'corrected'|'ignored'|null
  correction_text   TEXT,                    -- what student said if corrected
  period            TEXT,                    -- 'month_1'|'semester_2' etc
  read              BOOLEAN DEFAULT false,
  created_at        TIMESTAMPTZ DEFAULT now()
);

-- ── SUGGESTION RESPONSES ──
CREATE TABLE IF NOT EXISTS public.suggestion_responses (
  id                UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  user_id           UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  insight_id        UUID REFERENCES public.insights(id),
  response          TEXT NOT NULL,           -- 'yes_true'|'somewhat'|'not_me'|'adds_more'
  response_detail   TEXT,
  weight_adjustment NUMERIC DEFAULT 0.0,    -- how much this changes fingerprint
  created_at        TIMESTAMPTZ DEFAULT now()
);

-- ── RLS ──
ALTER TABLE public.signal_detections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.qualified_signals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fingerprint_v2 ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.observation_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cultural_signals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.external_connections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.insights ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.suggestion_responses ENABLE ROW LEVEL SECURITY;

CREATE POLICY "own_signals" ON public.signal_detections FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "own_qualified" ON public.qualified_signals FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "own_fingerprint_v2" ON public.fingerprint_v2 FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "own_observations" ON public.observation_sessions FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "own_cultural" ON public.cultural_signals FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "own_external" ON public.external_connections FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "own_insights" ON public.insights FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "own_responses" ON public.suggestion_responses FOR ALL USING (auth.uid() = user_id);

-- ── SIGNAL QUALIFICATION FUNCTION ──
CREATE OR REPLACE FUNCTION public.qualify_signals(p_user_id UUID)
RETURNS JSONB AS $$
DECLARE
  result JSONB := '{}';
  voluntary_threshold INTEGER := 3;
  cross_signal_threshold INTEGER := 2;
  confidence_threshold INTEGER := 60;
BEGIN
  -- Update qualified signals based on raw detections
  -- This function runs periodically (weekly via n8n)
  
  -- Example: qualify visual learning signal
  UPDATE public.qualified_signals
  SET
    frequency_count = (
      SELECT COUNT(*) FROM public.signal_detections
      WHERE user_id = p_user_id AND signal_type = 'format_chosen'
      AND raw_value->>'format' = 'visual'
    ),
    voluntary_count = (
      SELECT COUNT(*) FROM public.signal_detections
      WHERE user_id = p_user_id AND signal_type = 'format_chosen'
      AND raw_value->>'format' = 'visual' AND is_voluntary = true
    ),
    last_seen = now(),
    updated_at = now()
  WHERE user_id = p_user_id AND signal_label = 'Visual Learner';

  -- Recalculate confidence scores
  UPDATE public.qualified_signals
  SET confidence_score = LEAST(100, (
    (voluntary_count * 20) +
    (cross_signal_count * 15) +
    (persistence_score * 0.3) +
    (LEAST(frequency_count, 10) * 5)
  ))
  WHERE user_id = p_user_id;

  RETURN result;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ── AUTO-CREATE FINGERPRINT ON PROFILE ──
CREATE OR REPLACE FUNCTION public.handle_new_fingerprint()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.fingerprint_v2 (user_id) VALUES (new.id)
  ON CONFLICT (user_id) DO NOTHING;
  RETURN new;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE TRIGGER on_profile_fingerprint_v2
  AFTER INSERT ON public.profiles
  FOR EACH ROW EXECUTE PROCEDURE public.handle_new_fingerprint();

SELECT 'Behavioral Intelligence Schema installed successfully' as status;
