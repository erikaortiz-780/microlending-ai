import { Router } from 'express';
import Anthropic from '@anthropic-ai/sdk';
import { getMcpClient } from './mcpClient.js';
import { runCached } from './queryCache.js';

const router = Router();
const ORG = 'microlending-prod';

let anthropic = null;
function getAnthropic() {
  if (!anthropic) anthropic = new Anthropic();
  return anthropic;
}

async function runQuery(client, soql) {
  return runCached(soql, async () => {
    try {
      const result = await client.callTool({
        name: 'run_soql_query',
        arguments: { query: soql, usernameOrAlias: ORG, directory: process.cwd() },
      });
      const text = Array.isArray(result.content)
        ? result.content.map((c) => c.text ?? '').join('')
        : String(result.content ?? '');
      console.log('[dashboard] raw MCP text (first 200):', text.slice(0, 200));
      const jsonStart = text.indexOf('{');
      if (jsonStart === -1) {
        console.warn('[dashboard] no JSON found in result for SOQL:', soql.slice(0, 80));
        return null;
      }
      return JSON.parse(text.slice(jsonStart));
    } catch (err) {
      console.error('[dashboard] runQuery failed:', err.message, '\nSOQL:', soql.slice(0, 120));
      return null;
    }
  });
}

function cnt(result, field = 'cnt') {
  if (!result?.records?.length) return 0;
  return Number(result.records[0][field] ?? 0);
}

function toMonthly(result, valueField = 'cnt') {
  if (!result?.records) return [];
  return result.records
    .map((r) => ({
      year: Number(r.y ?? r.CALENDAR_YEAR ?? 0),
      month: Number(r.m ?? r.CALENDAR_MONTH ?? 0),
      count: Number(r[valueField] ?? 0),
    }))
    .filter((r) => r.year > 0 && r.month > 0);
}

function toCumulative(monthly) {
  let running = 0;
  return monthly.map((m) => {
    running += m.count;
    return { ...m, cumulative: running };
  });
}

function momChange(monthly) {
  if (!monthly || monthly.length < 2) return { change: 0, pct: null };
  const cur = monthly[monthly.length - 1].count ?? 0;
  const prev = monthly[monthly.length - 2].count ?? 0;
  const change = cur - prev;
  const pct = prev > 0 ? (change / prev) * 100 : null;
  return { change, pct };
}

function ytdCount(monthly) {
  const now = new Date();
  const currentYear = now.getFullYear();
  return monthly.filter((m) => m.year === currentYear).reduce((s, m) => s + m.count, 0);
}

function currentMonthCount(monthly) {
  const now = new Date();
  const m = monthly.find((x) => x.year === now.getFullYear() && x.month === now.getMonth() + 1);
  return m?.count ?? 0;
}

