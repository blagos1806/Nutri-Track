import { Router } from 'express';
import {
  generateWorkoutPlanHandler as generateWorkoutPlan,
  getWorkoutPlanHandler as getWorkoutPlan,
  listWorkoutPlansHandler as listWorkoutPlans,
  deleteWorkoutPlanHandler as deleteWorkoutPlan,
  activateWorkoutPlanHandler as activateWorkoutPlan,
  renameWorkoutPlanHandler as renameWorkoutPlan,
  generateDietPlanHandler as generateDietPlan,
  getDietPlanHandler as getDietPlan,
  listDietPlansHandler as listDietPlans,
  deleteDietPlanHandler as deleteDietPlan,
  activateDietPlanHandler as activateDietPlan,
  renameDietPlanHandler as renameDietPlan,
  generateCalisthenicsPlanHandler as generateCalisthenicsPlan,
  getCalisthenicsPlanHandler as getCalisthenicsPlan,
  listCalisthenicsPlansHandler as listCalisthenicsPlans,
  deleteCalisthenicsPlanHandler as deleteCalisthenicsPlan,
  activateCalisthenicsPlanHandler as activateCalisthenicsPlan,
  renameCalisthenicsPlanHandler as renameCalisthenicsPlan,
} from '../controllers/planController';
import { authenticate } from '../middleware/auth';

const router = Router();
router.use(authenticate);

router.post('/workout/generate', generateWorkoutPlan);
router.get('/workout/all', listWorkoutPlans);   // must be before /workout/:id
router.get('/workout', getWorkoutPlan);
router.delete('/workout/:id', deleteWorkoutPlan);
router.put('/workout/:id/activate', activateWorkoutPlan);
router.patch('/workout/:id/rename', renameWorkoutPlan);

router.post('/diet/generate', generateDietPlan);
router.get('/diet/all', listDietPlans);
router.get('/diet', getDietPlan);
router.delete('/diet/:id', deleteDietPlan);
router.put('/diet/:id/activate', activateDietPlan);
router.patch('/diet/:id/rename', renameDietPlan);

router.post('/calisthenics/generate', generateCalisthenicsPlan);
router.get('/calisthenics/all', listCalisthenicsPlans);
router.get('/calisthenics', getCalisthenicsPlan);
router.delete('/calisthenics/:id', deleteCalisthenicsPlan);
router.put('/calisthenics/:id/activate', activateCalisthenicsPlan);
router.patch('/calisthenics/:id/rename', renameCalisthenicsPlan);

export default router;
