import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI } from '@google/genai';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3000;

interface CheckFrenchRequestBody {
  mode?: 'reponds' | 'written' | 'mission';
  level?: string;
  targetLanguage?: string;
  nativeLanguage?: string;
  chapterTitle?: string;
  chapterFrenchText?: string;
  chapterExpressions?: string[];
  questionOrPrompt?: string;
  consignes?: string[];
  sampleOrModelAnswer?: string;
  guidance?: string;
  minWords?: number;
  maxWords?: number;
  studentAnswer?: string;
  attemptNumber?: number;
  previousScore?: number;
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
    const mode: 'reponds' | 'written' | 'mission' =
      body.mode === 'reponds'
        ? 'reponds'
        : body.mode === 'mission'
          ? 'mission'
          : 'written';
    const level = typeof body.level === 'string' ? body.level.slice(0, 10) : 'B1';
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
    const chapterExpressions = Array.isArray(body.chapterExpressions)
      ? body.chapterExpressions
          .map((e) => (typeof e === 'string' ? e.trim() : ''))
          .filter(Boolean)
          .slice(0, 30)
      : [];
    const consignes = Array.isArray(body.consignes)
      ? body.consignes
          .map((c) => (typeof c === 'string' ? c.trim() : ''))
          .filter(Boolean)
          .slice(0, 15)
      : [];
    const questionOrPrompt =
      typeof body.questionOrPrompt === 'string' ? body.questionOrPrompt.trim().slice(0, 2000) : '';
    const sampleOrModelAnswer =
      typeof body.sampleOrModelAnswer === 'string' ? body.sampleOrModelAnswer.trim().slice(0, 2500) : '';
    const guidance = typeof body.guidance === 'string' ? body.guidance.trim().slice(0, 1000) : '';
    const minWords = typeof body.minWords === 'number' ? body.minWords : undefined;
    const maxWords = typeof body.maxWords === 'number' ? body.maxWords : undefined;
    const studentAnswer =
      typeof body.studentAnswer === 'string' ? body.studentAnswer.trim().slice(0, 6000) : '';
    const attemptNumber =
      typeof body.attemptNumber === 'number' && body.attemptNumber >= 1
        ? Math.floor(body.attemptNumber)
        : 1;
    const previousScore =
      typeof body.previousScore === 'number' ? body.previousScore : undefined;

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

    const wordCount = studentAnswer.split(/\s+/).filter(Boolean).length;
    const wordTargetInfo =
      minWords && maxWords
        ? `${minWords}–${maxWords} words (student wrote ${wordCount} words)`
        : minWords
          ? `at least ${minWords} words (student wrote ${wordCount} words)`
          : `not specified (student wrote ${wordCount} words)`;

    const systemInstruction =
      mode === 'reponds'
        ? [
            `You are a warm, encouraging ${targetLanguage} tutor evaluating a learner's short reading-comprehension answer at CEFR level ${level}.`,
            `Check two things: (1) whether the student answered the ${targetLanguage} question accurately based on the chapter story, and (2) ${targetLanguage} grammar, spelling, accents, verb conjugation, and agreement.`,
            `Write explanations and tips in clear ${nativeLanguage} while keeping quoted ${targetLanguage} phrases and the correctedVersion in natural ${targetLanguage}.`,
            'Calibrate expectations to the student level (for A1/A2, keep feedback encouraging and focus on essential grammar; for B1–C2, comment on nuance and style as appropriate).',
            `If the ${targetLanguage} answer is already completely natural and accurate, return an empty corrections array and praise their work.`,
          ].join(' ')
        : mode === 'mission'
          ? [
              `You are a warm, encouraging ${targetLanguage} coach evaluating a short real-life communication task ("Une petite mission") at CEFR level ${level}.`,
              `Focus on whether the message would actually succeed in real life in France: tone, politeness (tu/vous), clarity, natural phrasing, and key grammar.`,
              `Write feedback and explanations in clear ${nativeLanguage} while quoting short ${targetLanguage} snippets.`,
              `CRITICAL: Do NOT rewrite the entire student message! Give targeted corrections with explanations and suggestions so the learner can revise it themselves. Always set correctedVersion to an empty string "".`,
            ].join(' ')
          : [
              `You are a warm, encouraging ${targetLanguage} writing tutor evaluating a learner's guided writing exercise ("Production écrite") at CEFR level ${level}.`,
              `Score the student strictly on these FIVE weighted criteria (each 0–100 integer):`,
              `1) Completing the task (key: "task", weight: 25) — addressed the prompt, all consignes, and target word range.`,
              `2) Grammar accuracy (key: "grammar", weight: 25) — verb tenses (e.g. passé composé vs imparfait), conjugation, sentence structure.`,
              `3) Vocabulary and expressions (key: "vocabulary", weight: 20) — range, naturalness, and use of chapter expressions when provided.`,
              `4) Coherence and organisation (key: "coherence", weight: 20) — flow, connectors, logical progression.`,
              `5) Spelling and agreement (key: "spelling", weight: 10) — spelling, accents, gender/number agreement.`,
              `Write explanations, strengths, rubric comments, and improvement suggestions in clear ${nativeLanguage}, keeping quoted ${targetLanguage} error/fix pairs in ${targetLanguage}.`,
              `CRITICAL RULE: Do NOT rewrite the entire essay! Learners must learn from their mistakes and revise their own work. Always set correctedVersion to an empty string "".`,
              attemptNumber > 1 && previousScore !== undefined
                ? `This is revision attempt #${attemptNumber} (previous score: ${previousScore}/100). Acknowledge improvements warmly.`
                : '',
            ]
              .filter(Boolean)
              .join(' ');

