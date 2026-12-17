import { Router, Request, Response } from 'express';
import { authJwt } from '../middlewares/authJwt';
import { requireAdmin } from '../middlewares/requireAdmin';
import { adminService } from '../services/admin.service';

const router = Router();

router.use(authJwt, requireAdmin);

function reasonRequired(res: Response, reason: any): boolean {
  if (!reason || !String(reason).trim()) {
    res.status(422).json({ error: { code: 'REASON_REQUIRED', message: 'Alasan wajib diisi' } });
    return true;
  }
  return false;
}

router.get('/users', async (req: Request, res: Response) => {
  try {
    const query = (req.query.query as string) || '';
    const page = parseInt((req.query.page as string) || '1', 10);
    const limit = parseInt((req.query.limit as string) || '20', 10);
    const data = await adminService.listUsers(query, page, limit);
    res.json({ data });
  } catch (error: any) {
    res.status(error.status || 500).json({ error: { code: error.code || 'INTERNAL_ERROR', message: error.message } });
  }
});

router.get('/users/:id', async (req: Request, res: Response) => {
  try {
    const data = await adminService.getUser(req.params.id);
    res.json({ data });
  } catch (error: any) {
    res.status(error.status || 500).json({ error: { code: error.code || 'INTERNAL_ERROR', message: error.message } });
  }
});

router.post('/users/:id/unlock', async (req: Request, res: Response) => {
  try {
    const reason = req.body?.reason;
    if (reasonRequired(res, reason)) return;
    await adminService.unlock(req.params.id, String(reason).trim(), req.user!.id, req.ip);
    res.status(204).send();
  } catch (error: any) {
    res.status(error.status || 500).json({ error: { code: error.code || 'INTERNAL_ERROR', message: error.message } });
  }
});

router.post('/users/:id/resend-verification', async (req: Request, res: Response) => {
  try {
    const reason = req.body?.reason;
    if (reasonRequired(res, reason)) return;
    await adminService.resendVerification(req.params.id, String(reason).trim(), req.user!.id, req.ip);
    res.status(202).json({ data: { message: 'Tautan verifikasi dikirim' } });
  } catch (error: any) {
    res.status(error.status || 500).json({ error: { code: error.code || 'INTERNAL_ERROR', message: error.message } });
  }
});

router.post('/users/:id/password-reset', async (req: Request, res: Response) => {
  try {
    const reason = req.body?.reason;
    if (reasonRequired(res, reason)) return;
    await adminService.passwordReset(req.params.id, String(reason).trim(), req.user!.id, req.ip);
    res.status(202).json({ data: { message: 'Tautan reset dikirim' } });
  } catch (error: any) {
    res.status(error.status || 500).json({ error: { code: error.code || 'INTERNAL_ERROR', message: error.message } });
  }
});

router.patch('/users/:id/subscription', async (req: Request, res: Response) => {
  try {
    const reason = req.body?.reason;
    if (reasonRequired(res, reason)) return;
    const action = req.body?.action;
    if (!action || !['EXTEND', 'CANCEL'].includes(action)) {
      return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Aksi tidak valid' } });
    }
    const data = await adminService.updateSubscription(
      req.params.id,
      { action, days: req.body?.days, orderId: req.body?.orderId, reason: String(reason).trim() },
      req.user!.id,
      req.ip
    );
    res.json({ data });
  } catch (error: any) {
    res.status(error.status || 500).json({ error: { code: error.code || 'INTERNAL_ERROR', message: error.message } });
  }
});

router.delete('/users/:id', async (req: Request, res: Response) => {
  try {
    const reason = req.body?.reason;
    if (reasonRequired(res, reason)) return;
    const confirmEmail = req.body?.confirmEmail;
    if (!confirmEmail) {
      return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Email konfirmasi wajib diisi' } });
    }
    await adminService.deleteUser(req.params.id, String(confirmEmail), String(reason).trim(), req.user!.id, req.ip);
    res.status(204).send();
  } catch (error: any) {
    res.status(error.status || 500).json({ error: { code: error.code || 'INTERNAL_ERROR', message: error.message } });
  }
});

router.get('/extraction-failures', async (req: Request, res: Response) => {
  try {
    const page = parseInt((req.query.page as string) || '1', 10);
    const limit = parseInt((req.query.limit as string) || '20', 10);
    const data = await adminService.extractionFailures(page, limit);
    res.json({ data });
  } catch (error: any) {
    res.status(error.status || 500).json({ error: { code: error.code || 'INTERNAL_ERROR', message: error.message } });
  }
});

router.get('/audit-logs', async (req: Request, res: Response) => {
  try {
    const page = parseInt((req.query.page as string) || '1', 10);
    const limit = parseInt((req.query.limit as string) || '20', 10);
    const data = await adminService.auditLogs({
      actorId: req.query.actorId as string,
      targetId: req.query.targetId as string,
      from: req.query.from as string,
      to: req.query.to as string,
      page,
      limit,
    });
    res.json({ data });
  } catch (error: any) {
    res.status(error.status || 500).json({ error: { code: error.code || 'INTERNAL_ERROR', message: error.message } });
  }
});

export default router;
