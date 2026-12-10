'use server';
/**
 * @fileOverview A simple text-to-speech flow.
 * - textToSpeech - A function that converts text to speech audio.
 */
import {ai} from '@/ai/genkit';
import {z} from 'zod';
import wav from 'wav';

const TextToSpeechOutputSchema = z.object({
  audio: z
    .string()
    .describe(
      'The generated audio as a WAV file encoded as a Base64 data URI.'
    ),
});
export type TextToSpeechOutput = z.infer<typeof TextToSpeechOutputSchema>;


async function toWav(
  pcmData: Buffer,
  channels = 1,
  rate = 24000,
  sampleWidth = 2
): Promise<string> {
  return new Promise((resolve, reject) => {
    const writer = new wav.Writer({
      channels,
      sampleRate: rate,
      bitDepth: sampleWidth * 8,
    });

    const bufs: Buffer[] = [];
    writer.on('error', reject);
    writer.on('data', (d: Buffer) => {
      bufs.push(d);
    });
    writer.on('end', () => {
      resolve(Buffer.concat(bufs).toString('base64'));
    });

    writer.write(pcmData);
    writer.end();
  });
}

export async function textToSpeech(text: string): Promise<TextToSpeechOutput> {
  try {
    const res = await textToSpeechFlow(text);
    if (res) return res;
    throw new Error('Empty response from textToSpeechFlow');
  } catch (err) {
    console.warn('textToSpeech fallback triggered:', err);
    return { audio: '' };
  }
}

const textToSpeechFlow = ai.defineFlow(
  {
    name: 'textToSpeechFlow',
    inputSchema: z.string(),
    outputSchema: TextToSpeechOutputSchema,
  },
  async (text) => {
    const {media} = await ai.generate({
      model: 'googleai/gemini-2.5-flash-preview-tts',
      config: {
        responseModalities: ['AUDIO'],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: {voiceName: 'Algenib'},
          },
        },
      },
      prompt: text,
    });
    if (!media?.url) {
      throw new Error('No audio was generated.');
    }
    const audioBuffer = Buffer.from(
      media.url.substring(media.url.indexOf(',') + 1),
      'base64'
    );
    const wavBase64 = await toWav(audioBuffer);
    return {
      audio: 'data:audio/wav;base64,' + wavBase64,
    };
  }
);
