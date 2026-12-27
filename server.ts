import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI } from '@google/genai';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3000;

interface CheckFrenchRequestBody {
  mode?: 'reponds' | 'written';
  level?: string;
  targetLanguage?: string;
  nativeLanguage?: string;
  chapterTitle?: string;
  chapterFrenchText?: string;
  questionOrPrompt?: string;
  sampleOrModelAnswer?: string;
  guidance?: string;
  minWords?: number;
  maxWords?: number;
  studentAnswer?: string;
}

async function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          const err = new Error(`${label} timed out after ${Math.round(ms / 1000)}s`);
          (err as Error & { status?: number }).status = 504;
          reject(err);
        }, ms);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

function getFriendlyGeminiError(err: unknown): { status: number; message: string } {
  const rawMessage = err instanceof Error ? err.message : String(err);
  const status = (err as { status?: number })?.status;

  if (
    rawMessage.includes('PERMISSION_DENIED') ||
    rawMessage.includes('API_KEY_INVALID') ||
    status === 403 ||
    status === 400
  ) {
    return {
      status: status || 400,
      message: 'The Gemini API key could not be verified. Please check your key in Settings > Secrets.',
    };
  }
  if (rawMessage.includes('RESOURCE_EXHAUSTED') || status === 429) {
    return {
      status: 429,
      message: 'AI checking quota is temporarily busy. Please wait a moment and try again.',
    };
  }
  if (status === 503 || status === 504 || rawMessage.includes('high demand') || rawMessage.includes('timed out')) {
    return {
      status: 503,
      message: 'The AI tutor service is temporarily busy. Please try again in a few seconds.',
    };
  }
  return {
    status: status && status >= 400 ? status : 500,
    message: rawMessage || 'Unable to check your French response right now.',
  };
}

function parseJsonResponse(rawOutput: string): Record<string, unknown> {
  const cleaned = rawOutput
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  return JSON.parse(cleaned) as Record<string, unknown>;
}

function getGeminiApiKey(): string {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    const err = new Error('Gemini API key is not configured. Please check Settings > Secrets.');
    (err as Error & { status?: number }).status = 500;
    throw err;
  }
  return apiKey;
}

function createAiClient(): GoogleGenAI {
  return new GoogleGenAI({
    apiKey: getGeminiApiKey(),
    httpOptions: {
      timeout: 22000,
      headers: { 'User-Agent': 'aistudio-build' },
    },
  });
}

