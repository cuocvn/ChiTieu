import { useEffect, useState, type FormEvent } from 'react';
import {
  DEFAULT_CATEGORY,
  EXPENSE_CATEGORIES,
  determineStatus,
  type EntryStatus,
  type ExpenseCategory,
} from '../lib/parser';
import type { FoodEntry, UpdateEntryInput } from '../services/entries';

export interface EntryModalProps {
  entry: FoodEntry | null;
  onClose: () => void;
  onSave: (entryId: string, patch: UpdateEntryInput) => Promise<void>;
  onDelete: (entryId: string) => Promise<void>;
}

function toDateTimeLocalValue(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function EntryModal({ entry, onClose, onSave, onDelete }: EntryModalProps) {
  const [name, setName] = useState('');
  const [amountInput, setAmountInput] = useState('');
  const [eatenAtInput, setEatenAtInput] = useState('');
  const [status, setStatus] = useState<EntryStatus>('eaten');
  const [category, setCategory] = useState<ExpenseCategory>(DEFAULT_CATEGORY);
  const [caloriesInput, setCaloriesInput] = useState('0');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!entry) return;
    setName(entry.name);
    setAmountInput(String(entry.amount));
    setEatenAtInput(toDateTimeLocalValue(entry.eatenAt));
    setStatus(entry.status);
    setCategory(entry.category ?? DEFAULT_CATEGORY);
    setCaloriesInput(String(entry.calories ?? 0));
    setNote(entry.note ?? '');
    setConfirmDelete(false);
    setError(null);
  }, [entry]);

  useEffect(() => {
    if (!entry) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !submitting) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [entry, onClose, submitting]);

  if (!entry) {
    return null;
  }

  const handleDateTimeChange = (nextValue: string) => {
    setEatenAtInput(nextValue);
    const parsed = new Date(nextValue);
    if (!Number.isNaN(parsed.getTime())) {
      setStatus(determineStatus(parsed));
    }
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmedName = name.trim();
    const parsedAmount = Math.round(Number(amountInput));
    const parsedCalories = Math.max(0, Math.round(Number(caloriesInput) || 0));
    const parsedDate = new Date(eatenAtInput);

    if (!trimmedName) {
      setError('Tên món không được để trống.');
      return;
    }
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setError('Số tiền phải lớn hơn 0.');
      return;
    }
    if (Number.isNaN(parsedDate.getTime())) {
      setError('Thời gian không hợp lệ.');
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      await onSave(entry.id, {
        name: trimmedName,
        amount: parsedAmount,
        eatenAt: parsedDate,
        status,
        category,
        calories: parsedCalories,
        note,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể cập nhật khoản chi tiêu.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    setSubmitting(true);
    setError(null);
    try {
      await onDelete(entry.id);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể xoá khoản chi tiêu.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="modal-backdrop"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget && !submitting) {
          onClose();
        }
      }}
    >
      <div className="modal-card" role="dialog" aria-modal="true" aria-labelledby="entry-modal-title">
        <header className="modal-header">
          <h2 id="entry-modal-title">Chỉnh sửa món ăn</h2>
          <button
            type="button"
            className="ghost-btn modal-close-btn"
            aria-label="Đóng hộp thoại"
            onClick={onClose}
            disabled={submitting}
          >
            ×
          </button>
        </header>

        {error && (
          <div className="alert alert-error" role="alert">
            {error}
          </div>
        )}

        <form onSubmit={(e) => void handleSubmit(e)} className="auth-form" noValidate>
          <label className="field">
            <span>Tên món</span>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              disabled={submitting}
              required
            />
          </label>

          <label className="field">
            <span>Số tiền (VND)</span>
            <input
              type="number"
              min={1}
              step={1000}
              value={amountInput}
              onChange={(e) => setAmountInput(e.target.value)}
              disabled={submitting}
              required
            />
          </label>

          <label className="field">
            <span>Thời gian</span>
            <input
              type="datetime-local"
              value={eatenAtInput}
              onChange={(e) => handleDateTimeChange(e.target.value)}
              disabled={submitting}
              required
            />
          </label>

          <label className="field">
            <span>Trạng thái</span>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as EntryStatus)}
              disabled={submitting}
            >
              <option value="eaten">Đã ăn</option>
              <option value="planned">Sắp ăn</option>
            </select>
          </label>

          <label className="field">
            <span>Danh mục</span>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as ExpenseCategory)}
              disabled={submitting}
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
              value={caloriesInput}
              onChange={(e) => setCaloriesInput(e.target.value)}
              disabled={submitting}
            />
          </label>

          <label className="field">
            <span>Ghi chú (tuỳ chọn)</span>
            <input
              type="text"
              placeholder="VD: ít đường, ăn cùng bạn..."
              value={note}
              onChange={(e) => setNote(e.target.value)}
              disabled={submitting}
            />
          </label>

          <footer className="modal-footer">
            {confirmDelete ? (
              <div className="modal-delete-confirm">
                <button
                  type="button"
                  className="danger-btn"
                  onClick={() => void handleDelete()}
                  disabled={submitting}
                >
                  {submitting ? 'Đang xoá...' : 'Xác nhận xoá'}
                </button>
                <button
                  type="button"
                  className="secondary-btn"
                  onClick={() => setConfirmDelete(false)}
                  disabled={submitting}
                >
                  Giữ lại
                </button>
              </div>
            ) : (
              <button
                type="button"
                className="danger-outline-btn"
                onClick={() => setConfirmDelete(true)}
                disabled={submitting}
              >
                Xoá
              </button>
            )}

            <div className="modal-save-actions">
              <button
                type="button"
                className="secondary-btn"
                onClick={onClose}
                disabled={submitting}
              >
                Huỷ
              </button>
              <button type="submit" className="primary-btn" disabled={submitting}>
                {submitting ? 'Đang lưu...' : 'Lưu thay đổi'}
              </button>
            </div>
          </footer>
        </form>
      </div>
    </div>
  );
}
