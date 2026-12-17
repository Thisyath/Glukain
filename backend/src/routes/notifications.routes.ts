import { Router, Request, Response } from 'express';
import { authJwt } from '../middlewares/authJwt';
import { requirePatient } from '../middlewares/requirePatient';
import { notificationService } from '../services/notification.service';

const router = Router();

router.use(authJwt, requirePatient);

router.get('/', async (req: Request, res: Response) => {
  try {
    const type = req.query.type as string | undefined;
    const unread = req.query.unread === 'true';
    const page = parseInt((req.query.page as string) || '1', 10);
    const limit = parseInt((req.query.limit as string) || '20', 10);
    const data = await notificationService.list(req.user!.id, type, unread, page, limit);
    res.json({ data });
  } catch (error: any) {
    res.status(error.status || 500).json({ error: { code: error.code || 'INTERNAL_ERROR', message: error.message } });
  }
});

router.get('/unread-count', async (req: Request, res: Response) => {
  try {
    const count = await notificationService.unreadCount(req.user!.id);
    res.json({ data: { count } });
  } catch (error: any) {
    res.status(error.status || 500).json({ error: { code: error.code || 'INTERNAL_ERROR', message: error.message } });
  }
});

router.patch('/:id/read', async (req: Request, res: Response) => {
  try {
    await notificationService.markRead(req.user!.id, req.params.id);
    res.status(204).send();
  } catch (error: any) {
    res.status(error.status || 500).json({ error: { code: error.code || 'INTERNAL_ERROR', message: error.message } });
  }
});

router.post('/read-all', async (req: Request, res: Response) => {
  try {
    await notificationService.readAll(req.user!.id);
    res.status(204).send();
  } catch (error: any) {
    res.status(error.status || 500).json({ error: { code: error.code || 'INTERNAL_ERROR', message: error.message } });
  }
});

export default router;