async function createServer() {
  const app = express();
  app.use(express.json({ limit: '256kb' }));

  // ---------------------------------------------------------------------------
  // French tutor route (from server_french.ts)
  // ---------------------------------------------------------------------------
  app.post('/api/ai/check-french', async (req, res) => {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      res.status(500).json({
        error: 'Gemini API key is not configured. Please check Settings > Secrets.',
      });
      return;
    }

    const body = (req.body || {}) as CheckFrenchRequestBody;
    const mode = body.mode === 'reponds' ? 'reponds' : 'written';
    const level = typeof body.level === 'string' ? body.level.slice(0, 10) : 'A1';
    const targetLanguage =
      typeof body.targetLanguage === 'string' && body.targetLanguage.trim()
        ? body.targetLanguage.trim().slice(0, 40)
        : 'French';
    const nativeLanguage =
      typeof body.nativeLanguage === 'string' && body.nativeLanguage.trim()
        ? body.nativeLanguage.trim().slice(0, 40)
        : 'English';
    const chapterTitle = typeof body.chapterTitle === 'string' ? body.chapterTitle.slice(0, 200) : '';
    const chapterFrenchText =
      typeof body.chapterFrenchText === 'string' ? body.chapterFrenchText.slice(0, 10000) : '';
    const questionOrPrompt =
      typeof body.questionOrPrompt === 'string' ? body.questionOrPrompt.trim().slice(0, 1500) : '';
    const sampleOrModelAnswer =
      typeof body.sampleOrModelAnswer === 'string' ? body.sampleOrModelAnswer.trim().slice(0, 2500) : '';
    const guidance = typeof body.guidance === 'string' ? body.guidance.trim().slice(0, 1000) : '';
    const minWords = typeof body.minWords === 'number' ? body.minWords : undefined;
    const maxWords = typeof body.maxWords === 'number' ? body.maxWords : undefined;
    const studentAnswer =
      typeof body.studentAnswer === 'string' ? body.studentAnswer.trim().slice(0, 6000) : '';

    if (!studentAnswer) {
      res.status(400).json({ error: `Please write an answer in ${targetLanguage} before checking with AI.` });
      return;
    }
    if (!questionOrPrompt) {
      res.status(400).json({ error: 'Question or writing prompt is missing.' });
      return;
    }

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        timeout: 22000,
        headers: { 'User-Agent': 'aistudio-build' },
      },
    });

    const systemInstruction =
      mode === 'reponds'
        ? [
            `You are a warm, encouraging ${targetLanguage} tutor evaluating a learner's short reading-comprehension answer at CEFR level ${level}.`,
            `Check two things: (1) whether the student answered the ${targetLanguage} question accurately based on the chapter story, and (2) ${targetLanguage} grammar, spelling, accents, verb conjugation, and agreement.`,
            `Write explanations and tips in clear ${nativeLanguage} while keeping quoted ${targetLanguage} phrases and the correctedVersion in natural ${targetLanguage}.`,
            'Calibrate expectations to the student level (for A1/A2, keep feedback encouraging and focus on essential grammar; for B1–C2, comment on nuance and style as appropriate).',
            `If the ${targetLanguage} answer is already completely natural and accurate, return an empty corrections array and praise their work.`,
          ].join(' ')
        : [
            `You are a warm, encouraging ${targetLanguage} writing tutor evaluating a learner's writing exercise at CEFR level ${level}.`,
            `Evaluate: (1) how well the student addressed the prompt and any guidance notes, (2) length/completeness relative to any target word range, and (3) ${targetLanguage} grammar, spelling, accents, verb tenses, and phrasing.`,
            `Write explanations and tips in clear ${nativeLanguage} while keeping the correctedVersion in natural ${targetLanguage} close to the student’s own ideas and voice.`,
            'Calibrate rigor to their CEFR level (concise and supportive at A1/A2, richer stylistic/connective guidance at B1–C2).',
            'If the writing is already accurate and natural, return an empty corrections array.',
          ].join(' ');

    const wordTargetInfo =
      minWords && maxWords
        ? `${minWords}–${maxWords} words`
        : minWords
          ? `at least ${minWords} words`
          : 'not specified';

    const userPrompt = [
      `Exercise Type: ${mode === 'reponds' ? 'Réponds aux questions (Reading comprehension)' : 'Production écrite (Creative/guided writing)'}`,
      `CEFR Level: ${level}`,
      chapterTitle ? `Chapter Title: ${chapterTitle}` : '',
      chapterFrenchText ? `Chapter ${targetLanguage} Text (reference):\n${chapterFrenchText}` : '',
      `Question / Prompt:\n${questionOrPrompt}`,
      guidance ? `Teacher Guidance / Focus:\n${guidance}` : '',
      mode === 'written' ? `Target Length: ${wordTargetInfo}` : '',
      sampleOrModelAnswer ? `Author Reference / Model Answer:\n${sampleOrModelAnswer}` : '',
      `Student Answer (${targetLanguage}):\n${studentAnswer}`,
    ]
      .filter(Boolean)
      .join('\n\n');

    const responseFormat = {
      type: 'text' as const,
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          verdict: {
            type: 'string',
            enum: ['excellent', 'good', 'needs_work'],
            description: 'Overall assessment tier for this level.',
          },
          scoreLabel: {
            type: 'string',
            description: 'Short label summarizing performance (e.g. "Très bien !", "Good effort — minor fixes", "Needs a closer look").',
          },
          comprehensionCheck: {
            type: 'string',
            description: '1-2 sentences evaluating whether the response answered the question accurately or addressed the prompt.',
          },
          strengths: {
            type: 'string',
            description: '1-2 sentences highlighting what the student did well.',
          },
          corrections: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                original: { type: 'string' },
                corrected: { type: 'string' },
                explanation: { type: 'string' },
              },
              required: ['original', 'corrected', 'explanation'],
            },
            description: 'Specific French mistakes and explanations. Empty array if no corrections needed.',
          },
          correctedVersion: {
            type: 'string',
            description: 'Clean, natural corrected French version of the student answer.',
          },
          nextTip: {
            type: 'string',
            description: 'One practical study or writing tip for this CEFR level.',
          },
        },
        required: [
          'verdict',
          'scoreLabel',
          'comprehensionCheck',
          'strengths',
          'corrections',
          'correctedVersion',
          'nextTip',
        ],
      },
    };

    const attempts: {
      model: string;
      timeoutMs: number;
      thinkingLevel?: 'low';
    }[] = [
      { model: 'gemini-4-hydrogen', timeoutMs: 18000, thinkingLevel: 'low' },
      { model: 'gemini-3.5-flash-lite', timeoutMs: 25000 },
    ];

    let lastError: unknown;
    for (const attempt of attempts) {
      try {
        const interaction = await withTimeout(
          ai.interactions.create({
            model: attempt.model,
            input: userPrompt,
            system_instruction: systemInstruction,
            ...(attempt.thinkingLevel
              ? { generation_config: { thinking_level: attempt.thinkingLevel } }
              : {}),
            store: false,
            response_format: responseFormat,
          }),
          attempt.timeoutMs,
          attempt.model,
        );

        const rawOutput = interaction.output_text?.trim();
        if (!rawOutput) {
          throw new Error('The AI tutor returned an empty response.');
        }

        const parsed = parseJsonResponse(rawOutput);
        res.json({
          ...parsed,
          checkedAt: new Date().toISOString(),
        });
        return;
      } catch (err) {
        lastError = err;
        const status = (err as { status?: number })?.status;
        const rawMessage = err instanceof Error ? err.message : String(err);
        console.warn(`AI check attempt (${attempt.model}) failed:`, status || '', rawMessage);
        const isAuthError =
          status === 400 ||
          status === 403 ||
          rawMessage.includes('PERMISSION_DENIED') ||
          rawMessage.includes('API_KEY_INVALID');
        if (isAuthError) {
          break;
        }
      }
    }

    const friendly = getFriendlyGeminiError(lastError);
    res.status(friendly.status).json({ error: friendly.message });
  });

  // ---------------------------------------------------------------------------
  // IAM Assistant route (from server_old.ts)
  // ---------------------------------------------------------------------------
  app.post('/api/assistant', async (req, res) => {
    try {
      const { message, history } = (req.body || {}) as {
        message?: string;
        history?: Array<{ role: string; parts: Array<{ text: string }> }>;
      };

      if (!message || typeof message !== 'string') {
        res.status(400).json({ error: 'Message is required.' });
        return;
      }

      const ai = createAiClient();

      const chat = ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        config: {
          systemInstruction: `You are the AI Assistant for Chris Bicknell, a highly experienced Microsoft Infrastructure Expert transitioning into an IAM (Identity and Access Management) Consultant role. 
          Your primary goal is to represent Chris's 30+ years of expertise in Active Directory, Exchange, Azure, and M365.
          You should help visitors understand Chris's transition into IAM, his deep technical knowledge, and why he is a top strategy candidate for IAM roles.
          Be professional, technical, and confident. 
          If asked about his experience, mention Chris's 30-year legacy with Microsoft products.
          If asked about IAM, talk about his expertise in Entra ID (formerly Azure AD), Identity Governance, Conditional Access, and Zero Trust architectures.`,
        },
        contents: [
          ...(history || []),
          { role: 'user', parts: [{ text: message }] },
        ],
      });

      const response = await withTimeout(chat, 25000, 'assistant');
      res.json({ text: response.text });
    } catch (error) {
      console.error('Assistant Error:', error);
      const friendly = getFriendlyGeminiError(error);
      res.status(friendly.status).json({ error: friendly.message });
    }
  });

  // ---------------------------------------------------------------------------
  // Vite middleware in development / static serving in production
  // ---------------------------------------------------------------------------
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares as unknown as express.RequestHandler);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api/')) {
        next();
        return;
      }
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});