// ---------------------------------------------------------------------------
// GET /data — all Salesforce metrics in one parallel batch
// ---------------------------------------------------------------------------
router.get('/data', async (req, res) => {
  try {
    const client = await getMcpClient();

    const Q = {
      // Growth
      jetaCurrent: `SELECT COUNT(Id) cnt FROM Contact WHERE Is_JETA__c = true AND JST_Jeta_Status__c = 'Active' AND Status__c = 'Active' AND JST_Id__c != null AND (NOT FirstName LIKE '%test%') AND (NOT LastName LIKE '%test%') AND (NOT FirstName LIKE '%JETA%') AND (NOT LastName LIKE '%JETA%') AND Account.Name NOT IN ('Individual', 'Anonymous Household')`,
      jetaTrend: `SELECT COUNT(Id) cnt, CALENDAR_MONTH(JST_JETA_Completion_Date__c) m, CALENDAR_YEAR(JST_JETA_Completion_Date__c) y FROM Contact WHERE Is_JETA__c = true AND JST_JETA_Completion_Date__c != null GROUP BY CALENDAR_MONTH(JST_JETA_Completion_Date__c), CALENDAR_YEAR(JST_JETA_Completion_Date__c) ORDER BY CALENDAR_YEAR(JST_JETA_Completion_Date__c), CALENDAR_MONTH(JST_JETA_Completion_Date__c)`,
      jetasWeekNow: `SELECT COUNT(Id) cnt FROM Contact WHERE Is_JETA__c = true AND JST_JETA_Completion_Date__c = THIS_WEEK`,
      jetasWeekLast: `SELECT COUNT(Id) cnt FROM Contact WHERE Is_JETA__c = true AND JST_JETA_Completion_Date__c = LAST_WEEK`,
      clientCurrent: `SELECT COUNT(Id) cnt FROM Contact WHERE (JST_Biz_Capital__c = 'Active' OR JST_Biz_Capital__c = 'Grace') AND JST_Id__c != null AND (NOT FirstName LIKE '%test%') AND (NOT LastName LIKE '%test%') AND (NOT FirstName LIKE '%JETA%') AND (NOT LastName LIKE '%JETA%')`,
      clientTrend: `SELECT COUNT(Id) cnt, CALENDAR_MONTH(Start_Date__c) m, CALENDAR_YEAR(Start_Date__c) y FROM Contact WHERE Is_JETA__c = false AND Start_Date__c != null AND JST_Id__c != null GROUP BY CALENDAR_MONTH(Start_Date__c), CALENDAR_YEAR(Start_Date__c) ORDER BY CALENDAR_YEAR(Start_Date__c), CALENDAR_MONTH(Start_Date__c)`,
      clientsWeekNow: `SELECT COUNT(Id) cnt FROM Contact WHERE (JST_Biz_Capital__c = 'Active' OR JST_Biz_Capital__c = 'Grace') AND JST_Id__c != null AND Start_Date__c = THIS_WEEK AND (NOT FirstName LIKE '%test%') AND (NOT LastName LIKE '%test%') AND (NOT FirstName LIKE '%JETA%') AND (NOT LastName LIKE '%JETA%')`,
      clientsWeekLast: `SELECT COUNT(Id) cnt FROM Contact WHERE (JST_Biz_Capital__c = 'Active' OR JST_Biz_Capital__c = 'Grace') AND JST_Id__c != null AND Start_Date__c = LAST_WEEK AND (NOT FirstName LIKE '%test%') AND (NOT LastName LIKE '%test%') AND (NOT FirstName LIKE '%JETA%') AND (NOT LastName LIKE '%JETA%')`,
      leadsMonth: `SELECT COUNT(Id) cnt FROM Lead WHERE CreatedDate = THIS_MONTH AND (NOT Name LIKE '%test%')`,
      leadsWeekNow: `SELECT COUNT(Id) cnt FROM Lead WHERE CreatedDate = THIS_WEEK AND (NOT Name LIKE '%test%')`,
      leadsWeekLast: `SELECT COUNT(Id) cnt FROM Lead WHERE CreatedDate = LAST_WEEK AND (NOT Name LIKE '%test%')`,
      leadsYtd: `SELECT COUNT(Id) cnt FROM Lead WHERE CreatedDate = THIS_YEAR AND (NOT Name LIKE '%test%')`,
      leadsTrend: `SELECT COUNT(Id) cnt, CALENDAR_MONTH(CreatedDate) m, CALENDAR_YEAR(CreatedDate) y FROM Lead WHERE CreatedDate = LAST_N_MONTHS:12 AND (NOT Name LIKE '%test%') GROUP BY CALENDAR_MONTH(CreatedDate), CALENDAR_YEAR(CreatedDate) ORDER BY CALENDAR_YEAR(CreatedDate), CALENDAR_MONTH(CreatedDate)`,
      trainingCurrent: `SELECT COUNT(Id) cnt FROM Contact WHERE Is_JETA__c = true AND JST_Jeta_Program__c != null AND JST_Jeta_Status__c != 'Active'`,

      // Pipeline
      waitingCurrent: `SELECT COUNT(Id) cnt FROM Contact WHERE Is_JETA__c = true AND JST_Jeta_Program__c = 'Completed' AND JST_Jeta_Status__c IN ('Pending', 'Inactive') AND JST_Biz_Capital__c IN ('Never has loan', 'Inactive') AND (Description != 'Inactive Lista Roja' OR Description = null) AND (NOT LastName LIKE '%test%')`,
      wcCurrent: `SELECT COUNT(Id) cnt FROM Contact WHERE Is_JETA__c = true AND JST_WC_Status__c = 'Active' AND JST_Id__c != null AND AccountId IN (SELECT Id FROM Account WHERE JST_WC_Status__c = 'Active')`,
      wcTrend: `SELECT COUNT(Id) cnt, CALENDAR_MONTH(JST_WC_Join__c) m, CALENDAR_YEAR(JST_WC_Join__c) y FROM Account WHERE JST_WC_Join__c != null GROUP BY CALENDAR_MONTH(JST_WC_Join__c), CALENDAR_YEAR(JST_WC_Join__c) ORDER BY CALENDAR_YEAR(JST_WC_Join__c), CALENDAR_MONTH(JST_WC_Join__c)`,
      homebuyingCurrent: `SELECT COUNT(Id) cnt FROM Case WHERE Type = 'Phase 2 Homebuying' AND Status != 'Closed'`,
      homebuyingTrend: `SELECT COUNT(Id) cnt, CALENDAR_MONTH(CreatedDate) m, CALENDAR_YEAR(CreatedDate) y FROM Case WHERE Type = 'Phase 2 Homebuying' AND CreatedDate = LAST_N_MONTHS:12 GROUP BY CALENDAR_MONTH(CreatedDate), CALENDAR_YEAR(CreatedDate) ORDER BY CALENDAR_YEAR(CreatedDate), CALENDAR_MONTH(CreatedDate)`,
      supportTotal: `SELECT COUNT(Id) cnt FROM Contact WHERE Is_JETA__c = true AND JST_Jeta_Status__c = 'Active' AND Status__c = 'Active' AND JST_Id__c != null AND (NOT FirstName LIKE '%test%') AND (NOT LastName LIKE '%test%') AND (NOT FirstName LIKE '%JETA%') AND (NOT LastName LIKE '%JETA%') AND Account.Name NOT IN ('Individual', 'Anonymous Household')`,
      supportWithPlan: `SELECT COUNT(Id) cnt FROM Contact WHERE Is_JETA__c = true AND JST_Jeta_Status__c = 'Active' AND Status__c = 'Active' AND JST_Id__c != null AND (NOT FirstName LIKE '%test%') AND (NOT LastName LIKE '%test%') AND (NOT FirstName LIKE '%JETA%') AND (NOT LastName LIKE '%JETA%') AND Account.Name NOT IN ('Individual', 'Anonymous Household') AND JST_Support_Plan__c LIKE 'https%'`,

      // Portfolio
      parTrend: `SELECT Date_Calculated__c, PAR_1_days__c, PAR_30_days__c, Loans_with_Late_Payment__c, Loans_30_Days_Late__c, Total_Loans__c FROM Trend__c ORDER BY Date_Calculated__c ASC LIMIT 100`,
      renewalTotal: `SELECT COUNT(Id) cnt FROM JST_Application__c WHERE Type__c = 'Renewal' AND CreatedDate = THIS_YEAR`,
      renewalGreen: `SELECT COUNT(Id) cnt FROM JST_Application__c WHERE Type__c = 'Renewal' AND JST_late_payment__c <= 1 AND CreatedDate = THIS_YEAR`,
      renewalTrendTotal: `SELECT COUNT(Id) cnt, CALENDAR_MONTH(CreatedDate) m, CALENDAR_YEAR(CreatedDate) y FROM JST_Application__c WHERE Type__c = 'Renewal' AND CreatedDate = LAST_N_MONTHS:12 GROUP BY CALENDAR_MONTH(CreatedDate), CALENDAR_YEAR(CreatedDate) ORDER BY CALENDAR_YEAR(CreatedDate), CALENDAR_MONTH(CreatedDate)`,
      renewalTrendGreen: `SELECT COUNT(Id) cnt, CALENDAR_MONTH(CreatedDate) m, CALENDAR_YEAR(CreatedDate) y FROM JST_Application__c WHERE Type__c = 'Renewal' AND JST_late_payment__c <= 1 AND CreatedDate = LAST_N_MONTHS:12 GROUP BY CALENDAR_MONTH(CreatedDate), CALENDAR_YEAR(CreatedDate) ORDER BY CALENDAR_YEAR(CreatedDate), CALENDAR_MONTH(CreatedDate)`,
      // Delinquency table — includes Id for Salesforce deep links
      delinquencyList: `SELECT Id, Name, IvytekTestPkg__Customer_Name_Text__c, IvytekTestPkg__BalanceNow__c, IvytekTestPkg__Days_Late__c, IvytekTestPkg__CurrentDueDate__c FROM IvytekTestPkg__Loan__c WHERE IvytekTestPkg__AccountStatusCode__c = 'Active' AND IvytekTestPkg__Days_Late__c > 0 ORDER BY IvytekTestPkg__Days_Late__c DESC LIMIT 200`,

      // Financial
      interestYtd: `SELECT SUM(IvytekTestPkg__InterestPaid__c) total FROM IvytekTestPkg__Transactions__c WHERE CreatedDate = THIS_YEAR`,
      interestTrend: `SELECT SUM(IvytekTestPkg__InterestPaid__c) total, CALENDAR_MONTH(CreatedDate) m, CALENDAR_YEAR(CreatedDate) y FROM IvytekTestPkg__Transactions__c WHERE CreatedDate = THIS_YEAR GROUP BY CALENDAR_MONTH(CreatedDate), CALENDAR_YEAR(CreatedDate) ORDER BY CALENDAR_YEAR(CreatedDate), CALENDAR_MONTH(CreatedDate)`,
      interestWeekNow: `SELECT SUM(IvytekTestPkg__InterestPaid__c) total FROM IvytekTestPkg__Transactions__c WHERE CreatedDate = THIS_WEEK`,
      interestWeekLast: `SELECT SUM(IvytekTestPkg__InterestPaid__c) total FROM IvytekTestPkg__Transactions__c WHERE CreatedDate = LAST_WEEK`,
      nsfMonth: `SELECT COUNT(Id) cnt FROM IvytekTestPkg__Transactions__c WHERE IvytekTestPkg__NSFChargesPaid__c > 0 AND CreatedDate = THIS_MONTH`,
      nsfWeekNow: `SELECT COUNT(Id) cnt FROM IvytekTestPkg__Transactions__c WHERE IvytekTestPkg__NSFChargesPaid__c > 0 AND CreatedDate = THIS_WEEK`,
      nsfWeekLast: `SELECT COUNT(Id) cnt FROM IvytekTestPkg__Transactions__c WHERE IvytekTestPkg__NSFChargesPaid__c > 0 AND CreatedDate = LAST_WEEK`,
      nsfTrend: `SELECT COUNT(Id) cnt, CALENDAR_MONTH(CreatedDate) m, CALENDAR_YEAR(CreatedDate) y FROM IvytekTestPkg__Transactions__c WHERE IvytekTestPkg__NSFChargesPaid__c > 0 AND CreatedDate = LAST_N_MONTHS:12 GROUP BY CALENDAR_MONTH(CreatedDate), CALENDAR_YEAR(CreatedDate) ORDER BY CALENDAR_YEAR(CreatedDate), CALENDAR_MONTH(CreatedDate)`,
      creditTotal: `SELECT COUNT(Id) cnt FROM IvytekTestPkg__Loan__c WHERE IvytekTestPkg__AccountStatusCode__c = 'Active' AND IvytekTestPkg__Days_Late__c = 0 AND IvytekTestPkg__BalanceNow__c > 0 AND (NOT IvytekTestPkg__Customer_Name_Text__c LIKE '%test%') AND (NOT IvytekTestPkg__Customer_Name_Text__c LIKE '%JETA%')`,
      creditOptedIn: `SELECT COUNT(Id) cnt FROM JST_Application__c WHERE JST_Credit_Bureau_Reporting__c = 'Accept' AND Loan__r.IvytekTestPkg__AccountStatusCode__c = 'Active' AND Loan__r.IvytekTestPkg__Days_Late__c = 0 AND Loan__r.IvytekTestPkg__BalanceNow__c > 0 AND Loan__c != null`,
      creditOptedInTrend: `SELECT COUNT(Id) cnt, CALENDAR_MONTH(Loan__r.IvytekTestPkg__SetUpDate__c) m, CALENDAR_YEAR(Loan__r.IvytekTestPkg__SetUpDate__c) y FROM JST_Application__c WHERE JST_Credit_Bureau_Reporting__c = 'Accept' AND Loan__c != null AND Loan__r.IvytekTestPkg__SetUpDate__c != null GROUP BY CALENDAR_MONTH(Loan__r.IvytekTestPkg__SetUpDate__c), CALENDAR_YEAR(Loan__r.IvytekTestPkg__SetUpDate__c) ORDER BY CALENDAR_YEAR(Loan__r.IvytekTestPkg__SetUpDate__c), CALENDAR_MONTH(Loan__r.IvytekTestPkg__SetUpDate__c) LIMIT 24`,
    };

    const keys = Object.keys(Q);
    const results = await Promise.all(keys.map((k) => runQuery(client, Q[k])));
    const d = Object.fromEntries(keys.map((k, i) => [k, results[i]]));

    // --- Compute derived values ---
    const jetaMonthly = toMonthly(d.jetaTrend);
    const clientMonthly = toMonthly(d.clientTrend);
    const wcMonthly = toMonthly(d.wcTrend);
    const leadsMonthly = toMonthly(d.leadsTrend);
    const nsfMonthly = toMonthly(d.nsfTrend);
    const interestMonthly = toMonthly(d.interestTrend, 'total');
    const homebuyingMonthly = toMonthly(d.homebuyingTrend);

    const parRecords = d.parTrend?.records ?? [];
    const latestPar = parRecords[parRecords.length - 1];
    const prevPar = parRecords.length >= 2 ? parRecords[parRecords.length - 2] : null;
    const par1Pct = Number(latestPar?.PAR_1_days__c ?? 0);
    const par30Pct = Number(latestPar?.PAR_30_days__c ?? 0);
    const par1Count = Number(latestPar?.Loans_with_Late_Payment__c ?? 0);
    const par30Count = Number(latestPar?.Loans_30_Days_Late__c ?? 0);
    const loansActive = Number(latestPar?.Total_Loans__c ?? 0);
    const prevPar1Pct = Number(prevPar?.PAR_1_days__c ?? 0);
    const prevPar30Pct = Number(prevPar?.PAR_30_days__c ?? 0);

    const rtTotal = toMonthly(d.renewalTrendTotal);
    const rtGreen = toMonthly(d.renewalTrendGreen);
    const renewalTrend = rtTotal.map((t) => {
      const g = rtGreen.find((x) => x.year === t.year && x.month === t.month);
      const green = g?.count ?? 0;
      return { year: t.year, month: t.month, total: t.count, green, count: t.count > 0 ? Math.round((green / t.count) * 100) : 0 };
    });

    const supportTotalVal = cnt(d.supportTotal);
    const supportWithPlanVal = cnt(d.supportWithPlan);
    const renewalTotalVal = cnt(d.renewalTotal);
    const renewalGreenVal = cnt(d.renewalGreen);
    const creditTotalVal = cnt(d.creditTotal);
    const creditOptedInVal = cnt(d.creditOptedIn);
    const interestYtdVal = Number(d.interestYtd?.records?.[0]?.total ?? 0);

    // Weekly comparison
    const leadsNow = cnt(d.leadsWeekNow);
    const leadsLast = cnt(d.leadsWeekLast);
    const jetasNow = cnt(d.jetasWeekNow);
    const jetasLast = cnt(d.jetasWeekLast);
    const clientsNow = cnt(d.clientsWeekNow);
    const clientsLast = cnt(d.clientsWeekLast);
    const nsfNow = cnt(d.nsfWeekNow);
    const nsfLast = cnt(d.nsfWeekLast);
    const intNow = Number(d.interestWeekNow?.records?.[0]?.total ?? 0);
    const intLast = Number(d.interestWeekLast?.records?.[0]?.total ?? 0);

    const parTrendData = parRecords.map((r) => ({
      date: r.Date_Calculated__c,
      par1: Number(r.PAR_1_days__c ?? 0),
      par30: Number(r.PAR_30_days__c ?? 0),
    }));

    res.json({
      timestamp: new Date().toISOString(),
      sfInstanceUrl: process.env.SF_INSTANCE_URL ?? '',

      // ── Growth ──
      totalJetas: {
        current: cnt(d.jetaCurrent),
        trend: toCumulative(jetaMonthly),
        mom: momChange(jetaMonthly),
        deltaPills: {
          wow: jetasNow,
          mom: currentMonthCount(jetaMonthly),
          ytd: ytdCount(jetaMonthly),
        },
      },
      totalClients: {
        current: cnt(d.clientCurrent),
        trend: toCumulative(clientMonthly),
        mom: momChange(clientMonthly),
        deltaPills: {
          wow: clientsNow,
          mom: currentMonthCount(clientMonthly),
          ytd: ytdCount(clientMonthly),
        },
      },
      newLeads: {
        current: cnt(d.leadsMonth),
        trend: leadsMonthly,
        deltaPills: {
          wow: leadsNow,
          mom: cnt(d.leadsMonth),
          ytd: cnt(d.leadsYtd),
        },
      },
      jetasInTraining: {
        current: cnt(d.trainingCurrent),
        trend: [],
        mom: { change: 0, pct: null },
        deltaPills: { wow: null, mom: null, ytd: null },
      },

      // ── Pipeline ──
      jetasWaiting: {
        current: cnt(d.waitingCurrent),
        trend: [],
        mom: { change: 0, pct: null },
        deltaPills: { wow: null, mom: null, ytd: null },
      },
      wealthClub: {
        current: cnt(d.wcCurrent),
        trend: toCumulative(wcMonthly),
        mom: momChange(wcMonthly),
        deltaPills: {
          wow: null,
          mom: currentMonthCount(wcMonthly),
          ytd: ytdCount(wcMonthly),
        },
      },
      phase2Homebuying: {
        current: cnt(d.homebuyingCurrent),
        trend: homebuyingMonthly,
        mom: momChange(homebuyingMonthly),
        deltaPills: { wow: null, mom: null, ytd: null },
      },
      supportPlans: {
        total: supportTotalVal,
        withPlan: supportWithPlanVal,
        percent: supportTotalVal > 0 ? Math.round((supportWithPlanVal / supportTotalVal) * 100) : 0,
      },

      // ── Portfolio ──
      par1: {
        percent: par1Pct,
        count: par1Count,
        totalActive: loansActive,
        trend: parTrendData,
        wowDelta: par1Pct - prevPar1Pct,
      },
      par30: {
        percent: par30Pct,
        count: par30Count,
        totalActive: loansActive,
        trend: parTrendData,
        wowDelta: par30Pct - prevPar30Pct,
      },
      renewalGreen: {
        percent: renewalTotalVal > 0 ? Math.round((renewalGreenVal / renewalTotalVal) * 100) : 0,
        total: renewalTotalVal,
        green: renewalGreenVal,
        trend: renewalTrend,
        mom: momChange(renewalTrend),
      },

      // ── Financial ──
      interestIncome: {
        ytd: interestYtdVal,
        percent: Math.round((interestYtdVal / 129504) * 100),
        trend: interestMonthly,
        mom: momChange(interestMonthly),
        monthlyGoal: Math.round(129504 / 12),
        deltaPills: {
          wow: Math.round(intNow),
          mom: currentMonthCount(interestMonthly),
          ytd: Math.round(interestYtdVal),
        },
      },
      nsfs: {
        current: cnt(d.nsfMonth),
        trend: nsfMonthly,
        mom: momChange(nsfMonthly),
        deltaPills: {
          wow: nsfNow - nsfLast,
          mom: cnt(d.nsfMonth),
          ytd: nsfMonthly.reduce((s, m) => s + m.count, 0),
        },
      },
      creditReporting: {
        total: creditTotalVal,
        optedIn: creditOptedInVal,
        percent: creditTotalVal > 0 ? Math.round((creditOptedInVal / creditTotalVal) * 100) : 0,
        trend: toMonthly(d.creditOptedInTrend),
      },

      // ── Delinquency table ──
      delinquencyTable: (d.delinquencyList?.records ?? []).map((r) => ({
        id: r.Id,
        loanName: r.Name,
        borrower: r.IvytekTestPkg__Customer_Name_Text__c ?? '—',
        balance: Number(r.IvytekTestPkg__BalanceNow__c ?? 0),
        daysLate: Number(r.IvytekTestPkg__Days_Late__c ?? 0),
        dueDate: r.IvytekTestPkg__CurrentDueDate__c ?? null,
      })),

      // ── Weekly comparison strip ──
      weeklyComparison: {
        newClients: { thisWeek: clientsNow, lastWeek: clientsLast, delta: clientsNow - clientsLast },
        newJetas: { thisWeek: jetasNow, lastWeek: jetasLast, delta: jetasNow - jetasLast },
        newLeads: { thisWeek: leadsNow, lastWeek: leadsLast, delta: leadsNow - leadsLast },
        newNsfs: { thisWeek: nsfNow, lastWeek: nsfLast, delta: nsfNow - nsfLast },
        interestIncome: { thisWeek: Math.round(intNow), lastWeek: Math.round(intLast), delta: Math.round(intNow - intLast) },
      },
    });
  } catch (err) {
    console.error('Dashboard error:', err);
    res.status(500).json({ error: err.message });
  }
});

