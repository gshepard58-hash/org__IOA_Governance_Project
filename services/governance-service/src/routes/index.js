import { Router } from 'express';
import policies from './policies.js';

const router = Router();

router.use('/policies', policies);

export default router;
