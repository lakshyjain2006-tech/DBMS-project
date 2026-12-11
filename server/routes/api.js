import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import * as auth from '../controllers/auth.js';
import * as contacts from '../controllers/contacts.js';
import * as categories from '../controllers/categories.js';
import * as reports from '../controllers/reports.js';
import { authenticate } from '../middleware/auth.js';
import { upload } from '../utils/http.js';

const api = Router();
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, limit: 30,
  standardHeaders: 'draft-8', legacyHeaders: false,
  message: { error: { message: 'Too many attempts. Try again in 15 minutes.' } },
});
const photoUpload = upload(5 * 1024 * 1024).single('photo');

api.post('/auth/register', authLimiter, auth.register);
api.post('/auth/login', authLimiter, auth.login);
api.post('/auth/demo', authLimiter, auth.demo);
api.post('/auth/logout', auth.logout);
api.use(authenticate);

api.get('/auth/me', auth.me);
api.patch('/auth/me', auth.updateProfile);
api.patch('/auth/password', authLimiter, auth.changePassword);
api.get('/categories', categories.list);
api.post('/categories', categories.create);
api.put('/categories/:id', categories.update);
api.delete('/categories/:id', categories.remove);

api.get('/contacts', contacts.list);
api.post('/contacts', photoUpload, contacts.create);
api.get('/contacts/export', contacts.exportCsv);
api.post('/contacts/import', upload(2 * 1024 * 1024).single('file'), contacts.importCsv);
api.post('/contacts/bulk-delete', contacts.bulkRemove);
api.get('/contacts/photos/:name', contacts.sendPhoto);
api.get('/contacts/:id', contacts.detail);
api.put('/contacts/:id', photoUpload, contacts.update);
api.delete('/contacts/:id', contacts.remove);
api.patch('/contacts/:id/favorite', contacts.favorite);

api.get('/dashboard/stats', reports.dashboard);
api.get('/dashboard/recent', reports.dashboardRecent);
api.get('/dashboard/birthdays', reports.dashboardBirthdays);
api.get('/analytics', reports.getAnalytics);
api.get('/reports/:report', reports.getReport);
api.get('/activity', reports.getReport);

export default api;
