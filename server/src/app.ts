import express from 'express';
import cors from 'cors';
import { targetsRouter } from './routes/targets.js';
import { prospectsRouter } from './routes/prospects.js';
import { opportunitiesRouter } from './routes/opportunities.js';
import { activitiesRouter } from './routes/activities.js';
import { dashboardRouter } from './routes/dashboard.js';
import { sampleDataRouter } from './routes/sampleData.js';
import { plannerRouter } from './routes/planner.js';
import { marketingRouter } from './routes/marketing.js';
import { advisorRouter } from './routes/advisor.js';
import { linkedinRouter } from './routes/linkedin.js';

// Building the Express app in its own module (separate from index.ts, which
// starts the actual listener) means tests can import and exercise the app
// without needing a real network port.
export function createApp() {
  const app = express();
  app.use(cors());
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  app.use('/api/targets', targetsRouter);
  app.use('/api/prospects', prospectsRouter);
  app.use('/api/opportunities', opportunitiesRouter);
  app.use('/api/activities', activitiesRouter);
  app.use('/api/dashboard', dashboardRouter);
  app.use('/api/sample-data', sampleDataRouter);
  app.use('/api/planner', plannerRouter);
  app.use('/api/marketing', marketingRouter);
  app.use('/api/advisor', advisorRouter);
  app.use('/api/linkedin', linkedinRouter);

  app.use((err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    console.error(err);
    res.status(500).json({ error: 'Something went wrong on the server.' });
  });

  return app;
}
