export const COMMANDS = [
  // Finance
  {
    id: 'portfolio-at-risk',
    name: '/portfolio-at-risk',
    section: 'Finance',
    description: 'All active loans with any days late (PAR>1)',
    queries: [
      {
        label: 'Delinquent Loans',
        soql: `SELECT Name, IvytekTestPkg__Customer_Name_Text__c, IvytekTestPkg__BalanceNow__c, IvytekTestPkg__CurrentDueDate__c, IvytekTestPkg__Days_Late__c, IvytekTestPkg__AccountStatusCode__c FROM IvytekTestPkg__Loan__c WHERE IvytekTestPkg__AccountStatusCode__c != 'Paid Out' AND IvytekTestPkg__CurrentDueDate__c < TODAY ORDER BY IvytekTestPkg__Days_Late__c DESC LIMIT 200`,
      },
    ],
    format: `Return:
1. Summary: total loans, total balance at risk (sum of BalanceNow__c), average days late
2. Markdown table — Loan Name | Borrower | Balance | Due Date | Days Late | Status
Format currency as $X,XXX.`,
  },
  {
    id: 'delinquency-report',
    name: '/delinquency-report',
    section: 'Finance',
    description: 'Delinquency breakdown by tier (1-29 / 30-59 / 60+ days late)',
    queries: [
      {
        label: 'Tier 1 (1–29 days late)',
        soql: `SELECT COUNT(Id) cnt, SUM(IvytekTestPkg__BalanceNow__c) bal FROM IvytekTestPkg__Loan__c WHERE IvytekTestPkg__AccountStatusCode__c = 'Active' AND IvytekTestPkg__Days_Late__c >= 1 AND IvytekTestPkg__Days_Late__c <= 29`,
      },
      {
        label: 'Tier 2 (30–59 days late)',
        soql: `SELECT COUNT(Id) cnt, SUM(IvytekTestPkg__BalanceNow__c) bal FROM IvytekTestPkg__Loan__c WHERE IvytekTestPkg__AccountStatusCode__c = 'Active' AND IvytekTestPkg__Days_Late__c >= 30 AND IvytekTestPkg__Days_Late__c <= 59`,
      },
      {
        label: 'Tier 3 (60+ days late)',
        soql: `SELECT COUNT(Id) cnt, SUM(IvytekTestPkg__BalanceNow__c) bal FROM IvytekTestPkg__Loan__c WHERE IvytekTestPkg__AccountStatusCode__c = 'Active' AND IvytekTestPkg__Days_Late__c >= 60`,
      },
    ],
    format: `Return a markdown table — Tier | Loans | Balance at Risk. Then one line: total PAR balance across all tiers. Format currency as $X,XXX.`,
  },
  {
    id: 'interest-income',
    name: '/interest-income',
    section: 'Finance',
    description: 'Year-to-date interest income by month',
    queries: [
      {
        label: 'Interest Income by Month',
        soql: `SELECT SUM(IvytekTestPkg__InterestPaid__c) totalInterest, CALENDAR_MONTH(CreatedDate) month, CALENDAR_YEAR(CreatedDate) year FROM IvytekTestPkg__Transactions__c WHERE CreatedDate = THIS_YEAR GROUP BY CALENDAR_MONTH(CreatedDate), CALENDAR_YEAR(CreatedDate) ORDER BY CALENDAR_YEAR(CreatedDate), CALENDAR_MONTH(CreatedDate)`,
      },
    ],
    format: `Return:
1. YTD total interest income
2. Progress toward $129,504 annual goal (% and $ remaining)
3. Markdown table — Month | Interest Income
Format currency as $X,XXX.`,
  },
  {
    id: 'nsf-report',
    name: '/nsf-report',
    section: 'Finance',
    description: 'Recent rejected payments / NSF charges',
    queries: [
      {
        label: 'NSF Transactions',
        soql: `SELECT Name, IvytekTestPkg__AmountPaid__c, IvytekTestPkg__DayPosted__c, IvytekTestPkg__NSFChargesPaid__c, IvytekTestPkg__TypPay__c FROM IvytekTestPkg__Transactions__c WHERE IvytekTestPkg__NSFChargesPaid__c > 0 ORDER BY IvytekTestPkg__DayPosted__c DESC LIMIT 100`,
      },
    ],
    format: `Return:
1. Total NSF count and total NSF charges collected
2. Markdown table — Transaction | Posted Date | Amount Paid | NSF Charge | Type
Format currency as $X,XXX.`,
  },

  // Community Directors
  {
    id: 'open-cases',
    name: '/open-cases',
    section: 'Community Directors',
    description: 'All open collection and support cases',
    queries: [
      {
        label: 'Open Cases',
        soql: `SELECT Id, CaseNumber, Subject, Status, CreatedDate, Loan__c, Type FROM Case WHERE Status != 'Closed' AND Loan__c != null ORDER BY CreatedDate ASC LIMIT 100`,
      },
    ],
    format: `Return:
1. Total open case count
2. Markdown table — Case # | Subject | Status | Type | Created
Note: Intervention and escalation rules are in Google Drive P&P — verify before acting.`,
  },
  {
    id: 'cohort-status',
    name: '/cohort-status',
    section: 'Community Directors',
    description: 'Active borrower counts by community and market',
    queries: [
      {
        label: 'By Community',
        soql: `SELECT JST_Community__c, COUNT(Id) cnt FROM Contact WHERE Is_JETA__c = false AND Status__c = 'Active' AND JST_Id__c != null GROUP BY JST_Community__c ORDER BY COUNT(Id) DESC`,
      },
      {
        label: 'By Market',
        soql: `SELECT JST_Market__c, COUNT(Id) cnt FROM Contact WHERE Is_JETA__c = false AND Status__c = 'Active' AND JST_Id__c != null GROUP BY JST_Market__c ORDER BY COUNT(Id) DESC`,
      },
    ],
    format: `Return:
1. Total active borrower count
2. Markdown table — Community | Active Borrowers
3. Markdown table — Market | Active Borrowers`,
  },
  {
    id: 'jeta-performance',
    name: '/jeta-performance',
    section: 'Community Directors',
    description: 'JETA list with group context',
    queries: [
      {
        label: 'Active JETAs',
        soql: `SELECT Id, FirstName, LastName, JST_Jeta_Status__c, Status__c, JST_Market__c, JST_Community__c FROM Contact WHERE Is_JETA__c = true AND JST_Jeta_Status__c = 'Active' AND Status__c = 'Active' AND JST_Id__c != null AND (NOT FirstName LIKE '%test%') AND (NOT LastName LIKE '%test%') AND (NOT FirstName LIKE '%JETA%') AND (NOT LastName LIKE '%JETA%') AND Account.Name NOT IN ('Individual', 'Anonymous Household') ORDER BY LastName ASC LIMIT 200`,
      },
      {
        label: 'Groups with JETAs',
        soql: `SELECT Id, Name, JST_Client_Jeta__c, JST_WC_Status__c FROM Account WHERE JST_Client_Jeta__c != null LIMIT 200`,
      },
    ],
    format: `Return:
1. Total active JETA count
2. Markdown table — JETA Name | Market | Community | Group WC Status
Match each JETA (by Id) to their group (by JST_Client_Jeta__c) to show WC status.`,
  },
  {
    id: 'group-delinquency',
    name: '/group-delinquency',
    section: 'Community Directors',
    description: 'Groups with delinquent loans — with JETA context',
    queries: [
      {
        label: 'Delinquent Loans',
        soql: `SELECT Name, IvytekTestPkg__Customer_Name_Text__c, IvytekTestPkg__Days_Late__c, IvytekTestPkg__BalanceNow__c, IvytekTestPkg__CurrentDueDate__c FROM IvytekTestPkg__Loan__c WHERE IvytekTestPkg__AccountStatusCode__c = 'Active' AND IvytekTestPkg__Days_Late__c > 0 ORDER BY IvytekTestPkg__Days_Late__c DESC LIMIT 100`,
      },
      {
        label: 'Groups with JETAs',
        soql: `SELECT Id, Name, JST_Client_Jeta__c, Group_Name__c FROM Account WHERE JST_Client_Jeta__c != null LIMIT 200`,
      },
    ],
    format: `Return:
1. Total delinquent loan count and total balance at risk
2. Markdown table — Borrower | Days Late | Balance | Due Date
Note that JETA/group context is available and offer a deeper query if needed.
Format currency as $X,XXX.`,
  },
  {
    id: 'group-health',
    name: '/group-health',
    section: 'Community Directors',
    description: 'Group-level delinquency rollup with JETA context',
    queries: [
      {
        label: 'Groups with JETAs',
        soql: `SELECT Id, Name, Group_Name__c, JST_Client_Jeta__c, JST_WC_Status__c FROM Account WHERE JST_Client_Jeta__c != null ORDER BY Name ASC LIMIT 200`,
      },
      {
        label: 'Delinquent Loans (ranked)',
        soql: `SELECT Name, IvytekTestPkg__Customer_Name_Text__c, IvytekTestPkg__Days_Late__c, IvytekTestPkg__BalanceNow__c, IvytekTestPkg__CurrentDueDate__c FROM IvytekTestPkg__Loan__c WHERE IvytekTestPkg__AccountStatusCode__c = 'Active' AND IvytekTestPkg__Days_Late__c > 0 ORDER BY IvytekTestPkg__Days_Late__c DESC LIMIT 100`,
      },
      {
        label: 'Tier summary',
        soql: `SELECT COUNT(Id) cnt, SUM(IvytekTestPkg__BalanceNow__c) bal FROM IvytekTestPkg__Loan__c WHERE IvytekTestPkg__AccountStatusCode__c = 'Active' AND IvytekTestPkg__Days_Late__c >= 30`,
      },
    ],
    format: `Analyze delinquency at the GROUP level, not the individual borrower level.
Return:
1. Summary: total delinquent loans, total balance at risk, count at 30+ days
2. Top 5 most delinquent loans — Borrower | Days Late | Balance | Due Date
3. Tier breakdown: 1-29 days / 30-59 days / 60+ days (count + balance each)
4. JETA context note: list which groups have a JETA assigned (JST_Client_Jeta__c populated) and flag groups without one
5. Recommended action: which JETA warrants an outreach call today
Format currency as $X,XXX.`,
  },
  {
    id: 'support-plans',
    name: '/support-plans',
    section: 'Community Directors',
    description: 'Active JETAs and whether a support plan has been submitted',
    queries: [
      {
        label: 'Active JETAs with Support Plan Status',
        soql: `SELECT Id, FirstName, LastName, JST_Support_Plan__c, JST_Jeta_Status__c, JST_Market__c FROM Contact WHERE Is_JETA__c = true AND JST_Jeta_Status__c = 'Active' AND Status__c = 'Active' AND JST_Id__c != null AND (NOT FirstName LIKE '%test%') AND (NOT LastName LIKE '%test%') AND (NOT FirstName LIKE '%JETA%') AND (NOT LastName LIKE '%JETA%') AND Account.Name NOT IN ('Individual', 'Anonymous Household') ORDER BY LastName ASC LIMIT 200`,
      },
    ],
    format: `A support plan is "submitted" when JST_Support_Plan__c starts with 'https'.
Return:
1. Total JETAs, count with plan submitted, count without plan, % coverage
2. Markdown table — JETA Name | Market | Plan Submitted (Yes/No)
Sort so JETAs WITHOUT plans appear first.`,
  },

  // Program
  {
    id: 'application-volume',
    name: '/application-volume',
    section: 'Program',
    description: 'Loan application volume by month (year-to-date)',
    queries: [
      {
        label: 'Applications by Month',
        soql: `SELECT COUNT(Id) cnt, CALENDAR_MONTH(CreatedDate) month, CALENDAR_YEAR(CreatedDate) year FROM JST_Application__c WHERE CreatedDate = THIS_YEAR GROUP BY CALENDAR_MONTH(CreatedDate), CALENDAR_YEAR(CreatedDate) ORDER BY CALENDAR_YEAR(CreatedDate), CALENDAR_MONTH(CreatedDate)`,
      },
    ],
    format: `Return:
1. YTD total application count
2. Markdown table — Month | Applications`,
  },
  {
    id: 'approval-rate',
    name: '/approval-rate',
    section: 'Program',
    description: 'Application counts by status (approved, pending, denied)',
    queries: [
      {
        label: 'Applications by Status',
        soql: `SELECT JST_Status__c, COUNT(Id) cnt FROM JST_Application__c WHERE CreatedDate = THIS_YEAR GROUP BY JST_Status__c ORDER BY COUNT(Id) DESC`,
      },
    ],
    format: `Return:
1. Total applications this year
2. Markdown table — Status | Count | % of Total
Calculate approval rate (Approved / Total) as a percentage.`,
  },
  {
    id: 'renewal-pipeline',
    name: '/renewal-pipeline',
    section: 'Program',
    description: 'Borrowers eligible for loan renewal (Green rating, ≤1 late payment)',
    queries: [
      {
        label: 'Renewal-Eligible Applications',
        soql: `SELECT Id, Name, Type__c, JST_late_payment__c, JST_Status__c, JST_Color_Rating__c FROM JST_Application__c WHERE JST_Status__c = 'Active' AND JST_late_payment__c <= 1 LIMIT 200`,
      },
    ],
    format: `Return:
1. Total eligible for renewal
2. Markdown table — Application | Type | Color Rating | Late Payments | Status
Note: WC members can renew 30 days before maturity; non-WC must wait until maturity/payoff.`,
  },
  {
    id: 'jetas-in-training',
    name: '/jetas-in-training',
    section: 'Program',
    description: 'JETAs currently in training programs',
    queries: [
      {
        label: 'JETAs in Training',
        soql: `SELECT Id, FirstName, LastName, JST_Jeta_Program__c, JST_JETA_Completion_Date__c FROM Contact WHERE Is_JETA__c = true AND JST_Jeta_Program__c != null ORDER BY JST_JETA_Completion_Date__c ASC LIMIT 100`,
      },
      {
        label: 'JETAs Waiting to Inaugurate',
        soql: `SELECT Id, FirstName, LastName, JST_Jeta_Status__c, JST_Jeta_Program__c, JST_Biz_Capital__c FROM Contact WHERE Is_JETA__c = true AND JST_Jeta_Program__c = 'Completed' AND JST_Jeta_Status__c IN ('Pending', 'Inactive') AND JST_Biz_Capital__c IN ('Never has loan', 'Inactive') AND (Description != 'Inactive Lista Roja' OR Description = null) AND (NOT LastName LIKE '%test%') ORDER BY LastName ASC LIMIT 100`,
      },
    ],
    format: `Return:
1. Count in training, count waiting to inaugurate (two separate numbers)
2. Markdown table — In Training: Name | Program | Expected Completion
3. Markdown table — Waiting to Inaugurate: Name | JETA Status | Biz Capital Status`,
  },

  // Analytics (ENTER-CREDIT port)
  {
    id: 'loan-ratings',
    name: '/loan-ratings',
    section: 'Analytics',
    description: 'Verde / Amarillo / Rojo loan rating distribution by late payment count',
    queries: [
      {
        label: 'Verde — 0-1 late payments (renewal eligible)',
        soql: `SELECT COUNT(Id) cnt FROM JST_Application__c WHERE JST_Status__c = 'Active' AND JST_late_payment__c <= 1`,
      },
      {
        label: 'Amarillo — 2-3 late payments',
        soql: `SELECT COUNT(Id) cnt FROM JST_Application__c WHERE JST_Status__c = 'Active' AND JST_late_payment__c >= 2 AND JST_late_payment__c <= 3`,
      },
      {
        label: 'Rojo — 4+ late payments',
        soql: `SELECT COUNT(Id) cnt FROM JST_Application__c WHERE JST_Status__c = 'Active' AND JST_late_payment__c >= 4`,
      },
      {
        label: 'Active loan portfolio total',
        soql: `SELECT COUNT(Id) cnt, SUM(IvytekTestPkg__BalanceNow__c) totalBal FROM IvytekTestPkg__Loan__c WHERE IvytekTestPkg__AccountStatusCode__c = 'Active'`,
      },
    ],
    format: `Return:
1. Rating table — Rating | Count | % of Active Applications
   Verde (≤1 late) / Amarillo (2-3 late) / Rojo (4+ late)
2. Total active portfolio context: loan count and total balance
3. Interpretation: what each tier means for renewal eligibility and risk
4. Renewal increase/reduction guidance: Verde = renewal-eligible; Amarillo = conditional; Rojo = review required
⚠️ Threshold assumption: Verde ≤1 late payment is confirmed. Amarillo (2-3) and Rojo (4+) thresholds are estimates — verify exact formula with Axel.
Format currency as $X,XXX.`,
  },
  {
    id: 'renewal-candidates',
    name: '/renewal-candidates',
    section: 'Analytics',
    description: 'Clients eligible for loan renewal by market, rating, and Wealth Club status',
    queries: [
      {
        label: 'Verde-rated active applications',
        soql: `SELECT JST_Color_Rating__c, JST_Status__c, COUNT(Id) cnt FROM JST_Application__c WHERE JST_Status__c = 'Active' AND JST_late_payment__c <= 1 GROUP BY JST_Color_Rating__c, JST_Status__c ORDER BY COUNT(Id) DESC`,
      },
      {
        label: 'Renewal eligible by community',
        soql: `SELECT JST_Community__c, COUNT(Id) cnt FROM JST_Application__c WHERE JST_Status__c = 'Active' AND JST_late_payment__c <= 1 GROUP BY JST_Community__c ORDER BY COUNT(Id) DESC`,
      },
      {
        label: 'WC members (can renew 30 days early)',
        soql: `SELECT COUNT(Id) cnt FROM Contact WHERE JST_WC_Status__c = 'Active' AND JST_Biz_Capital__c = 'Active' AND JST_Id__c != null`,
      },
    ],
    format: `Return:
1. Total renewal-eligible count (≤1 late payment on active application)
2. Breakdown by community — Community | Count | % of Eligible
3. Wealth Club note: WC members ($[count]) can renew up to 30 days before maturity; all others must wait until payoff
4. Offer to segment by market or group on follow-up
⚠️ Exact Verde/Amarillo renewal formula pending Axel — current filter uses JST_late_payment__c ≤ 1 as the Verde proxy.`,
  },
  {
    id: 'rfm-analysis',
    name: '/rfm-analysis',
    section: 'Analytics',
    description: 'Recency / Frequency / Monetary segmentation of borrower base',
    queries: [
      {
        label: 'Frequency + Monetary (loans per client)',
        soql: `SELECT JST_Id__c, COUNT(Id) loanCount, SUM(JST_Disburse_Amount__c) totalDisbursed FROM JST_Application__c WHERE JST_Id__c != null AND JST_Disburse_Amount__c > 0 AND JST_Status__c IN ('Active', 'Paid') GROUP BY JST_Id__c ORDER BY SUM(JST_Disburse_Amount__c) DESC LIMIT 200`,
      },
      {
        label: 'Loan count distribution (frequency tiers)',
        soql: `SELECT IvytekTestPkg__AccountStatusCode__c, COUNT(Id) cnt FROM IvytekTestPkg__Loan__c WHERE IvytekTestPkg__AccountStatusCode__c IN ('Active', 'Paid Out') GROUP BY IvytekTestPkg__AccountStatusCode__c`,
      },
      {
        label: 'Recency proxy — recently due active loans',
        soql: `SELECT COUNT(Id) recent FROM IvytekTestPkg__Loan__c WHERE IvytekTestPkg__AccountStatusCode__c = 'Active' AND IvytekTestPkg__CurrentDueDate__c >= LAST_N_DAYS:30`,
      },
    ],
    format: `Apply standard RFM scoring to JUST's borrower base:
- Recency: loans with current due date within last 30 days = High; 31-90 days = Medium; 90+ or no active loan = Low
- Frequency: 3+ loans = High; 2 loans = Medium; 1 loan = Low
- Monetary: top 25% by total disbursed = High; middle 50% = Medium; bottom 25% = Low

Return:
1. Frequency distribution — Loan Count | Clients | % of Total
2. Top 10 highest-monetary clients by total disbursed (these are your highest-value borrowers)
3. RFM interpretation: largest segment, which segment needs retention attention, which shows churn risk
4. Data note: full per-client recency requires cross-object join not achievable in single SOQL; this is a frequency + monetary view with a recency proxy.
Format currency as $X,XXX.`,
  },
  {
    id: 'nps-score',
    name: '/nps-score',
    section: 'Analytics',
    description: 'Net Promoter Score from loan application survey responses',
    queries: [
      {
        label: 'NPS Distribution by score',
        soql: `SELECT nps_score__c, COUNT(Id) cnt FROM JST_Application__c WHERE nps_score__c != null GROUP BY nps_score__c ORDER BY nps_score__c ASC`,
      },
      {
        label: 'NPS by year (trend)',
        soql: `SELECT nps_score__c, CALENDAR_YEAR(CreatedDate) yr, COUNT(Id) cnt FROM JST_Application__c WHERE nps_score__c != null GROUP BY nps_score__c, CALENDAR_YEAR(CreatedDate) ORDER BY CALENDAR_YEAR(CreatedDate), nps_score__c`,
      },
    ],
    format: `The NPS field (nps_score__c) is a picklist on JST_Application__c.
First, inspect the returned score values from the distribution query:
- If values are numeric strings ('0' through '10'): Promoters = 9-10, Passives = 7-8, Detractors = 0-6. NPS = %Promoters - %Detractors.
- If values are labels (e.g. 'Promotor', 'Detractor'): count each group directly.

Return:
1. Overall NPS score and total survey respondents
2. Distribution table — Score/Label | Count | % of Total
3. Year-over-year NPS trend (if multiple years exist)
4. Interpretation: score meaning (industry benchmark: >50 = excellent; >0 = acceptable), trend direction
⚠️ Confirm with Axel that nps_score__c contains the numeric 0-10 response — if it's a label, the formula changes.`,
  },
  {
    id: 'client-ltv',
    name: '/client-ltv',
    section: 'Analytics',
    description: 'Historical and projected lifetime value per client',
    queries: [
      {
        label: 'Multi-loan clients (frequency = LTV signal)',
        soql: `SELECT JST_Id__c, COUNT(Id) loanCount, SUM(JST_Disburse_Amount__c) totalDisbursed FROM JST_Application__c WHERE JST_Id__c != null AND JST_Disburse_Amount__c > 0 GROUP BY JST_Id__c HAVING COUNT(Id) > 1 ORDER BY COUNT(Id) DESC LIMIT 50`,
      },
      {
        label: 'Average loan economics',
        soql: `SELECT AVG(IvytekTestPkg__RequestAmount__c) avgLoan, AVG(IvytekTestPkg__FinCharge__c) avgCharge, COUNT(Id) totalLoans FROM IvytekTestPkg__Loan__c WHERE IvytekTestPkg__AccountStatusCode__c IN ('Active', 'Paid Out')`,
      },
      {
        label: 'Total interest earned this year',
        soql: `SELECT SUM(IvytekTestPkg__InterestPaid__c) totalInterest FROM IvytekTestPkg__Transactions__c WHERE CreatedDate = THIS_YEAR AND IvytekTestPkg__InterestPaid__c > 0`,
      },
    ],
    format: `Return:
1. Top 10 multi-loan clients — JUST ID | Loan Count | Total Disbursed (these are your highest-frequency borrowers and best LTV predictors)
2. Average loan economics: avg loan amount, avg finance charge, implied margin per loan
3. Projected LTV formula: avg loan amount × avg finance charge × avg loan count per repeat client = estimated LTV
4. Actual YTD interest collected (confirmed historical revenue, not an estimate)
5. Clearly label: "Actual (historical)" vs "Estimated (projected)"
⚠️ Full per-client historical LTV (sum of all interest paid) requires linking Transactions to Contact via JST_Id — current query approximates using loan count and disbursed amounts. Exact Axel formula pending.
Format currency as $X,XXX.`,
  },

  // Fundraising
  {
    id: 'donor-pipeline',
    name: '/donor-pipeline',
    section: 'Fundraising',
    description: 'Open opportunities in the donor pipeline by stage',
    queries: [
      {
        label: 'Pipeline by Stage',
        soql: `SELECT StageName, COUNT(Id) cnt, SUM(Amount) total FROM Opportunity WHERE IsClosed = false GROUP BY StageName ORDER BY COUNT(Id) DESC`,
      },
      {
        label: 'Open Opportunities',
        soql: `SELECT Id, Name, StageName, Amount, CloseDate FROM Opportunity WHERE IsClosed = false ORDER BY CloseDate ASC LIMIT 50`,
      },
    ],
    format: `Return:
1. Markdown table by stage — Stage | Count | Total Amount
2. Markdown table — Name | Stage | Amount | Expected Close
⚠️ Fundraising data is actively being migrated — treat totals as estimates.
Format currency as $X,XXX.`,
  },
  {
    id: 'lapsed-donors',
    name: '/lapsed-donors',
    section: 'Fundraising',
    description: 'Donors with no gift in last 90 days',
    queries: [
      {
        label: 'Donor Last Gift Dates',
        soql: `SELECT ContactId, MAX(Opportunity.CloseDate) lastGift, COUNT(Id) giftCount FROM OpportunityContactRole WHERE Opportunity.StageName = 'Closed Won' GROUP BY ContactId ORDER BY MAX(Opportunity.CloseDate) ASC LIMIT 100`,
      },
    ],
    format: `Today is March 5, 2026. A lapsed donor has their most recent gift (lastGift) before December 5, 2025.
Return:
1. Count of lapsed donors
2. Markdown table — Contact ID | Last Gift Date | Total Gifts
⚠️ Fundraising data migration is in progress — these numbers are estimates.`,
  },
  {
    id: 'campaign-summary',
    name: '/campaign-summary',
    section: 'Fundraising',
    description: 'Active fundraising campaigns and their performance',
    queries: [
      {
        label: 'Active Campaigns',
        soql: `SELECT Id, Name, Status, StartDate, EndDate, NumberOfContacts FROM Campaign WHERE Status = 'Active' ORDER BY StartDate DESC LIMIT 50`,
      },
    ],
    format: `Return:
1. Count of active campaigns
2. Markdown table — Campaign | Start Date | End Date | Contacts
⚠️ Data migration in progress — campaign totals may be incomplete.`,
  },

  // Operations
  {
    id: 'market-summary',
    name: '/market-summary',
    section: 'Operations',
    description: 'All key metrics rolled up by market (Austin / Dallas / Houston / El Paso)',
    queries: [
      {
        label: 'Active clients by market',
        soql: `SELECT JST_Market__c, COUNT(Id) cnt FROM Contact WHERE (JST_Biz_Capital__c = 'Active' OR JST_Biz_Capital__c = 'Grace') AND JST_Id__c != null AND (NOT FirstName LIKE '%test%') AND (NOT LastName LIKE '%test%') GROUP BY JST_Market__c ORDER BY COUNT(Id) DESC`,
      },
      {
        label: 'Active JETAs by market',
        soql: `SELECT JST_Market__c, COUNT(Id) cnt FROM Contact WHERE Is_JETA__c = true AND JST_Jeta_Status__c = 'Active' AND Status__c = 'Active' AND JST_Id__c != null AND (NOT FirstName LIKE '%test%') AND (NOT LastName LIKE '%test%') AND Account.Name NOT IN ('Individual', 'Anonymous Household') GROUP BY JST_Market__c ORDER BY COUNT(Id) DESC`,
      },
      {
        label: 'Delinquent loans portfolio-wide',
        soql: `SELECT COUNT(Id) cnt, SUM(IvytekTestPkg__BalanceNow__c) bal FROM IvytekTestPkg__Loan__c WHERE IvytekTestPkg__AccountStatusCode__c = 'Active' AND IvytekTestPkg__Days_Late__c > 0`,
      },
      {
        label: 'Open cases by type',
        soql: `SELECT Type, COUNT(Id) cnt FROM Case WHERE Status != 'Closed' AND Loan__c != null GROUP BY Type ORDER BY COUNT(Id) DESC`,
      },
    ],
    format: `Return:
1. Market table — Market | Active Clients | Active JETAs | Client-to-JETA Ratio
2. Flag: which market has the highest ratio (potential JETA capacity strain)
3. Portfolio context: total delinquent loans and balance (market-level delinquency requires a cross-object query — offer as follow-up)
4. Open cases by type for operations context
Note: markets are Austin, Dallas, Houston, El Paso — flag any contacts with null or unexpected market values.`,
  },
  {
    id: 'weekly-digest',
    name: '/weekly-digest',
    section: 'Operations',
    description: 'Weekly leadership snapshot: PAR pace, goal tracking, at-risk flags',
    queries: [
      {
        label: 'PAR>1 (any delinquency)',
        soql: `SELECT COUNT(Id) cnt, SUM(IvytekTestPkg__BalanceNow__c) bal FROM IvytekTestPkg__Loan__c WHERE IvytekTestPkg__AccountStatusCode__c != 'Paid Out' AND IvytekTestPkg__CurrentDueDate__c < TODAY`,
      },
      {
        label: 'PAR>30 (serious delinquency)',
        soql: `SELECT COUNT(Id) cnt, SUM(IvytekTestPkg__BalanceNow__c) bal FROM IvytekTestPkg__Loan__c WHERE IvytekTestPkg__AccountStatusCode__c != 'Paid Out' AND IvytekTestPkg__CurrentDueDate__c < LAST_N_DAYS:30`,
      },
      {
        label: 'Total active portfolio',
        soql: `SELECT COUNT(Id) cnt, SUM(IvytekTestPkg__BalanceNow__c) totalPortfolio FROM IvytekTestPkg__Loan__c WHERE IvytekTestPkg__AccountStatusCode__c = 'Active'`,
      },
      {
        label: 'YTD interest income',
        soql: `SELECT SUM(IvytekTestPkg__InterestPaid__c) totalInterest FROM IvytekTestPkg__Transactions__c WHERE CreatedDate = THIS_YEAR`,
      },
      {
        label: 'Active JETAs vs goal',
        soql: `SELECT COUNT(Id) cnt FROM Contact WHERE Is_JETA__c = true AND JST_Jeta_Status__c = 'Active' AND Status__c = 'Active' AND JST_Id__c != null AND (NOT FirstName LIKE '%test%') AND (NOT LastName LIKE '%test%') AND Account.Name NOT IN ('Individual', 'Anonymous Household')`,
      },
      {
        label: 'Active clients vs goal',
        soql: `SELECT COUNT(Id) cnt FROM Contact WHERE (JST_Biz_Capital__c = 'Active' OR JST_Biz_Capital__c = 'Grace') AND JST_Id__c != null AND (NOT FirstName LIKE '%test%') AND (NOT LastName LIKE '%test%') AND (NOT FirstName LIKE '%JETA%') AND (NOT LastName LIKE '%JETA%')`,
      },
    ],
    format: `Format this as a JUST Leadership Weekly Digest.

## Portfolio Health
- PAR>1: [cnt] loans | $[bal] at risk | [% of portfolio]
- PAR>30: [cnt] loans | $[bal] at risk
- Active portfolio: [cnt] loans | $[totalPortfolio]

## Goal Pace
- Interest Income: $[YTD] of $129,504 annual goal ([%] — on/behind/ahead of pace for this point in the year)
- JETAs: [cnt] of 981 ([%])
- Clients: [cnt] of 3,924 ([%])

## Flags
List any metric >10% behind pace. Flag if PAR>30 exceeds 5% of portfolio. State "No flags" if all metrics are on track.

Format currency as $X,XXX. Calculate % of portfolio as PAR balance / total active portfolio balance.`,
  },
  {
    id: 'org-health',
    name: '/org-health',
    section: 'Operations',
    description: 'Org-wide data quality snapshot across key objects',
    queries: [
      {
        label: 'Active Loans',
        soql: `SELECT COUNT(Id) cnt FROM IvytekTestPkg__Loan__c WHERE IvytekTestPkg__AccountStatusCode__c = 'Active'`,
      },
      {
        label: 'Active Clients',
        soql: `SELECT COUNT(Id) cnt FROM Contact WHERE (JST_Biz_Capital__c = 'Active' OR JST_Biz_Capital__c = 'Grace') AND JST_Id__c != null AND (NOT FirstName LIKE '%test%') AND (NOT LastName LIKE '%test%') AND (NOT FirstName LIKE '%JETA%') AND (NOT LastName LIKE '%JETA%')`,
      },
      {
        label: 'Active JETAs',
        soql: `SELECT COUNT(Id) cnt FROM Contact WHERE Is_JETA__c = true AND JST_Jeta_Status__c = 'Active' AND Status__c = 'Active' AND JST_Id__c != null AND (NOT FirstName LIKE '%test%') AND (NOT LastName LIKE '%test%') AND (NOT FirstName LIKE '%JETA%') AND (NOT LastName LIKE '%JETA%') AND Account.Name NOT IN ('Individual', 'Anonymous Household')`,
      },
      {
        label: 'Open Cases',
        soql: `SELECT COUNT(Id) cnt FROM Case WHERE Status != 'Closed' AND Loan__c != null`,
      },
      {
        label: 'Applications This Year',
        soql: `SELECT COUNT(Id) cnt FROM JST_Application__c WHERE CreatedDate = THIS_YEAR`,
      },
      {
        label: 'JETAs in Wealth Club',
        soql: `SELECT COUNT(Id) cnt FROM Contact WHERE Is_JETA__c = true AND JST_WC_Status__c = 'Active' AND JST_Id__c != null AND AccountId IN (SELECT Id FROM Account WHERE JST_WC_Status__c = 'Active')`,
      },
    ],
    format: `Return a single markdown table — Metric | Count | Goal | % of Goal.
Goals: Clients 3,924 / JETAs 981 / WC Groups 589. Leave Goal blank for metrics without a goal.
Highlight any areas of concern. Today: March 5, 2026.`,
  },
];
