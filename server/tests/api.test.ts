import { describe, it, expect, afterAll, beforeAll } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

// Point the app at a throwaway SQLite file for this test run, before any
// module that opens the database is imported.
const tmpDbPath = path.join(os.tmpdir(), `command-centre-test-${Date.now()}.sqlite3`);
process.env.DATABASE_PATH = tmpDbPath;

const { runMigrations } = await import('../src/db/connection.js');
const { createApp } = await import('../src/app.js');
const supertestModule = await import('supertest');
const request = supertestModule.default;

runMigrations();
const app = createApp();

afterAll(() => {
  for (const suffix of ['', '-wal', '-shm', '-journal']) {
    const file = tmpDbPath + suffix;
    if (fs.existsSync(file)) fs.rmSync(file);
  }
});

describe('health check', () => {
  it('responds with ok', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
  });
});

describe('targets', () => {
  it('creates and reads back a monthly target', async () => {
    const put = await request(app)
      .put('/api/targets/2027-01')
      .send({ mrr_target: 1000, gp_target: 5000, new_customers_target: 1, meetings_target: 8 });
    expect(put.status).toBe(200);
    expect(put.body.mrr_target).toBe(1000);

    const get = await request(app).get('/api/targets/2027-01');
    expect(get.status).toBe(200);
    expect(get.body.gp_target).toBe(5000);
  });

  it('rejects invalid target data', async () => {
    const res = await request(app).put('/api/targets/2027-02').send({ mrr_target: -5 });
    expect(res.status).toBe(400);
  });
});

describe('prospects', () => {
  let prospectId: number;

  it('creates a prospect', async () => {
    const res = await request(app).post('/api/prospects').send({
      organisation_name: 'Acme Testing Ltd',
      stage: 'Identified',
      sector: 'Commercial SME',
    });
    expect(res.status).toBe(201);
    expect(res.body.organisation_name).toBe('Acme Testing Ltd');
    prospectId = res.body.id;
  });

  it('rejects a prospect with no organisation name', async () => {
    const res = await request(app).post('/api/prospects').send({ stage: 'Identified' });
    expect(res.status).toBe(400);
  });

  it('lists active prospects and finds the new one', async () => {
    const res = await request(app).get('/api/prospects');
    expect(res.status).toBe(200);
    expect(res.body.some((p: any) => p.id === prospectId)).toBe(true);
  });

  it('updates a prospect', async () => {
    const res = await request(app)
      .put(`/api/prospects/${prospectId}`)
      .send({ stage: 'Meeting booked', next_action: 'Send agenda' });
    expect(res.status).toBe(200);
    expect(res.body.stage).toBe('Meeting booked');
  });

  it('archives a prospect so it no longer appears in the active list', async () => {
    const archive = await request(app)
      .patch(`/api/prospects/${prospectId}/archive`)
      .send({ archived: true });
    expect(archive.status).toBe(200);
    expect(archive.body.is_archived).toBe(1);

    const active = await request(app).get('/api/prospects');
    expect(active.body.some((p: any) => p.id === prospectId)).toBe(false);

    const archived = await request(app).get('/api/prospects?archived=true');
    expect(archived.body.some((p: any) => p.id === prospectId)).toBe(true);
  });
});

describe('opportunities', () => {
  let opportunityId: number;

  it('creates an opportunity', async () => {
    const res = await request(app).post('/api/opportunities').send({
      organisation_name: 'Acme Testing Ltd',
      service: 'Managed IT support',
      estimated_contract_value: 5000,
      estimated_mrr: 400,
      estimated_gp: 2000,
      stage: 'Qualified opportunity',
    });
    expect(res.status).toBe(201);
    opportunityId = res.body.id;
  });

  it('marks an opportunity as won', async () => {
    const res = await request(app)
      .put(`/api/opportunities/${opportunityId}`)
      .send({ stage: 'Won', outcome: 'Won', expected_close_date: '2027-01-15' });
    expect(res.status).toBe(200);
    expect(res.body.outcome).toBe('Won');
  });

  it('reflects won opportunity in the dashboard figures for that month', async () => {
    const res = await request(app).get('/api/dashboard?month=2027-01');
    expect(res.status).toBe(200);
    expect(res.body.actuals.mrr).toBeGreaterThanOrEqual(400);
    expect(res.body.actuals.newCustomers).toBeGreaterThanOrEqual(1);
  });
});

describe('activities', () => {
  it('logs an activity', async () => {
    const res = await request(app).post('/api/activities').send({
      activity_type: 'Call',
      activity_date: '2027-01-10',
      notes: 'Test call',
    });
    expect(res.status).toBe(201);
    expect(res.body.activity_type).toBe('Call');
  });

  it('rejects an activity with no type', async () => {
    const res = await request(app).post('/api/activities').send({ activity_date: '2027-01-10' });
    expect(res.status).toBe(400);
  });
});

