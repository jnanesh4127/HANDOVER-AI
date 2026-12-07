import type { NextFunction, Request, Response } from 'express';
import { getFirebaseAdminAuth } from '../config/firebaseAdmin.ts';

export interface AuthenticatedRequest extends Request {
  user?: {
    uid: string;
    email?: string;
    isDemo?: boolean;
  };
}

export async function verifyAuthOrDemo(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const authHeader = req.headers.authorization;
  const isDemoHeader = req.headers['x-demo-mode'] === 'true';

  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    if (!token) {
      res.status(401).json({ error: 'Missing authentication token.' });
      return;
    }
    try {
      const decoded = await getFirebaseAdminAuth().verifyIdToken(token);
      req.user = {
        uid: decoded.uid,
        email: decoded.email,
        isDemo: false,
      };
      next();
      return;
    } catch {
      res.status(401).json({ error: 'Invalid or expired Firebase ID token.' });
      return;
    }
  }

  if (isDemoHeader) {
    req.user = {
      uid: 'demo-user',
      email: 'demo@handover.ai',
      isDemo: true,
    };
    next();
    return;
  }

  res.status(401).json({ error: 'Authentication required. Please sign in or use interactive demo mode.' });
}
