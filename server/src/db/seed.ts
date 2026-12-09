// Seeds clearly-labelled sample data for demonstration purposes, plus the
// 2027 monthly targets from the requirements document. Safe to run multiple
// times - it won't duplicate the targets (upsert) and only adds sample rows
// if none currently exist.
import { db, runMigrations } from './connection.js';

runMigrations();

function seedTargets() {
  // Jan 2027: £1,000 MRR / £5,000 GP -> Dec 2027: £12,000 MRR / £20,000 GP,
  // building up in a straight line across the year as a sensible starting
  // point. Fully editable afterwards on the Settings page.
  const insert = db.prepare(
    `INSERT INTO targets (month, mrr_target, gp_target, new_customers_target, meetings_target)
     VALUES (@month, @mrr_target, @gp_target, @new_customers_target, @meetings_target)
     ON CONFLICT(month) DO NOTHING`
  );
  const insertMany = db.transaction(() => {
    for (let m = 1; m <= 12; m++) {
      const month = `2027-${String(m).padStart(2, '0')}`;
      const mrr_target = Math.round(1000 + ((12000 - 1000) * (m - 1)) / 11);
      const gp_target = Math.round(5000 + ((20000 - 5000) * (m - 1)) / 11);
      insert.run({
        month,
        mrr_target,
        gp_target,
        new_customers_target: 1,
        meetings_target: 8,
      });
    }
  });
  insertMany();
  console.log('[seed] 2027 targets ready');
}

