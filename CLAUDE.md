# CLAUDE.md — Microlending AI Assistant
# Project brain for the Salesforce + Claude API assistant
# Last updated: March 2026
# HOW TO UPDATE THIS FILE: After each Claude Code session, add any new object names,
# field names, or data relationships discovered. Keep entries dated.

---

## Org Overview

- **Edition:** Salesforce Enterprise
- **Org alias:** microlending-prod
- **Authentication:** SOAP login via SF_USE_SOAP=1 (.env)
- **Architecture:** Hybrid CDFI stack — NPSP (nonprofit fundraising) + Ivytek (loan servicing)
  - Fundraising team works primarily in NPSP objects
  - Finance, Program, Community Directors work primarily in Ivytek loan objects
  - Operations spans both sides

---

## Authentication (.env)

```
SF_USERNAME=
SF_PASSWORD=
SF_SECURITY_TOKEN=
SF_INSTANCE_URL=https://yourorg.my.salesforce.com
SF_USE_SOAP=1
```

Never commit .env. Use .env.example with blank values for the repo.

---

## Core Object Map

### Loan Application (JST custom layer)
- **Object:** `JST_Application__c` (223 fields — primary JUST application + survey + reflection record)
- **CORRECTED 2025-03-05:** Previously documented as `M2_Loan__c` — that was WRONG. `M2_Loan__c`
  is actually the Credit Bureau Metro 2 reporting object (see below). All application fields
  described here actually belong to `JST_Application__c`.
- **Key fields:**
  - `Id` — Loan application ID (Salesforce Id)
  - `Name` — JUST Application Name (Auto Number)
  - `Client__c` — Borrower Contact ID (Lookup to Contact)
  - `JST_Id__c` — JUST Id (Text 15), unique customer identifier used across all objects
  - `JST_Status__c` — Application status (Picklist)
  - `JST_Status_Breakdown__c` — Detailed status breakdown (Picklist)
  - `JST_Color_Rating__c` — Loan rating/risk color (Formula Text)
  - `JST_Product_I__c` — JUST Product (Lookup to Product)
  - `JST_Product_I__r.Name` — Loan product name (via relationship)
  - `JST_Product_Type__c` — Product type (Formula Text)
  - `Loan__c` — Foreign key linking to the Ivytek loan servicing record
  - `JST_Group__c` — Lending group (Lookup to JUST Group/Account)
  - `JST_Approved_Amount__c` — Approved loan amount
  - `JST_Disburse_Amount__c` — Disbursed amount
  - `JST_Rate__c` — Interest rate (Percent)
  - `JST_Term__c` — Loan term in weeks (Number)
  - `JST_Pivot_Date__c` — Approved Date
  - `JST_Setup_Date__c` — Setup/disbursement date
  - `JST_First_Due_Date__c` — First due date
  - `JST_Last_Due_Date__c` — Last due date
  - `Application__c` — Lookup to Ivytek Application object (`IvytekTestPkg__Application__c`)
  - **Survey/Impact fields** (also on this object — no separate survey object):
    - `nps_score__c` — Net Promoter Score (Picklist)
    - `nrs_score__c` — Net Responsive Score (Picklist)
    - `nts_score__c` — Net Transformation Score (Picklist)
    - `t_bemp__c` — Net Empowerment Score (Picklist)
    - `JST_Monthly_Household_Income__c` — Monthly Household Income (Currency)
    - `JST_Monthly_Family_Income__c` — Monthly Family Income (Picklist Multi-Select)
    - `JST_Income_Deficit__c` — Income Deficit (Picklist)
    - `JST_Debt__c` — Debt (Picklist Multi-Select)
    - `JST_Business_Purpose__c` — Business Purpose (Picklist)
    - `JST_Status_Survey__c` — Survey completion status (Picklist)
    - `JSTSocial_Financial_Wellbeing_Question_1__c` thru `_6__c` — Wellbeing survey questions
  - **Reflection fields** (also on this object — no separate reflection object):
    - `JST_Reflection_Investment__c` — Reflection: Investment (Long Text)
    - `JST_Reflection_Results__c` — Reflection: Results (Long Text)
    - `JST_Reflection_Learnings__c` — Reflection: Learnings (Long Text)
    - `JST_Reflection_NowWhat__c` — Reflection: Now What (Long Text)
    - `JST_reflection_confident__c` — Reflection: Confident (Picklist)
    - `JST_reflection_change__c` — Reflection: Change (Picklist)
    - `JST_Reflection_GoalPlan__c` — Reflection: Goal Plan (Long Text)
    - `JST_Status_Reflection__c` — Reflection completion status (Picklist)
    - `JST_Prev_Reflection__c` — Previous Reflection Completed (Formula Checkbox)
  - **Additional fields (discovered 2026-03-05 from Tableau):**
    - `JST_late_payment__c` — Late payment count (Number — used in renewal rate / Green rating logic; ≤1 = eligible)
    - `Type__c` — Application type (Picklist)
    - `JST_Credit_Bureau_Reporting__c` — Credit bureau reporting opt-in (Picklist — value 'Accept' = opted in; NOT a boolean)

### Credit Bureau Reporting Object (Metro 2)
- **Object:** `M2_Loan__c` (323 fields — Metro 2 credit bureau reporting format)
- **CORRECTED 2025-03-05:** Previously mislabeled as the "loan application record" in this doc.
  This object stores Metro 2 format data for credit bureau reporting (Equifax, Experian,
  TransUnion, Innovis, Microbilt). It is NOT a user-facing loan application.
- **Key fields:** `Account_Status__c`, `Portfolio_Type__c`, `Payment_Rating__c`,
  `Payment_History_Profile__c`, `Source_Loan__c` (Lookup to Ivytek Loan),
  J1/J2 consumer segments (up to 8 coborrowers), `Do_Not_Report__c`

