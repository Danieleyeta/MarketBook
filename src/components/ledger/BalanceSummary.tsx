// ============================================================
// MarketBook — Balance Summary Card
// ============================================================

import { TrendingUp, TrendingDown } from 'lucide-react';
import { formatNaira } from '../../utils/format-currency';
import type { BalanceSummary as BalanceSummaryType } from '../../types';
import './BalanceSummary.css';

interface BalanceSummaryProps {
  summary: BalanceSummaryType;
}

export default function BalanceSummary({ summary }: BalanceSummaryProps) {
  const maxDailyValue = Math.max(
    ...summary.week_daily_totals.map((d) => Math.max(d.credits, d.debits)),
    1
  );

  return (
    <div className="balance-card card">
      {/* Main balance */}
      <div className="balance-card__main">
        <span className="balance-card__label">Current Balance</span>
        <h2 className="balance-card__amount" data-positive={summary.total_balance >= 0}>
          {formatNaira(summary.total_balance)}
        </h2>
      </div>

      {/* Today's stats */}
      <div className="balance-card__today">
        <div className="balance-card__stat balance-card__stat--credit">
          <div className="balance-card__stat-icon">
            <TrendingUp size={16} />
          </div>
          <div>
            <span className="balance-card__stat-label">Sales Today</span>
            <span className="balance-card__stat-value text-credit">
              {formatNaira(summary.today_credits)}
            </span>
          </div>
        </div>
        <div className="balance-card__divider" />
        <div className="balance-card__stat balance-card__stat--debit">
          <div className="balance-card__stat-icon balance-card__stat-icon--debit">
            <TrendingDown size={16} />
          </div>
          <div>
            <span className="balance-card__stat-label">Purchases Today</span>
            <span className="balance-card__stat-value text-debit">
              {formatNaira(summary.today_debits)}
            </span>
          </div>
        </div>
      </div>

      {/* Mini bar chart — last 7 days */}
      {summary.week_daily_totals.length > 0 && (
        <div className="balance-card__chart">
          <span className="balance-card__chart-label">Last 7 Days</span>
          <div className="balance-card__bars">
            {summary.week_daily_totals.map((day) => (
              <div key={day.date} className="balance-card__bar-group">
                <div className="balance-card__bar-stack">
                  <div
                    className="balance-card__bar balance-card__bar--credit"
                    style={{ height: `${(day.credits / maxDailyValue) * 100}%` }}
                  />
                  <div
                    className="balance-card__bar balance-card__bar--debit"
                    style={{ height: `${(day.debits / maxDailyValue) * 100}%` }}
                  />
                </div>
                <span className="balance-card__bar-label">
                  {new Date(day.date).toLocaleDateString('en', { weekday: 'narrow' })}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
