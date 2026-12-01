/**
 * server.ts
 * Full-stack Express server entry point for ResQVision.
 * - POST /api/rescue-report: Synthesizes the final emergency report strictly from the
 *   four structured agent outputs via @google/genai ('gemini-4-hydrogen').
 * - POST /api/detect-objects: Cloud Gemini Vision fallback object detector returning
 *   normalized box_2d [ymin, xmin, ymax, xmax] (0-1000) detections for people, vehicles,
 *   boats, and buildings (with damage_level).
 * - Mounts Vite middlewares in development (tsx server.ts) and serves dist/ in production.
 */

import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { GoogleGenAI, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT) || 3000;

/**
 * Creates a configured GoogleGenAI client using the server-side GEMINI_API_KEY.
 */
function createGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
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

/**
 * Generates a concise emergency response report from the four structured agent outputs
 * using Gemini ('gemini-4-hydrogen') on the server.
 */
async function generateGeminiRescueReport(payload: unknown): Promise<string> {
  const ai = createGeminiClient();

  const systemInstruction = [
    'You are the ResQVision Emergency Report Writer.',
    'Write a clear, structured flood emergency briefing ONLY from the structured JSON outputs of the four agents provided.',
    'STRICT GROUNDING RULES:',
    '1. NEVER invent victims, injuries, addresses, road conditions, coordinates, or rescue resources that are not explicitly present in the JSON input.',
    '2. Explicitly note when data comes from sample or simulated sources if indicated in the JSON.',
    '3. ALWAYS include the exact phrase "verify before dispatch" prominently in the summary and action steps.',
    '4. Format with clean headings: Situation Summary, Priority Zones, Resource Assignments, Safety Advisories, and Commander Checklist.',
  ].join('\n');

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: `Structured agent outputs JSON:\n${JSON.stringify(payload, null, 2)}`,
    config: {
      systemInstruction,
    },
  });

  const reportText = response.text?.trim();
  if (!reportText) {
    throw new Error('Gemini returned an empty report.');
  }
  return reportText;
}

interface GeminiVisionDetection {
  label: 'person' | 'vehicle' | 'boat' | 'building';
  confidence: number;
  box_2d: [number, number, number, number];
  damage_level?: string;
}

/**
 * Runs Gemini Vision flood-scene object detection on a base64 image and returns
 * structured detections with normalized [ymin, xmin, ymax, xmax] (0-1000) boxes.
 */
async function detectObjectsWithGeminiVision(
  imageBase64: string,
  mimeType: string,
): Promise<GeminiVisionDetection[]> {
  const ai = createGeminiClient();

  const prompt = [
    'Analyze this aerial/drone flood image and detect all visible:',
    '- people (label: "person")',
    '- vehicles such as cars, trucks, buses, motorcycles (label: "vehicle")',
    '- boats or rescue rafts (label: "boat")',
    '- buildings/houses/structures (label: "building") with a damage_level ("none", "minor", "moderate", or "severe") based on floodwater intrusion or visible damage.',
    'For every detected object return:',
    '- label: one of "person", "vehicle", "boat", "building"',
    '- confidence: float from 0.0 to 1.0',
    '- box_2d: [ymin, xmin, ymax, xmax] integer coordinates normalized to 0..1000',
    '- damage_level: for "building" use "none" | "minor" | "moderate" | "severe"; for other classes use "n/a".',
    'Only report objects clearly visible in the image. Maximum 30 detections.',
  ].join('\n');

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: {
      parts: [
        {
          inlineData: {
            mimeType,
            data: imageBase64,
          },
        },
        { text: prompt },
      ],
    },
    config: {
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            label: {
              type: Type.STRING,
              description: 'One of: person, vehicle, boat, building',
            },
            confidence: {
              type: Type.NUMBER,
              description: 'Detection confidence from 0.0 to 1.0',
            },
            box_2d: {
              type: Type.ARRAY,
              items: { type: Type.INTEGER },
              description: '[ymin, xmin, ymax, xmax] normalized 0 to 1000',
            },
            damage_level: {
              type: Type.STRING,
              description: 'For buildings: none, minor, moderate, severe; otherwise n/a',
            },
          },
        },
      },
    },
  });

  const rawText = (response.text ?? '[]').trim();
  const parsed = JSON.parse(rawText) as Array<{
    label?: string;
    confidence?: number;
    box_2d?: number[];
    damage_level?: string;
  }>;

  if (!Array.isArray(parsed)) {
    return [];
  }

  const validLabels = new Set(['person', 'vehicle', 'boat', 'building']);
  const cleaned: GeminiVisionDetection[] = [];

  for (const item of parsed) {
    const label = String(item.label ?? '').toLowerCase().trim();
    if (!validLabels.has(label)) continue;
    if (!Array.isArray(item.box_2d) || item.box_2d.length !== 4) continue;

    const [ymin, xmin, ymax, xmax] = item.box_2d.map((n) =>
      Math.max(0, Math.min(1000, Number(n) || 0)),
    );
    if (ymax <= ymin || xmax <= xmin) continue;

    const conf = Math.max(0.05, Math.min(1, Number(item.confidence) || 0.75));
    const damageLevel =
      label === 'building'
        ? String(item.damage_level || 'minor').toLowerCase()
        : undefined;

    cleaned.push({
      label: label as GeminiVisionDetection['label'],
      confidence: conf,
      box_2d: [ymin, xmin, ymax, xmax],
      damage_level: damageLevel,
    });
  }

  return cleaned;
}

/**
 * Bootstraps Express API routes and attaches Vite (dev) or static dist serving (prod).
 */
async function startServer(): Promise<void> {
  const app = express();
  app.use(express.json({ limit: '10mb' }));

  // Server-side Gemini proxy endpoint for Rescue Plan report generation
  app.post('/api/rescue-report', async (req, res) => {
    try {
      const { agents, resources, safetyWarnings } = req.body ?? {};
      if (!Array.isArray(agents) || agents.length === 0) {
        res.status(400).json({ error: 'Missing structured agent outputs array.' });
        return;
      }

      const report = await generateGeminiRescueReport({
        agents,
        resources,
        safetyWarnings,
      });

      res.json({ report, source: 'gemini' });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to generate Gemini report.';
      console.error('[ResQVision Server] /api/rescue-report error:', message);
      res.status(502).json({ error: message });
    }
  });

  // Server-side Gemini Vision fallback endpoint for drone object detection
  app.post('/api/detect-objects', async (req, res) => {
    try {
      const { imageBase64, mimeType } = req.body ?? {};
      if (typeof imageBase64 !== 'string' || imageBase64.length < 32) {
        res.status(400).json({ error: 'Missing valid base64 image payload.' });
        return;
      }

      const detections = await detectObjectsWithGeminiVision(
        imageBase64,
        typeof mimeType === 'string' && mimeType.startsWith('image/') ? mimeType : 'image/jpeg',
      );
      res.json({ detections });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Gemini Vision detection failed.';
      console.error('[ResQVision Server] /api/detect-objects error:', message);
      res.status(502).json({ error: message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexPath = path.join(distDir, 'index.html');
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ResQVision server listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
