import { Router } from 'express';
import multer from 'multer';
import {
  handleAnalyzeGaps,
  handleAssistantChat,
  handleDependencyRisk,
  handleExtractDocument,
  handleGenerateQuiz,
} from '../controllers/aiController.ts';
import { verifyAuthOrDemo } from '../middleware/authMiddleware.ts';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB max
  },
});

const router = Router();

router.use(verifyAuthOrDemo);

router.post('/extract-document', upload.single('file'), handleExtractDocument);
router.post('/analyze-gaps', handleAnalyzeGaps);
router.post('/generate-quiz', handleGenerateQuiz);
router.post('/assistant', handleAssistantChat);
router.post('/dependency-risk', handleDependencyRisk);

export default router;
