import { BookStudioData, VoiceOption } from '../types';

export const PREBUILT_VOICES: VoiceOption[] = [
  {
    id: 'Kore',
    name: 'Kore',
    gender: 'Female',
    description: 'Warm, engaging, and articulate with natural cadence',
    tone: 'Melodic & Expressive',
    accent: 'American (Standard)'
  },
  {
    id: 'Puck',
    name: 'Puck',
    gender: 'Male',
    description: 'Energetic, friendly, and dynamic youth-driven tone',
    tone: 'Vibrant & Upbeat',
    accent: 'American (Standard)'
  },
  {
    id: 'Charon',
    name: 'Charon',
    gender: 'Male',
    description: 'Deep, resonant, authoritative, and theatrical bass',
    tone: 'Resonant & Commandingly Calm',
    accent: 'American (Standard)'
  },
  {
    id: 'Fenrir',
    name: 'Fenrir',
    gender: 'Male',
    description: 'Rich, smooth, professional executive tone',
    tone: 'Clear & Professional',
    accent: 'American (Standard)'
  },
  {
    id: 'Zephyr',
    name: 'Zephyr',
    gender: 'Female',
    description: 'Crisp, articulate, polished, and friendly conversationalist',
    tone: 'Bright & Conversational',
    accent: 'American (Standard)'
  }
];

export const DEFAULT_BOOK_DATA: BookStudioData = {
  book_metadata: {
    title: "The Portal in the Barn",
    genre: "Sci-Fi Fantasy",
    cover_image_url: "/src/assets/images/cover_portal_barn_1798597682340.jpg",
    view_mode_preference: "3d_page_curl",
    chapters: [
      {
        chapter_id: "ch_01",
        chapter_number: 1,
        title: "The Midnight Signal"
      },
      {
        chapter_id: "ch_02",
        chapter_number: 2,
        title: "Whispers in the Frequency"
      }
    ]
  },
  narrator_card: {
    character_id: "char_narrator_master",
    identity: {
      name: "Master Narrator",
      role: "Primary Storyteller",
      avatar_url: "https://images.unsplash.com/photo-1544717305-2782549b5136?w=150&auto=format&fit=crop&q=80",
      highlight_color: "#6366F1"
    },
    audio_config: {
      base_va_id: "Charon",
      voice_style_prompt: "Cinematic, slow-paced, deep bass, suspenseful tone"
    },
    narrative_notes: "Atmospheric gothic thriller tone. Focus on tense pacing and quiet environmental detail."
  },
  character_cards: [
    {
      character_id: "char_01",
      identity: {
        name: "Maria",
        role: "Protagonist",
        avatar_url: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80",
        highlight_color: "#FF5733"
      },
      audio_config: {
        base_va_id: "Kore",
        voice_style_prompt: "Speaks fast and energetic, slightly higher pitch, cheerful tone"
      },
      world_building_notes: "Age 17. Twin sister to Jeremy. Secretly discovered the ancient blueprint in the attic."
    },
    {
      character_id: "char_02",
      identity: {
        name: "Jeremy",
        role: "Co-Protagonist",
        avatar_url: "https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?w=150&auto=format&fit=crop&q=80",
        highlight_color: "#3B82F6"
      },
      audio_config: {
        base_va_id: "Puck",
        voice_style_prompt: "Youthful, cautious, curious, slightly hesitant tone"
      },
      world_building_notes: "Age 17. Tech hobbyist and amateur ham radio operator. Reluctant to break rules."
    },
    {
      character_id: "char_03",
      identity: {
        name: "Dr. Vance",
        role: "Mysterious Scholar",
        avatar_url: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80",
        highlight_color: "#8B5CF6"
      },
      audio_config: {
        base_va_id: "Fenrir",
        voice_style_prompt: "Deep executive voice, precise, stern, authoritative"
      },
      world_building_notes: "Former astrophysics department head. Vanished 10 years ago after the Blackwood anomaly."
    }
  ],
  script_segments: [
    {
      segment_id: 1,
      chapter_id: "ch_01",
      type: "narration",
      character_id: "char_narrator_master",
      text: "The wind howled through the empty timber frames as the old grandfather clock struck midnight."
    },
    {
      segment_id: 2,
      chapter_id: "ch_01",
      type: "sound_effect",
      character_id: "char_narrator_master",
      text: "Eerie creaking wooden floorboard & wind gust",
      sfx_prompt: "A creaking wooden floorboard followed by a sharp wind howling through rafters"
    },
    {
      segment_id: 3,
      chapter_id: "ch_01",
      type: "dialogue",
      character_id: "char_01",
      text: "Did you hear that sound coming from behind the grain silo?"
    },
    {
      segment_id: 4,
      chapter_id: "ch_01",
      type: "dialogue",
      character_id: "char_02",
      text: "It is probably just the rustling wind, Maria. We really should head back before dad notices."
    },
    {
      segment_id: 5,
      chapter_id: "ch_01",
      type: "sound_effect",
      character_id: "char_narrator_master",
      text: "Resonant alien electrical pulse hum",
      sfx_prompt: "Deep energetic sci-fi pulse humming softly with rising pitch"
    },
    {
      segment_id: 6,
      chapter_id: "ch_01",
      type: "narration",
      character_id: "char_narrator_master",
      text: "Suddenly, a brilliant azure pulse flashed beneath the barn floorboards, illuminating the dark rafter beams with alien glyphs."
    },
    {
      segment_id: 7,
      chapter_id: "ch_01",
      type: "dialogue",
      character_id: "char_01",
      text: "Look at the flooring! The copper wire coil is glowing!"
    },
    {
      segment_id: 8,
      chapter_id: "ch_01",
      type: "dialogue",
      character_id: "char_03",
      text: "Step away from the threshold, both of you. You have no idea what frequency you just unlocked."
    },
    {
      segment_id: 9,
      chapter_id: "ch_01",
      type: "dialogue",
      character_id: "char_02",
      text: "Dr. Vance? How did you get inside the sealed perimeter?"
    },
    {
      segment_id: 10,
      chapter_id: "ch_01",
      type: "narration",
      character_id: "char_narrator_master",
      text: "The silver dust began to levitate in slow motion as a warm acoustic resonance filled the night air."
    }
  ]
};

