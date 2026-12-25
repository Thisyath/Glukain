import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { env } from '../config/env';
import { chatService } from '../services/chat.service';
import { authJwt } from '../middlewares/authJwt';
import { requirePatient } from '../middlewares/requirePatient';
import { validate } from '../middlewares/validate';

const router = Router();

router.use(authJwt, requirePatient);

const messageSchema = z.object({
  content: z
    .string()
    .trim()
    .min(1, 'Pesan tidak boleh kosong')
    .max(
      env.chat.maxMessageLength,
      `Pesan maksimal ${env.chat.maxMessageLength} karakter`
    ),
  conversationId: z.string().uuid().optional(),
});

router.get('/conversations', authJwt, async (req: Request, res: Response) => {
  try {
    const data = await chatService.listConversations(req.user!.id);
    res.json({ data });
  } catch (error: any) {
    res.status(error.status || 500).json({
      error: { code: error.code || 'INTERNAL_ERROR', message: error.message },
    });
  }
});

router.get('/conversations/:id/messages', authJwt, async (req: Request, res: Response) => {
  try {
    const data = await chatService.getMessages(req.user!.id, req.params.id);
    res.json({ data });
  } catch (error: any) {
    res.status(error.status || 500).json({
      error: { code: error.code || 'INTERNAL_ERROR', message: error.message },
    });
  }
});

router.post('/messages', authJwt, validate(messageSchema), async (req: Request, res: Response) => {
  try {
    const data = await chatService.send(req.user!.id, req.body.content, req.body.conversationId);
    res.status(201).json({ data });
  } catch (error: any) {
    res.status(error.status || 500).json({
      error: { code: error.code || 'INTERNAL_ERROR', message: error.message },
    });
  }
});

router.delete('/conversations/:id', authJwt, async (req: Request, res: Response) => {
  try {
    await chatService.deleteConversation(req.user!.id, req.params.id);
    res.status(204).send();
  } catch (error: any) {
    res.status(error.status || 500).json({
      error: { code: error.code || 'INTERNAL_ERROR', message: error.message },
    });
  }
});

router.delete('/conversations', authJwt, async (req: Request, res: Response) => {
  try {
    await chatService.clearAll(req.user!.id);
    res.status(204).send();
  } catch (error: any) {
    res.status(error.status || 500).json({
      error: { code: error.code || 'INTERNAL_ERROR', message: error.message },
    });
  }
});

export default router;