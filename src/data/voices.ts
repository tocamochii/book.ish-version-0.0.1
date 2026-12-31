import { VoiceOption, PresetStyle } from '../types';

export const PREBUILT_VOICES: VoiceOption[] = [
  {
    id: 'Kore',
    name: 'Kore',
    gender: 'Female',
    description: 'Warm, engaging, and articulate with natural cadence',
    tone: 'Melodic & Expressive',
    accent: 'American (Standard)',
    recommendedFor: ['Audiobooks', 'Storytelling', 'Meditation', 'Documentary'],
    sampleText: 'Welcome to today’s journey into the universe of AI sound synthesis.'
  },
  {
    id: 'Puck',
    name: 'Puck',
    gender: 'Male',
    description: 'Energetic, friendly, and dynamic youth-driven tone',
    tone: 'Vibrant & Upbeat',
    accent: 'American (Standard)',
    recommendedFor: ['Podcasts', 'Commercials', 'Gaming', 'Tutorials'],
    sampleText: 'Hey everyone! Check out this incredible new audio feature powered by Gemini!'
  },
  {
    id: 'Charon',
    name: 'Charon',
    gender: 'Male',
    description: 'Deep, resonant, authoritative, and theatrical bass',
    tone: 'Resonant & Commandingly Calm',
    accent: 'American (Standard)',
    recommendedFor: ['Movie Trailers', 'Documentary', 'Formal Announcements', 'Sci-Fi Narratives'],
    sampleText: 'In a world shaped by innovation, sound becomes the bridge to true imagination.'
  },
  {
    id: 'Fenrir',
    name: 'Fenrir',
    gender: 'Male',
    description: 'Rich, smooth, professional executive tone',
    tone: 'Clear & Professional',
    accent: 'American (Standard)',
    recommendedFor: ['Corporate Presentations', 'Tech Reviews', 'News', 'E-Learning'],
    sampleText: 'Let’s analyze the key quarterly metrics and operational breakthroughs.'
  },
  {
    id: 'Zephyr',
    name: 'Zephyr',
    gender: 'Female',
    description: 'Crisp, articulate, polished, and friendly conversationalist',
    tone: 'Bright & Conversational',
    accent: 'American (Standard)',
    recommendedFor: ['Voice Assistants', 'Customer Guidance', 'Explainer Videos', 'Podcasts'],
    sampleText: 'I am ready to help you convert any text into expressive natural speech.'
  }
];

export const PRESET_STYLES: PresetStyle[] = [
  {
    id: 'natural',
    name: 'Natural Conversational',
    description: 'Standard, clear, and relaxed reading speed',
    promptPrefix: 'Speak in a natural, friendly, and conversational tone: ',
    iconName: 'MessageSquare'
  },
  {
    id: 'cheerful',
    name: 'Cheerful & Upbeat',
    description: 'Bright, energetic, and happy enthusiasm',
    promptPrefix: 'Say cheerfully and enthusiastically with high energy: ',
    iconName: 'Sparkles'
  },
  {
    id: 'calm',
    name: 'Calm Meditation',
    description: 'Slow, soothing, gentle, and relaxing pace',
    promptPrefix: 'Speak very slowly, calmly, gently, and soothingly with soft pauses: ',
    iconName: 'Heart'
  },
  {
    id: 'dramatic',
    name: 'Dramatic Narration',
    description: 'Cinematic trailer style with suspenseful emphasis',
    promptPrefix: 'Narrate dramatically with deep suspense, deliberate pauses, and rich cinematic intensity: ',
    iconName: 'Film'
  },
  {
    id: 'news',
    name: 'News Broadcast',
    description: 'Articulate, confident, and professional reporter voice',
    promptPrefix: 'Deliver as an authoritative news anchor with crisp clarity and steady cadence: ',
    iconName: 'Radio'
  },
  {
    id: 'storyteller',
    name: 'Bedtime Storyteller',
    description: 'Warm, magical, and expressive character voice',
    promptPrefix: 'Tell this story warmly, magically, and expressively like an enchanting bedtime storyteller: ',
    iconName: 'BookOpen'
  }
];