### Loan Servicing Record (Ivytek managed package)
- **Object:** `IvytekTestPkg__Loan__c` (309 fields — primary servicing record)
- **Key fields for most queries:**
  - `IvytekTestPkg__AccountStatusCode__c` — Loan status (Active, Paid, etc.)
  - `IvytekTestPkg__Customer_Name_Text__c` — Borrower name text (Formula Text — use this for display name in loan queries)
  - `IvytekTestPkg__RequestAmount__c` — Loan amount requested
  - `IvytekTestPkg__Interest_Rate__c` — Interest rate
  - `IvytekTestPkg__FinCharge__c` — Finance charge
  - `IvytekTestPkg__TopOfNote__c` — Max to pay (finance charge + amount requested)
  - `IvytekTestPkg__Note__c` — Expected weekly payment amount
  - `IvytekTestPkg__BalanceNow__c` — Current outstanding balance
  - `IvytekTestPkg__AmtNowDueAll__c` — Amount due in next period
  - `IvytekTestPkg__Term__c` — Loan term in weeks
  - `IvytekTestPkg__LoanDate__c` — Loan approval date
  - `IvytekTestPkg__SetUpDate__c` — Disbursement date
  - `IvytekTestPkg__FirstDueDate__c` — First payment date
  - `IvytekTestPkg__CurrentDueDate__c` — Next payment due date
  - `IvytekTestPkg__MatDate__c` — Expected full repayment date
  - `IvytekTestPkg__Paid_Out_Date__c` — Loan settlement date
  - `IvytekTestPkg__Days_Late__c` — Days late on payment (KEY for delinquency)
  - `IvytekTestPkg__NSFDue__c` — NSF/rejected payment fee due

### Contacts (Members AND Donors)
- **Object:** `Contact`
- **⚠️ IMPORTANT — Two populations share this object:**
  - **Borrowers (clients):** Have `JST_Id__c` populated. These are JUST lending program
    participants. All borrower-specific fields (`JST_Biz_Capital__c`, `Is_JETA__c`, etc.)
    only apply to this group.
  - **Donors:** Pure donors will likely have `JST_Id__c` absent or blank. They are managed
    through NPSP fundraising objects (Opportunities, Campaigns). Donor data may be
    incomplete — a data migration is pending (see Fundraising Team notes).
  - **Never mix the two populations in a query.** When writing Contact queries for borrower
    workflows, filter by `JST_Id__c != null`. When writing donor queries, work from
    Opportunity or Campaign objects and be aware data may be incomplete until migration.
- **Key fields (borrowers):**
  - `Id` — Salesforce Contact ID
  - `JST_Id__c` — JUST Id (unique customer identifier across all systems; present on borrowers,
    likely absent on pure donors)
  - `CreatedDate` — Date added to org
  - `Status__c` — Active or Inactive
  - `JST_Biz_Capital__c` — Business loan status: No loan / Active / Inactive / Grace
  - `Is_JETA__c` — Is this person a JETA (group leader)?
  - `JST_Jeta_Status__c` — JETA status
  - `Gender__c` — Gender
  - `JST_DOB__c` — Date of birth
  - `JST_Market__c` — Market/region
  - `JST_Community__c` — Community
  - `JST_Preferred_Language__c` — Preferred language (English/Spanish)
  - `Wealth_Club__c` — Has been a Wealth Club member
  - `JST_WC_Status__c` — Wealth Club status (Active = current member)
  - `MailingPostalCode` — Postal code
  - `Start_Date__c` — Borrower program start date (Date — tracks when they joined JUST)
  - `JST_Days_Late__c` — Days late (Number — on Contact level, used for credit reporting)
  - `JST_Jeta_Program__c` — JETA training program status (Picklist — tracks JETAs in training)
  - `JST_JETA_Completion_Date__c` — JETA training completion date (Date)
  - `JST_Support_Plan__c` — Support plan URL (URL — CD-submitted; presence of https URL = plan submitted)

### Cases (Collections / Customer Service)
- **Object:** `Case`
- **Key relationship:** `Loan__c` lookup field links each Case to an Ivytek loan
- Cases are the primary touchpoint for collections and borrower support
- Community Directors use Cases for weekly follow-up workflows
- **⚠️ Case workflow is not yet fully systematized.** Intervention types and escalation
  rules are defined in Google Drive policies and procedures, not in Salesforce metadata.
  When answering questions about case workflows or escalation logic, flag that the answer
  should be verified against P&P docs in Google Drive (see Supplemental Knowledge section).
- **Default query for Community Director weekly review:**
  ```
  SELECT Id, CaseNumber, Subject, Status, CreatedDate, Loan__c
  FROM Case
  WHERE Status != 'Closed' AND Loan__c != null
  ORDER BY CreatedDate ASC
  ```
- Case intervention types and escalation rules: **TBD — check Google Drive P&P**

### Transactions (Payment History)
- **Object:** `IvytekTestPkg__Transactions__c` (87 fields — plural, confirmed 2025-03-05)
- **CORRECTED 2025-03-05:** Previously documented as `IvytekTestPkg__Transaction__c` (singular)
  — that API name does not exist. The correct name is `IvytekTestPkg__Transactions__c`.
- **Key fields:**
  - `IvytekTestPkg__LoanID__c` — Loan ID (Lookup to Loan) ✓
  - `IvytekTestPkg__DueDate__c` — Date payment was due ✓
  - `IvytekTestPkg__Day_Paid__c` — Date payment was actually made ✓
  - `IvytekTestPkg__AmountPaid__c` — Amount paid ✓
  - `IvytekTestPkg__DaysLate__c` — Days late when payment was made ✓
  - `IvytekTestPkg__BalanceDue__c` — Balance due at time of transaction ✓
  - `IvytekTestPkg__PrinciplePaid__c` — Principal paid
  - `IvytekTestPkg__InterestPaid__c` — Interest paid
  - `IvytekTestPkg__LateChargePaid__c` — Late charge paid
  - `IvytekTestPkg__NSFDue__c` — NSF due
  - `IvytekTestPkg__NSFChargesPaid__c` — NSF charges paid (Currency — use this for NSF dashboard)
  - `IvytekTestPkg__DayPosted__c` — Day posted (Date — when transaction was posted)
  - `IvytekTestPkg__TypPay__c` — Type of payment (Picklist)
  - `IvytekTestPkg__ReceiptNumber__c` — Receipt Number (Auto Number)
  - `IvytekTestPkg__TransType__c` — Transaction type code (Number)
  - `IvytekTestPkg__Voided_Transaction__c` — Lookup to voided transaction

### Groups (Lending Groups)
- **Object:** `Account` (with RecordType = Business/General)
- **Key fields:**
  - `Id` — Group ID
  - `Name` — Group name
  - `JST_Client_Jeta__c` — JETA (group leader) Contact ID
  - `JST_WC_Status__c` — Wealth Club status for group
  - `JST_WC_Join__c` / `JST_WC_Leave__c` — WC membership dates
  - `JST_ALT__c` — Average late transaction for group in WC
  - `Group_Name__c` — Group name (Formula Text — use alongside `Name` in display queries)