// ---------------------------------------------------------------------------
// POST /brief — Chief-of-staff brief generated by Claude from aggregated numbers.
// Called once per page load AFTER /data returns. Never receives raw records.
// ---------------------------------------------------------------------------
router.post('/brief', async (req, res) => {
  try {
    const nums = req.body;

    const prompt = `You are a chief-of-staff for JUST Community, a CDFI microlending organization.
Given the metrics below, write a leadership brief for the team opening the dashboard.

Return ONLY valid JSON in this exact shape (no other text):
{
  "portfolio": "One sentence about portfolio health using PAR numbers.",
  "growth": "One sentence about JETA and Client trajectory vs annual goals.",
  "action": "One sentence naming the single most important thing needing attention this week.",
  "portfolioStatus": "green|yellow|red",
  "growthStatus": "green|yellow|red",
  "fundraisingStatus": "green|yellow|red"
}

Status logic:
- portfolioStatus: red if PAR>1 > 10% OR PAR>30 > 5%. Yellow if PAR>1 > 7% OR PAR>30 > 3%. Else green.
- growthStatus: red if BOTH JETAs and Clients are below 60% of goal AND fewer than 6 months remain in fiscal year. Yellow if either is below 70%. Else green.
- fundraisingStatus: red if interestPct < 70% of pro-rated year-to-date target (interestPct / monthsElapsed * 12 projected < 70%). Yellow if < 85%. Else green.

Metrics: ${JSON.stringify(nums)}`;

    const response = await getAnthropic().messages.create({
      model: 'claude-sonnet-4-6',
      max_tokens: 512,
      messages: [{ role: 'user', content: prompt }],
    });

    const text = response.content[0]?.text ?? '';
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      return res.status(200).json({ error: 'Could not parse brief', fallback: true });
    }
    const brief = JSON.parse(jsonMatch[0]);
    res.json(brief);
  } catch (err) {
    console.error('Brief error:', err);
    res.status(200).json({ error: err.message, fallback: true });
  }
});