export const GOTHIC_BOOK_DATA: BookStudioData = {
  book_metadata: {
    title: "Whispers of the Obsidian Throne",
    genre: "Gothic Dark Fantasy",
    cover_image_url: "/src/assets/images/cover_obsidian_throne_1798597683662.jpg",
    view_mode_preference: "3d_page_curl",
    chapters: [
      { chapter_id: "ch_01", chapter_number: 1, title: "The Shattered Crown" }
    ]
  },
  narrator_card: {
    character_id: "char_narrator_master",
    identity: {
      name: "Gothic Narrator",
      role: "Dark Storyteller",
      avatar_url: "https://images.unsplash.com/photo-1544717305-2782549b5136?w=150&auto=format&fit=crop&q=80",
      highlight_color: "#8B5CF6"
    },
    audio_config: {
      base_va_id: "Charon",
      voice_style_prompt: "Deep theatrical bass, dark ominous whisper"
    },
    narrative_notes: "Somber, theatrical tone with lingering pauses."
  },
  character_cards: [
    {
      character_id: "char_valerie",
      identity: {
        name: "Valerie Bloodworth",
        role: "Disinherited Noble",
        avatar_url: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80",
        highlight_color: "#EC4899"
      },
      audio_config: {
        base_va_id: "Zephyr",
        voice_style_prompt: "Crisp, icy composure, subtle venomous undertone"
      },
      world_building_notes: "Last surviving heiress of House Obsidian."
    },
    {
      character_id: "char_lord_malakor",
      identity: {
        name: "Lord Malakor",
        role: "Shadow Inquisitor",
        avatar_url: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80",
        highlight_color: "#10B981"
      },
      audio_config: {
        base_va_id: "Fenrir",
        voice_style_prompt: "Stern, guttural, slow deliberate cadence"
      },
      world_building_notes: "Wields the forbidden obsidian blade."
    },
    {
      character_id: "char_aunt_harriet",
      identity: {
        name: "Aunt Harriet",
        role: "Strict Matriarch",
        avatar_url: "https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=150&auto=format&fit=crop&q=80",
        highlight_color: "#F59E0B"
      },
      audio_config: {
        base_va_id: "Zephyr",
        voice_style_prompt: "Sharp, aristocratically stern, crisp and demanding cadence"
      },
      world_building_notes: "Severe matriarch who demands impeccable posture and etiquette."
    }
  ],
  script_segments: [
    {
      segment_id: 1,
      chapter_id: "ch_01",
      type: "narration",
      character_id: "char_narrator_master",
      text: "Heavy rain beat against the stained glass archways of Castle Ravencliff as shadows stretched across the throne room."
    },
    {
      segment_id: 2,
      chapter_id: "ch_01",
      type: "dialogue",
      character_id: "char_aunt_harriet",
      text: '"Spines, girls," Aunt Harriet snapped, leaning forward. The shadows in the carriage deepened the severe lines of her face. "Mr. Harroway judges a woman\'s worth by the set of her spine long before he troubles himself with her face, her wit, or anything else of consequence."'
    },
    {
      segment_id: 3,
      chapter_id: "ch_01",
      type: "dialogue",
      character_id: "char_valerie",
      text: "You dare step into my ancestral hall, Malakor?"
    },
    {
      segment_id: 4,
      chapter_id: "ch_01",
      type: "dialogue",
      character_id: "char_lord_malakor",
      text: "The hall belongs to those who possess the ring of sovereign blood, Lady Valerie."
    }
  ]
};

export const INITIAL_LIBRARY_ITEMS = [
  {
    id: "story_default_1",
    data: DEFAULT_BOOK_DATA,
    createdAt: "2026-07-20T10:00:00.000Z",
    updatedAt: "2026-07-21T18:00:00.000Z",
    stats: {
      viewsCount: 14250,
      likesCount: 2380,
      wordCount: 384,
      estimatedListenMinutes: 3
    }
  },
  {
    id: "story_gothic_2",
    data: GOTHIC_BOOK_DATA,
    createdAt: "2026-07-21T12:00:00.000Z",
    updatedAt: "2026-07-21T19:30:00.000Z",
    stats: {
      viewsCount: 8910,
      likesCount: 1490,
      wordCount: 210,
      estimatedListenMinutes: 2
    }
  }
];