function seedSampleData() {
  const existing = (
    db.prepare('SELECT COUNT(*) AS count FROM prospects WHERE is_sample = 1').get() as {
      count: number;
    }
  ).count;
  if (existing > 0) {
    console.log('[seed] Sample prospects already present, skipping.');
    return;
  }

  const insertProspect = db.prepare(`
    INSERT INTO prospects (
      organisation_name, contact_name, job_title, sector, website, linkedin_url,
      email, phone, location, services_of_interest, lead_source,
      date_first_contacted, last_contact_date, stage, next_action, follow_up_date,
      notes, estimated_value, is_sample
    ) VALUES (
      @organisation_name, @contact_name, @job_title, @sector, @website, @linkedin_url,
      @email, @phone, @location, @services_of_interest, @lead_source,
      @date_first_contacted, @last_contact_date, @stage, @next_action, @follow_up_date,
      @notes, @estimated_value, 1
    )
  `);

  const today = new Date();
  const iso = (daysOffset: number) => {
    const d = new Date(today);
    d.setDate(d.getDate() + daysOffset);
    return d.toISOString().slice(0, 10);
  };

  const sampleProspects = [
    {
      organisation_name: '[SAMPLE] Bright Futures Charity',
      contact_name: 'Jamie Patel',
      job_title: 'Operations Director',
      sector: 'Charity / Not-for-profit',
      website: 'https://example.org',
      linkedin_url: 'https://linkedin.com/in/example-jamie',
      email: 'jamie@example.org',
      phone: '020 7946 0001',
      location: 'Manchester',
      services_of_interest: 'Managed IT support, Microsoft 365',
      lead_source: 'LinkedIn',
      date_first_contacted: iso(-30),
      last_contact_date: iso(-5),
      stage: 'Meeting booked',
      next_action: 'Send discovery call agenda',
      follow_up_date: iso(2),
      notes: 'Sample data: keen on reducing IT support costs; current provider contract ends in Q1.',
      estimated_value: 9000,
    },
    {
      organisation_name: '[SAMPLE] Harlow & Co Solicitors',
      contact_name: 'Priya Shah',
      job_title: 'Managing Partner',
      sector: 'Professional services',
      website: 'https://example.com',
      linkedin_url: 'https://linkedin.com/in/example-priya',
      email: 'priya@example.com',
      phone: '020 7946 0002',
      location: 'Leeds',
      services_of_interest: 'Cyber security, Compliance',
      lead_source: 'Referral',
      date_first_contacted: iso(-60),
      last_contact_date: iso(-20),
      stage: 'Proposal issued',
      next_action: 'Follow up on proposal',
      follow_up_date: iso(-1),
      notes: 'Sample data: concerned about cyber insurance requirements.',
      estimated_value: 15000,
    },
    {
      organisation_name: '[SAMPLE] Castlegate Medical Group',
      contact_name: 'Tom Reilly',
      job_title: 'Practice Manager',
      sector: 'Healthcare',
      website: 'https://example.net',
      linkedin_url: 'https://linkedin.com/in/example-tom',
      email: 'tom@example.net',
      phone: '020 7946 0003',
      location: 'Bristol',
      services_of_interest: 'Microsoft Copilot, Fractional CTO',
      lead_source: 'Webinar',
      date_first_contacted: iso(-10),
      last_contact_date: iso(-2),
      stage: 'Conversation started',
      next_action: 'Share Copilot case study',
      follow_up_date: iso(5),
      notes: 'Sample data: exploring AI tools to reduce admin time for clinicians.',
      estimated_value: 6000,
    },
    {
      organisation_name: '[SAMPLE] Northfield Academy Trust',
      contact_name: 'Sam Whitfield',
      job_title: 'IT Lead',
      sector: 'Education',
      website: 'https://example.edu',
      linkedin_url: 'https://linkedin.com/in/example-sam',
      email: 'sam@example.edu',
      phone: '020 7946 0004',
      location: 'Sheffield',
      services_of_interest: 'IT consultancy',
      lead_source: 'Cold outreach',
      date_first_contacted: iso(-3),
      last_contact_date: iso(-3),
      stage: 'Identified',
      next_action: 'Send introductory email',
      follow_up_date: iso(3),
      notes: 'Sample data: newly identified, no contact made yet.',
      estimated_value: 4000,
    },
  ];

  const insertMany = db.transaction((rows: typeof sampleProspects) => {
    for (const row of rows) insertProspect.run(row);
  });
  insertMany(sampleProspects);

  const prospectIds = (
    db.prepare("SELECT id, organisation_name FROM prospects WHERE is_sample = 1").all() as {
      id: number;
      organisation_name: string;
    }[]
  );
  const byName = Object.fromEntries(prospectIds.map((p) => [p.organisation_name, p.id]));

  const insertOpportunity = db.prepare(`
    INSERT INTO opportunities (
      prospect_id, organisation_name, contact_name, service, description,
      estimated_contract_value, estimated_mrr, estimated_gp, expected_close_date,
      probability, stage, next_action, follow_up_date, outcome, reason_lost, is_sample
    ) VALUES (
      @prospect_id, @organisation_name, @contact_name, @service, @description,
      @estimated_contract_value, @estimated_mrr, @estimated_gp, @expected_close_date,
      @probability, @stage, @next_action, @follow_up_date, @outcome, @reason_lost, 1
    )
  `);

  const sampleOpportunities = [
    {
      prospect_id: byName['[SAMPLE] Harlow & Co Solicitors'] ?? null,
      organisation_name: '[SAMPLE] Harlow & Co Solicitors',
      contact_name: 'Priya Shah',
      service: 'Cyber security',
      description: 'Cyber Essentials Plus certification plus ongoing monitoring.',
      estimated_contract_value: 15000,
      estimated_mrr: 950,
      estimated_gp: 4200,
      expected_close_date: iso(10),
      probability: 60,
      stage: 'Proposal issued',
      next_action: 'Follow up on proposal',
      follow_up_date: iso(-1),
      outcome: null,
      reason_lost: null,
    },
    {
      prospect_id: byName['[SAMPLE] Bright Futures Charity'] ?? null,
      organisation_name: '[SAMPLE] Bright Futures Charity',
      contact_name: 'Jamie Patel',
      service: 'Managed IT support',
      description: 'Full managed support contract for 25 users.',
      estimated_contract_value: 9000,
      estimated_mrr: 750,
      estimated_gp: 2800,
      expected_close_date: iso(20),
      probability: 50,
      stage: 'Qualified opportunity',
      next_action: 'Arrange discovery session',
      follow_up_date: iso(2),
      outcome: null,
      reason_lost: null,
    },
    {
      prospect_id: null,
      organisation_name: '[SAMPLE] Glendale Retail Group',
      contact_name: 'Alex Moreno',
      service: 'Microsoft 365',
      description: 'Migration to Microsoft 365 for 40 staff across 3 sites.',
      estimated_contract_value: 12000,
      estimated_mrr: 600,
      estimated_gp: 3000,
      expected_close_date: iso(-15),
      probability: 100,
      stage: 'Won',
      next_action: null,
      follow_up_date: null,
      outcome: 'Won',
      reason_lost: null,
    },
    {
      prospect_id: null,
      organisation_name: '[SAMPLE] Thornbury Logistics',
      contact_name: 'Dana Cole',
      service: 'IT consultancy',
      description: 'Infrastructure review and roadmap.',
      estimated_contract_value: 5000,
      estimated_mrr: 0,
      estimated_gp: 2000,
      expected_close_date: iso(-25),
      probability: 0,
      stage: 'Lost',
      next_action: null,
      follow_up_date: null,
      outcome: 'Lost',
      reason_lost: 'Budget allocated to another supplier',
    },
  ];

  const insertOpps = db.transaction((rows: typeof sampleOpportunities) => {
    for (const row of rows) insertOpportunity.run(row);
  });
  insertOpps(sampleOpportunities);

  const insertActivity = db.prepare(`
    INSERT INTO activities (activity_type, prospect_id, opportunity_id, activity_date, notes, is_sample)
    VALUES (@activity_type, @prospect_id, @opportunity_id, @activity_date, @notes, 1)
  `);

  const sampleActivities = [
    {
      activity_type: 'LinkedIn connection',
      prospect_id: byName['[SAMPLE] Castlegate Medical Group'] ?? null,
      opportunity_id: null,
      activity_date: iso(-10),
      notes: 'Sample data: connected after webinar attendance.',
    },
    {
      activity_type: 'Meeting booked',
      prospect_id: byName['[SAMPLE] Bright Futures Charity'] ?? null,
      opportunity_id: null,
      activity_date: iso(-5),
      notes: 'Sample data: discovery call booked for next week.',
    },
    {
      activity_type: 'Meeting completed',
      prospect_id: byName['[SAMPLE] Harlow & Co Solicitors'] ?? null,
      opportunity_id: null,
      activity_date: iso(-20),
      notes: 'Sample data: good first meeting, proposal requested.',
    },
    {
      activity_type: 'Proposal sent',
      prospect_id: byName['[SAMPLE] Harlow & Co Solicitors'] ?? null,
      opportunity_id: null,
      activity_date: iso(-18),
      notes: 'Sample data: proposal sent covering Cyber Essentials Plus.',
    },
  ];
  const insertActivities = db.transaction((rows: typeof sampleActivities) => {
    for (const row of rows) insertActivity.run(row);
  });
  insertActivities(sampleActivities);

  const insertLinkedinActivity = db.prepare(`
    INSERT INTO linkedin_activities (
      activity_date, activity_type, person_name, company_name, job_title, profile_url, prospect_id, notes, is_sample
    ) VALUES (
      @activity_date, @activity_type, @person_name, @company_name, @job_title, @profile_url, @prospect_id, @notes, 1
    )
  `);

  const sampleLinkedinActivities = [
    {
      activity_date: iso(-12),
      activity_type: 'Connection sent',
      person_name: 'Sample Contact A',
      company_name: 'Castlegate Medical Group',
      job_title: 'Practice Manager',
      profile_url: 'https://www.linkedin.com/in/sample-contact-a',
      prospect_id: byName['[SAMPLE] Castlegate Medical Group'] ?? null,
      notes: 'Sample data: sent after webinar attendance.',
    },
    {
      activity_date: iso(-10),
      activity_type: 'Connection accepted',
      person_name: 'Sample Contact A',
      company_name: 'Castlegate Medical Group',
      job_title: 'Practice Manager',
      profile_url: 'https://www.linkedin.com/in/sample-contact-a',
      prospect_id: byName['[SAMPLE] Castlegate Medical Group'] ?? null,
      notes: 'Sample data.',
    },
    {
      activity_date: iso(-9),
      activity_type: 'Message sent',
      person_name: 'Sample Contact A',
      company_name: 'Castlegate Medical Group',
      job_title: 'Practice Manager',
      profile_url: 'https://www.linkedin.com/in/sample-contact-a',
      prospect_id: byName['[SAMPLE] Castlegate Medical Group'] ?? null,
      notes: 'Sample data: introduced managed IT support services.',
    },
    {
      activity_date: iso(-6),
      activity_type: 'Reply received',
      person_name: 'Sample Contact B',
      company_name: 'Bright Futures Charity',
      job_title: 'Operations Lead',
      profile_url: 'https://www.linkedin.com/in/sample-contact-b',
      prospect_id: byName['[SAMPLE] Bright Futures Charity'] ?? null,
      notes: 'Sample data: asked about Cyber Essentials for charities.',
    },
  ];
  const insertLinkedinActivities = db.transaction((rows: typeof sampleLinkedinActivities) => {
    for (const row of rows) insertLinkedinActivity.run(row);
  });
  insertLinkedinActivities(sampleLinkedinActivities);

  console.log('[seed] Sample prospects, opportunities and activities created (all labelled [SAMPLE]).');
}