### Group Membership
- **Object:** `AccountContactRelation` (or similar junction)
- **Key fields:**
  - `AccountId` — Group ID
  - `ContactId` — Member Contact ID
  - `CreatedDate` — Date member joined group

### Application Survey
- **CORRECTED 2025-03-05:** `JST_ApplicationSurvey__c` does NOT exist as a separate object.
  Survey data is stored as fields directly on `JST_Application__c`. See the Loan Application
  section above for the full list of survey and NPS/impact fields.

### Loan Reflections
- **CORRECTED 2025-03-05:** `JST_Reflection__c` does NOT exist as a separate object.
  Reflection data is stored as fields directly on `JST_Application__c`. See the Loan Application
  section above for the full list of reflection fields (`JST_Reflection_*`).

### Coborrower Relationships
- **Object:** `JST_Coborrower__c` (29 fields — confirmed 2025-03-05)
- **CORRECTED 2025-03-05:** Previously documented as `JST_CoborrowerRelationship__c` — that
  API name does not exist. The correct name is `JST_Coborrower__c`.
- **Relationship structure:** Master-Detail to Contact (primary borrower via `AW_Client_ID__c`),
  plus a Lookup to Contact (coborrower via `AW_Client_Child__c`). It does NOT link directly to
  `JST_Application__c` — it links to Contact and to the JUST Group.
- **Key fields:**
  - `AW_Client_ID__c` — Borrowers (Master-Detail to Contact — the primary borrower)
  - `AW_Client_Child__c` — JUST Coborrower (Lookup to Contact — the coborrower)
  - `AW_Status_Rel__c` — Status Relationship (Picklist)
  - `JST_JUST_Group__c` — JUST Group (Lookup to Account)
  - `JST_Coborrower_Product__c` — Coborrower Product (Picklist)
  - `JST_Borrower_Name__c` — Borrower Name (Formula Text)
  - `JST_Coborrower_Name__c` — Coborrower Name (Formula Text)

---

## Key Concepts & Business Logic

### What is a JUST ID?
`JST_Id__c` is a unique customer identifier used across ALL objects (Contacts, Loans,
Surveys, Reflections). Always use this for cross-object lookups, not the Salesforce Id.

### What is a JETA?
A JETA (Just Entrepreneur Trust Agent) is a peer group leader who runs a lending group.
JETAs are Contacts in Salesforce with `Is_JETA__c = true`. Each Group (Account) has a JETA
assigned via `JST_Client_Jeta__c` on the Account object.

**JETA performance is a key metric.** Late payments within a group reflect on the JETA's
leadership, not just the individual borrower. Always surface JETA context when reporting
delinquency to Community Directors.

### The JUST Lending Hierarchy
JUST's model is not traditional microlending. The hierarchy is:

```
Community Director
    └── Group (Account, overseen by CD)
            └── JETA (Contact, Is_JETA__c = true, assigned via JST_Client_Jeta__c)
                    └── Group Members / Borrowers (Contacts, linked via AccountContactRelation)
                                └── Loans (IvytekTestPkg__Loan__c, linked via JST_Id__c)
```

**This hierarchy must be respected in every Community Director and Program query:**
- When a Community Director asks about "their borrowers," traverse:
  Groups → JETA (`JST_Client_Jeta__c`) → Group members → their Loans
- When reporting delinquency for a CD, aggregate at the **Group level first**, then surface
  the JETA responsible for that group
- Never return a flat list of delinquent borrowers without the JETA/Group context

**Key objects for JETA engagement tracking** (not yet fully documented):
- `JST_Activity__c` — JETA activity log
- `JETA_Wealth_Club__c` — JETA Wealth Club participation
- `JST_Event_Attendance__c` — Group meeting attendance (relevant for CD oversight)
- `JST_Event_Log__c` — Event log for group meetings

### What is a delinquent loan?
A loan is delinquent when `IvytekTestPkg__Days_Late__c > 0`. **Day 1 is already a signal.**
JUST operates on weekly repayment cycles — any missed payment is immediately actionable,
not a grace period. Do not treat early delinquency as noise.

- **1+ days late** = actionable — borrower missed a weekly payment, needs contact
- **30+ days late** = escalation tier — at-risk, heightened outreach
- **60+ days late** = escalation tier — seriously delinquent, escalate to Case
- Check `IvytekTestPkg__AccountStatusCode__c` for overall loan status

> ⚠️ Do NOT frame delinquency thresholds as "30/60 day" in the primary definition.
> Those are escalation tiers, not the starting point. The starting point is day 1.

### What is the Wealth Club?
A savings/financial education program. Members tracked via `JST_WC_Status__c = 'Active'`
on both Contacts and Groups.

**Wealth Club early renewal rule:** WC members (`JST_WC_Status__c = 'Active'`) can renew
up to 30 days before loan maturity (`IvytekTestPkg__MatDate__c`). Non-WC borrowers must
wait until maturity or payoff. This rule is embedded in the Tableau "When Can Renew?" formula.

### Annual Program Goals (L10 Dashboard — update each fiscal year)
These goal denominators are hardcoded in Tableau. Update these when annual goals change:
- **Interest Income Goal:** $129,504
- **JETA Goal:** 981 JETAs
- **Client Goal:** 3,924 clients
- **Wealth Club Goal:** 589 groups

⚠️ Update these numbers at the start of each fiscal year.

### PAR Calculation (from Tableau source)
The Tableau PAR formula computes days late as: `TODAY() - IvytekTestPkg__CurrentDueDate__c`
(treating Paid Out loans and current loans as 0). The SOQL equivalent is filtering
`IvytekTestPkg__CurrentDueDate__c < TODAY` for PAR>1 and
`IvytekTestPkg__CurrentDueDate__c < LAST_N_DAYS:30` for PAR>30.

### 3-Month Capital Gap Dashboard
This Tableau dashboard pulls from a **Google Sheet**, not Salesforce. It cannot be
replicated via SOQL. Requires Google Sheets integration or manual data entry into Salesforce.

### Loan flow
Application (JST_Application__c) → Approval → Ivytek servicing record (IvytekTestPkg__Loan__c)
→ Disbursement → Weekly payments (IvytekTestPkg__Transactions__c) → Payoff or Collections (Cases)

