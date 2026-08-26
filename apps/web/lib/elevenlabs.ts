import dotenv from 'dotenv';
import { WordTimestamp } from '@workspace/db';

dotenv.config();

const ELEVENLABS_API_KEY = process.env.ELEVENLABS_API_KEY || '';
const DEFAULT_VOICE_ID = process.env.ELEVENLABS_VOICE_ID || '21m00Tcm4TlvDq8ikWAM'; // Rachel

export interface TTSResult {
  audioBuffer: Buffer;
  wordTimestamps: WordTimestamp[];
  durationSeconds: number;
}

export function parseAlignmentToWordTimestamps(alignment: {
  characters: string[];
  character_start_times_seconds: number[];
  character_end_times_seconds: number[];
}): WordTimestamp[] {
  const { characters, character_start_times_seconds, character_end_times_seconds } = alignment;
  const words: WordTimestamp[] = [];

  let currentWord = '';
  let wordStart: number | null = null;
  let wordEnd: number | null = null;

  for (let i = 0; i < characters.length; i++) {
    const char = characters[i];
    const start = character_start_times_seconds[i];
    const end = character_end_times_seconds[i];

    if (!char || start === undefined || end === undefined) continue;

    if (/\s/.test(char)) {
      // Space or whitespace encountered: complete the current word if any
      if (currentWord.length > 0 && wordStart !== null && wordEnd !== null) {
        words.push({
          word: currentWord,
          start: wordStart,
          end: wordEnd,
        });
        currentWord = '';
        wordStart = null;
        wordEnd = null;
      }
    } else {
      // Word character
      if (wordStart === null) {
        wordStart = start;
      }
      currentWord += char;
      wordEnd = end;
    }
  }

  // Handle final trailing word
  if (currentWord.length > 0 && wordStart !== null && wordEnd !== null) {
    words.push({
      word: currentWord,
      start: wordStart,
      end: wordEnd,
    });
  }

  return words;
}

export async function generateSpeechWithTimestamps(
  text: string,
  voiceId = DEFAULT_VOICE_ID
): Promise<TTSResult> {
  if (!ELEVENLABS_API_KEY) {
    throw new Error('ELEVENLABS_API_KEY is not set in environment variables');
  }

  const response = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voiceId}/with-timestamps`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'xi-api-key': ELEVENLABS_API_KEY,
    },
    body: JSON.stringify({
      text,
      model_id: 'eleven_multilingual_v2',
      voice_settings: {
        stability: 0.5,
        similarity_boost: 0.75,
      },
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`ElevenLabs API error (${response.status}): ${errorText}`);
  }

  const data = await response.json();
  const audioBuffer = Buffer.from(data.audio_base64, 'base64');
  const wordTimestamps = parseAlignmentToWordTimestamps(data.alignment || {
    characters: [],
    character_start_times_seconds: [],
    character_end_times_seconds: [],
  });

  // Authoritative duration from last timestamp or fallback estimate
  const lastTimestamp = wordTimestamps[wordTimestamps.length - 1];
  const durationSeconds = lastTimestamp ? Math.max(1.0, lastTimestamp.end + 0.5) : 4.0;

  return {
    audioBuffer,
    wordTimestamps,
    durationSeconds,
  };
}