function seedPlannerAndMarketing() {
  const existing = (
    db.prepare('SELECT COUNT(*) AS count FROM planner_tasks WHERE is_sample = 1').get() as {
      count: number;
    }
  ).count;
  if (existing > 0) {
    console.log('[seed] Sample planner/marketing data already present, skipping.');
    return;
  }

  const today = new Date();
  const iso = (daysOffset: number) => {
    const d = new Date(today);
    d.setDate(d.getDate() + daysOffset);
    return d.toISOString().slice(0, 10);
  };

  const insertTask = db.prepare(`
    INSERT INTO planner_tasks (title, task_type, status, priority, due_date, notes, is_sample)
    VALUES (@title, @task_type, @status, @priority, @due_date, @notes, 1)
  `);
  const sampleTasks = [
    {
      title: '[SAMPLE] Follow up with Harlow & Co Solicitors on proposal',
      task_type: 'Proposal to follow up',
      status: 'Pending',
      priority: 'High',
      due_date: iso(-1),
      notes: 'Sample data: proposal sent, awaiting response.',
    },
    {
      title: '[SAMPLE] Arrange discovery call with Bright Futures Charity',
      task_type: 'Meeting to arrange',
      status: 'Pending',
      priority: 'Medium',
      due_date: iso(2),
      notes: 'Sample data: next step after initial conversation.',
    },
    {
      title: '[SAMPLE] Draft LinkedIn post on cyber security basics',
      task_type: 'Marketing activity',
      status: 'Completed',
      priority: 'Low',
      due_date: iso(-4),
      notes: 'Sample data: completed task shown for demonstration.',
    },
  ];
  const insertTasks = db.transaction((rows: typeof sampleTasks) => {
    for (const row of rows) insertTask.run(row);
  });
  insertTasks(sampleTasks);

  const insertCampaign = db.prepare(`
    INSERT INTO campaigns (
      name, target_audience, target_sector, service, start_date, end_date, status,
      leads_generated, meetings_generated, opportunities_generated, customers_won, notes, is_sample
    ) VALUES (
      @name, @target_audience, @target_sector, @service, @start_date, @end_date, @status,
      @leads_generated, @meetings_generated, @opportunities_generated, @customers_won, @notes, 1
    )
  `);
  const campaignInfo = insertCampaign.run({
    name: '[SAMPLE] Cyber security for charities campaign',
    target_audience: 'Charity operations and finance leads',
    target_sector: 'Charity / Not-for-profit',
    service: 'Cyber security',
    start_date: iso(-20),
    end_date: iso(10),
    status: 'Active',
    leads_generated: 6,
    meetings_generated: 2,
    opportunities_generated: 1,
    customers_won: 0,
    notes: 'Sample data: LinkedIn-led awareness campaign ahead of Cyber Essentials renewal season.',
  });

  const insertContent = db.prepare(`
    INSERT INTO content_items (title, body, platform, status, scheduled_date, campaign_id, is_sample)
    VALUES (@title, @body, @platform, @status, @scheduled_date, @campaign_id, 1)
  `);
  const sampleContent = [
    {
      title: '[SAMPLE] 5 cyber security basics every charity should have in place',
      body: 'Sample data: a warm, practical post sharing quick wins for small charity teams, linking to a free review offer.',
      platform: 'LinkedIn',
      status: 'Draft',
      scheduled_date: iso(3),
      campaign_id: campaignInfo.lastInsertRowid,
    },
    {
      title: '[SAMPLE] Client story: supporting a growing medical practice with Copilot',
      body: 'Sample data: short case-study style post on how Microsoft Copilot saved admin time for a healthcare client.',
      platform: 'LinkedIn',
      status: 'Idea',
      scheduled_date: null,
      campaign_id: null,
    },
  ];
  const insertContents = db.transaction((rows: typeof sampleContent) => {
    for (const row of rows) insertContent.run(row);
  });
  insertContents(sampleContent);

  console.log('[seed] Sample planner tasks, a campaign and content ideas created (all labelled [SAMPLE]).');
}

seedTargets();
seedSampleData();
seedPlannerAndMarketing();
console.log('[seed] Done.');
