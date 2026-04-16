/**
 * filters.js — Verified Salesforce Report Filter Definitions
 *
 * This file is the single source of truth for every metric's WHERE clause.
 * All filters here have been validated against live Salesforce reports.
 * Update this file when report definitions change, then propagate to:
 *   - server/dashboard.js  (current-value COUNT queries)
 *   - commands.js          (slash command prompts for Chat)
 *   - CLAUDE.md            (project knowledge base)
 *
 * Last verified: 2026-03-05
 */

/**
 * JETA_BASE — shared WHERE clause used by every active-JETA metric.
 * All active-JETA queries must use this exact set of exclusions.
 *
 * Exclusions applied:
 *   - Is_JETA__c = true + JST_Jeta_Status__c = 'Active' + Status__c = 'Active'
 *   - JST_Id__c != null  (verified JUST ID required)
 *   - FirstName/LastName LIKE '%test%' or '%JETA%'  (test records)
 *   - Account.Name IN ('Individual', 'Anonymous Household')  (placeholder accounts)
 */
export const JETA_BASE = `Is_JETA__c = true
  AND JST_Jeta_Status__c = 'Active'
  AND Status__c = 'Active'
  AND JST_Id__c != null
  AND (NOT FirstName LIKE '%test%')
  AND (NOT LastName LIKE '%test%')
  AND (NOT FirstName LIKE '%JETA%')
  AND (NOT LastName LIKE '%JETA%')
  AND Account.Name NOT IN ('Individual', 'Anonymous Household')`;

export const FILTERS = {
  /**
   * Total JETAs
   * Matches: Active JETAs with verified JUST ID, excluding test/placeholder records
   * and contacts whose Account is 'Individual' or 'Anonymous Household'.
   * Requires both Is_JETA__c = true AND JST_Jeta_Status__c = 'Active' (stricter than Status__c alone).
   */
  totalJetas: {
    object: 'Contact',
    where: JETA_BASE,
    soql: `SELECT COUNT(Id) cnt FROM Contact WHERE Is_JETA__c = true AND JST_Jeta_Status__c = 'Active' AND Status__c = 'Active' AND JST_Id__c != null AND (NOT FirstName LIKE '%test%') AND (NOT LastName LIKE '%test%') AND (NOT FirstName LIKE '%JETA%') AND (NOT LastName LIKE '%JETA%') AND Account.Name NOT IN ('Individual', 'Anonymous Household')`,
  },

  /**
   * Total Clients
   * Matches: Active borrowers (Active or Grace loan status) with verified JUST ID.
   * Does NOT filter on Is_JETA__c — a JETA with an active loan counts as a client too.
   * Excludes test/placeholder records.
   */
  totalClients: {
    object: 'Contact',
    where: `(JST_Biz_Capital__c = 'Active' OR JST_Biz_Capital__c = 'Grace')
      AND JST_Id__c != null
      AND (NOT FirstName LIKE '%test%')
      AND (NOT LastName LIKE '%test%')
      AND (NOT FirstName LIKE '%JETA%')
      AND (NOT LastName LIKE '%JETA%')`,
    soql: `SELECT COUNT(Id) cnt FROM Contact WHERE (JST_Biz_Capital__c = 'Active' OR JST_Biz_Capital__c = 'Grace') AND JST_Id__c != null AND (NOT FirstName LIKE '%test%') AND (NOT LastName LIKE '%test%') AND (NOT FirstName LIKE '%JETA%') AND (NOT LastName LIKE '%JETA%')`,
  },

  /**
   * JETAs Waiting to Inaugurate
   * Matches: JETAs who completed training (JST_Jeta_Program__c = 'Completed') but have not
   * yet been inaugurated (Pending or Inactive JETA status, no active loan, not on red list).
   * NOTE: In SOQL, Description != 'Inactive Lista Roja' excludes nulls — records with null
   * Description are also excluded by this clause.
   */
  jetasWaiting: {
    object: 'Contact',
    where: `Is_JETA__c = true
      AND JST_Jeta_Program__c = 'Completed'
      AND JST_Jeta_Status__c IN ('Pending', 'Inactive')
      AND JST_Biz_Capital__c IN ('Never has loan', 'Inactive')
      AND (Description != 'Inactive Lista Roja' OR Description = null)
      AND (NOT LastName LIKE '%test%')`,
    soql: `SELECT COUNT(Id) cnt FROM Contact WHERE Is_JETA__c = true AND JST_Jeta_Program__c = 'Completed' AND JST_Jeta_Status__c IN ('Pending', 'Inactive') AND JST_Biz_Capital__c IN ('Never has loan', 'Inactive') AND (Description != 'Inactive Lista Roja' OR Description = null) AND (NOT LastName LIKE '%test%')`,
    note: `SOQL null behavior: Description != 'value' excludes nulls. Must use (Description != 'X' OR Description = null) to match Salesforce report "not equal to" which includes nulls.`,
  },

  /**
   * JETAs in Wealth Club
   * Matches: Active JETAs with WC status = Active whose group is also an active WC group.
   * Uses a semi-join subquery to confirm the JETA's Account is also in active WC.
   * NOTE: This counts JETA contacts, not groups. Goal (589) is denominated in groups —
   * treat this as a leading indicator, not a direct comparison to the 589 goal.
   */
  jetasInWealthClub: {
    object: 'Contact',
    where: `Is_JETA__c = true
      AND JST_WC_Status__c = 'Active'
      AND JST_Id__c != null
      AND AccountId IN (SELECT Id FROM Account WHERE JST_WC_Status__c = 'Active')`,
    soql: `SELECT COUNT(Id) cnt FROM Contact WHERE Is_JETA__c = true AND JST_WC_Status__c = 'Active' AND JST_Id__c != null AND AccountId IN (SELECT Id FROM Account WHERE JST_WC_Status__c = 'Active')`,
  },

  /**
   * Support Plans — numerator (JETAs with support plan URL)
   * Uses JETA_BASE + JST_Support_Plan__c LIKE 'https%'.
   * A plan is "submitted" when the URL field starts with 'https'.
   */
  supportPlansWithPlan: {
    object: 'Contact',
    soql: `SELECT COUNT(Id) cnt FROM Contact WHERE Is_JETA__c = true AND JST_Jeta_Status__c = 'Active' AND Status__c = 'Active' AND JST_Id__c != null AND (NOT FirstName LIKE '%test%') AND (NOT LastName LIKE '%test%') AND (NOT FirstName LIKE '%JETA%') AND (NOT LastName LIKE '%JETA%') AND Account.Name NOT IN ('Individual', 'Anonymous Household') AND JST_Support_Plan__c LIKE 'https%'`,
  },

  /**
   * Support Plans — denominator (all active JETAs, identical to totalJetas)
   * Must use the same JETA_BASE as the numerator so the % is consistent.
   */
  supportPlansTotal: {
    object: 'Contact',
    soql: `SELECT COUNT(Id) cnt FROM Contact WHERE Is_JETA__c = true AND JST_Jeta_Status__c = 'Active' AND Status__c = 'Active' AND JST_Id__c != null AND (NOT FirstName LIKE '%test%') AND (NOT LastName LIKE '%test%') AND (NOT FirstName LIKE '%JETA%') AND (NOT LastName LIKE '%JETA%') AND Account.Name NOT IN ('Individual', 'Anonymous Household')`,
  },
};