describe('sample data', () => {
  it('reports sample data status and clears it', async () => {
    await request(app).post('/api/prospects').send({
      organisation_name: '[SAMPLE] Should be removed',
      stage: 'Identified',
    });
    // Mark it as sample directly since the API never sets is_sample itself
    // (only the seed script does) - simulate seeded sample data here.
    const { db } = await import('../src/db/connection.js');
    db.prepare("UPDATE prospects SET is_sample = 1 WHERE organisation_name = '[SAMPLE] Should be removed'").run();

    const status = await request(app).get('/api/sample-data/status');
    expect(status.body.hasSampleData).toBe(true);

    const clear = await request(app).post('/api/sample-data/clear');
    expect(clear.status).toBe(200);

    const statusAfter = await request(app).get('/api/sample-data/status');
    expect(statusAfter.body.hasSampleData).toBe(false);
  });
});

describe('weekly planner', () => {
  let taskId: number;

  it('creates a task', async () => {
    const res = await request(app).post('/api/planner/tasks').send({
      title: 'Call Acme Testing Ltd',
      task_type: 'Follow up conversation',
      priority: 'High',
      due_date: '2027-01-20',
    });
    expect(res.status).toBe(201);
    expect(res.body.status).toBe('Pending');
    taskId = res.body.id;
  });

  it('rejects a task with no title', async () => {
    const res = await request(app).post('/api/planner/tasks').send({ task_type: 'Other' });
    expect(res.status).toBe(400);
  });

  it('lists tasks and finds the new one', async () => {
    const res = await request(app).get('/api/planner/tasks');
    expect(res.status).toBe(200);
    expect(res.body.some((t: any) => t.id === taskId)).toBe(true);
  });

  it('reschedules a task', async () => {
    const res = await request(app)
      .patch(`/api/planner/tasks/${taskId}/reschedule`)
      .send({ due_date: '2027-01-25' });
    expect(res.status).toBe(200);
    expect(res.body.due_date).toBe('2027-01-25');
  });

  it('completes a task', async () => {
    const res = await request(app).patch(`/api/planner/tasks/${taskId}/complete`).send({});
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('Completed');
  });

  it('returns a weekly summary', async () => {
    const res = await request(app).get('/api/planner/summary');
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('pending');
    expect(res.body).toHaveProperty('completed');
  });

  it('generates a plan from recorded overdue follow-ups only', async () => {
    await request(app).post('/api/prospects').send({
      organisation_name: 'Overdue Test Co',
      stage: 'Identified',
      follow_up_date: '2020-01-01', // deliberately long overdue
    });
    const res = await request(app).post('/api/planner/generate').send({});
    expect(res.status).toBe(200);
    expect(res.body.tasksCreated).toBeGreaterThanOrEqual(1);
    expect(res.body.tasks.some((t: any) => t.title.includes('Overdue Test Co'))).toBe(true);
  });
});

describe('marketing hub', () => {
  let campaignId: number;

  it('creates a campaign', async () => {
    const res = await request(app).post('/api/marketing/campaigns').send({
      name: 'Spring Cyber Security Campaign',
      target_sector: 'Charity / Not-for-profit',
      service: 'Cyber security',
      status: 'Planned',
    });
    expect(res.status).toBe(201);
    campaignId = res.body.id;
  });

  it('rejects a campaign with no name', async () => {
    const res = await request(app).post('/api/marketing/campaigns').send({ status: 'Planned' });
    expect(res.status).toBe(400);
  });

  it('updates a campaign', async () => {
    const res = await request(app)
      .put(`/api/marketing/campaigns/${campaignId}`)
      .send({ status: 'Active', leads_generated: 3 });
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('Active');
    expect(res.body.leads_generated).toBe(3);
  });

  it('creates a content item linked to the campaign', async () => {
    const res = await request(app).post('/api/marketing/content').send({
      title: 'Why charities need Cyber Essentials',
      status: 'Draft',
      campaign_id: campaignId,
    });
    expect(res.status).toBe(201);
    expect(res.body.campaign_id).toBe(campaignId);
  });

  it('lists content filtered by campaign', async () => {
    const res = await request(app).get(`/api/marketing/content?campaign_id=${campaignId}`);
    expect(res.status).toBe(200);
    expect(res.body.length).toBeGreaterThanOrEqual(1);
  });
});

describe('AI business advisor', () => {
  it('reports AI provider status (unconfigured in tests)', async () => {
    const res = await request(app).get('/api/advisor/status');
    expect(res.status).toBe(200);
    expect(res.body.configured).toBe(false);
    expect(res.body.provider).toBeNull();
  });

  it('produces a rule-based analysis built from recorded data', async () => {
    const res = await request(app).post('/api/advisor/analyse');
    expect(res.status).toBe(200);
    expect(res.body.narrativeSource).toBe('rule-based');
    expect(res.body.aiNote).toMatch(/No AI provider is configured/);
    // Facts and metrics must be present and numeric - never invented strings.
    expect(typeof res.body.facts.totalActiveProspects).toBe('number');
    expect(typeof res.body.metrics.openPipelineValue).toBe('number');
    // Narrative sections should always contain at least one entry.
    expect(res.body.summary.length).toBeGreaterThan(0);
    expect(res.body.risks.length).toBeGreaterThan(0);
    expect(res.body.recommendedActions.length).toBeGreaterThan(0);
    expect(res.body.suggestedMarketingActivities.length).toBeGreaterThan(0);
  });

  it('reflects the won opportunity created earlier in the facts', async () => {
    const res = await request(app).post('/api/advisor/analyse');
    expect(res.status).toBe(200);
    expect(res.body.facts.totalWonOpportunities).toBeGreaterThanOrEqual(1);
  });
});

