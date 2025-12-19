import express from 'express';
import * as paymentController from '../controllers/paymentController.js';

const router = express.Router();

router.post('/checkout-session', paymentController.createCheckoutSession);
router.post('/portal-session', paymentController.createPortalSession);
router.get('/subscription-status', paymentController.getSubscriptionStatus);
router.post('/cancel-subscription', paymentController.cancelSubscription);
// Webhook needs raw body, usually handled in index.ts before body parser or via specific middleware
// We'll expose it here but index.ts needs to route it correctly or handle raw body


export default router;
