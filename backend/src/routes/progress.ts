import { Router } from 'express';
import { getProgress, logProgress, updateProgress, getProgressStats } from '../controllers/progressController';
import { authenticate } from '../middleware/auth';

const router = Router();
router.use(authenticate);

router.get('/stats', getProgressStats);
router.get('/', getProgress);
router.post('/', logProgress);
router.put('/:date', updateProgress);

export default router;
