import { Router } from 'express';
import models from './models.js';
import inference from './inference.js';

const router = Router();

router.use('/models', models);
router.use('/inference', inference);

export default router;