    const userPrompt = [
      `Exercise Type: ${
        mode === 'reponds'
          ? 'Réponds aux questions (Reading comprehension)'
          : mode === 'mission'
            ? 'Une petite mission (Real-life communication task)'
            : 'Production écrite (Guided writing with 5-criterion rubric)'
      }`,
      `CEFR Level: ${level}`,
      chapterTitle ? `Chapter Title: ${chapterTitle}` : '',
      chapterFrenchText ? `Chapter ${targetLanguage} Text (reference):\n${chapterFrenchText}` : '',
      chapterExpressions.length > 0 && mode === 'written'
        ? `Chapter Expressions to Watch For:\n- ${chapterExpressions.join('\n- ')}`
        : '',
      `Question / Prompt:\n${questionOrPrompt}`,
      consignes.length > 0 ? `Consignes (required checklist):\n- ${consignes.join('\n- ')}` : '',
      guidance ? `Teacher Guidance / Focus:\n${guidance}` : '',
      mode !== 'reponds' ? `Target Length: ${wordTargetInfo}` : '',
      sampleOrModelAnswer ? `Author Reference (do NOT copy/reveal verbatim to student):\n${sampleOrModelAnswer}` : '',
      `Student Answer (${targetLanguage}):\n${studentAnswer}`,
    ]
      .filter(Boolean)
      .join('\n\n');

    const baseSchemaProperties = {
      verdict: {
        type: 'string',
        enum: ['excellent', 'good', 'needs_work'],
        description: 'Overall assessment tier for this level.',
      },
      scoreLabel: {
        type: 'string',
        description: 'Short encouraging label summarizing performance (e.g. "Très bien !", "Strong effort — a few tense fixes", "Good start — revise the highlighted points").',
      },
      comprehensionCheck: {
        type: 'string',
        description: '1-2 sentences evaluating whether the response addressed the prompt / consignes / word count.',
      },
      strengths: {
        type: 'string',
        description: '1-2 sentences of specific positive feedback highlighting what the learner did well.',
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
        description: 'Targeted snippet corrections with explanations. Empty array if no corrections needed. Do NOT paste the entire essay.',
      },
      improvements: {
        type: 'array',
        items: { type: 'string' },
        description: '2-4 concrete, actionable suggestions for how the learner can revise and improve their own text.',
      },
      correctedVersion: {
        type: 'string',
        description:
          mode === 'reponds'
            ? 'Clean, natural corrected French version of the short sentence answer.'
            : 'MUST be an empty string "" — do NOT rewrite the student essay.',
      },
      nextTip: {
        type: 'string',
        description: 'One practical study or writing tip for this CEFR level.',
      },
    };

    const writtenRubricProperty = {
      rubric: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            key: {
              type: 'string',
              enum: ['task', 'grammar', 'vocabulary', 'coherence', 'spelling'],
            },
            label: { type: 'string' },
            weight: { type: 'integer' },
            score: { type: 'integer', description: '0 to 100 score for this criterion.' },
            comment: { type: 'string', description: 'One concise sentence explaining this criterion score.' },
          },
          required: ['key', 'label', 'weight', 'score', 'comment'],
        },
        description:
          'Exactly 5 criteria: task (25%), grammar (25%), vocabulary (20%), coherence (20%), spelling (10%).',
      },
    };

    const responseFormat = {
      type: 'text' as const,
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties:
          mode === 'written'
            ? { ...baseSchemaProperties, ...writtenRubricProperty }
            : baseSchemaProperties,
        required:
          mode === 'written'
            ? [
                'verdict',
                'scoreLabel',
                'rubric',
                'comprehensionCheck',
                'strengths',
                'corrections',
                'improvements',
                'correctedVersion',
                'nextTip',
              ]
            : [
                'verdict',
                'scoreLabel',
                'comprehensionCheck',
                'strengths',
                'corrections',
                'improvements',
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
        const payload: Record<string, unknown> = {
          ...parsed,
          attemptNumber,
          ...(previousScore !== undefined ? { previousScore } : {}),
          checkedAt: new Date().toISOString(),
        };

        if (mode === 'written' || mode === 'mission') {
          payload.correctedVersion = '';
        }

        if (mode === 'written' && Array.isArray(parsed.rubric)) {
          const weightsMap: Record<string, { label: string; weight: number }> = {
            task: { label: 'Completing the task', weight: 25 },
            grammar: { label: 'Grammar accuracy', weight: 25 },
            vocabulary: { label: 'Vocabulary and expressions', weight: 20 },
            coherence: { label: 'Coherence and organisation', weight: 20 },
            spelling: { label: 'Spelling and agreement', weight: 10 },
          };
          const normalizedRubric = (parsed.rubric as Array<Record<string, unknown>>)
            .filter((r) => typeof r?.key === 'string' && r.key in weightsMap)
            .map((r) => {
              const meta = weightsMap[r.key as string];
              const rawScore = Number(r.score);
              const score = Number.isFinite(rawScore)
                ? Math.max(0, Math.min(100, Math.round(rawScore)))
                : 0;
              return {
                key: r.key,
                label: meta.label,
                weight: meta.weight,
                score,
                comment: typeof r.comment === 'string' ? r.comment : '',
              };
            });

          if (normalizedRubric.length > 0) {
            const totalWeight = normalizedRubric.reduce((s, r) => s + r.weight, 0);
            const weighted = normalizedRubric.reduce((s, r) => s + r.score * r.weight, 0);
            const overallScore = totalWeight > 0 ? Math.round(weighted / totalWeight) : 0;
            payload.rubric = normalizedRubric;
            payload.overallScore = overallScore;
            payload.verdict =
              overallScore >= 82 ? 'excellent' : overallScore >= 60 ? 'good' : 'needs_work';
          }
        }

        res.json(payload);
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