---

## Team Query Guides

### Fundraising Team
Primary objects: NPSP (Opportunity, Campaign, Contact, Account/npe01__)
- ⚠️ **Contact population warning:** Donor Contacts and Borrower Contacts share the `Contact`
  object. When querying donors, work from Opportunity or Campaign — do NOT pull all Contacts.
- Donor pipeline: query Opportunities by Stage, CloseDate
- Lapsed donors: confirmed SOQL pattern (field not yet pinned to a single Contact field):
  ```
  SELECT ContactId FROM OpportunityContactRole
  WHERE Opportunity.StageName = 'Closed Won'
  AND Opportunity.CloseDate < LAST_N_DAYS:90
  ```
  ⚠️ **Fundraising data is actively being built out. A data migration is pending —
  donor data may be incomplete until migration is complete. Treat lapsed donor
  queries as estimates until migration is confirmed done.**
- Campaign performance: Campaign + CampaignMember objects
- Lead pipeline: `Lead` object (IsConverted = false for open leads), tracked in L10 dashboard
- NOTE: Fundraising data lives in NPSP objects, NOT in Ivytek loan objects

### Finance Team
Primary objects: IvytekTestPkg__Loan__c, IvytekTestPkg__Transactions__c
- ⚠️ **Contact population warning:** Loan records relate to borrower Contacts only.
  No donor filtering needed here, but never pull Contact names from loan queries
  and assume they represent all Contacts in the org.
- Portfolio at risk: loans where `IvytekTestPkg__Days_Late__c > 0` — **day 1 is actionable**
- Delinquency tiers for reporting: 1–29 days / 30–59 days / 60+ days
- Repayment tracking: query IvytekTestPkg__Transactions__c for payment history
- Outstanding balances: IvytekTestPkg__BalanceNow__c across active loans

### Community Directors Team
Primary objects: Account (Groups), Contact (JETAs + Borrowers), Case, IvytekTestPkg__Loan__c
- ⚠️ **Contact population warning:** Always filter borrower Contacts by `JST_Id__c != null`.
  Do not pull all Contacts — donors share the same object.
- ⚠️ **Case workflow is not fully systematized.** Verify case intervention logic against
  Google Drive P&P before building automated workflows (see Supplemental Knowledge section).
- ⚠️ **Always include the JETA layer.** CDs manage groups, not individual borrowers directly.
  Do not return flat borrower lists — surface Group + JETA context with every result.

**Query pattern for CD borrower/delinquency views:**
1. Start from Groups (Account) the CD oversees
2. Find JETA for each group via `JST_Client_Jeta__c`
3. Find group members via `AccountContactRelation` (AccountId = Group)
4. Join to their Loans via `JST_Id__c`
5. Aggregate delinquency at Group level, show JETA responsible

**Specific use cases:**
- Delinquency by group: aggregate `IvytekTestPkg__Days_Late__c > 0` loans, grouped by
  Account (Group) and surfacing the JETA (`JST_Client_Jeta__c`)
- Weekly case review: Cases where `Status != 'Closed'` AND `Loan__c != null`,
  ordered by `CreatedDate ASC`
- Borrower profiles: Contact (filter `JST_Id__c != null`) + related loans
- Cohort status: filter by `JST_Community__c` or `JST_Market__c` on Contact
- JETA performance: filter `Is_JETA__c = true`, join to their group's loan delinquency
- Meeting attendance: `JST_Event_Attendance__c` and `JST_Event_Log__c` (confirmed fields: `JST_Attendance_1__c`, `JST_Event_Type__c`, `JST_Event_Date__c`)
- Phase 2 Homebuying: Cases with `Type = 'Phase 2 Homebuying'` and `Status != 'Closed'`
- Support plan tracking: `JST_Support_Plan__c` on Contact — CDs submit support plans; check if URL field is populated

### Program Team
Primary objects: JST_Application__c, Contact, Account (Groups)
- ⚠️ **Contact population warning:** Program queries concern borrower Contacts only.
  Filter by `JST_Id__c != null` when joining to Contact.
- ⚠️ **Include JETA/Group context for cohort analysis.** Application and impact data is most
  meaningful at the group level. When reporting on outcomes, include Group and JETA where possible.
- Application volume: count JST_Application__c records by CreatedDate; segment by Group/JETA
  for cohort-level analysis
- Approval rates: `JST_Status__c` transitions on JST_Application__c
- Impact data: `nps_score__c`, `nrs_score__c`, `nts_score__c`, `t_bemp__c` — all on
  JST_Application__c; JETA group performance can be compared across groups
- Loan outcomes: `JST_Reflection_Results__c`, `JST_Reflection_Learnings__c` — also on
  JST_Application__c
- NOTE: There is no separate ApplicationSurvey or Reflection object — all on JST_Application__c

### Operations Team
- Spans all objects
- User management, permissions, org health
- Data quality checks across both NPSP and Ivytek sides

---

## L10 Dashboard SOQL Query Library

Verified SOQL translations of every L10 Leadership Dashboard view. Source: Tableau workbook
(Loan, Application, Contact, JUST Group data source). Added 2026-03-05.

### PAR>1 — Any Delinquent Loan
```sql
SELECT Name, IvytekTestPkg__Customer_Name_Text__c,
       IvytekTestPkg__BalanceNow__c,
       IvytekTestPkg__CurrentDueDate__c,
       IvytekTestPkg__AccountStatusCode__c
FROM IvytekTestPkg__Loan__c
WHERE IvytekTestPkg__AccountStatusCode__c != 'Paid Out'
  AND IvytekTestPkg__CurrentDueDate__c < TODAY
ORDER BY IvytekTestPkg__CurrentDueDate__c ASC
LIMIT 200
```

### PAR>30 — Loans 30+ Days Late
```sql
SELECT Name, IvytekTestPkg__Customer_Name_Text__c,
       IvytekTestPkg__BalanceNow__c,
       IvytekTestPkg__CurrentDueDate__c
FROM IvytekTestPkg__Loan__c
WHERE IvytekTestPkg__AccountStatusCode__c != 'Paid Out'
  AND IvytekTestPkg__CurrentDueDate__c < LAST_N_DAYS:30
ORDER BY IvytekTestPkg__CurrentDueDate__c ASC
LIMIT 200
```

