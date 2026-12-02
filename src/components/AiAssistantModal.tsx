import { useEffect, useRef, useState } from 'react';
import { Bot, PlusCircle, RotateCcw, Send, Sparkles, X } from 'lucide-react';
import { useAppData } from '../contexts/AppDataContext';
import {
  AI_QUICK_PROMPTS,
  generateAiAssistantReply,
  type AiQuickEntrySuggestion,
  type AiReplyResult,
} from '../lib/aiAssistant';
import { formatVnd } from '../lib/parser';

interface ChatMessage {
  id: string;
  sender: 'user' | 'ai';
  text?: string;
  reply?: AiReplyResult;
}

export interface AiAssistantModalProps {
  onClose: () => void;
  onNavigate?: (to: string) => void;
}

function buildInitialGreeting(displayName: string, todayTotal: number, todayCalories: number): ChatMessage {
  return {
    id: 'ai-welcome',
    sender: 'ai',
    reply: {
      title: `Xin chào ${displayName || 'bạn'}! Mình là Trợ lý AI miễn phí`,
      bullets: [
        `Hôm nay bạn đã ghi ${formatVnd(todayTotal)} (${todayCalories} kcal).`,
        'Chọn gợi ý nhanh bên dưới hoặc hỏi tự do kiểu "còn 40k tối nay ăn gì?", "tháng này tiêu ổn chưa?".',
      ],
    },
  };
}

