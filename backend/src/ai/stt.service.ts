import OpenAI from 'openai';
import fs from 'fs';

// Instantiate conditionally so the app doesn't crash on boot without a key
let openai: OpenAI | null = null;
if (process.env.OPENAI_API_KEY) {
  openai = new OpenAI();
}

export async function transcribeAudio(filePath: string): Promise<string> {
  if (!process.env.OPENAI_API_KEY) {
    console.log('[MOCK STT] No OpenAI API Key found, using mock transcription');
    // Simulate latency
    await new Promise((resolve) => setTimeout(resolve, 1500));
    return "I sold 3 cartons of Indomie for 12,000 naira today.";
  }

  try {
    const transcription = await openai!.audio.transcriptions.create({
      file: fs.createReadStream(filePath),
      model: 'whisper-1',
      language: 'en', // Using English since Nigerian Pidgin/English blends work well enough with whisper en
      prompt: 'Nigerian market terms: cartons, crates, bags, naira, indomie, peak milk.', // Context helps transcription accuracy
    });

    return transcription.text;
  } catch (error) {
    console.error('Error transcribing audio:', error);
    throw new Error('Failed to transcribe audio');
  }
}