### Interest Income by Month (Year-to-Date)
```sql
SELECT SUM(IvytekTestPkg__InterestPaid__c) totalInterest,
       CALENDAR_MONTH(CreatedDate) month,
       CALENDAR_YEAR(CreatedDate) year
FROM IvytekTestPkg__Transactions__c
WHERE CreatedDate = THIS_YEAR
GROUP BY CALENDAR_MONTH(CreatedDate), CALENDAR_YEAR(CreatedDate)
ORDER BY CALENDAR_YEAR(CreatedDate), CALENDAR_MONTH(CreatedDate)
```

### NSFs — Rejected Payments
```sql
SELECT Name, IvytekTestPkg__AmountPaid__c,
       IvytekTestPkg__DayPosted__c,
       IvytekTestPkg__NSFChargesPaid__c,
       IvytekTestPkg__TypPay__c
FROM IvytekTestPkg__Transactions__c
WHERE IvytekTestPkg__NSFChargesPaid__c > 0
ORDER BY IvytekTestPkg__DayPosted__c DESC
LIMIT 100
```

### Total Clients (Active + Grace)
**CORRECTED 2026-03-05:** Filter on JST_Biz_Capital__c, not Status__c. Active clients =
those with Active or Grace loan status, regardless of Is_JETA__c. Test records excluded.
```sql
SELECT COUNT(Id) cnt FROM Contact
WHERE (JST_Biz_Capital__c = 'Active' OR JST_Biz_Capital__c = 'Grace')
  AND JST_Id__c != null
  AND (NOT FirstName LIKE '%test%')
  AND (NOT LastName LIKE '%test%')
  AND (NOT FirstName LIKE '%JETA%')
  AND (NOT LastName LIKE '%JETA%')
```
For breakdown by status:
```sql
SELECT JST_Biz_Capital__c, COUNT(Id) total
FROM Contact
WHERE JST_Id__c != null
  AND (NOT FirstName LIKE '%test%')
  AND (NOT LastName LIKE '%test%')
GROUP BY JST_Biz_Capital__c
```

### Total Active JETAs (JETA_BASE)
**CORRECTED 2026-03-05:** Must use both `JST_Jeta_Status__c = 'Active'` AND `Status__c = 'Active'`.
Also requires `JST_Id__c != null` and test-record exclusions.
**CORRECTED 2026-03-05 (session 6):** Also exclude contacts where `Account.Name IN ('Individual', 'Anonymous Household')` — these are Salesforce placeholder accounts, not real lending groups.

This WHERE clause is **JETA_BASE** — use it identically in every active-JETA metric (Total JETAs, Support Plans numerator, Support Plans denominator, etc.).
```sql
SELECT COUNT(Id) cnt FROM Contact
WHERE Is_JETA__c = true
  AND JST_Jeta_Status__c = 'Active'
  AND Status__c = 'Active'
  AND JST_Id__c != null
  AND (NOT FirstName LIKE '%test%')
  AND (NOT LastName LIKE '%test%')
  AND (NOT FirstName LIKE '%JETA%')
  AND (NOT LastName LIKE '%JETA%')
  AND Account.Name NOT IN ('Individual', 'Anonymous Household')
```

### JETAs in Training
```sql
SELECT Id, FirstName, LastName,
       JST_Jeta_Program__c, JST_JETA_Completion_Date__c
FROM Contact
WHERE Is_JETA__c = true
  AND JST_Jeta_Program__c != null
ORDER BY JST_JETA_Completion_Date__c ASC
```

### JETAs Waiting to Inaugurate
**CORRECTED 2026-03-05:** Requires `JST_Jeta_Program__c = 'Completed'`, status IN ('Pending','Inactive'),
loan status IN ('Never has loan','Inactive'), and exclusion of Lista Roja. Previous query was too broad.
```sql
SELECT COUNT(Id) cnt FROM Contact
WHERE Is_JETA__c = true
  AND JST_Jeta_Program__c = 'Completed'
  AND JST_Jeta_Status__c IN ('Pending', 'Inactive')
  AND JST_Biz_Capital__c IN ('Never has loan', 'Inactive')
  AND (Description != 'Inactive Lista Roja' OR Description = null)
  AND (NOT LastName LIKE '%test%')
```
⚠️ **SOQL null behavior (verified 2026-03-05):** `Description != 'Inactive Lista Roja'` excludes nulls in SOQL,
but Salesforce report "not equal to" **includes** nulls. Most JETAs have null Description, so using the plain
`!=` filter returned 0. The correct pattern is `(Description != 'X' OR Description = null)` to replicate
Salesforce report behavior. Applied in: dashboard.js, filters.js, commands.js.

### JETAs in Wealth Club
**CORRECTED 2026-03-05:** Dashboard metric now counts JETA Contacts in active WC groups,
not the groups themselves. Use a semi-join to confirm the JETA's group is also active WC.
```sql
SELECT COUNT(Id) cnt FROM Contact
WHERE Is_JETA__c = true
  AND JST_WC_Status__c = 'Active'
  AND JST_Id__c != null
  AND AccountId IN (SELECT Id FROM Account WHERE JST_WC_Status__c = 'Active')
```
To count active WC groups (for the 589 goal denominator):
```sql
SELECT Id, Name, JST_WC_Status__c, JST_WC_Join__c
FROM Account
WHERE JST_WC_Status__c = 'Active'
ORDER BY JST_WC_Join__c DESC
```

### Renewal Rate in Green (Low Late Payments)
```sql
SELECT a.Id, a.Name, a.Type__c,
       a.JST_late_payment__c,
       l.IvytekTestPkg__AccountStatusCode__c,
       l.IvytekTestPkg__Paid_Out_Date__c,
       l.IvytekTestPkg__MatDate__c
FROM JST_Application__c a
WHERE a.JST_Status__c = 'Active'
  AND a.JST_late_payment__c <= 1
```

### Support Plan Coverage (% of Active JETAs with Plan)
**CORRECTED 2026-03-05 (session 6):** Two queries using identical JETA_BASE filters. Denominator = all
active JETAs (same as Total JETAs). Numerator adds `JST_Support_Plan__c LIKE 'https%'`. Display as
"73% (481 of 648)".

