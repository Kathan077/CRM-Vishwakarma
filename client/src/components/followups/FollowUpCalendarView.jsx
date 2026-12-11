import { useMemo } from 'react';
import {
  CalendarCheck2,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Plus,
  UserCheck,
  Users
} from 'lucide-react';
import Button from '../common/Button.jsx';
import EmptyState from '../common/EmptyState.jsx';
import GlassSelect from '../common/GlassSelect.jsx';
import Loader from '../common/Loader.jsx';
import FollowUpCard from './FollowUpCard.jsx';
import './FollowUpCalendarView.css';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function formatMonthTitle(monthStr) {
  if (!monthStr) return '';
  const [y, m] = monthStr.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString('en-IN', {
    month: 'long',
    year: 'numeric'
  });
}

function formatReadableDate(dateKey) {
  if (!dateKey) return '';
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  });
}

function shiftMonth(monthStr, delta) {
  const [y, m] = monthStr.split('-').map(Number);
  const dt = new Date(y, m - 1 + delta, 1);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
}

function buildMonthGrid(monthStr) {
  const [y, m] = monthStr.split('-').map(Number);
  const firstWeekday = new Date(y, m - 1, 1).getDay();
  const daysInMonth = new Date(y, m, 0).getDate();
  const cells = [];

  for (let i = 0; i < firstWeekday; i += 1) {
    cells.push(null);
  }
  for (let day = 1; day <= daysInMonth; day += 1) {
    const key = `${y}-${String(m).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    cells.push({ day, key });
  }
  while (cells.length % 7 !== 0) {
    cells.push(null);
  }
  return cells;
}

function toIstDateKey(dateInput) {
  return new Date(dateInput).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
}

export default function FollowUpCalendarView({
  month,
  onMonthChange,
  selectedDate,
  onSelectDate,
  calendarData,
  loading,
  employees = [],
  assignedFilter = '',
  onChangeAssignedFilter,
  isSalesEmployee = false,
  canAdd = false,
  canEdit = false,
  canDelete = false,
  editingId = '',
  onScheduleOnDate,
  onComplete,
  onEdit,
  onDelete,
  onNavigateLead,
  onNavigateCustomer
}) {
  const todayKey = calendarData?.todayKey || toIstDateKey(new Date());
  const byDate = calendarData?.byDate || {};
  const todayEmployeeCounts = calendarData?.todayEmployeeCounts || [];

  const monthCells = useMemo(() => buildMonthGrid(month), [month]);

  const selectedDayItems = useMemo(() => {
    const allItems = calendarData?.items || [];
    return allItems.filter((item) => toIstDateKey(item.scheduledAt) === selectedDate);
  }, [calendarData?.items, selectedDate]);

  const selectedDaySummary = byDate[selectedDate] || null;

  const todayTotals = useMemo(
    () =>
      todayEmployeeCounts.reduce(
        (acc, emp) => {
          acc.total += emp.total;
          acc.pending += emp.pending;
          acc.completed += emp.completed;
          acc.overdue += emp.overdue;
          return acc;
        },
        { total: 0, pending: 0, completed: 0, overdue: 0 }
      ),
    [todayEmployeeCounts]
  );

  const employeeSelectOptions = useMemo(
    () => [
      { value: '', label: 'All Executives' },
      ...employees.map((e) => ({ value: e._id, label: e.name }))
    ],
    [employees]
  );

  const jumpToToday = () => {
    onMonthChange(todayKey.slice(0, 7));
    onSelectDate(todayKey);
  };

  return (
    <div className="fcal-root">
      {/* Today Employee Workload Strip */}
      <section className="fcal-today-strip" aria-label="Today's follow-up workload by employee">
        <div className="fcal-today-strip-head">
          <div className="fcal-today-title">
            <CalendarCheck2 size={16} />
            <div>
              <h3>Today&apos;s Follow-up Load ({formatReadableDate(todayKey)})</h3>
              <p>
                {todayTotals.total} total today · {todayTotals.pending} pending
                {todayTotals.overdue > 0 ? ` · ${todayTotals.overdue} overdue` : ''}
                {todayTotals.completed > 0 ? ` · ${todayTotals.completed} done` : ''}
              </p>
            </div>
          </div>

          {!isSalesEmployee && assignedFilter && (
            <button
              type="button"
              className="fcal-clear-emp-btn"
              onClick={() => onChangeAssignedFilter?.('')}
            >
              Show All Employees
            </button>
          )}
        </div>

        {todayEmployeeCounts.length > 0 && (
          <div className="fcal-emp-chips">
            {!isSalesEmployee && (
              <button
                type="button"
                className={`fcal-emp-card ${!assignedFilter ? 'is-selected' : ''}`}
                onClick={() => onChangeAssignedFilter?.('')}
              >
                <div className="fcal-emp-card-top">
                  <span className="fcal-emp-name">
                    <Users size={13} />
                    All Team
                  </span>
                  <strong className="fcal-emp-count">{todayTotals.total}</strong>
                </div>
                <span className="fcal-emp-sub">
                  {todayTotals.pending} pending · {todayTotals.completed} done
                </span>
              </button>
            )}

            {todayEmployeeCounts.map((emp) => {
              const isSelected = String(assignedFilter) === String(emp.userId);
              return (
                <button
                  key={emp.userId}
                  type="button"
                  disabled={isSalesEmployee}
                  className={`fcal-emp-card ${isSelected ? 'is-selected' : ''} ${
                    emp.overdue > 0 ? 'has-overdue' : ''
                  }`}
                  onClick={() =>
                    !isSalesEmployee &&
                    onChangeAssignedFilter?.(isSelected ? '' : emp.userId)
                  }
                >
                  <div className="fcal-emp-card-top">
                    <span className="fcal-emp-name">{emp.name}</span>
                    <strong className="fcal-emp-count">{emp.total}</strong>
                  </div>
                  <span className="fcal-emp-sub">
                    {emp.total === 0
                      ? 'No follow-ups today'
                      : `${emp.pending} pending · ${emp.completed} done${
                          emp.overdue > 0 ? ` · ${emp.overdue} late` : ''
                        }`}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Main Split: Calendar Month Grid + Selected Date Agenda */}
      <div className="fcal-main-grid">
        <section className="fcal-calendar-card" aria-label="Monthly follow-up calendar">
          <div className="fcal-calendar-bar">
            <div className="fcal-month-nav">
              <button
                type="button"
                className="fcal-nav-btn"
                onClick={() => onMonthChange(shiftMonth(month, -1))}
                aria-label="Previous month"
              >
                <ChevronLeft size={17} />
              </button>
              <h3>{formatMonthTitle(month)}</h3>
              <button
                type="button"
                className="fcal-nav-btn"
                onClick={() => onMonthChange(shiftMonth(month, 1))}
                aria-label="Next month"
              >
                <ChevronRight size={17} />
              </button>
              <button type="button" className="fcal-today-btn" onClick={jumpToToday}>
                Today
              </button>
            </div>

            {!isSalesEmployee && (
              <div className="fcal-toolbar-filter">
                <GlassSelect
                  icon={UserCheck}
                  value={assignedFilter}
                  onChange={(val) => onChangeAssignedFilter?.(val)}
                  options={employeeSelectOptions}
                  align="right"
                  ariaLabel="Filter calendar by executive"
                />
              </div>
            )}
          </div>

          {loading ? (
            <div className="fcal-loader-wrap">
              <Loader label="Loading monthly calendar..." />
            </div>
          ) : (
            <div className="fcal-grid-wrap">
              <div className="fcal-weekdays">
                {WEEKDAYS.map((wd) => (
                  <div key={wd} className="fcal-weekday">
                    {wd}
                  </div>
                ))}
              </div>

              <div className="fcal-days-grid">
                {monthCells.map((cell, idx) => {
                  if (!cell) {
                    return <div key={`empty-${idx}`} className="fcal-day-cell is-empty" />;
                  }

                  const summary = byDate[cell.key];
                  const isToday = cell.key === todayKey;
                  const isSelected = cell.key === selectedDate;
                  const empList = summary?.employees || [];

                  return (
                    <button
                      key={cell.key}
                      type="button"
                      className={`fcal-day-cell ${isToday ? 'is-today' : ''} ${
                        isSelected ? 'is-selected' : ''
                      } ${summary?.overdue > 0 ? 'has-overdue' : ''}`}
                      onClick={() => onSelectDate(cell.key)}
                    >
                      <div className="fcal-day-head">
                        <span className="fcal-day-num">{cell.day}</span>
                        {summary && (
                          <span
                            className={`fcal-day-total ${
                              summary.overdue > 0
                                ? 'is-overdue'
                                : summary.pending > 0
                                ? 'is-pending'
                                : 'is-done'
                            }`}
                          >
                            {summary.total}
                          </span>
                        )}
                      </div>

                      {summary ? (
                        <div className="fcal-day-body">
                          <div className="fcal-day-status-line">
                            {summary.pending > 0 && (
                              <span className="fcal-mini-stat is-pending">
                                {summary.pending} due
                              </span>
                            )}
                            {summary.completed > 0 && (
                              <span className="fcal-mini-stat is-done">
                                {summary.completed} done
                              </span>
                            )}
                          </div>

                          <div className="fcal-day-emp-list">
                            {empList.slice(0, 2).map((e) => (
                              <span key={e.userId} className="fcal-day-emp-tag">
                                {e.name.split(' ')[0]}: {e.total}
                              </span>
                            ))}
                            {empList.length > 2 && (
                              <span className="fcal-day-emp-more">
                                +{empList.length - 2} more
                              </span>
                            )}
                          </div>
                        </div>
                      ) : (
                        <span className="fcal-day-idle">—</span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </section>

        {/* Selected Date Agenda Drawer */}
        <aside className="fcal-agenda-card" aria-label="Selected date follow-up agenda">
          <div className="fcal-agenda-head">
            <div>
              <span className="fcal-agenda-kicker">
                {selectedDate === todayKey ? 'Today’s Schedule' : 'Selected Date'}
              </span>
              <h3>{formatReadableDate(selectedDate)}</h3>
              <p>
                {selectedDayItems.length}{' '}
                {selectedDayItems.length === 1 ? 'follow-up' : 'follow-ups'} scheduled
              </p>
            </div>

            {canAdd && (
              <Button
                size="sm"
                icon={Plus}
                onClick={() => onScheduleOnDate?.(selectedDate)}
              >
                Schedule
              </Button>
            )}
          </div>

          {selectedDaySummary?.employees?.length > 0 && (
            <div className="fcal-agenda-emp-bar">
              {selectedDaySummary.employees.map((emp) => (
                <span key={emp.userId} className="fcal-agenda-emp-pill">
                  <strong>{emp.name}</strong>
                  <span>
                    {emp.total} ({emp.pending} due)
                  </span>
                </span>
              ))}
            </div>
          )}

          <div className="fcal-agenda-list">
            {loading ? (
              <Loader label="Loading date agenda..." />
            ) : selectedDayItems.length === 0 ? (
              <EmptyState
                icon={CalendarDays}
                title="No follow-ups on this date"
                description="Pick another date on the calendar or schedule a reminder directly for this day."
                action={
                  canAdd && (
                    <Button
                      size="sm"
                      icon={Plus}
                      onClick={() => onScheduleOnDate?.(selectedDate)}
                    >
                      Add Reminder
                    </Button>
                  )
                }
              />
            ) : (
              selectedDayItems.map((item) => (
                <FollowUpCard
                  key={item._id}
                  item={item}
                  isEditing={editingId === item._id}
                  canEdit={canEdit}
                  canDelete={canDelete}
                  onNavigateLead={onNavigateLead}
                  onNavigateCustomer={onNavigateCustomer}
                  onComplete={onComplete}
                  onEdit={onEdit}
                  onDelete={onDelete}
                />
              ))
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}

