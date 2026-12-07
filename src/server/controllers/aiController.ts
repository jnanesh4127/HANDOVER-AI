import type { NextFunction, Request, Response } from 'express';
import { parseUploadedFile } from '../services/documentParser.ts';
import {
  analyzeHandoverGaps,
  askGroundedAssistant,
  explainDependencyRisk,
  extractKnowledgeFromDocument,
  generateQuizFromHandover,
} from '../services/geminiService.ts';
import {
  validateJsonPayload,
  validateLanguage,
  validateString,
} from '../validators/aiValidators.ts';

export async function handleExtractDocument(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const rawNotes = validateString(req.body?.notes, 'notes', 15000, false);

    if (req.file) {
      const parsed = await parseUploadedFile(req.file);
      const extraction = await extractKnowledgeFromDocument(parsed, rawNotes);
      res.json({
        fileName: parsed.fileName,
        fileType: parsed.mimeType,
        extraction,
      });
      return;
    }

    const textContent = validateString(req.body?.textContent, 'textContent', 40000, true);
    const fileName = validateString(req.body?.fileName, 'fileName', 200, false) || 'Handover_Notes.txt';
    const extraction = await extractKnowledgeFromDocument(
      {
        fileName,
        mimeType: 'text/plain',
        extractedText: textContent,
        isMultimodalBinary: false,
      },
      rawNotes,
    );

    res.json({
      fileName,
      fileType: 'text/plain',
      extraction,
    });
  } catch (error) {
    next(error);
  }
}

export async function handleAnalyzeGaps(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const body = validateJsonPayload(req.body);
    const analysis = await analyzeHandoverGaps(body);
    res.json(analysis);
  } catch (error) {
    next(error);
  }
}

export async function handleGenerateQuiz(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const body = validateJsonPayload(req.body);
    const quiz = await generateQuizFromHandover(body);
    res.json(quiz);
  } catch (error) {
    next(error);
  }
}

export async function handleAssistantChat(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const body = validateJsonPayload(req.body);
    const question = validateString(body.question, 'question', 2000, true);
    const language = validateLanguage(body.language);
    const handoverContext =
      body.handoverContext && typeof body.handoverContext === 'object'
        ? (body.handoverContext as Record<string, unknown>)
        : {};

    const result = await askGroundedAssistant({
      question,
      language,
      handoverContext,
    });

    res.json(result);
  } catch (error) {
    next(error);
  }
}

export async function handleDependencyRisk(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const body = validateJsonPayload(req.body);
    const analysis = await explainDependencyRisk(body);
    res.json(analysis);
  } catch (error) {
    next(error);
  }
}