```sql
-- Denominator (JETA_BASE — identical to Total Active JETAs)
SELECT COUNT(Id) cnt FROM Contact
WHERE Is_JETA__c = true
  AND JST_Jeta_Status__c = 'Active'
  AND Status__c = 'Active'
  AND JST_Id__c != null
  AND (NOT FirstName LIKE '%test%')
  AND (NOT LastName LIKE '%test%')
  AND (NOT FirstName LIKE '%JETA%')
  AND (NOT LastName LIKE '%JETA%')
  AND Account.Name NOT IN ('Individual', 'Anonymous Household')

-- Numerator (adds support plan filter)
SELECT COUNT(Id) cnt FROM Contact
WHERE Is_JETA__c = true
  AND JST_Jeta_Status__c = 'Active'
  AND Status__c = 'Active'
  AND JST_Id__c != null
  AND (NOT FirstName LIKE '%test%')
  AND (NOT LastName LIKE '%test%')
  AND (NOT FirstName LIKE '%JETA%')
  AND (NOT LastName LIKE '%JETA%')
  AND Account.Name NOT IN ('Individual', 'Anonymous Household')
  AND JST_Support_Plan__c LIKE 'https%'
```
_Note: a support plan is "submitted" when `JST_Support_Plan__c` starts with 'https'._

### Clients by Start Date
```sql
SELECT Id, FirstName, LastName,
       JST_Biz_Capital__c, Start_Date__c
FROM Contact
WHERE Is_JETA__c = false
  AND Start_Date__c != null
ORDER BY Start_Date__c DESC
```

### Phase 2 Homebuying Cases
```sql
SELECT Id, CaseNumber, Type, Status,
       ContactId, Loan__c
FROM Case
WHERE Type = 'Phase 2 Homebuying'
  AND Status != 'Closed'
ORDER BY CreatedDate DESC
```

### Credit Reporting — Contacts with Days Late
```sql
SELECT Id, FirstName, LastName, JST_Days_Late__c
FROM Contact
WHERE JST_Days_Late__c > 0
ORDER BY JST_Days_Late__c DESC
```

### Leads Pipeline (Fundraising)
```sql
SELECT Id, Name, CreatedDate, Status, LeadSource
FROM Lead
WHERE IsConverted = false
ORDER BY CreatedDate DESC
LIMIT 100
```

### On-Time Payers (Active Loans, 0 Days Late)
```sql
SELECT Id, IvytekTestPkg__Customer_Name_Text__c
FROM IvytekTestPkg__Loan__c
WHERE IvytekTestPkg__AccountStatusCode__c = 'Active'
  AND IvytekTestPkg__Days_Late__c = 0
```

---

## Coding Conventions

- Use environment variables from .env for all credentials (never hardcode)
- All Salesforce queries go through the MCP salesforce-dx server
- Prefer SOQL via run_soql_query tool over raw API calls
- Use JST_Id__c (Just ID) as the primary customer identifier in cross-object queries
- Always namespace Ivytek fields with IvytekTestPkg__ prefix
- JST_ prefix = custom fields added by the org on top of Ivytek

---

## Other JUST Custom Objects in Org (Not Yet Fully Documented)

These objects exist in the org and are not covered above. Added 2025-03-05.

| API Name | Label | Notes |
|---|---|---|
| `JST_Activity__c` | JUST Activity | Referenced as lookup from JST_Application__c |
| `JST_Event_Attendance__c` | Event Attendance | Event tracking; confirmed fields: `JST_Attendance_1__c` (Attendance 1), `JST_Event_Type__c` (Event Type), `JST_Event_Date__c` (Event Date) |
| `JST_Event_Log__c` | Event Log | Event tracking |
| `JST_Follow_Up__c` | JUST FollowUp | Likely used by Community Directors for follow-up tracking |
| `JST_Postal_Code__c` | Postal Code | Reference/lookup for postal codes |
| `JST_Scheduled_Payment__c` | Scheduled Payment | Scheduled payment records |
| `JST_Webhook_Track__c` | Webhook Track | Webhook/integration event log |
| `JETA_Wealth_Club__c` | JETA Wealth Club | Wealth Club tracking for JETAs |
| `JUST_Admin__c` | JUST Admin | Admin/config object |
| `JUST_Documents__c` | JUST Document | Document storage |
| `JUST_Product_Interest__c` | JUST Product of Interest | Product interest tracking |
| `Surveys__c` | Survey | Exit/general survey (different from app survey fields); fields: `Alternative__c`, `Main_Benefit__c`, `Recommendation__c`, `If_JUST_didn_t_exist__c` |
| `Renewal_Snapshot__c` | Renewal Snapshot | Snapshot at renewal time |
| `Template_Loan__c` | Template Loan | Loan templates |
| `Trend__c` | Trend | Trend/reporting object |
| `Program__c` | Program | Program records |
| `Payments_Import__c` | Payments Import | Batch payment import; referenced from Transactions |

---

---

## Supplemental Knowledge

Salesforce data alone does not capture the full picture of how JUST operates.
The following live outside this file and must be consulted for workflow questions.

### Google Drive — Policies & Procedures
- **Intervention guidelines**, escalation logic, and case handling rules are documented
  in Google Drive, not in Salesforce metadata.
