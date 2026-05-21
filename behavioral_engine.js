// ═══════════════════════════════════════════════════════════════
// LEARNSELF AI — BEHAVIORAL INTELLIGENCE ENGINE v1.0
// Signal Detection, Qualification, and Fingerprint System
// Include this after your main app script
// ═══════════════════════════════════════════════════════════════

const BehavioralEngine = {

  // ── CONFIGURATION ──
  config: {
    // Qualification thresholds
    minFrequencyToQualify: 3,
    minVoluntaryForHighWeight: 2,
    minCrossSignalsForConfirm: 2,
    noiseThreshold: 30,
    emergingThreshold: 60,
    confirmedThreshold: 80,
    // Context weights
    weights: {
      voluntary: 1.5,      // voluntary signals worth 50% more
      triggered: 0.5,      // triggered signals worth 50% less
      highFriction: 2.0,   // persistence under difficulty = 2x weight
      lowFriction: 0.8,    // easy persistence = less meaningful
      offPeak: 1.3,        // studying when not required = 30% bonus
      preExam: 0.6,        // pre-exam signals = less identity weight
    },
    // Decay
    weeklyDecayFactor: 0.95,  // signals lose 5% weight per week
    persistentBonus: 1.5,     // signals seen across 4+ weeks get bonus
  },

  // ── SESSION TRACKER ──
  currentSession: {
    topicId: null,
    subject: null,
    startTime: null,
    formatsSequence: [],
    clarityAttempts: 0,
    aiQuestions: [],
    scrolledBeyond: false,
    revisitCount: 0,
  },

  // ── SIGNAL BUFFER (before saving to DB) ──
  signalBuffer: [],

  // ═══════════════════════════════
  // DETECTION METHODS
  // ═══════════════════════════════

  // Start observing a learning session
  startSession(topicId, subject, semester) {
    this.currentSession = {
      topicId,
      subject,
      semester,
      startTime: Date.now(),
      formatsSequence: [],
      clarityAttempts: 0,
      aiQuestions: [],
      scrolledBeyond: false,
      revisitCount: 0,
    };
  },

  // Detect format choice
  detectFormatChoice(format, isFirstChoice) {
    const isVoluntary = !isFirstChoice; // switching format = voluntary choice
    const context = this.buildContext();
    
    this.addSignal({
      signal_type: 'format_chosen',
      raw_value: { format, is_first: isFirstChoice, position: this.currentSession.formatsSequence.length },
      is_voluntary: isVoluntary && context.daysToDeadline > 2,
      context_detail: context,
    });

    this.currentSession.formatsSequence.push({ format, timestamp: Date.now() });
  },

  // Detect clarity response
  detectClarity(response, format) {
    this.currentSession.clarityAttempts++;
    const friction = this.currentSession.clarityAttempts > 1 ? 'high' : 'low';
    
    this.addSignal({
      signal_type: 'clarity_response',
      raw_value: { response, format, attempt: this.currentSession.clarityAttempts, friction },
      is_voluntary: false,
      context_detail: this.buildContext(),
    });

    // High-value: persisting after confusion = identity signal
    if (response === 'no' || response === 'sort') {
      this.detectPersistence(friction);
    }
  },

  // Detect AI tutor question
  detectAIQuestion(question, topic) {
    const depth = this.classifyQuestionDepth(question);
    const context = this.buildContext();
    const isVoluntary = context.daysToDeadline > 3;

    this.addSignal({
      signal_type: 'ai_question',
      raw_value: { question: question.substring(0, 200), depth, topic },
      is_voluntary: isVoluntary,
      context_detail: context,
    });

    this.currentSession.aiQuestions.push({ question, depth, timestamp: Date.now() });

    // Deep questions = high-value signal
    if (depth === 'structural' || depth === 'philosophical') {
      this.addQualificationBoost('curiosity_depth', depth === 'philosophical' ? 15 : 10);
    }
  },

  // Classify question depth
  classifyQuestionDepth(question) {
    const q = question.toLowerCase();
    const philosophicalKeywords = ['why does', 'what if', 'how did they', 'who invented', 'what would happen', 'is there a better'];
    const structuralKeywords = ['how does', 'explain the relationship', 'what is the difference', 'how is this connected', 'when would you use'];
    const surfaceKeywords = ['what is', 'define', 'list', 'give me', 'what does'];

    if (philosophicalKeywords.some(k => q.includes(k))) return 'philosophical';
    if (structuralKeywords.some(k => q.includes(k))) return 'structural';
    return 'surface';
  },

  // Detect persistence under friction
  detectPersistence(frictionLevel) {
    const weight = frictionLevel === 'high' ? this.config.weights.highFriction : this.config.weights.lowFriction;
    
    this.addSignal({
      signal_type: 'persistence',
      raw_value: { friction: frictionLevel, topic: this.currentSession.topicId, attempts: this.currentSession.clarityAttempts },
      is_voluntary: true, // persistence is always voluntary
      context_detail: this.buildContext(),
    });

    // High friction persistence = strongest identity signal
    if (frictionLevel === 'high') {
      this.addQualificationBoost('persistence_score', 20);
      this.addQualificationBoost('intrinsic_motivation', 15);
    }
  },

  // Detect topic revisit
  detectTopicRevisit(topicId, daysSinceLastVisit) {
    // Revisit long after any deadline = pure voluntary curiosity
    const context = this.buildContext();
    const isGenuineCuriosity = daysSinceLastVisit > 7 && context.daysToDeadline > 7;

    this.addSignal({
      signal_type: 'topic_revisit',
      raw_value: { topicId, days_since_last: daysSinceLastVisit, is_genuine_curiosity: isGenuineCuriosity },
      is_voluntary: isGenuineCuriosity,
      context_detail: context,
    });

    if (isGenuineCuriosity) {
      this.addQualificationBoost('curiosity_depth', 12);
    }
  },

  // Detect concept connection (student links two topics)
  detectConceptConnection(fromTopic, toTopic, connectionText) {
    this.addSignal({
      signal_type: 'connection_made',
      raw_value: { from: fromTopic, to: toTopic, text: connectionText?.substring(0, 200) },
      is_voluntary: true, // connections are always self-initiated
      context_detail: this.buildContext(),
    });
    this.addQualificationBoost('connection_making', 15);
    this.addQualificationBoost('systems_thinking', 10);
  },

  // Detect peak performance hours
  detectPeakHour() {
    const hour = new Date().getHours();
    const context = this.buildContext();
    
    // Sessions started outside class hours = more meaningful
    if (context.daysToDeadline > 3) {
      this.addSignal({
        signal_type: 'peak_hour',
        raw_value: { hour, day_of_week: new Date().getDay(), voluntary: context.daysToDeadline > 3 },
        is_voluntary: context.daysToDeadline > 5,
        context_detail: context,
      });
    }
  },

  // End session — compute and save all signals
  async endSession() {
    if (!this.currentSession.startTime) return;
    
    const duration = Math.round((Date.now() - this.currentSession.startTime) / 1000);
    const context = this.buildContext();
    
    // Time spent signal
    if (duration > 30) {
      this.addSignal({
        signal_type: 'time_spent',
        raw_value: { seconds: duration, topic: this.currentSession.topicId, formats_tried: this.currentSession.formatsSequence.length },
        is_voluntary: context.daysToDeadline > 3 && duration > 300, // 5+ mins voluntary = strong signal
        context_detail: context,
      });
    }

    // Compute session engagement score
    const engagementScore = this.computeEngagementScore(duration, context);
    
    // Save observation session to DB
    await this.saveObservationSession(duration, engagementScore);
    
    // Save signal buffer to DB
    await this.flushSignalBuffer();
    
    // Qualify signals
    await this.qualifySignals();

    // Reset session
    this.currentSession = { topicId: null, subject: null, startTime: null, formatsSequence: [], clarityAttempts: 0, aiQuestions: [], scrolledBeyond: false, revisitCount: 0 };
  },

  // ═══════════════════════════════
  // QUALIFICATION ENGINE
  // ═══════════════════════════════

  // Add signal to buffer
  addSignal(signal) {
    this.signalBuffer.push({
      ...signal,
      topic: this.currentSession.topicId,
      subject: this.currentSession.subject,
      semester: this.currentSession.semester,
      created_at: new Date().toISOString(),
    });
  },

  // Temporary boosts (processed at qualify time)
  qualificationBoosts: {},
  addQualificationBoost(dimension, amount) {
    this.qualificationBoosts[dimension] = (this.qualificationBoosts[dimension] || 0) + amount;
  },

  // Build context object for every signal
  buildContext() {
    const now = new Date();
    const hour = now.getHours();
    const dayOfWeek = now.getDay(); // 0=Sun, 6=Sat

    return {
      time_of_day: hour,
      day_of_week: dayOfWeek,
      is_weekend: dayOfWeek === 0 || dayOfWeek === 6,
      is_late_night: hour >= 22 || hour <= 5,
      is_morning: hour >= 6 && hour <= 11,
      daysToDeadline: this.getDaysToDeadline(),
      academic_week: this.getAcademicWeek(),
    };
  },

  getDaysToDeadline() {
    // In production: check against academic calendar from DB
    // For now: return a default
    return 14;
  },

  getAcademicWeek() {
    // In production: calculate from semester start date
    return Math.floor((Date.now() - new Date('2025-07-01').getTime()) / (7 * 24 * 60 * 60 * 1000));
  },

  // Compute session engagement score 0-100
  computeEngagementScore(duration, context) {
    let score = 0;

    // Duration scoring
    if (duration > 600) score += 30;       // 10+ mins
    else if (duration > 300) score += 20;  // 5+ mins
    else if (duration > 120) score += 10;  // 2+ mins

    // Voluntary bonus
    if (context.daysToDeadline > 7) score += 20;
    if (context.is_late_night || context.is_weekend) score += 10;

    // Format exploration
    if (this.currentSession.formatsSequence.length > 2) score += 15;

    // AI questions
    if (this.currentSession.aiQuestions.length > 0) score += 10;
    if (this.currentSession.aiQuestions.some(q => q.depth === 'structural')) score += 10;
    if (this.currentSession.aiQuestions.some(q => q.depth === 'philosophical')) score += 15;

    // Persistence
    if (this.currentSession.clarityAttempts > 2) score += 15;

    return Math.min(100, score);
  },

  // Qualify all buffered signals
  async qualifySignals() {
    if (!window.supabaseClient || !window.currentUser) return;

    try {
      // Get existing qualified signals
      const { data: existing } = await supabaseClient
        .from('qualified_signals')
        .select('*')
        .eq('user_id', currentUser.id);

      // Get all raw signals for this user
      const { data: rawSignals } = await supabaseClient
        .from('signal_detections')
        .select('*')
        .eq('user_id', currentUser.id)
        .order('created_at', { ascending: false })
        .limit(500);

      if (!rawSignals) return;

      // Run qualification for each signal category
      const qualifications = this.runQualificationAlgorithm(rawSignals, existing || []);

      // Upsert qualified signals
      for (const qual of qualifications) {
        await supabaseClient.from('qualified_signals').upsert({
          user_id: currentUser.id,
          ...qual,
          updated_at: new Date().toISOString(),
        }, { onConflict: 'user_id,signal_label' });
      }

      // Update fingerprint
      await this.updateFingerprint(qualifications);

      // Check if any insights should be generated
      await this.checkInsightTriggers(qualifications);

    } catch(e) {
      console.log('Qualification error:', e);
    }
  },

  // Core qualification algorithm
  runQualificationAlgorithm(rawSignals, existingQualified) {
    const qualifications = [];
    const config = this.config;

    // Group signals by type
    const byType = rawSignals.reduce((acc, s) => {
      if (!acc[s.signal_type]) acc[s.signal_type] = [];
      acc[s.signal_type].push(s);
      return acc;
    }, {});

    // ── FORMAT PREFERENCE QUALIFICATION ──
    const formatSignals = byType['format_chosen'] || [];
    const formatCounts = formatSignals.reduce((acc, s) => {
      const fmt = s.raw_value?.format || 'unknown';
      if (!acc[fmt]) acc[fmt] = { total: 0, voluntary: 0 };
      acc[fmt].total++;
      if (s.is_voluntary) acc[fmt].voluntary++;
      return acc;
    }, {});

    Object.entries(formatCounts).forEach(([format, counts]) => {
      if (counts.total >= config.minFrequencyToQualify) {
        const convergenceScore = this.computeConvergence(format, byType);
        const confidenceScore = this.computeConfidence(counts.total, counts.voluntary, convergenceScore, 0);
        
        qualifications.push({
          signal_category: 'learning_style',
          signal_label: this.formatToLabel(format),
          frequency_count: counts.total,
          voluntary_count: counts.voluntary,
          cross_signal_count: convergenceScore > 50 ? 2 : 1,
          convergence_score: convergenceScore,
          confidence_score: confidenceScore,
          weight: counts.voluntary / Math.max(counts.total, 1),
          evidence: formatSignals.filter(s => s.raw_value?.format === format).slice(0, 10).map(s => s.id),
        });
      }
    });

    // ── CURIOSITY DEPTH QUALIFICATION ──
    const aiQuestions = byType['ai_question'] || [];
    const deepQuestions = aiQuestions.filter(s => s.raw_value?.depth === 'structural' || s.raw_value?.depth === 'philosophical');
    const voluntaryDeep = deepQuestions.filter(s => s.is_voluntary);

    if (deepQuestions.length >= 3) {
      qualifications.push({
        signal_category: 'cognitive_style',
        signal_label: 'Deep Curiosity',
        frequency_count: deepQuestions.length,
        voluntary_count: voluntaryDeep.length,
        cross_signal_count: byType['topic_revisit']?.length > 2 ? 2 : 1,
        confidence_score: this.computeConfidence(deepQuestions.length, voluntaryDeep.length, 60, 0),
        weight: 1.2,
        evidence: deepQuestions.slice(0, 10).map(s => s.id),
      });
    }

    // ── PERSISTENCE QUALIFICATION ──
    const persistenceSignals = byType['persistence'] || [];
    const highFriction = persistenceSignals.filter(s => s.raw_value?.friction === 'high');

    if (highFriction.length >= 2) {
      qualifications.push({
        signal_category: 'cognitive_style',
        signal_label: 'Persistence Under Difficulty',
        frequency_count: highFriction.length,
        voluntary_count: highFriction.length, // persistence is always voluntary
        persistence_score: Math.min(100, highFriction.length * 25),
        confidence_score: this.computeConfidence(highFriction.length, highFriction.length, 70, highFriction.length * 25),
        weight: 1.5, // high weight — strong identity signal
        evidence: highFriction.slice(0, 10).map(s => s.id),
      });
    }

    // ── SYSTEMS THINKING QUALIFICATION ──
    const connectionSignals = byType['connection_made'] || [];
    if (connectionSignals.length >= 2) {
      qualifications.push({
        signal_category: 'cognitive_style',
        signal_label: 'Systems Thinker',
        frequency_count: connectionSignals.length,
        voluntary_count: connectionSignals.length,
        cross_signal_count: deepQuestions.length > 3 ? 2 : 1,
        confidence_score: this.computeConfidence(connectionSignals.length, connectionSignals.length, 65, 0),
        weight: 1.3,
        evidence: connectionSignals.slice(0, 10).map(s => s.id),
      });
    }

    // ── TIME PATTERN QUALIFICATION ──
    const peakHourSignals = byType['peak_hour'] || [];
    const morningStudy = peakHourSignals.filter(s => s.raw_value?.is_morning);
    const lateNight = peakHourSignals.filter(s => s.raw_value?.hour >= 22);

    if (morningStudy.length >= 5) {
      qualifications.push({
        signal_category: 'performance_pattern',
        signal_label: 'Morning Peak Performer',
        frequency_count: morningStudy.length,
        voluntary_count: morningStudy.filter(s => s.is_voluntary).length,
        confidence_score: Math.min(80, morningStudy.length * 8),
        weight: 0.8,
        evidence: morningStudy.slice(0, 5).map(s => s.id),
      });
    }

    return qualifications;
  },

  // Compute convergence score — how many detectors agree
  computeConvergence(format, byType) {
    let score = 30; // base
    const formatMap = { visual: 'visual', story: 'text', interactive: 'interactive' };
    
    // If clarity responses also confirm this format works
    const claritySignals = (byType['clarity_response'] || []).filter(s => s.raw_value?.format === format && s.raw_value?.response === 'yes');
    if (claritySignals.length > 2) score += 30;
    
    // If time spent is high on sessions using this format
    const timeSignals = (byType['time_spent'] || []).filter(s => s.is_voluntary);
    if (timeSignals.length > 3) score += 20;

    return Math.min(100, score);
  },

  // Compute final confidence score
  computeConfidence(frequency, voluntary, convergence, persistence) {
    const freqScore = Math.min(30, frequency * 5);
    const voluntaryScore = Math.min(30, voluntary * 8);
    const convergenceScore = convergence * 0.25;
    const persistenceScore = Math.min(20, persistence * 0.2);
    return Math.min(100, Math.round(freqScore + voluntaryScore + convergenceScore + persistenceScore));
  },

  formatToLabel(format) {
    const labels = { visual: 'Visual Learner', video: 'Video Learner', interactive: 'Hands-On Learner', story: 'Narrative Learner', realworld: 'Application Learner', text: 'Analytical Reader' };
    return labels[format] || format;
  },

  // Update fingerprint dimensions from qualified signals
  async updateFingerprint(qualifications) {
    if (!window.supabaseClient || !window.currentUser) return;

    const updates = { last_updated: new Date().toISOString() };

    qualifications.forEach(q => {
      if (q.confidence_score < this.config.noiseThreshold) return;
      const boost = Math.round(q.weight * (q.confidence_score / 100) * 10);

      if (q.signal_label === 'Visual Learner') updates.visual_score = Math.min(100, 50 + boost * 2);
      if (q.signal_label === 'Narrative Learner') updates.story_score = Math.min(100, 50 + boost * 2);
      if (q.signal_label === 'Hands-On Learner') updates.interactive_score = Math.min(100, 50 + boost * 2);
      if (q.signal_label === 'Deep Curiosity') updates.curiosity_depth = Math.min(100, 50 + boost * 2);
      if (q.signal_label === 'Systems Thinker') updates.systems_thinking = Math.min(100, 50 + boost * 2);
      if (q.signal_label === 'Persistence Under Difficulty') updates.persistence_score = Math.min(100, 50 + boost * 2);
    });

    // Determine confidence level
    const avgConfidence = qualifications.reduce((a, q) => a + q.confidence_score, 0) / Math.max(qualifications.length, 1);
    if (avgConfidence > 80) updates.confidence_level = 'confirmed';
    else if (avgConfidence > 60) updates.confidence_level = 'established';
    else if (avgConfidence > 30) updates.confidence_level = 'emerging';
    else updates.confidence_level = 'building';

    await supabaseClient.from('fingerprint_v2').upsert({
      user_id: currentUser.id,
      ...updates
    }, { onConflict: 'user_id' });
  },

  // Check if insight should be generated
  async checkInsightTriggers(qualifications) {
    const highConfidence = qualifications.filter(q => q.confidence_score >= 80);
    if (highConfidence.length === 0) return;

    // Check if we already sent an insight recently
    const { data: recentInsights } = await supabaseClient
      .from('insights')
      .select('created_at')
      .eq('user_id', currentUser.id)
      .order('created_at', { ascending: false })
      .limit(1);

    const daysSinceLastInsight = recentInsights?.[0]
      ? (Date.now() - new Date(recentInsights[0].created_at).getTime()) / (1000 * 60 * 60 * 24)
      : 999;

    // Only generate insight if 30+ days since last one
    if (daysSinceLastInsight < 30) return;

    const topSignal = highConfidence.sort((a, b) => b.confidence_score - a.confidence_score)[0];
    const insightText = this.generateInsightText(topSignal);

    await supabaseClient.from('insights').insert({
      user_id: currentUser.id,
      insight_type: 'monthly',
      title: `We noticed something about how you think`,
      body: insightText,
      confidence_score: topSignal.confidence_score,
      period: `month_${this.getAcademicWeek() / 4}`,
    });
  },

  generateInsightText(signal) {
    const texts = {
      'Visual Learner': `You consistently understand concepts better when they're shown visually — diagrams, flow charts, spatial relationships. This isn't just a preference. It's how your mind organises information. Visual thinkers often excel at architecture, design, and systems work. Does this feel true to you?`,
      'Deep Curiosity': `You ask questions that go beyond the curriculum — not "what is this" but "why does this work this way" and "what would happen if." That's not studying. That's genuine intellectual curiosity. It's rare. Does this feel like you?`,
      'Systems Thinker': `You keep connecting concepts from different subjects — seeing how they relate, where they conflict, what the bigger pattern is. You're not memorising. You're building a mental model. That's a systems thinker's instinct. Does this resonate?`,
      'Persistence Under Difficulty': `When something doesn't click, you don't skip it. You try a different angle. You come back the next day. You find another way in. That kind of persistence under difficulty — with no external reward — is one of the strongest identity signals we see. Does this feel like who you are?`,
      'Hands-On Learner': `You engage most deeply when you can try something yourself — not just watch or read about it. That's not impatience. It's how your brain tests and validates ideas. Hands-on learners often become builders. Does this feel true?`,
    };
    return texts[signal.signal_label] || `We've noticed a consistent pattern in how you engage with your curriculum. This might tell you something important about how you think. Does this feel true to you?`;
  },

  // ═══════════════════════════════
  // DATABASE OPERATIONS
  // ═══════════════════════════════

  async flushSignalBuffer() {
    if (!window.supabaseClient || !window.currentUser || this.signalBuffer.length === 0) return;
    
    try {
      const signals = this.signalBuffer.map(s => ({ ...s, user_id: currentUser.id }));
      await supabaseClient.from('signal_detections').insert(signals);
      this.signalBuffer = [];
    } catch(e) {
      console.log('Signal flush error:', e);
    }
  },

  async saveObservationSession(duration, engagementScore) {
    if (!window.supabaseClient || !window.currentUser) return;
    const context = this.buildContext();
    
    try {
      await supabaseClient.from('observation_sessions').insert({
        user_id: currentUser.id,
        topic: this.currentSession.topicId,
        subject: this.currentSession.subject,
        semester: this.currentSession.semester,
        duration_seconds: duration,
        formats_tried: [...new Set(this.currentSession.formatsSequence.map(f => f.format))],
        format_sequence: this.currentSession.formatsSequence,
        clarity_attempts: this.currentSession.clarityAttempts,
        ai_questions: this.currentSession.aiQuestions.length,
        ai_question_depth: this.currentSession.aiQuestions[0]?.depth || 'surface',
        time_of_day: context.time_of_day,
        day_of_week: context.day_of_week,
        days_to_deadline: context.daysToDeadline,
        was_voluntary: context.daysToDeadline > 5,
        engagement_score: engagementScore,
        depth_score: Math.round(this.qualificationBoosts.curiosity_depth || 0),
      });
    } catch(e) {
      console.log('Session save error:', e);
    }
  },

  // ═══════════════════════════════
  // CULTURAL SIGNAL DETECTION
  // ═══════════════════════════════

  // Called when student mentions cultural interests in AI tutor
  async detectCulturalSignal(text, source) {
    if (!window.supabaseClient || !window.currentUser) return;

    const culturalKeywords = {
      music: ['music', 'song', 'guitar', 'piano', 'singing', 'compose', 'lyrics', 'album', 'beat', 'produce'],
      film: ['film', 'movie', 'cinema', 'director', 'camera', 'shoot', 'edit', 'vlog', 'youtube', 'video'],
      writing: ['write', 'writing', 'story', 'blog', 'poem', 'essay', 'novel', 'fiction', 'journal'],
      gaming: ['game', 'gaming', 'play', 'esports', 'design', 'level', 'mechanics'],
      sport: ['sport', 'cricket', 'football', 'basketball', 'run', 'train', 'fitness', 'gym', 'match'],
      cooking: ['cook', 'food', 'recipe', 'cuisine', 'bake', 'kitchen', 'ingredients'],
      art: ['draw', 'sketch', 'paint', 'design', 'illustration', 'digital art', 'graphic'],
      photography: ['photo', 'photograph', 'camera', 'shoot', 'lens', 'portrait', 'landscape'],
    };

    // Determine tier from keywords
    const creationKeywords = ['make', 'create', 'produce', 'build', 'compose', 'write', 'record', 'edit', 'design', 'i made', 'i built', 'i wrote'];
    const persistenceKeywords = ['practice', 'learning', 'been doing', 'for years', 'every day', 'consistently', 'hobby'];
    const engagementKeywords = ['love', 'obsessed', 'fascinated', 'always watch', 'follow closely', 'deep into'];

    const textLower = text.toLowerCase();
    let tier = 1; // consumption by default
    if (persistenceKeywords.some(k => textLower.includes(k))) tier = 4;
    else if (creationKeywords.some(k => textLower.includes(k))) tier = 3;
    else if (engagementKeywords.some(k => textLower.includes(k))) tier = 2;

    for (const [interest, keywords] of Object.entries(culturalKeywords)) {
      if (keywords.some(k => textLower.includes(k))) {
        await supabaseClient.from('cultural_signals').insert({
          user_id: currentUser.id,
          source,
          interest_area: interest,
          signal_type: ['consumption', 'engagement', 'creation', 'persistence'][tier - 1],
          tier,
          detail: text.substring(0, 300),
          weight: tier * 0.5,
        });
      }
    }
  },

  // ═══════════════════════════════
  // EXTERNAL CONNECTIONS (optional)
  // ═══════════════════════════════

  async getConnectedPlatforms() {
    if (!window.supabaseClient || !window.currentUser) return [];
    const { data } = await supabaseClient.from('external_connections').select('*').eq('user_id', currentUser.id).eq('connected', true);
    return data || [];
  },

  async disconnectPlatform(platform) {
    if (!window.supabaseClient || !window.currentUser) return;
    await supabaseClient.from('external_connections').upsert({
      user_id: currentUser.id,
      platform,
      connected: false,
      disconnected_at: new Date().toISOString(),
    }, { onConflict: 'user_id,platform' });
  },

  // ═══════════════════════════════
  // INSIGHT RETRIEVAL
  // ═══════════════════════════════

  async getLatestInsights(limit = 5) {
    if (!window.supabaseClient || !window.currentUser) return [];
    const { data } = await supabaseClient.from('insights').select('*').eq('user_id', currentUser.id).order('created_at', { ascending: false }).limit(limit);
    return data || [];
  },

  async respondToInsight(insightId, response, detail) {
    if (!window.supabaseClient || !window.currentUser) return;
    
    await supabaseClient.from('suggestion_responses').insert({
      user_id: currentUser.id,
      insight_id: insightId,
      response,
      response_detail: detail,
      weight_adjustment: response === 'yes_true' ? 0.2 : response === 'not_me' ? -0.3 : 0.1,
    });

    await supabaseClient.from('insights').update({ student_response: response, correction_text: detail, read: true }).eq('id', insightId);
  },

  // ═══════════════════════════════
  // FINGERPRINT DISPLAY DATA
  // ═══════════════════════════════

  async getFingerprint() {
    if (!window.supabaseClient || !window.currentUser) return null;
    const { data } = await supabaseClient.from('fingerprint_v2').select('*').eq('user_id', currentUser.id).single();
    return data;
  },

  async getQualifiedSignals(minConfidence = 60) {
    if (!window.supabaseClient || !window.currentUser) return [];
    const { data } = await supabaseClient.from('qualified_signals').select('*').eq('user_id', currentUser.id).gte('confidence_score', minConfidence).order('confidence_score', { ascending: false });
    return data || [];
  },

};

// Make globally available
window.BE = BehavioralEngine;
console.log('🧬 LearnSelf Behavioral Engine v1.0 loaded');