describe('LinkedIn activity tracking', () => {
  beforeAll(async () => {
    await request(app).post('/api/prospects').send({
      organisation_name: 'Linkedin Match Co',
      stage: 'Identified',
      sector: 'Commercial SME',
    });
  });

  it('logs a manual LinkedIn activity entry', async () => {
    const res = await request(app).post('/api/linkedin').send({
      activity_date: '2027-01-05',
      activity_type: 'Connection sent',
      person_name: 'Test Person',
      company_name: 'Test Co',
      profile_url: 'https://www.linkedin.com/in/test-person',
    });
    expect(res.status).toBe(201);
    expect(res.body.activity_type).toBe('Connection sent');
  });

  it('rejects an invalid activity type', async () => {
    const res = await request(app)
      .post('/api/linkedin')
      .send({ activity_date: '2027-01-05', activity_type: 'Not a real type' });
    expect(res.status).toBe(400);
  });

  it('lists entries with a summary count by type', async () => {
    const res = await request(app).get('/api/linkedin');
    expect(res.status).toBe(200);
    expect(res.body.activities.length).toBeGreaterThanOrEqual(1);
    expect(res.body.summary['Connection sent']).toBeGreaterThanOrEqual(1);
  });

  it('imports valid CSV-derived rows and reports invalid ones separately', async () => {
    const res = await request(app)
      .post('/api/linkedin/import')
      .send({
        rows: [
          { activity_date: '2027-01-06', activity_type: 'Message sent', person_name: 'Import Person' },
          { activity_date: '2027-01-07', activity_type: 'Not valid' },
        ],
      });
    expect(res.status).toBe(200);
    expect(res.body.imported).toBe(1);
    expect(res.body.failed).toBe(1);
    expect(res.body.errors[0].row).toBe(2);
  });

  it('auto-matches a manual entry to an existing prospect by company name', async () => {
    const res = await request(app).post('/api/linkedin').send({
      activity_date: '2027-01-08',
      activity_type: 'Connection accepted',
      person_name: 'Match Person',
      company_name: 'Linkedin Match Co',
    });
    expect(res.status).toBe(201);
    expect(res.body.prospect_id).toBeTruthy();
  });

  it('auto-matches an imported row to an existing prospect by company name and reports the match count', async () => {
    const res = await request(app)
      .post('/api/linkedin/import')
      .send({
        rows: [{ activity_date: '2027-01-09', activity_type: 'Message sent', company_name: 'Linkedin Match Co' }],
      });
    expect(res.status).toBe(200);
    expect(res.body.imported).toBe(1);
    expect(res.body.matchedToProspect).toBe(1);
  });

  it('edits an existing LinkedIn activity entry', async () => {
    const create = await request(app).post('/api/linkedin').send({
      activity_date: '2027-01-10',
      activity_type: 'Message sent',
      person_name: 'Original Name',
    });
    const id = create.body.id;
    const update = await request(app).put(`/api/linkedin/${id}`).send({
      activity_date: '2027-01-11',
      activity_type: 'Reply received',
      person_name: 'Updated Name',
    });
    expect(update.status).toBe(200);
    expect(update.body.activity_type).toBe('Reply received');
    expect(update.body.person_name).toBe('Updated Name');
  });

  it('returns 404 when editing a LinkedIn activity that does not exist', async () => {
    const res = await request(app)
      .put('/api/linkedin/999999')
      .send({ activity_date: '2027-01-12', activity_type: 'Message sent' });
    expect(res.status).toBe(404);
  });

  it('filters LinkedIn activities by date range', async () => {
    const res = await request(app).get('/api/linkedin?from=2027-01-10&to=2027-01-11');
    expect(res.status).toBe(200);
    expect(res.body.activities.every((a: any) => a.activity_date >= '2027-01-10' && a.activity_date <= '2027-01-11')).toBe(
      true
    );
  });

  it('generates daily LinkedIn ideas from recorded data', async () => {
    const res = await request(app).get('/api/linkedin/ideas');
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('whoToTarget');
    expect(res.body).toHaveProperty('whatToPost');
    expect(Array.isArray(res.body.generalTips)).toBe(true);
    expect(res.body.generalTips.length).toBeGreaterThan(0);
  });

  it('flags insufficient data for topic ideas when there is not enough recorded pipeline data', async () => {
    const res = await request(app).get('/api/linkedin/ideas?date=2020-01-01');
    expect(res.status).toBe(200);
    expect(typeof res.body.sufficientTopicData).toBe('boolean');
  });
});
