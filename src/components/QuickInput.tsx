import { useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { getCategoryMeta } from '../lib/categories';
import {
  buildFrequentItems,
  filterAutocompleteSuggestions,
  type HistoryDishSuggestion,
} from '../lib/historySuggestions';
import {
  EXPENSE_CATEGORIES,
  determineStatus,
  formatCompactVnd,
  formatVietnameseDateTime,
  formatVnd,
  parseInput,
  parseMultiInput,
  type EntryStatus,
  type ExpenseCategory,
  type ParsedExpenseInput,
} from '../lib/parser';
import type { FoodEntry } from '../services/entries';

export interface QuickInputSubmitPayload extends ParsedExpenseInput {
  rawInput: string;
}

export interface QuickInputProps {
  onSave: (entry: QuickInputSubmitPayload) => Promise<void> | void;
  onSaveMany?: (entries: QuickInputSubmitPayload[]) => Promise<void> | void;
  historyEntries?: FoodEntry[];
  disabled?: boolean;
  autoFocus?: boolean;
}

const EXAMPLE_CHIPS = [
  'cơm gà 30k',
  'xăng 100k hôm qua',
  'shopee 150k',
  'cơm gà 30k, trà đá 5k',
] as const;

function toDateTimeLocalValue(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  const yyyy = date.getFullYear();
  const mm = pad(date.getMonth() + 1);
  const dd = pad(date.getDate());
  const hh = pad(date.getHours());
  const min = pad(date.getMinutes());
  return `${yyyy}-${mm}-${dd}T${hh}:${min}`;
}

function fromDateTimeLocalValue(value: string): Date | null {
  if (!value) return null;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export function QuickInput({
  onSave,
  onSaveMany,
  historyEntries = [],
  disabled = false,
  autoFocus = false,
}: QuickInputProps) {
  const [rawInput, setRawInput] = useState('');
  const [isEditing, setIsEditing] = useState(false);
  const [isEditingCalories, setIsEditingCalories] = useState(false);
  const [multiCaloriesOverrides, setMultiCaloriesOverrides] = useState<Record<number, number>>({});
  const [editingMultiCalIdx, setEditingMultiCalIdx] = useState<number | null>(null);
  const [draftOverride, setDraftOverride] = useState<ParsedExpenseInput | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [inputFocused, setInputFocused] = useState(false);
  const [activeSuggestionIdx, setActiveSuggestionIdx] = useState(-1);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const parsedItems = useMemo(() => {
    const list = parseMultiInput(rawInput);
    if (list.length === 0) {
      return [parseInput(rawInput)];
    }
    return list;
  }, [rawInput]);

  const effectiveMultiItems = useMemo(
    () =>
      parsedItems.map((item, idx) => ({
        ...item,
        calories: multiCaloriesOverrides[idx] ?? item.calories,
      })),
    [multiCaloriesOverrides, parsedItems],
  );

  const isMultiMode = effectiveMultiItems.length > 1 && draftOverride === null;
  const singleEntry: ParsedExpenseInput = draftOverride ?? effectiveMultiItems[0];

  const frequentItems = useMemo(() => buildFrequentItems(historyEntries, 4), [historyEntries]);
  const autocompleteItems = useMemo(() => {
    if (!inputFocused || isEditing || isMultiMode || rawInput.includes(',')) {
      return [];
    }
    return filterAutocompleteSuggestions(historyEntries, rawInput, 5);
  }, [historyEntries, inputFocused, isEditing, isMultiMode, rawInput]);

  const isReadyToSave = isMultiMode
    ? effectiveMultiItems.every((item) => item.name.trim().length > 0 && item.amount > 0) &&
      !saving &&
      !disabled
    : singleEntry.name.trim().length > 0 && singleEntry.amount > 0 && !saving && !disabled;

  const handleRawChange = (nextValue: string) => {
    setRawInput(nextValue);
    setDraftOverride(null);
    setIsEditing(false);
    setIsEditingCalories(false);
    setMultiCaloriesOverrides({});
    setEditingMultiCalIdx(null);
    setSaveError(null);
    setActiveSuggestionIdx(-1);
  };

  const handleStartEdit = () => {
    setDraftOverride({
      name: singleEntry.name,
      amount: singleEntry.amount,
      eatenAt: new Date(singleEntry.eatenAt.getTime()),
      status: singleEntry.status,
      category: singleEntry.category,
      calories: singleEntry.calories,
    });
    setIsEditingCalories(false);
    setIsEditing((prev) => !prev);
    setSaveError(null);
  };

  const updateDraft = (patch: Partial<ParsedExpenseInput>) => {
    setDraftOverride((prev) => {
      const base = prev ?? singleEntry;
      const nextEatenAt = patch.eatenAt ?? base.eatenAt;
      const nextStatus: EntryStatus = patch.status ?? determineStatus(nextEatenAt);
      return {
        ...base,
        ...patch,
        eatenAt: nextEatenAt,
        status: nextStatus,
      };
    });
  };

  const savePayloads = async (payloads: QuickInputSubmitPayload[]) => {
    setSaving(true);
    setSaveError(null);
    try {
      if (payloads.length > 1 && onSaveMany) {
        await onSaveMany(payloads);
      } else {
        for (const payload of payloads) {
          await onSave(payload);
        }
      }
      setRawInput('');
      setDraftOverride(null);
      setIsEditing(false);
      setIsEditingCalories(false);
      setMultiCaloriesOverrides({});
      setEditingMultiCalIdx(null);
      setActiveSuggestionIdx(-1);
      inputRef.current?.focus();
    } catch (error) {
      setSaveError(
        error instanceof Error ? error.message : 'Không thể lưu chi tiêu. Vui lòng thử lại.',
      );
    } finally {
      setSaving(false);
    }
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!isReadyToSave) return;

    if (isMultiMode) {
      const payloads: QuickInputSubmitPayload[] = effectiveMultiItems.map((item) => ({
        name: item.name.trim(),
        amount: Math.round(item.amount),
        eatenAt: item.eatenAt,
        status: item.status,
        category: item.category,
        calories: Math.max(0, Math.round(item.calories)),
        rawInput: rawInput.trim(),
      }));
      await savePayloads(payloads);
      return;
    }

    await savePayloads([
      {
        name: singleEntry.name.trim(),
        amount: Math.round(singleEntry.amount),
        eatenAt: singleEntry.eatenAt,
        status: singleEntry.status,
        category: singleEntry.category,
        calories: Math.max(0, Math.round(singleEntry.calories)),
        rawInput: rawInput.trim(),
      },
    ]);
  };

  const handleInstantSaveSuggestion = async (suggestion: HistoryDishSuggestion) => {
    if (saving || disabled) return;
    await savePayloads([
      {
        name: suggestion.name,
        amount: Math.round(suggestion.amount),
        eatenAt: new Date(),
        status: 'eaten',
        category: suggestion.category,
        calories: Math.max(0, Math.round(suggestion.calories)),
        rawInput: suggestion.quickText,
      },
    ]);
  };

  const handleInputKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (autocompleteItems.length === 0) return;

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActiveSuggestionIdx((prev) => (prev + 1) % autocompleteItems.length);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActiveSuggestionIdx((prev) =>
        prev <= 0 ? autocompleteItems.length - 1 : prev - 1,
      );
    } else if (event.key === 'Escape') {
      setActiveSuggestionIdx(-1);
      setInputFocused(false);
    } else if (event.key === 'Enter' && activeSuggestionIdx >= 0) {
      event.preventDefault();
      const chosen = autocompleteItems[activeSuggestionIdx];
      if (chosen) {
        void handleInstantSaveSuggestion(chosen);
      }
    }
  };

  const statusLabel = singleEntry.status === 'planned' ? 'Sắp ăn' : 'Đã ăn';
  const categoryMeta = getCategoryMeta(singleEntry.category);
  const hasContent = rawInput.trim().length > 0 || draftOverride !== null;

  return (
    <section className="quick-input-section" aria-label="Nhập nhanh chi tiêu">
      <form onSubmit={(e) => void handleSubmit(e)} className="quick-input-form">
        <div className="quick-input-box">
          <input
            ref={inputRef}
            type="text"
            className="quick-input-field"
            aria-label="Nhập nhanh chi tiêu đồ ăn"
            placeholder="Nhập nhanh (Enter lưu ngay): cơm gà 30k, trà đá 5k..."
            value={rawInput}
            onChange={(e) => handleRawChange(e.target.value)}
            onFocus={() => setInputFocused(true)}
            onBlur={() => {
              // Đợi 1 nhịp nhỏ để sự kiện click dropdown kịp chạy trước khi ẩn
              window.setTimeout(() => setInputFocused(false), 120);
            }}
            onKeyDown={handleInputKeyDown}
            disabled={disabled || saving}
            autoFocus={autoFocus}
            aria-autocomplete="list"
            aria-expanded={autocompleteItems.length > 0}
          />
          {rawInput && (
            <button
              type="button"
              className="clear-input-btn"
              aria-label="Xoá nội dung"
              onClick={() => handleRawChange('')}
              disabled={saving}
            >
              ×
            </button>
          )}

          {autocompleteItems.length > 0 && (
            <ul
              className="autocomplete-dropdown"
              role="listbox"
              aria-label="Gợi ý từ lịch sử"
            >
              {autocompleteItems.map((item, idx) => {
                const meta = getCategoryMeta(item.category);
                return (
                  <li key={item.key} role="option" aria-selected={activeSuggestionIdx === idx}>
                    <button
                      type="button"
                      className={`autocomplete-item ${activeSuggestionIdx === idx ? 'active' : ''}`}
                      onMouseDown={(e) => {
                        e.preventDefault();
                        void handleInstantSaveSuggestion(item);
                      }}
                    >
                      <span className="autocomplete-name">
                        <span aria-hidden="true">{meta.icon}</span> {item.name}
                      </span>
                      <span className="autocomplete-price">{formatCompactVnd(item.amount)}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {frequentItems.length > 0 ? (
          <div className="example-chips" aria-label="Món quen thuộc">
            <span className="example-label">Món quen:</span>
            {frequentItems.map((item) => (
              <button
                key={item.key}
                type="button"
                className="frequent-chip"
                onClick={() => void handleInstantSaveSuggestion(item)}
                disabled={disabled || saving}
                title={`Bấm để lưu ngay ${item.displayLabel}`}
              >
                <span aria-hidden="true">⚡</span> {item.displayLabel}
              </button>
            ))}
          </div>
        ) : (
          !hasContent && (
            <div className="example-chips" aria-label="Gợi ý nhập nhanh">
              <span className="example-label">Thử nhanh:</span>
              {EXAMPLE_CHIPS.map((sample) => (
                <button
                  key={sample}
                  type="button"
                  className="example-chip"
                  onClick={() => handleRawChange(sample)}
                  disabled={disabled || saving}
                >
                  {sample}
                </button>
              ))}
            </div>
          )
        )}

        {hasContent && (
          <div className="preview-card" role="region" aria-label="Xem trước chi tiêu">
            {isMultiMode ? (
              <div className="multi-preview-block">
                <div className="multi-preview-header">
                  <strong>
                    Tách được {effectiveMultiItems.length} khoản (bấm Enter hoặc Lưu để ghi hết)
                  </strong>
                </div>
                <ul className="multi-preview-list">
                  {effectiveMultiItems.map((item, index) => {
                    const meta = getCategoryMeta(item.category);
                    const editingThisCal = editingMultiCalIdx === index;
                    return (
                      <li key={`${item.name}-${index}`} className="multi-preview-item">
                        <span>
                          <strong>{item.name}</strong> ·{' '}
                          <span className="preview-amount">{formatVnd(item.amount)}</span>
                        </span>
                        <span className="multi-preview-badges">
                          {editingThisCal ? (
                            <input
                              type="number"
                              className="inline-calories-input"
                              aria-label={`Sửa calo cho ${item.name}`}
                              min={0}
                              max={50000}
                              step={10}
                              value={item.calories}
                              onChange={(e) => {
                                const parsed = Number(e.target.value);
                                setMultiCaloriesOverrides((prev) => ({
                                  ...prev,
                                  [index]:
                                    Number.isFinite(parsed) && parsed >= 0
                                      ? Math.round(parsed)
                                      : 0,
                                }));
                              }}
                              onBlur={() => setEditingMultiCalIdx(null)}
                              onKeyDown={(e) => {
                                if (e.key === 'Escape' || e.key === 'Enter') {
                                  e.preventDefault();
                                  e.stopPropagation();
                                  setEditingMultiCalIdx(null);
                                }
                              }}
                              disabled={saving}
                              autoFocus
                            />
                          ) : (
                            <button
                              type="button"
                              className="inline-calories-trigger compact"
                              aria-label={`Sửa calo ${item.name} (~${item.calories} kcal)`}
                              onClick={() => setEditingMultiCalIdx(index)}
                              disabled={saving}
                            >
                              {`~${item.calories} kcal`}
                            </button>
                          )}
                          <span className="category-badge compact" style={{ borderColor: meta.color }}>
                            {meta.icon} {meta.label}
                          </span>
                          <span className={`status-badge status-${item.status}`}>
                            {item.status === 'planned' ? 'Sắp ăn' : 'Đã ăn'}
                          </span>
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ) : (
              <>
                <div className="preview-summary-line">
                  <span className="preview-name">
                    {singleEntry.name || <em className="muted-placeholder">Chưa có tên món</em>}
                  </span>
                  <span aria-hidden="true" className="preview-sep">
                    —
                  </span>
                  <span className="preview-amount">
                    {singleEntry.amount > 0 ? (
                      formatVnd(singleEntry.amount)
                    ) : (
                      <em className="muted-placeholder">Chưa rõ số tiền</em>
                    )}
                  </span>
                  <span aria-hidden="true" className="preview-sep">
                    —
                  </span>
                  <span className="preview-time">{formatVietnameseDateTime(singleEntry.eatenAt)}</span>
                  <span aria-hidden="true" className="preview-sep">
                    —
                  </span>
                  <span className={`status-badge status-${singleEntry.status}`}>{statusLabel}</span>
                  <span className="category-badge" style={{ borderColor: categoryMeta.color }}>
                    <span aria-hidden="true">{categoryMeta.icon}</span>
                    {categoryMeta.label}
                  </span>
                </div>

                <div className="preview-calories-row">
                  <span className="preview-calories-label">🔥 calo</span>
                  {isEditingCalories ? (
                    <span className="inline-calories-editor">
                      <input
                        type="number"
                        className="inline-calories-input"
                        aria-label="Chỉnh sửa lượng calo (kcal)"
                        min={0}
                        max={50000}
                        step={10}
                        value={singleEntry.calories}
                        onChange={(e) => {
                          const parsed = Number(e.target.value);
                          updateDraft({
                            calories:
                              Number.isFinite(parsed) && parsed >= 0 ? Math.round(parsed) : 0,
                          });
                        }}
                        onBlur={() => setIsEditingCalories(false)}
                        onKeyDown={(e) => {
                          if (e.key === 'Escape' || e.key === 'Enter') {
                            e.preventDefault();
                            e.stopPropagation();
                            setIsEditingCalories(false);
                          }
                        }}
                        disabled={saving}
                        autoFocus
                      />
                      <span className="summary-hint">kcal</span>
                    </span>
                  ) : (
                    <button
                      type="button"
                      className="inline-calories-trigger"
                      aria-label={`Sửa calo (~${singleEntry.calories} kcal)`}
                      title="Bấm để sửa lượng calo"
                      onClick={() => setIsEditingCalories(true)}
                      disabled={saving}
                    >
                      {`~${singleEntry.calories} kcal`}
                    </button>
                  )}
                </div>
              </>
            )}

            {isEditing && !isMultiMode && (
              <div className="preview-edit-grid">
                <label className="field">
                  <span>Tên món</span>
                  <input
                    type="text"
                    value={singleEntry.name}
                    onChange={(e) => updateDraft({ name: e.target.value })}
                    placeholder="Tên món ăn..."
                    disabled={saving}
                  />
                </label>

                <label className="field">
                  <span>Số tiền (VND)</span>
                  <input
                    type="number"
                    min={0}
                    step={1000}
                    value={singleEntry.amount || ''}
                    onChange={(e) =>
                      updateDraft({ amount: Math.max(0, Number(e.target.value) || 0) })
                    }
                    placeholder="30000"
                    disabled={saving}
                  />
                </label>

                <label className="field">
                  <span>Thời gian</span>
                  <input
                    type="datetime-local"
                    value={toDateTimeLocalValue(singleEntry.eatenAt)}
                    onChange={(e) => {
                      const nextDate = fromDateTimeLocalValue(e.target.value);
                      if (nextDate) {
                        updateDraft({ eatenAt: nextDate });
                      }
                    }}
                    disabled={saving}
                  />
                </label>

                <label className="field">
                  <span>Trạng thái</span>
                  <select
                    value={singleEntry.status}
                    onChange={(e) => updateDraft({ status: e.target.value as EntryStatus })}
                    disabled={saving}
                  >
                    <option value="eaten">Đã ăn</option>
                    <option value="planned">Sắp ăn</option>
                  </select>
                </label>

                <label className="field">
                  <span>Danh mục</span>
                  <select
                    value={singleEntry.category}
                    onChange={(e) => updateDraft({ category: e.target.value as ExpenseCategory })}
                    disabled={saving}
                  >
                    {EXPENSE_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="field">
                  <span>Calo (kcal)</span>
                  <input
                    type="number"
                    min={0}
                    max={50000}
                    step={10}
                    value={singleEntry.calories}
                    onChange={(e) =>
                      updateDraft({ calories: Math.max(0, Math.round(Number(e.target.value) || 0)) })
                    }
                    disabled={saving}
                  />
                </label>
              </div>
            )}

            {saveError && (
              <div className="alert alert-error compact-alert" role="alert">
                {saveError}
              </div>
            )}

            <div className="preview-actions">
              {!isMultiMode && (
                <button
                  type="button"
                  className="secondary-btn"
                  onClick={handleStartEdit}
                  disabled={saving || disabled}
                >
                  {isEditing ? 'Đóng sửa' : 'Sửa'}
                </button>
              )}
              <button type="submit" className="primary-btn" disabled={!isReadyToSave}>
                {saving
                  ? 'Đang lưu...'
                  : isMultiMode
                    ? `Lưu ${effectiveMultiItems.length} món`
                    : 'Lưu'}
              </button>
            </div>
          </div>
        )}
      </form>
    </section>
  );
}
