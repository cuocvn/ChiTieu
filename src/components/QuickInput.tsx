import { useMemo, useState, type FormEvent } from 'react';
import {
  determineStatus,
  formatVietnameseDateTime,
  formatVnd,
  parseInput,
  type EntryStatus,
  type ParsedExpenseInput,
} from '../lib/parser';

export interface QuickInputSubmitPayload extends ParsedExpenseInput {
  rawInput: string;
}

export interface QuickInputProps {
  onSave: (entry: QuickInputSubmitPayload) => Promise<void> | void;
  disabled?: boolean;
  autoFocus?: boolean;
}

const EXAMPLE_CHIPS = [
  'cơm gà 30k',
  'phở 45k 12h30 25/12',
  'trà sữa 35k mai 15h',
  'bún bò 50k hôm qua',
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

export function QuickInput({ onSave, disabled = false, autoFocus = false }: QuickInputProps) {
  const [rawInput, setRawInput] = useState('');
  const [isEditing, setIsEditing] = useState(false);
  const [draftOverride, setDraftOverride] = useState<ParsedExpenseInput | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const parsed = useMemo(() => parseInput(rawInput), [rawInput]);
  const currentEntry: ParsedExpenseInput = draftOverride ?? parsed;

  const isReadyToSave =
    currentEntry.name.trim().length > 0 && currentEntry.amount > 0 && !saving && !disabled;

  const handleRawChange = (nextValue: string) => {
    setRawInput(nextValue);
    setDraftOverride(null);
    setIsEditing(false);
    setSaveError(null);
  };

  const handleStartEdit = () => {
    setDraftOverride({
      name: currentEntry.name,
      amount: currentEntry.amount,
      eatenAt: new Date(currentEntry.eatenAt.getTime()),
      status: currentEntry.status,
    });
    setIsEditing((prev) => !prev);
    setSaveError(null);
  };

  const updateDraft = (patch: Partial<ParsedExpenseInput>) => {
    setDraftOverride((prev) => {
      const base = prev ?? currentEntry;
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

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!isReadyToSave) return;

    setSaving(true);
    setSaveError(null);
    try {
      await onSave({
        name: currentEntry.name.trim(),
        amount: Math.round(currentEntry.amount),
        eatenAt: currentEntry.eatenAt,
        status: currentEntry.status,
        rawInput: rawInput.trim(),
      });
      setRawInput('');
      setDraftOverride(null);
      setIsEditing(false);
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : 'Không thể lưu chi tiêu. Vui lòng thử lại.');
    } finally {
      setSaving(false);
    }
  };

  const statusLabel = currentEntry.status === 'planned' ? 'Sắp ăn' : 'Đã ăn';
  const hasContent = rawInput.trim().length > 0 || draftOverride !== null;

  return (
    <section className="quick-input-section" aria-label="Nhập nhanh chi tiêu">
      <form onSubmit={(e) => void handleSubmit(e)} className="quick-input-form">
        <div className="quick-input-box">
          <input
            type="text"
            className="quick-input-field"
            aria-label="Nhập nhanh chi tiêu đồ ăn"
            placeholder="Nhập nhanh: VD cơm gà 30k, trà sữa 35k mai 15h..."
            value={rawInput}
            onChange={(e) => handleRawChange(e.target.value)}
            disabled={disabled || saving}
            autoFocus={autoFocus}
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
        </div>

        {!hasContent && (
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
        )}

        {hasContent && (
          <div className="preview-card" role="region" aria-label="Xem trước chi tiêu">
            <div className="preview-summary-line">
              <span className="preview-name">
                {currentEntry.name || <em className="muted-placeholder">Chưa có tên món</em>}
              </span>
              <span aria-hidden="true" className="preview-sep">
                —
              </span>
              <span className="preview-amount">
                {currentEntry.amount > 0 ? (
                  formatVnd(currentEntry.amount)
                ) : (
                  <em className="muted-placeholder">Chưa rõ số tiền</em>
                )}
              </span>
              <span aria-hidden="true" className="preview-sep">
                —
              </span>
              <span className="preview-time">{formatVietnameseDateTime(currentEntry.eatenAt)}</span>
              <span aria-hidden="true" className="preview-sep">
                —
              </span>
              <span className={`status-badge status-${currentEntry.status}`}>{statusLabel}</span>
            </div>

            {isEditing && (
              <div className="preview-edit-grid">
                <label className="field">
                  <span>Tên món</span>
                  <input
                    type="text"
                    value={currentEntry.name}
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
                    value={currentEntry.amount || ''}
                    onChange={(e) => updateDraft({ amount: Math.max(0, Number(e.target.value) || 0) })}
                    placeholder="30000"
                    disabled={saving}
                  />
                </label>

                <label className="field">
                  <span>Thời gian</span>
                  <input
                    type="datetime-local"
                    value={toDateTimeLocalValue(currentEntry.eatenAt)}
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
                    value={currentEntry.status}
                    onChange={(e) => updateDraft({ status: e.target.value as EntryStatus })}
                    disabled={saving}
                  >
                    <option value="eaten">Đã ăn</option>
                    <option value="planned">Sắp ăn</option>
                  </select>
                </label>
              </div>
            )}

            {saveError && (
              <div className="alert alert-error compact-alert" role="alert">
                {saveError}
              </div>
            )}

            <div className="preview-actions">
              <button
                type="button"
                className="secondary-btn"
                onClick={handleStartEdit}
                disabled={saving || disabled}
              >
                {isEditing ? 'Đóng sửa' : 'Sửa'}
              </button>
              <button type="submit" className="primary-btn" disabled={!isReadyToSave}>
                {saving ? 'Đang lưu...' : 'Lưu'}
              </button>
            </div>
          </div>
        )}
      </form>
    </section>
  );
}
