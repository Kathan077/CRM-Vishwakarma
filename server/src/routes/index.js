import { Router } from 'express';
import authRoutes from './auth.routes.js';
import companyRoutes from './company.routes.js';
import userRoutes from './user.routes.js';
import leadRoutes from './lead.routes.js';
import assignmentRuleRoutes from './assignmentRule.routes.js';
import contactRoutes from './contact.routes.js';
import customerRoutes from './customer.routes.js';
import followUpRoutes from './followUp.routes.js';
import productRoutes from './product.routes.js';
import quotationRoutes from './quotation.routes.js';
import orderRoutes from './order.routes.js';
import labelRoutes from './label.routes.js';
import dashboardRoutes from './dashboard.routes.js';
import masterOptionRoutes from './masterOption.routes.js';
import reportRoutes from './report.routes.js';
import whatsappRoutes from './whatsapp.routes.js';
import { mobileReadOnlyGuard } from '../middleware/mobileReadOnly.middleware.js';

const router = Router();

router.use(mobileReadOnlyGuard);

router.get('/health', (_req, res) => {
  res.status(200).json({
    success: true,
    message: 'Vishwakarma CRM API is healthy',
    timestamp: new Date().toISOString()
  });
});

router.use('/auth', authRoutes);
router.use('/companies', companyRoutes);
router.use('/users', userRoutes);
router.use('/leads', leadRoutes);
router.use('/assignment-rules', assignmentRuleRoutes);
router.use('/contacts', contactRoutes);
router.use('/customers', customerRoutes);
router.use('/follow-ups', followUpRoutes);
router.use('/products', productRoutes);
router.use('/quotations', quotationRoutes);
router.use('/orders', orderRoutes);
router.use('/labels', labelRoutes);
router.use('/master-options', masterOptionRoutes);
router.use('/dashboard', dashboardRoutes);
router.use('/reports', reportRoutes);
router.use('/whatsapp', whatsappRoutes);

export default router;

