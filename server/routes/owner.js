import { Router } from 'express';
import { ownerCatalog, ownerMetrics, listBookings } from '../repositories/owner.js';
import { ApiError } from '../lib/validation.js';
import { previewDemoReset, resetDemoBookings } from '../services/demo-reset.js';
export function ownerRouter(db, clock, demoResetEnabled = false) {
  const router = Router();
  router.get('/owner/catalog', async (_req,res)=>res.json({ ...await ownerCatalog(db,clock()), demoResetEnabled }));
  router.use('/owner/reset-bookings', (req, res, next) => {
    res.set('Cache-Control', 'no-store');
    if (!demoResetEnabled) throw new ApiError(403, 'DEMO_RESET_DISABLED', 'Demo booking reset is disabled on this server.');
    if (req.method === 'POST' && (req.get('Sec-Fetch-Site') === 'cross-site' ||
      (req.get('Origin') && !['http://', 'https://'].some(scheme => req.get('Origin') === scheme + req.get('Host'))))) {
      throw new ApiError(403, 'RESET_ORIGIN_REJECTED', 'Open the Owner workspace on this server to reset demo bookings.');
    }
    next();
  });
  router.get('/owner/reset-bookings', async (_req,res)=>res.json(await previewDemoReset(db,clock())));
  router.post('/owner/reset-bookings', async (req,res)=>res.json(await resetDemoBookings(db,req.body,clock)));
  router.get('/bookings', async (_req,res)=>res.json(await listBookings(db)));
  router.get('/metrics', async (_req,res)=>res.json(await ownerMetrics(db,clock())));
  return router;
}
