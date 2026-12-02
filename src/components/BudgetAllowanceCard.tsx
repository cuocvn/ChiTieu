import { useEffect, useState, type FormEvent } from 'react';
import { formatCompactVnd, formatVnd } from '../lib/parser';
import { computeDailyAllowanceSummary } from '../services/budget';

export interface BudgetAllowanceCardProps {
  monthlyBudget: number;
  monthTotal: number;
  todayTotal: number;
  todayCount: number;
  reminderEnabled?: boolean;
  soundEnabled?: boolean;
  onUpdateBudget: (nextBudget: number) => Promise<void>;
  onToggleReminder?: (enabled: boolean) => Promise<void>;
  onToggleSound?: (enabled: boolean) => void;
  loading?: boolean;
  now?: Date;
}

export function BudgetAllowanceCard({
  monthlyBudget,
  monthTotal,
  todayTotal,
  todayCount,
  reminderEnabled = false,
  soundEnabled = true,
  onUpdateBudget,
  onToggleReminder,
  onToggleSound,
  loading = false,
  now,
}: BudgetAllowanceCardProps) {
  const [editing, setEditing] = useState(false);
  const [budgetInput, setBudgetInput] = useState(String(monthlyBudget));
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setBudgetInput(String(monthlyBudget));
  }, [monthlyBudget]);

  if (loading) {
    return (
      <section className="budget-card skeleton-card" aria-label="Hạn mức chi tiêu" aria-busy="true">
        <div className="skeleton-line short" />
        <div className="skeleton-line wide" />
        <div className="skeleton-line medium" />
      </section>
    );
  }

  const summary = computeDailyAllowanceSummary(monthlyBudget, monthTotal, todayTotal, now);
  const clampedWidth = Math.min(100, Math.max(0, summary.monthPercent));
  const isTodayOver = summary.todayRemaining < 0;

  const handleSaveBudget = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const parsed = Math.round(Number(budgetInput));
    if (!Number.isFinite(parsed) || parsed < 10_000) {
      return;
    }
    setSaving(true);
    try {
      await onUpdateBudget(parsed);
      setEditing(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className={`budget-card budget-${summary.status}`} aria-label="Hạn mức chi tiêu">
      <div className="budget-top-row">
        <div className="daily-allowance-block">
          <span className="summary-label">Hôm nay còn</span>
          <strong className={`daily-remaining-value ${isTodayOver ? 'over' : ''}`}>
            {isTodayOver
              ? `Vượt ${formatCompactVnd(Math.abs(summary.todayRemaining))}`
              : formatCompactVnd(summary.todayRemaining)}
          </strong>
          <span className="summary-hint">
            Hạn mức ~{formatCompactVnd(summary.dailyLimit)}/ngày · Đã tiêu{' '}
            {formatVnd(summary.todayTotal)} ({todayCount} món)
          </span>
        </div>

        <div className="budget-toggles">
          {onToggleReminder && (
            <button
              type="button"
              className={`pill-toggle ${reminderEnabled ? 'active' : ''}`}
              aria-pressed={reminderEnabled}
              onClick={() => void onToggleReminder(!reminderEnabled)}
              title="Nhắc lúc 21:00 khi hôm nay chưa ghi món nào"
            >
              🔔 Nhắc 21h
            </button>
          )}

          {onToggleSound && (
            <button
              type="button"
              className={`pill-toggle ${soundEnabled ? 'active' : ''}`}
              aria-pressed={soundEnabled}
              onClick={() => onToggleSound(!soundEnabled)}
              title="Bật/tắt tiếng ting & rung khi lưu"
            >
              {soundEnabled ? '🔊 Ting' : '🔇 Tắt tiếng'}
            </button>
          )}

          <button
            type="button"
            className="pill-toggle"
            onClick={() => setEditing((prev) => !prev)}
          >
            {editing ? 'Đóng' : 'Đặt hạn mức'}
          </button>
        </div>
      </div>

      <div className="budget-progress-section">
        <div className="budget-progress-meta">
          <span>
            Tháng này: <strong>{formatVnd(summary.monthTotal)}</strong> /{' '}
            {formatVnd(summary.monthlyBudget)}
          </span>
          <span className={`budget-percent-badge status-${summary.status}`}>
            {summary.monthPercent}%
          </span>
        </div>

        <div
          className="budget-progress-track"
          role="progressbar"
          aria-valuenow={summary.monthPercent}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Tiến độ ngân sách tháng"
        >
          <div
            className={`budget-progress-fill status-${summary.status}`}
            style={{ width: `${clampedWidth}%` }}
          />
        </div>

        {summary.status === 'warning' && (
          <p className="budget-alert-text warning">
            Sắp chạm hạn mức tháng ({summary.monthPercent}%). Còn {formatVnd(summary.monthRemaining)}.
          </p>
        )}
        {summary.status === 'danger' && (
          <p className="budget-alert-text danger">
            Đã vượt hạn mức tháng {formatVnd(Math.abs(summary.monthRemaining))}!
          </p>
        )}
      </div>

      {editing && (
        <form onSubmit={(e) => void handleSaveBudget(e)} className="budget-edit-form" noValidate>
          <label className="field budget-edit-field">
            <span>Hạn mức tháng (VND)</span>
            <input
              type="number"
              min={10000}
              step={1000}
              value={budgetInput}
              onChange={(e) => setBudgetInput(e.target.value)}
              disabled={saving}
            />
          </label>
          <div className="budget-quick-presets">
            {[2_000_000, 3_000_000, 5_000_000].map((preset) => (
              <button
                key={preset}
                type="button"
                className="example-chip"
                onClick={() => setBudgetInput(String(preset))}
              >
                {formatCompactVnd(preset)}
              </button>
            ))}
          </div>
          <button type="submit" className="primary-btn compact" disabled={saving}>
            {saving ? 'Đang lưu...' : 'Lưu hạn mức'}
          </button>
        </form>
      )}
    </section>
  );
}