export function AiAssistantModal({ onClose, onNavigate }: AiAssistantModalProps) {
  const {
    allUniqueEntries = [],
    todayEatenEntries = [],
    todayPlannedEntries = [],
    last7DaysEntries = [],
    monthEntries = [],
    todayTotal = 0,
    todayCalories = 0,
    last7DaysTotal = 0,
    monthTotal = 0,
    preferences = { monthlyBudget: 3_000_000, reminderEnabled: false },
    healthProfile = null,
    bmiMetrics = null,
    personalInfo,
    saveQuickEntry,
  } = useAppData();

  const displayName = personalInfo?.displayName || 'bạn';
  const [messages, setMessages] = useState<ChatMessage[]>(() => [
    buildInitialGreeting(displayName, todayTotal, todayCalories),
  ]);
  const [inputValue, setInputValue] = useState('');
  const [savedQuickKeys, setSavedQuickKeys] = useState<Record<string, boolean>>({});
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView?.({ behavior: 'smooth' });
  }, [messages]);

  const askQuestion = (rawQuestion: string) => {
    const trimmed = rawQuestion.trim();
    if (!trimmed) return;

    const reply = generateAiAssistantReply(trimmed, {
      displayName,
      allUniqueEntries,
      todayEatenEntries,
      todayPlannedEntries,
      last7DaysEntries,
      monthEntries,
      todayTotal,
      todayCalories,
      last7DaysTotal,
      monthTotal,
      monthlyBudget: preferences.monthlyBudget,
      healthProfile,
      bmiMetrics,
    });

    const stamp = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setMessages((prev) => [
      ...prev,
      { id: `u-${stamp}`, sender: 'user', text: trimmed },
      { id: `a-${stamp}`, sender: 'ai', reply },
    ]);
    setInputValue('');
  };

  const handleQuickAddDish = async (msgId: string, item: AiQuickEntrySuggestion) => {
    if (!saveQuickEntry) return;
    const key = `${msgId}:${item.name}`;
    setSavingKey(key);
    try {
      await saveQuickEntry({
        name: item.name,
        amount: item.amount,
        eatenAt: new Date(),
        status: 'eaten',
        category: item.category,
        calories: item.calories,
      });
      setSavedQuickKeys((prev) => ({ ...prev, [key]: true }));
    } finally {
      setSavingKey(null);
    }
  };

  const handleResetChat = () => {
    setMessages([buildInitialGreeting(displayName, todayTotal, todayCalories)]);
    setSavedQuickKeys({});
  };

  return (
    <div
      className="modal-backdrop ai-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ai-assistant-title"
      onClick={onClose}
    >
      <div className="modal-card ai-modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="ai-modal-header">
          <div className="ai-modal-title-wrap">
            <span className="ai-avatar-badge" aria-hidden="true">
              <Sparkles size={17} />
            </span>
            <div>
              <h2 id="ai-assistant-title" className="ai-modal-title">
                Trợ lý AI ĂnGìChiTiêu
              </h2>
              <span className="summary-hint">Miễn phí 100% · Phân tích dữ liệu realtime</span>
            </div>
          </div>

          <div className="ai-modal-header-actions">
            <button
              type="button"
              className="ghost-btn compact"
              aria-label="Cuộc trò chuyện mới"
              title="Làm mới hội thoại"
              onClick={handleResetChat}
            >
              <RotateCcw size={15} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="ghost-btn compact"
              aria-label="Đóng Trợ lý AI"
              onClick={onClose}
            >
              <X size={18} aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="ai-quick-prompts" role="group" aria-label="Gợi ý câu hỏi nhanh">
          {AI_QUICK_PROMPTS.map((prompt) => (
            <button
              key={prompt}
              type="button"
              className="frequent-chip ai-prompt-chip"
              onClick={() => askQuestion(prompt)}
            >
              {prompt}
            </button>
          ))}
        </div>

        <div className="ai-messages-area" role="log" aria-live="polite" aria-label="Nội dung trò chuyện AI">
          {messages.map((msg) =>
            msg.sender === 'user' ? (
              <div key={msg.id} className="ai-bubble-row is-user">
                <div className="ai-bubble is-user">{msg.text}</div>
              </div>
            ) : (
              <div key={msg.id} className="ai-bubble-row is-ai">
                <span className="ai-msg-icon" aria-hidden="true">
                  <Bot size={15} />
                </span>
                <div className="ai-bubble is-ai">
                  {msg.reply && (
                    <>
                      <strong className="ai-reply-title">{msg.reply.title}</strong>
                      <ul className="ai-reply-list">
                        {msg.reply.bullets.map((line, idx) => (
                          <li key={idx}>{line}</li>
                        ))}
                      </ul>
                      {msg.reply.summaryNote && (
                        <p className="summary-hint ai-reply-note">{msg.reply.summaryNote}</p>
                      )}
                      {((msg.reply.quickEntries && msg.reply.quickEntries.length > 0) ||
                        msg.reply.navigateTo) && (
                        <div className="ai-reply-actions">
                          {msg.reply.quickEntries?.map((entrySuggestion) => {
                            const key = `${msg.id}:${entrySuggestion.name}`;
                            const isSaved = Boolean(savedQuickKeys[key]);
                            const isSaving = savingKey === key;
                            return (
                              <button
                                key={entrySuggestion.name}
                                type="button"
                                className={`secondary-btn compact ai-action-chip ${
                                  isSaved ? 'is-saved' : ''
                                }`}
                                disabled={isSaved || isSaving}
                                onClick={() => void handleQuickAddDish(msg.id, entrySuggestion)}
                              >
                                <PlusCircle size={14} aria-hidden="true" />
                                <span>
                                  {isSaved
                                    ? `Đã ghi ${entrySuggestion.name}`
                                    : isSaving
                                      ? 'Đang ghi...'
                                      : entrySuggestion.label}
                                </span>
                              </button>
                            );
                          })}
                          {msg.reply.navigateTo && onNavigate && (
                            <button
                              type="button"
                              className="ghost-btn compact"
                              onClick={() => {
                                onClose();
                                onNavigate(msg.reply!.navigateTo!.to);
                              }}
                            >
                              {msg.reply.navigateTo.label}
                            </button>
                          )}
                        </div>
                      )}
                    </>
                  )}
                </div>
              </div>
            ),
          )}
          <div ref={messagesEndRef} />
        </div>

        <form
          className="ai-input-form"
          onSubmit={(e) => {
            e.preventDefault();
            askQuestion(inputValue);
          }}
        >
          <input
            type="text"
            className="ai-text-input"
            aria-label="Hỏi Trợ lý AI"
            placeholder="Hỏi AI: còn 50k ăn gì, tháng này chi sao..."
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
          />
          <button
            type="submit"
            className="primary-btn compact ai-send-btn"
            aria-label="Gửi câu hỏi cho AI"
            disabled={!inputValue.trim()}
          >
            <Send size={15} aria-hidden="true" />
          </button>
        </form>
      </div>
    </div>
  );
}
