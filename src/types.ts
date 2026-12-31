export interface Chapter {
  chapter_id: string;
  chapter_number: number;
  title: string;
}

export interface SceneItem {
  scene_id: string;
  chapter_id: string;
  title: string;
  content: string;
  notes?: string;
  order: number;
}

export interface Plotline {
  plotline_id: string;
  name: string;
  color: string;
}

export interface PlotCard {
  card_id: string;
  chapter_id: string;
  scene_id?: string;
  plotline_id: string;
  title: string;
  summary: string;
  order: number;
}

export interface WritingGoals {
  totalTarget: number;
  deadline: string; // YYYY-MM-DD
  daysOff: number[]; // 0 = Sun ... 6 = Sat
  dailyTargetOverride?: number | null;
  dailyLog: Record<string, number>; // YYYY-MM-DD -> words written that day
}

export type PublishingStyle = 'ao3' | 'wattpad' | 'both';
export type ContentRating = 'Not Rated' | 'General' | 'Teen' | 'Mature' | 'Explicit';
export type StoryStatus = 'Draft' | 'WIP' | 'Complete' | 'Hiatus';
export type StoryCategory = 'Fiction' | 'Fanfic' | 'Nonfiction' | 'Poetry';

export interface BookMetadata {
  title: string;
  genre: string;
  blurb?: string;
  cover_image_url: string;
  cover_preset_id?: string;
  view_mode_preference: 'scroll' | '3d_page_curl';
  chapters: Chapter[];
  publishing_style?: PublishingStyle;
  rating?: ContentRating;
  status?: StoryStatus;
  language?: string;
  category?: StoryCategory;
  secondary_genre?: string;
  tertiary_genre?: string;
  tags?: string[];
  fandom?: string;
  pairings?: string[];
  archive_warnings?: string[];
}

export interface NarratorCard {
  character_id: string; // 'char_narrator_master'
  identity: {
    name: string;
    role: string;
    avatar_url: string;
    gender?: 'Male' | 'Female' | 'Neutral';
    accent?: string;
    highlight_color?: string;
  };
  audio_config: {
    base_va_id: string;
    voice_style_prompt: string;
  };
  narrative_notes: string;
}

export interface CharacterCard {
  character_id: string;
  identity: {
    name: string;
    role: string;
    avatar_url: string;
    highlight_color: string;
  };
  audio_config: {
    base_va_id: string;
    voice_style_prompt: string;
  };
  world_building_notes: string;
  detectedAgeTone?: string;
  suggestedTones?: string[];
}

export interface ScriptSegment {
  segment_id: number;
  chapter_id: string;
  type: 'narration' | 'dialogue' | 'sound_effect';
  character_id: string;
  text: string;
  sfx_prompt?: string;
}

export interface BookStudioData {
  book_metadata: BookMetadata;
  narrator_card: NarratorCard;
  character_cards: CharacterCard[];
  script_segments: ScriptSegment[];
  scenes?: SceneItem[];
  plotlines?: Plotline[];
  plot_cards?: PlotCard[];
  story_notes?: string;
  writing_goals?: WritingGoals;
  /** Maps chapter_id -> array of character_id assigned to that chapter */
  chapter_characters?: Record<string, string[]>;
}

export interface VoiceOption {
  id: string;
  name: string;
  gender: 'Male' | 'Female' | 'Neutral';
  description: string;
  tone: string;
  accent: string;
  recommendedFor?: string[];
  sampleText?: string;
}

export interface AudioSynthesisResult {
  id: string;
  title: string;
  text: string;
  audioUrl: string;
  mimeType: string;
  mode: 'single' | 'multi';
  voicesUsed: string[];
  timestamp: string;
  stylePrompt?: string;
}

export interface DialogueTurn {
  id: string;
  speaker: 'Speaker A' | 'Speaker B' | string;
  voice: string;
  text: string;
}

export interface PresetStyle {
  id: string;
  name: string;
  description: string;
  promptPrefix: string;
  iconName?: string;
}

export interface GrammarlySuggestion {
  id: string;
  type: 'voice_prompt' | 'speaker_tag' | 'pacing' | 'clarity' | 'grammar';
  severity: 'high' | 'medium' | 'suggestion';
  title: string;
  description: string;
  segment_id?: number;
  original_text: string;
  replacement_text?: string;
  suggested_character_id?: string;
  suggested_voice_prompt?: string;
}

export interface StoryLibraryItem {
  id: string;
  data: BookStudioData;
  createdAt: string;
  updatedAt: string;
  deletedAt?: string | null;
  stats: {
    viewsCount: number;
    likesCount: number;
    wordCount: number;
    estimatedListenMinutes: number;
  };
}