- **When to flag:** If a question asks *how* to handle a situation (e.g., "what do we do
  when a borrower is 60 days late?", "what's the escalation process?", "what counts as a
  resolved case?") — always note: *"This may be governed by P&P in Google Drive — verify
  before acting."*
- **Objects most likely to have P&P coverage:** Case workflows, JETA intervention protocols,
  Wealth Club policies, Community Director oversight responsibilities.

### Data Migration (In Progress)
- Fundraising/donor data is actively being migrated into Salesforce. Donor Contact records,
  Opportunities, and campaign history may be incomplete until migration is confirmed done.
- Do not draw conclusions about fundraising volume or donor counts from current data.

---

## Update Log

## Update 2026-03-09 (session 7)
Source: ENTER-CREDIT GPT port — porting Axel's proven analytical frameworks to live SOQL.

**Added:** 8 new slash commands in `web/src/commands.js`:
- `/loan-ratings` — Verde/Amarillo/Rojo distribution (proxy via `JST_late_payment__c` thresholds)
- `/renewal-candidates` — eligible clients by rating, market, WC status
- `/rfm-analysis` — Recency/Frequency/Monetary segmentation (frequency + monetary via JST_Application__c)
- `/nps-score` — NPS from `nps_score__c` on JST_Application__c (picklist values TBD with Axel)
- `/client-ltv` — historical (interest earned) + projected (avg loan × finance charge × frequency) LTV
- `/group-health` — group-level delinquency with JETA context (added to Community Directors)
- `/market-summary` — all metrics by market (added to Operations)
- `/weekly-digest` — leadership weekly snapshot: PAR, goal pace, flags (added to Operations)

**Added:** Analytics context section to `systemPrompt.js`:
- ENTER-CREDIT output structure (6-step analytical format)
- Reliability rules
- RFM/NPS/LTV calculation logic
- Segmentation dimensions
- Pending questions from Axel flagged
- Keyword trigger: `rfm|ltv|nps|verde|amarillo|rojo|analytic|...`

**Added:** Bilingual support rule to system prompt IDENTITY — detect language, respond in kind.

**Pending (from Axel):** Verde/Amarillo/Rojo exact formula, nps_score__c picklist values,
XLSX column names for final validation.

## Update 2026-03-05 (session 5)
Source: Verified Salesforce report filters confirmed by leadership team.

**Corrected — Total JETAs COUNT query:**
- Now requires `JST_Jeta_Status__c = 'Active'` in addition to `Status__c = 'Active'`
- Added `JST_Id__c != null` to exclude records without a JUST ID
- Added test-record exclusions: `NOT FirstName/LastName LIKE '%test%'` and `NOT LIKE '%JETA%'`

**Corrected — Total Clients COUNT query:**
- Now filters on `JST_Biz_Capital__c IN ('Active', 'Grace')` instead of `Status__c = 'Active'`
- Removed `Is_JETA__c = false` — a JETA with an active loan counts as a client
- Added test-record exclusions

**Corrected — JETAs Waiting to Inaugurate COUNT query:**
- Was: `JST_Jeta_Status__c = 'Waiting to Inaugurate'` (picklist value didn't exist)
- Now: `JST_Jeta_Program__c = 'Completed' AND JST_Jeta_Status__c IN ('Pending', 'Inactive') AND JST_Biz_Capital__c IN ('Never has loan', 'Inactive') AND (Description != 'Inactive Lista Roja' OR Description = null)`
- **Null fix 2026-03-05:** `Description != 'X'` alone returned 0 because SOQL excludes nulls with `!=`. Added `OR Description = null` to match Salesforce report behavior (which includes nulls in "not equal to" filters).

**Corrected — Wealth Club metric:**
- Dashboard now counts JETA Contacts in WC, not Account groups
- Uses semi-join: `AccountId IN (SELECT Id FROM Account WHERE JST_WC_Status__c = 'Active')`
- The 589 goal is denominated in groups; this metric is a leading indicator, not direct comparison

**Added:** `web/src/filters.js` — canonical source of truth for all verified metric filter definitions.
All future query changes should start here, then propagate to dashboard.js, commands.js, and CLAUDE.md.

## Update 2026-03-05 (session 4)
Source: JUST_Tableau_to_SOQL_Translation.docx (L10 Leadership Dashboard field & query reference)

**New fields added — JST_Application__c:**
- `JST_late_payment__c` — late payment count (≤1 = eligible for Green/renewal)
- `Type__c` — application type
- `JST_Credit_Bureau_Reporting__c` — credit bureau reporting opt-in (Picklist, 'Accept' = opted in)

**New fields added — Contact:**
- `Start_Date__c` — borrower program start date
- `JST_Days_Late__c` — days late at the Contact level (used in credit reporting)
- `JST_Jeta_Program__c` — JETA training program status
- `JST_JETA_Completion_Date__c` — JETA training completion date
- `JST_Support_Plan__c` — support plan URL (submitted by CDs)

**New fields added — IvytekTestPkg__Loan__c:**
- `IvytekTestPkg__Customer_Name_Text__c` — borrower display name (Formula Text)

**New fields added — IvytekTestPkg__Transactions__c:**
- `IvytekTestPkg__NSFChargesPaid__c` — NSF charges paid
- `IvytekTestPkg__DayPosted__c` — transaction post date

**New fields added — Account (Groups):**
- `Group_Name__c` — group name formula field

**JST_Event_Attendance__c fields confirmed:**
- `JST_Attendance_1__c`, `JST_Event_Type__c`, `JST_Event_Date__c`

**Business logic added:**
- Wealth Club early renewal rule (30 days before maturity)
- Annual goal denominators: $129,504 interest / 981 JETAs / 3,924 clients / 589 groups
- PAR SOQL pattern: `CurrentDueDate__c < TODAY` (PAR>1) and `< LAST_N_DAYS:30` (PAR>30)
- 3-Month Capital Gap = Google Sheet source, not queryable via SOQL
- `Type = 'Phase 2 Homebuying'` on Case for homebuying program tracking

**Added:** L10 Dashboard SOQL Query Library section (16 verified queries)

## Update 2026-03-05 (session 3)
- **Added:** JUST lending hierarchy documented: Community Director → Group → JETA → Borrowers → Loans.
  This hierarchy is now reflected in all team query guides.
- **Added:** JETA section expanded — JETA performance is a key metric; delinquency should always
  be aggregated at Group level and surface the responsible JETA.
- **Added:** Community Director query pattern documented with 5-step traversal.
- **Added:** JST_Event_Attendance__c and JST_Event_Log__c flagged as meeting attendance tracking
  objects relevant to CD oversight.

## Update 2026-03-05 (session 2)
- **Corrected:** Delinquency definition — day 1 is actionable, not day 30. 30/60 day language
  demoted to escalation tiers only. Weekly repayment cycle context added.
- **Corrected:** Lapsed donor query — no single confirmed field exists. SOQL pattern documented
  using OpportunityContactRole. Flagged that fundraising data may be incomplete pending migration.
- **Added:** Contact object now documented as holding both borrowers AND donors. All team query
  guides updated with population warning and `JST_Id__c != null` filter guidance.
- **Added:** Case section updated with default weekly review SOQL, TBD escalation note,
  and Google Drive P&P flag.
- **Added:** Supplemental Knowledge section covering Google Drive P&P and data migration status.

## Update 2025-03-05
- **Corrected:** `M2_Loan__c` is NOT the loan application record. It is the Credit Bureau Metro 2
  reporting object (323 fields of J1/J2 consumer segments for bureau reporting). All application
  fields previously attributed to M2_Loan__c actually live on `JST_Application__c`.
- **Corrected:** Loan Application object is `JST_Application__c` (not `M2_Loan__c`).
  Key fields verified: `Client__c`, `JST_Id__c`, `JST_Status__c`, `JST_Color_Rating__c`,
  `JST_Product_I__c`, `Loan__c` — all confirmed on `JST_Application__c`.
- **Corrected:** `IvytekTestPkg__Transaction__c` does not exist. Correct API name is
  `IvytekTestPkg__Transactions__c` (plural). All documented fields verified correct.
- **Corrected:** `JST_ApplicationSurvey__c` does not exist as a separate object.
  Survey fields (nps_score__c, nrs_score__c, nts_score__c, t_bemp__c, JST_Monthly_Household_Income__c,
  etc.) are fields on `JST_Application__c`.
- **Corrected:** `JST_Reflection__c` does not exist as a separate object. Reflection fields
  (JST_Reflection_Investment__c, JST_Reflection_Results__c, etc.) are fields on `JST_Application__c`.
- **Corrected:** Coborrower Relationship object is `JST_Coborrower__c` (not `JST_CoborrowerRelationship__c`).
  It links via Master-Detail to Contact (primary borrower), not via JST_Application__c.
- **Discovered:** `JST_Application__c` is a mega-object combining application, survey, and reflection
  data in one record — 223 fields total.
- **Discovered:** Several undocumented JUST custom objects (see "Other JUST Custom Objects" section).
- **Verified:** Org edition = Enterprise Edition, instance USA384, org name "JUST Community".

---

## ENTER-CREDIT Analytics Port (2026-03-09)

ENTER-CREDIT is a ChatGPT GPT built by Axel that performs deep financial analytics on JUST loan data
from a static XLSX export. This section documents the port of that logic into live Salesforce queries.

### Object Mapping (ENTER-CREDIT → Salesforce)

| ENTER-CREDIT Sheet | Salesforce Object | Notes |
|---|---|---|
| Contactos | `Contact` | Borrowers: `JST_Id__c != null`. Donors: work from Opportunity. |
| Prestamos | `IvytekTestPkg__Loan__c` | Loan grain — all servicing data |
| Transacciones | `IvytekTestPkg__Transactions__c` | Payment history, interest, NSF |
| Grupos / GrupoContactos | `Account` | Group/tribe grain |
| Survey | `JST_Application__c` | Survey fields: `nps_score__c`, `nrs_score__c`, `nts_score__c`, `t_bemp__c` |
| Reflexion | `JST_Application__c` | Reflection fields: `JST_Reflection_*` (NOT a separate object) |

### Analytical Tools Added (slash commands)

| Command | Section | What It Does |
|---|---|---|
| `/loan-ratings` | Analytics | Verde/Amarillo/Rojo distribution by `JST_late_payment__c` thresholds |
| `/renewal-candidates` | Analytics | Eligible clients by rating + market + WC status |
| `/rfm-analysis` | Analytics | Recency/Frequency/Monetary segmentation of borrower base |
| `/nps-score` | Analytics | NPS from `nps_score__c` on JST_Application__c |
| `/client-ltv` | Analytics | Historical + projected lifetime value |
| `/group-health` | Community Directors | Group-level delinquency rollup with JETA context |
| `/market-summary` | Operations | All key metrics by market (Austin/Dallas/Houston/El Paso) |
| `/weekly-digest` | Operations | PAR pace, goal tracking, at-risk flags — leadership snapshot |

### Loan Rating Thresholds (CURRENT ASSUMPTIONS — verify with Axel)

Current proxy logic based on `JST_late_payment__c`:
- **Verde** = `JST_late_payment__c <= 1` (confirmed: ≤1 = renewal eligible)
- **Amarillo** = `JST_late_payment__c >= 2 AND JST_late_payment__c <= 3` (**assumed**)
- **Rojo** = `JST_late_payment__c >= 4` (**assumed**)

`JST_Color_Rating__c` is a Formula Text field on `JST_Application__c`. It can be selected in SOQL
but may not be groupable in aggregate queries. Use the `JST_late_payment__c` threshold queries as the
reliable fallback.

### Reliability Rules

Add these to every analytical response from Claude:
- Never fabricate field values or business rules
- Never present estimates as confirmed facts
- Always explain calculation logic before giving conclusions
- Always flag data quality issues, nulls, or missing values
- For any predictive result, label it clearly as "Estimated"
- If a metric depends on an undefined business rule, state the assumption
- Distinguish descriptive metrics from predictive estimates
- Do not hide assumptions

### Bilingual Support

Added to system prompt: Claude detects the user's language (English or Spanish) and responds in kind.
Salesforce field names are always kept in their original form regardless of language.

### Pending Questions for Axel

Before finalizing RFM, LTV, NPS, and loan rating tools — get from Axel:

1. **Verde/Amarillo/Rojo formula** — what are the exact field(s) and threshold(s) that determine each color?
   Current assumption: Verde ≤1 late, Amarillo 2-3, Rojo 4+
2. **`nps_score__c` picklist values** — are they numeric strings ('0'–'10') or labels ('Promotor', 'Detractor')?
   This changes the NPS formula.
3. **Reflexion schema** — confirmed it maps to `JST_Application__c` fields, but get Axel's XLSX column names
   to verify the field mapping is exact
4. **ENTER-CREDIT XLSX column names** — share the exact column headers for each sheet so we can verify
   the SOQL translation against his proven formulas before deploying

### Deployment Priority Order

1. ✅ Dashboard zeros debugging (error logging added to runQuery)
2. ✅ ENTER-CREDIT analytical tools ported (slash commands + system prompt)
3. 🔲 Deploy Express server to Railway or Render with `/mcp` SSE endpoint
4. 🔲 Register MCP server URL in Claude Teams admin dashboard
5. 🔲 Test analytical slash commands with live data + validate against Axel's XLSX output
6. 🔲 Confirm Verde/Amarillo/Rojo thresholds and nps_score__c values with Axel

---

## HOW TO UPDATE THIS FILE

After each Claude Code session, update this file with:
1. Any new object API names discovered (with date)
2. Field names that turned out to be different than documented here
3. New business logic or definitions learned from staff
4. Any SOQL queries that worked well — save them as examples

Format new entries as:
```
## Update [DATE]
- Discovered: [what you found]
- Corrected: [what was wrong before]
```
