import { useState } from 'react';
import { useInRouterContext, useNavigate } from 'react-router-dom';
import { BudgetAllowanceCard } from '../components/BudgetAllowanceCard';
import { ExpenseCharts } from '../components/ExpenseCharts';
import { SpendingHeatmapCalendar } from '../components/SpendingHeatmapCalendar';
import { SummaryCards } from '../components/SummaryCards';
import { useAppData } from '../contexts/AppDataContext';
import { toHistoryDateKey } from '../lib/historyFilterSort';
import { formatVnd } from '../lib/parser';
import { formatHeatmapDateKey } from '../lib/spendingHeatmap';
import type { FoodEntry } from '../services/entries';

function StatsHeatmapWithRouter({
  entries,
  loading,
}: {
  entries: FoodEntry[];
  loading: boolean;
}) {
  const navigate = useNavigate();
  return (
    <SpendingHeatmapCalendar
      entries={entries}
      loading={loading}
      onOpenDayDetail={(dateKey) => navigate(`/history?date=${dateKey}`)}
    />
  );
}

function StatsHeatmapFallback({
  entries,
  loading,
}: {
  entries: FoodEntry[];
  loading: boolean;
}) {
  const [selectedDateKey, setSelectedDateKey] = useState<string | null>(null);
  const selectedEntries = selectedDateKey
    ? entries.filter((item) => toHistoryDateKey(item.eatenAt) === selectedDateKey)
    : [];

  return (
    <>
      <SpendingHeatmapCalendar
        entries={entries}
        loading={loading}
        activeDateKey={selectedDateKey}
        onOpenDayDetail={setSelectedDateKey}
      />
      {selectedDateKey && (
        <section className="entry-group-card" aria-label={`Chi tiết ${selectedDateKey}`}>
          <h3>{`Chi tiết ${formatHeatmapDateKey(selectedDateKey)}`}</h3>
          {selectedEntries.length === 0 ? (
            <p className="summary-hint">Chưa có khoản chi tiêu nào trong ngày này.</p>
          ) : (
            <ul className="entry-items-list">
              {selectedEntries.map((item) => (
                <li key={item.id} className="entry-row">
                  <span className="entry-name">{item.name}</span>
                  <strong className="entry-amount">{formatVnd(item.amount)}</strong>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </>
  );
}

export function StatsPage() {
  const {
    last7DaysEntries,
    monthEntries,
    plannedEntries,
    allUniqueEntries,
    last7DaysTotal,
    monthTotal,
    plannedTotal,
    todayTotal,
    todayCount,
    preferences,
    loading,
    updateMonthlyBudget,
  } = useAppData();

  const inRouter = useInRouterContext();
  const heatmapEntries = allUniqueEntries ?? monthEntries;

  return (
    <div className="tab-page">
      <header className="tab-page-header">
        <h1 className="tab-page-title">Thống kê chi tiêu</h1>
        <p className="subtitle">Tổng quan chi tiêu, hạn mức tháng và biểu đồ phân bổ</p>
      </header>

      <SummaryCards
        last7DaysTotal={last7DaysTotal}
        monthTotal={monthTotal}
        plannedTotal={plannedTotal}
        plannedCount={plannedEntries.length}
        monthEntries={monthEntries}
        loading={loading}
      />

      <BudgetAllowanceCard
        monthlyBudget={preferences.monthlyBudget}
        monthTotal={monthTotal}
        todayTotal={todayTotal}
        todayCount={todayCount}
        onUpdateBudget={updateMonthlyBudget}
        loading={loading}
      />

      {inRouter ? (
        <StatsHeatmapWithRouter entries={heatmapEntries} loading={loading} />
      ) : (
        <StatsHeatmapFallback entries={heatmapEntries} loading={loading} />
      )}

      <ExpenseCharts
        last7DaysEntries={last7DaysEntries}
        monthEntries={monthEntries}
        loading={loading}
      />
    </div>
  );
}
