import express from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI, Modality } from '@google/genai';

function pcmToWav(pcmBuffer: Buffer, sampleRate = 24000, numChannels = 1, bitsPerSample = 16): Buffer {
  const byteRate = (sampleRate * numChannels * bitsPerSample) / 8;
  const blockAlign = (numChannels * bitsPerSample) / 8;
  const dataSize = pcmBuffer.length;
  const chunkSize = 36 + dataSize;

  const header = Buffer.alloc(44);

  // RIFF
  header.write('RIFF', 0);
  header.writeUInt32LE(chunkSize, 4);
  header.write('WAVE', 8);

  // fmt
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20); // PCM
  header.writeUInt16LE(numChannels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(bitsPerSample, 34);

  // data
  header.write('data', 36);
  header.writeUInt32LE(dataSize, 40);

  return Buffer.concat([header, pcmBuffer]);
}

function getGenAIClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY environment variable is missing.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json({ limit: '20mb' }));

  // API Health Check
  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', time: new Date().toISOString() });
  });

  // AI Manuscript Parsing Endpoint
  app.post('/api/parse-manuscript', async (req, res) => {
    try {
      const { manuscriptText, bookTitle, genre } = req.body;
      if (!manuscriptText || typeof manuscriptText !== 'string') {
        return res.status(400).json({ error: 'Manuscript text is required.' });
      }

      const systemInstruction = `You are an expert novel editor, script parser, and character studio manager.
Your goal is to parse raw book/chapter text into a structured JSON payload for an interactive reading and multi-speaker TTS engine.

STRICT JSON SCHEMA REQUIREMENTS:
Respond ONLY with a raw valid JSON object (no markdown code blocks, no extra commentary) matching this schema exactly:

{
  "book_metadata": {
    "title": string,
    "genre": string,
    "cover_image_url": string,
    "view_mode_preference": "3d_page_curl",
    "chapters": [
      {
        "chapter_id": "ch_01",
        "chapter_number": 1,
        "title": string
      }
    ]
  },
  "narrator_card": {
    "character_id": "char_narrator_master",
    "identity": {
      "name": "Master Narrator",
      "role": "Primary Storyteller",
      "avatar_url": "https://images.unsplash.com/photo-1544717305-2782549b5136?w=150&auto=format&fit=crop&q=80"
    },
    "audio_config": {
      "base_va_id": "Charon" | "Fenrir" | "Kore", // Pick from 'Charon', 'Fenrir', 'Kore', 'Puck', 'Zephyr'
      "voice_style_prompt": string
    },
    "narrative_notes": string
  },
  "character_cards": [
    {
      "character_id": string (e.g. "char_01", "char_02"),
      "identity": {
        "name": string,
        "role": string,
        "avatar_url": string,
        "highlight_color": string (vibrant hex e.g. "#FF5733", "#3B82F6", "#EC4899", "#10B981", "#8B5CF6", "#F59E0B")
      },
      "audio_config": {
        "base_va_id": string, // Pick from 'Kore', 'Puck', 'Charon', 'Fenrir', 'Zephyr'
        "voice_style_prompt": string // Performance instructions ONLY (e.g. "Energetic, slightly high pitch, fast pace")
      },
      "world_building_notes": string // Backstory/lore notes strictly excluded from audio pipeline
    }
  ],
  "script_segments": [
    {
      "segment_id": number (1, 2, 3...),
      "chapter_id": "ch_01",
      "type": "narration" | "dialogue",
      "character_id": string (must match "char_narrator_master" for narration, or a character_id from character_cards for dialogue),
      "text": string
    }
  ]
}

INSTRUCTIONS:
1. Parse the manuscript text line by line or thought by thought into sequential script segments.
2. Differentiate "narration" from "dialogue".
3. Automatically identify every speaking character in dialogue, create a character card for them with a distinct highlight_color, assigned base_va_id from (Kore, Puck, Charon, Fenrir, Zephyr), a voice_style_prompt, and world_building_notes.
4. All non-dialogue narration MUST be assigned to "char_narrator_master".
5. When a paragraph contains dialogue mixed with narrative tags (e.g., '"Quote," she said. "Second quote."'), track spoken quotes as dialogue for the character so VA highlights strictly enfold spoken lines.
6. Ensure valid JSON only.`;

      const prompt = `Title: ${bookTitle || 'The Portal in the Barn'}
Genre: ${genre || 'Sci-Fi Fantasy'}
Manuscript Text:
${manuscriptText.slice(0, 8000)}`;

      const ai = getGenAIClient();
      const response = await ai.models.generateContent({
        model: 'gemini-3.6-flash',
        contents: prompt,
        config: {
          systemInstruction,
          temperature: 0.2,
          responseMimeType: 'application/json',
        },
      });

      const rawContent = response.text?.trim() || '{}';
      let jsonResult;
      try {
        jsonResult = JSON.parse(rawContent);
      } catch (parseErr) {
        // Fallback cleanup if response has markdown fences
        const clean = rawContent.replace(/```json/g, '').replace(/```/g, '').trim();
        jsonResult = JSON.parse(clean);
      }

      res.json(jsonResult);
    } catch (err: any) {
      console.error('Manuscript parsing error:', err);
      res.status(500).json({ error: err.message || 'Failed to parse manuscript.' });
    }
  });

  // Grammarly-Style AI Manuscript & Voice Performance Analyzer
  app.post('/api/analyze-grammarly', async (req, res) => {
    try {
      const { manuscriptText, scriptSegments, characterCards } = req.body;
      if (!manuscriptText && (!scriptSegments || scriptSegments.length === 0)) {
        return res.status(400).json({ error: 'Manuscript text or script segments are required.' });
      }

      const systemInstruction = `You are a world-class editor and AI voice director, providing Grammarly-style writing, pacing, and voice performance suggestions for Wattpad novels and audiobooks.

STRICT JSON OUTPUT FORMAT:
Respond strictly in JSON matching:
{
  "overallScore": 92,
  "readabilityGrade": "Grade 8 - Highly Engaging",
  "suggestions": [
    {
      "id": "sug_1",
      "type": "voice_prompt" | "speaker_tag" | "pacing" | "clarity" | "grammar",
      "severity": "high" | "medium" | "suggestion",
      "title": string,
      "description": string,
      "segment_id": number (optional),
      "original_text": string,
      "replacement_text": string (optional),
      "suggested_character_id": string (optional),
      "suggested_voice_prompt": string (optional)
    }
  ]
}

TYPES OF SUGGESTIONS TO INCLUDE:
1. voice_prompt: Detect high emotional tension, fear, excitement, or whispers in dialogue, and suggest an active voice performance prompt (e.g., "Whispered, trembling with anxiety").
2. speaker_tag: Check if dialogue quotes match any character in the character cards list or need a speaker assigned.
3. pacing: Identify run-on sentences that sound unnatural when spoken by TTS and suggest concise rewrites.
4. clarity & grammar: Fix dialogue quote formatting, comma splices, or awkward phrasing.

Provide 4 to 6 actionable, helpful suggestions.`;

      const prompt = `Characters Available: ${JSON.stringify(characterCards || [])}
Script Segments: ${JSON.stringify(scriptSegments || [])}
Raw Text: ${manuscriptText || ''}`;

      const ai = getGenAIClient();
      const response = await ai.models.generateContent({
        model: 'gemini-3.6-flash',
        contents: prompt,
        config: {
          systemInstruction,
          temperature: 0.2,
          responseMimeType: 'application/json',
        },
      });

      const rawContent = response.text?.trim() || '{}';
      let jsonResult;
      try {
        jsonResult = JSON.parse(rawContent);
      } catch (parseErr) {
        const clean = rawContent.replace(/```json/g, '').replace(/```/g, '').trim();
        jsonResult = JSON.parse(clean);
      }

      res.json(jsonResult);
    } catch (err: any) {
      console.error('Grammarly analysis error:', err);
      res.status(500).json({ error: err.message || 'Failed to analyze manuscript.' });
    }
  });

  // AI Voice Director - Auto-Generate Voices & Performance Tones
  app.post('/api/auto-generate-voices', async (req, res) => {
    try {
      const { manuscriptText, bookTitle, genre, characterCards, narratorCard } = req.body;

      const systemInstruction = `You are a world-class Voice Director and Audio Production Casting Specialist for audiobooks and full-cast web series.
Your task is to analyze the book title, genre, manuscript text, and existing character context to AUTO-GENERATE optimal voice casting, performance tones, and narrator settings.

AUDIO ENGINE VOICE MAPPING REFERENCE:
- 'Charon': Deep, resonant male voice (Elderly men, authoritative leaders, ancient narrators, deep villains)
- 'Fenrir': Intense, gravelly male voice (Grit, villain, warrior, dark anti-hero)
- 'Kore': Warm, rich female voice (Matriarchs, elderly women, dramatic female narrators, haughty queens)
- 'Puck': Expressive, dynamic neutral/youthful voice (Young protagonists, mischievous characters, energetic speakers)
- 'Zephyr': Smooth, gentle, crisp voice (Refined narrators, soft-spoken advisors, intellectual heroes)

REQUIREMENTS:
1. NARRATOR RECOMMENDATION:
   - Determine ideal narrator gender (Male / Female / Neutral), accent (e.g. "British Atmospheric", "American Noir", "Gothic Dark Fantasy", "Warm Classical"), base voice ID, performance style prompt, and narrative notes.
2. CHARACTER VOICE & TONE RECOMMENDATION:
   - Identify or refine speaking characters. If an elderly woman or villain is present, explicitly detect her age and situation tone (e.g., "Elderly woman - evil & haughty").
   - Assign appropriate base_va_id from (Charon, Fenrir, Kore, Puck, Zephyr).
   - Craft a specific active performance prompt (e.g., "Raspy, haughty, evil elderly woman, slow sinister cadence").
   - Provide 3 to 4 situation-based suggested tones (e.g., ["Evil & Haughty", "Sinister Whispers", "Furious Outburst", "Cold Arrogance"]).

STRICT JSON OUTPUT FORMAT (No markdown fences, respond ONLY in raw valid JSON):
{
  "narrator": {
    "name": "Master Narrator",
    "gender": "Female" | "Male" | "Neutral",
    "accent": string,
    "base_va_id": "Kore" | "Charon" | "Fenrir" | "Puck" | "Zephyr",
    "voice_style_prompt": string,
    "narrative_notes": string
  },
  "characters": [
    {
      "character_id": string,
      "name": string,
      "role": string,
      "avatar_url": string,
      "highlight_color": string,
      "detectedAgeTone": string,
      "base_va_id": "Kore" | "Charon" | "Fenrir" | "Puck" | "Zephyr",
      "voice_style_prompt": string,
      "world_building_notes": string,
      "suggestedTones": string[]
    }
  ]
}`;

      const prompt = `Book Title: ${bookTitle || 'Untitled Story'}
Genre: ${genre || 'Fiction'}
Existing Narrator: ${JSON.stringify(narratorCard || {})}
Existing Characters: ${JSON.stringify(characterCards || [])}
Manuscript Excerpt:
${(manuscriptText || '').slice(0, 7000)}`;

      const ai = getGenAIClient();
      const response = await ai.models.generateContent({
        model: 'gemini-3.6-flash',
        contents: prompt,
        config: {
          systemInstruction,
          temperature: 0.3,
          responseMimeType: 'application/json',
        },
      });

      const rawContent = response.text?.trim() || '{}';
      let jsonResult;
      try {
        jsonResult = JSON.parse(rawContent);
      } catch (parseErr) {
        const clean = rawContent.replace(/```json/g, '').replace(/```/g, '').trim();
        jsonResult = JSON.parse(clean);
      }

      res.json(jsonResult);
    } catch (err: any) {
      console.error('Auto-generate voices error:', err);
      res.status(500).json({ error: err.message || 'Failed to auto-generate voice cast.' });
    }
  });

  // Single Segment Speech Synthesis with Voice Style Instructions
  app.post('/api/speech/segment', async (req, res) => {
    try {
      const { text, voice, voiceStylePrompt } = req.body;
      if (!text || typeof text !== 'string') {
        return res.status(400).json({ error: 'Text content is required.' });
      }

      // 1. Normalize Voice Name to valid Gemini prebuilt voices
      const validVoices: Record<string, string> = {
        kore: 'Kore',
        puck: 'Puck',
        charon: 'Charon',
        fenrir: 'Fenrir',
        zephyr: 'Aoede',
        aoede: 'Aoede',
      };
      const voiceKey = (voice || 'Kore').toString().trim().toLowerCase();
      const voiceName = validVoices[voiceKey] || 'Kore';

      // 2. Clean Text
      let cleanText = text.replace(/\[Audio Sound Effect Simulation:\s*/gi, '').replace(/\]/g, '').trim();
      if (!cleanText) cleanText = 'This is a voice sample test.';

      // In-Memory TTS Audio Cache to save rate limit quota for repeated requests
      const cacheKey = `${voiceName}::${cleanText}::${voiceStylePrompt || ''}`;
      if ((global as any).__ttsCache && (global as any).__ttsCache.has(cacheKey)) {
        console.log('Serving Gemini TTS response from cache:', cacheKey);
        return res.json((global as any).__ttsCache.get(cacheKey));
      }

      const ai = getGenAIClient();
      let rawData: string | undefined;
      let mimeType = 'audio/pcm;rate=24000';

      const modelName = 'gemini-3.1-flash-tts-preview';

      // Build prompt with style instruction if present
      let promptText = cleanText;
      if (voiceStylePrompt && voiceStylePrompt.trim()) {
        const cleanStyle = voiceStylePrompt.trim().replace(/:$/, '');
        promptText = `Say in a ${cleanStyle} voice: "${cleanText}"`;
      }

      const makeTTSCall = async () => {
        return await ai.models.generateContent({
          model: modelName,
          contents: promptText,
          config: {
            responseModalities: [Modality.AUDIO],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: { voiceName },
              },
            },
          },
        });
      };

      try {
        let response;
        try {
          response = await makeTTSCall();
        } catch (firstErr: any) {
          const errStr = String(firstErr?.message || JSON.stringify(firstErr) || '');
          if (errStr.includes('429') || errStr.includes('Quota') || errStr.includes('RESOURCE_EXHAUSTED')) {
            const match = errStr.match(/retry in ([0-9.]+)s/i) || errStr.match(/retryDelay["\s:]+([0-9.]+)s/i);
            const retrySecs = match ? parseFloat(match[1]) : 3;
            if (retrySecs <= 6) {
              const waitMs = Math.ceil(retrySecs * 1000) + 600;
              console.warn(`Gemini TTS rate limited. Waiting ${waitMs}ms before automatic retry...`);
              await new Promise((r) => setTimeout(r, waitMs));
              response = await makeTTSCall();
            } else {
              throw firstErr;
            }
          } else {
            throw firstErr;
          }
        }

        const candidate = response.candidates?.[0];
        const audioPart = candidate?.content?.parts?.find((p: any) => p.inlineData?.data);
        if (audioPart?.inlineData?.data) {
          rawData = audioPart.inlineData.data;
          mimeType = audioPart.inlineData.mimeType || 'audio/pcm;rate=24000';
        }
      } catch (err: any) {
        console.error('Gemini TTS API error:', err);
        const errStr = String(err?.message || JSON.stringify(err) || '');
        if (errStr.includes('429') || errStr.includes('Quota') || errStr.includes('RESOURCE_EXHAUSTED')) {
          const match = errStr.match(/retry in ([0-9.]+)s/i) || errStr.match(/retryDelay["\s:]+([0-9.]+)s/i);
          const waitSec = match ? Math.ceil(parseFloat(match[1])) : 10;
          return res.status(429).json({
            error: `Gemini Voice rate limit reached (Free tier limit: 10 requests/min). Please wait ${waitSec}s and try again.`,
          });
        }
        return res.status(500).json({
          error: `Gemini Voice generation error: ${err?.message || 'Service temporary error.'}`,
        });
      }

      if (!rawData) {
        return res.status(500).json({ error: 'Gemini Voice model returned empty audio.' });
      }

      let finalBase64Audio = rawData;
      let finalMimeType = 'audio/wav';

      if (mimeType.includes('pcm') || mimeType.includes('raw') || (!mimeType.includes('wav') && !mimeType.includes('mp3') && !mimeType.includes('mpeg'))) {
        const pcmBuffer = Buffer.from(rawData, 'base64');
        const wavBuffer = pcmToWav(pcmBuffer, 24000, 1, 16);
        finalBase64Audio = wavBuffer.toString('base64');
      } else {
        finalMimeType = mimeType;
      }

      const responsePayload = {
        audioDataUri: `data:${finalMimeType};base64,${finalBase64Audio}`,
        mimeType: finalMimeType,
        voiceUsed: voiceName,
        cleanText,
      };

      // Store in memory cache
      if (!(global as any).__ttsCache) {
        (global as any).__ttsCache = new Map();
      }
      (global as any).__ttsCache.set(cacheKey, responsePayload);

      res.json(responsePayload);
    } catch (err: any) {
      console.error('Segment TTS error:', err);
      res.status(500).json({ error: err.message || 'Speech generation failed.' });
    }
  });

  // Built-in Gemini Co-Writer (Rephrase, Show Don't Tell, Check Continuity, Notes Brainstorm)
  app.post('/api/cowriter', async (req, res) => {
    try {
      const {
        mode,
        selectedText,
        contextText,
        characterCards,
        storyNotes,
        plotCards,
        publishingStyle,
        existingTags,
        genre,
        fandom,
        blurb,
      } = req.body;

      const validModes = ['rephrase', 'show_dont_tell', 'check_continuity', 'notes_brainstorm', 'suggest_tags'];
      if (!validModes.includes(mode)) {
        return res.status(400).json({ error: 'Invalid co-writer mode.' });
      }

      const safeSelectedText = typeof selectedText === 'string' ? selectedText : '';
      const safeContextText = typeof contextText === 'string' ? contextText : '';
      const safeBlurb = typeof blurb === 'string' ? blurb : '';

      if (mode === 'suggest_tags') {
        if (!safeSelectedText.trim() && !safeContextText.trim() && !safeBlurb.trim()) {
          return res.status(400).json({
            error: 'Add a blurb or write a bit of manuscript text before requesting tag suggestions.',
          });
        }
      } else if (!safeSelectedText.trim()) {
        return res.status(400).json({ error: 'Selected text is required.' });
      }

      const modeInstructions: Record<string, string> = {
        rephrase:
          'Rephrase the selected passage to elevate clarity, cadence, and literary voice while preserving the author’s meaning, tense, and POV. Return the revised prose in "suggestion" and a concise 1-sentence explanation in "notes".',
        show_dont_tell:
          'Rewrite the selected passage using "Show, Don’t Tell": replace abstract emotions or summary statements with vivid sensory details, physical reactions, and subtext. Preserve the author’s POV and tense. Return the rewritten prose in "suggestion" and a brief 1-sentence note in "notes".',
        check_continuity:
          'Carefully inspect the selected passage against the provided Character Notes, Story Notes, and Plot Cards for any continuity contradictions, out-of-character voice, timeline/lore errors, or missed plot threads. List specific findings in "issues" (empty array if consistent). In "notes", summarize the continuity verdict concisely. In "suggestion", provide a gently revised version fixing any issues found, or return the original text unchanged if everything is consistent.',
        notes_brainstorm:
          'Expand, sharpen, and suggest 2-3 compelling story directions or scene beats based on the author’s notes and manuscript context. Keep it concise, grounded, and directly actionable.',
        suggest_tags:
          `Suggest 8 to 12 concise, discovery-friendly story tags tailored for ${
            publishingStyle === 'ao3'
              ? 'Archive of Our Own (AO3) freeform tags'
              : publishingStyle === 'wattpad'
              ? 'Wattpad tags'
              : 'both AO3 and Wattpad readers'
          }. Include a helpful mix of tropes, mood/tone, pacing, POV, and thematic hooks grounded in the blurb and manuscript text. Avoid duplicating any existing tags. Put the tags in "suggestedTags" (plain strings, no leading "#"), a 1-sentence rationale in "notes", and a comma-separated preview in "suggestion".`,
      };

      const systemInstruction = `You are a quiet, thoughtful literary editor and novelist's co-writer. Respect the author's voice and never sound robotic. Always respond with valid JSON matching the provided schema.`;

      const charactersSummary = Array.isArray(characterCards)
        ? characterCards
            .map(
              (c: any) =>
                `- ${c?.identity?.name || 'Character'} (${c?.identity?.role || 'Role'}): ${c?.world_building_notes || ''} | Voice: ${c?.audio_config?.voice_style_prompt || ''}`
            )
            .join('\n')
        : 'None provided.';

      const plotSummary = Array.isArray(plotCards)
        ? plotCards
            .map((p: any) => `- ${p?.title || 'Beat'}: ${p?.summary || ''}`)
            .join('\n')
        : 'None provided.';

      const metadataBlock =
        mode === 'suggest_tags'
          ? `\nPublishing Style: ${publishingStyle || 'both'}
Genre: ${genre || 'Not specified'}
Fandom: ${fandom || 'Original / Not specified'}
Existing Tags (do not repeat): ${Array.isArray(existingTags) && existingTags.length > 0 ? existingTags.join(', ') : 'None'}
Blurb / Synopsis:
"""
${safeBlurb.slice(0, 1500)}
"""`
          : '';

      const prompt = `Task: ${modeInstructions[mode]}${metadataBlock}

Selected Text:
"""
${safeSelectedText.slice(0, 3500)}
"""

Surrounding Scene Context:
"""
${safeContextText.slice(0, 2500)}
"""

Character Notes:
${charactersSummary.slice(0, 2500)}

Story Notes:
${(storyNotes || 'None provided.').slice(0, 1500)}

Plot Cards:
${plotSummary.slice(0, 1500)}`;

      const ai = getGenAIClient();
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: prompt,
        system_instruction: systemInstruction,
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              suggestion: {
                type: 'string',
                description: 'Suggested replacement text, expanded notes, or tag preview.',
              },
              notes: {
                type: 'string',
                description: 'Brief editorial rationale or continuity verdict.',
              },
              issues: {
                type: 'array',
                items: { type: 'string' },
                description: 'Specific continuity issues found, if any.',
              },
              suggestedTags: {
                type: 'array',
                items: { type: 'string' },
                description: 'Recommended AO3/Wattpad story tags (only for suggest_tags mode).',
              },
            },
            required: ['suggestion', 'notes'],
          },
        },
      });

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        return res.status(502).json({ error: 'Gemini Co-Writer returned an empty response.' });
      }

      let parsed;
      try {
        parsed = JSON.parse(rawText);
      } catch {
        const clean = rawText.replace(/```json/g, '').replace(/```/g, '').trim();
        parsed = JSON.parse(clean);
      }

      const rawTags: string[] = Array.isArray(parsed.suggestedTags) ? parsed.suggestedTags : [];
      const existingLower = new Set(
        (Array.isArray(existingTags) ? existingTags : []).map((t: unknown) =>
          String(t || '').trim().toLowerCase()
        )
      );
      const cleanedTags = Array.from(
        new Set(
          rawTags
            .map((t) => String(t || '').replace(/^#+/, '').trim())
            .filter((t) => t.length > 0 && !existingLower.has(t.toLowerCase()))
        )
      ).slice(0, 14);

      res.json({
        suggestion: parsed.suggestion || safeSelectedText,
        notes: parsed.notes || '',
        issues: Array.isArray(parsed.issues) ? parsed.issues : [],
        suggestedTags: cleanedTags,
      });
    } catch (err: any) {
      console.error('Co-Writer API error:', err);
      const errStr = String(err?.message || '');
      if (errStr.includes('429') || errStr.includes('RESOURCE_EXHAUSTED')) {
        return res.status(429).json({ error: 'Rate limit reached. Please wait a moment and try again.' });
      }
      res.status(500).json({ error: err?.message || 'Failed to generate co-writer suggestion.' });
    }
  });

  // Serve static assets or Vite dev server
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
