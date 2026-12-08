// utils/sellingRules.js
// One shared rule set for every selling recommendation in FreshLanka.
// The Selling Assistant (per listing) and the "Best time to sell" value on the
// Price Prediction screen both call computeVerdict(), so they cannot disagree
// for the same inputs. Thresholds are documented in the thesis (Section 3.4).

const STALE_DAYS = 3;            // a listing older than this has had a fair chance to attract buyers
const TREND_THRESHOLD_PCT = 2;   // predicted change inside +/-2% is treated as "stable"
const ALERT_THRESHOLD_PCT = 5;   // watchlist alert threshold
const DEMAND_HIGH_RATIO = 0.7;   // fewer than 70% of the average listings per district -> High demand
const DEMAND_LOW_RATIO = 1.3;    // more than 130% of the average -> Low demand

function trendFromChange(changePct) {
  if (changePct === null || changePct === undefined) return null;
  if (changePct > TREND_THRESHOLD_PCT) return 'up';
  if (changePct < -TREND_THRESHOLD_PCT) return 'down';
  return 'stable';
}

function computeVerdict({ daysListed = 0, trend = null, demand = null }) {
  const isStale = daysListed >= STALE_DAYS;

  if (isStale && (trend === 'down' || demand === 'Low')) {
    return {
      verdict: 'SELL_NOW',
      waitDays: null,
      reason: `Listed ${daysListed} day(s), and ${trend === 'down' ? 'price is predicted to fall' : 'demand is low'} — selling now avoids losing more value.`,
    };
  }
  if (isStale) {
    return {
      verdict: 'FIND_BUYER',
      waitDays: null,
      reason: `Listed ${daysListed} day(s) with no clear price signal — the issue is likely visibility. Try Buyer Matching or lowering the price ~5%.`,
    };
  }
  if (trend === 'up' && demand !== 'Low') {
    return {
      verdict: 'WAIT',
      waitDays: 2,
      reason: `Still fresh (${daysListed} day(s)) and the price is predicted to rise — check again in about 2 days.`,
    };
  }
  return {
    verdict: 'WAIT',
    waitDays: 3,
    reason: `Still fresh (${daysListed} day(s)). No urgent signal yet — check again in about 3 days.`,
  };
}

module.exports = {
  STALE_DAYS, TREND_THRESHOLD_PCT, ALERT_THRESHOLD_PCT, DEMAND_HIGH_RATIO, DEMAND_LOW_RATIO,
  trendFromChange, computeVerdict,
};