// ---------------------------------------------------------------------------
// POST /outreach — Drafts a JETA outreach message for a delinquent borrower.
// Called on demand per delinquency table row.
// ---------------------------------------------------------------------------
router.post('/outreach', async (req, res) => {
  try {
    const { borrowerName, daysLate, balance, loanName, dueDate } = req.body;

    const prompt = `Write a short, empathetic WhatsApp message (2-3 sentences) for a JETA (peer group leader) to send to a borrower in their group who is behind on their loan payment.

The message should: reference the specific situation, express concern and support, and ask the borrower to reach out or make a payment. Use a warm, community tone. Write in first person as the JETA. Do NOT include a greeting like "Dear" or a formal closing.

Borrower: ${borrowerName}
Days past due: ${daysLate}
Outstanding balance: $${Math.round(balance).toLocaleString()}
${dueDate ? `Payment was due: ${new Date(dueDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}` : ''}
Loan: ${loanName}`;

    const response = await getAnthropic().messages.create({
      model: 'claude-haiku-4-5-20251001',
      max_tokens: 256,
      messages: [{ role: 'user', content: prompt }],
    });

    res.json({ message: response.content[0]?.text ?? '' });
  } catch (err) {
    console.error('Outreach error:', err);
    res.status(500).json({ error: err.message });
  }
});

export default router;
