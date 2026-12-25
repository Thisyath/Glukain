import { useEffect, useRef, useState } from 'react';
import { chatApi, type ChatMessage, type ChatConversation } from '../api/chat';
import { appConfig } from '../config';
import PageHeading from '../components/PageHeading';
import ConfirmDialog from '../components/ConfirmDialog';
import InfoAlert from '../components/InfoAlert';
import Button from '../components/Button';
import { Icon } from '../components/icons';

const SUGGESTIONS = [
  'Makanan apa yang aman untuk gula darah?',
  'Berapa target HbA1c yang umum?',
  'Olahraga apa yang cocok setiap hari?',
  'Apa yang harus saya lakukan saat gula darah tinggi?',
];

export default function ChatbotPage() {
  const [conversations, setConversations] = useState<ChatConversation[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loadingConversations, setLoadingConversations] = useState(true);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [confirmClearAll, setConfirmClearAll] = useState(false);
  const [clearingAll, setClearingAll] = useState(false);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const [deletingConversation, setDeletingConversation] = useState(false);
  const [input, setInput] = useState('');

  const endRef = useRef<HTMLDivElement>(null);

  const loadConversations = async () => {
    setLoadingConversations(true);
    try {
      const rows = await chatApi.listConversations();
      setConversations(rows);
    } catch {
      setError('Riwayat chat tidak dapat dimuat.');
    } finally {
      setLoadingConversations(false);
    }
  };

  useEffect(() => {
    loadConversations();
  }, []);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, sending]);

  const openConversation = async (id: string) => {
    setActiveConversationId(id);
    setLoadingMessages(true);
    setError('');
    try {
      const rows = await chatApi.getMessages(id);
      setMessages(rows);
    } catch {
      setError('Percakapan tidak dapat dimuat.');
    } finally {
      setLoadingMessages(false);
    }
  };

  const startNewChat = () => {
    setActiveConversationId(null);
    setMessages([]);
    setInput('');
    setError('');
  };

  const send = async (text: string) => {
    const content = text.trim();
    if (!content || sending) return;

    setSending(true);
    setError('');
    setInput('');

    const temporary: ChatMessage = {
      id: `local-${Date.now()}`,
      role: 'user',
      content,
      createdAt: new Date().toISOString(),
    };
    setMessages((current) => [...current, temporary]);

    try {
      const result = await chatApi.send(content, activeConversationId ?? undefined);
      setActiveConversationId(result.conversationId);
      setMessages((current) => [
        ...current.map((item) => (item.id === temporary.id ? result.userMessage : item)),
        result.reply,
      ]);
      await loadConversations();
    } catch (err: any) {
      setMessages((current) => current.filter((item) => item.id !== temporary.id));
      setInput(content);
      setError(
        err?.response?.data?.error?.message ?? 'Pesan gagal dikirim. Periksa koneksi lalu coba lagi.'
      );
    } finally {
      setSending(false);
    }
  };

  const confirmDeleteConversation = async () => {
    if (!pendingDeleteId) return;
    setDeletingConversation(true);
    try {
      await chatApi.deleteConversation(pendingDeleteId);
      setConversations((current) => current.filter((item) => item.id !== pendingDeleteId));
      if (activeConversationId === pendingDeleteId) {
        startNewChat();
      }
    } catch {
      setError('Riwayat gagal dihapus.');
    } finally {
      setDeletingConversation(false);
      setPendingDeleteId(null);
    }
  };

  const confirmClearAllHistory = async () => {
    setClearingAll(true);
    try {
      await chatApi.clearAll();
      setConversations([]);
      startNewChat();
      setError('');
    } catch {
      setError('Riwayat gagal dihapus.');
    } finally {
      setClearingAll(false);
      setConfirmClearAll(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeading
        title="Chatbot edukasi"
        subtitle="Tanya seputar pola makan, aktivitas, dan cara memantau gula darah."
        actions={
          <Button fullWidth={false} variant="secondary" onClick={startNewChat}>
            Percakapan baru
          </Button>
        }
      />

      {error && (
        <InfoAlert title="Ada masalah" icon="triangle-alert">
          {error}
        </InfoAlert>
      )}

      <div className="grid gap-4 lg:grid-cols-[260px_1fr]">
        <aside className="card space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-[15px] font-bold text-neutral-900">Riwayat Chat</h2>
            {conversations.length > 0 && (
              <button
                type="button"
                onClick={() => setConfirmClearAll(true)}
                className="text-[12px] font-semibold text-neutral-500 hover:text-danger-600"
              >
                Hapus semua
              </button>
            )}
          </div>

          {loadingConversations ? (
            <div className="flex justify-center py-6">
              <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary-600/20 border-b-primary-600" />
            </div>
          ) : conversations.length === 0 ? (
            <p className="text-[13px] text-neutral-500">Belum ada riwayat percakapan.</p>
          ) : (
            <ul className="space-y-1">
              {conversations.map((conversation) => (
                <li key={conversation.id}>
                  <div
                    className={`flex items-start gap-2 rounded-control px-3 py-2 transition-colors ${
                      activeConversationId === conversation.id
                        ? 'bg-primary-600/10'
                        : 'hover:bg-surface-50'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => openConversation(conversation.id)}
                      className="min-w-0 flex-1 text-left"
                    >
                      <p className="truncate text-[13px] font-semibold text-neutral-900">
                        {conversation.title}
                      </p>
                      <p className="truncate text-[11px] text-neutral-500">{conversation.preview}</p>
                    </button>
                    <button
                      type="button"
                      onClick={() => setPendingDeleteId(conversation.id)}
                      className="shrink-0 rounded-control p-1 text-neutral-500 transition-colors hover:text-danger-600"
                      aria-label="Hapus riwayat chat"
                    >
                      <Icon name="trash-2" size={14} />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </aside>

        <section className="card flex h-[75vh] min-h-[500px] flex-col gap-4 overflow-hidden">
          <div className="min-h-0 flex-1 space-y-3 overflow-y-auto pr-1">
            {loadingMessages ? (
              <div className="flex items-center justify-center py-16">
                <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary-600/20 border-b-primary-600" />
              </div>
            ) : messages.length === 0 ? (
              <div className="flex flex-col items-center gap-3 py-10 text-center">
                <span className="grid h-14 w-14 place-items-center rounded-[16px] bg-primary-600/10 text-primary-600">
                  <Icon name="messages-square" size={26} />
                </span>
                <div className="max-w-sm space-y-1">
                  <p className="text-[16px] font-bold text-neutral-900">Mulai percakapan</p>
                  <p className="text-[13px] leading-6 text-neutral-500">
                    Pilih salah satu pertanyaan di bawah atau tulis pertanyaan Anda sendiri.
                  </p>
                </div>
              </div>
            ) : (
              messages.map((message) => (
                <Bubble key={message.id} role={message.role} content={message.content} />
              ))
            )}

            {sending && (
              <div className="flex items-start gap-2">
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-primary-600/10 text-primary-600">
                  <Icon name="sparkles" size={16} />
                </span>
                <div className="rounded-[14px] rounded-tl-[4px] bg-surface-50 px-4 py-3">
                  <span className="inline-flex items-center gap-1">
                    <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-neutral-500 [animation-delay:0ms]" />
                    <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-neutral-500 [animation-delay:120ms]" />
                    <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-neutral-500 [animation-delay:240ms]" />
                  </span>
                </div>
              </div>
            )}

            <div ref={endRef} />
          </div>

          {messages.length === 0 && !loadingMessages && (
            <div className="flex flex-wrap gap-2">
              {SUGGESTIONS.map((suggestion) => (
                <button
                  key={suggestion}
                  type="button"
                  onClick={() => send(suggestion)}
                  className="rounded-pill border border-neutral-500/20 px-3 py-2 text-left text-[12px] font-medium text-neutral-900 transition-colors hover:border-primary-600/40 hover:text-primary-600"
                >
                  {suggestion}
                </button>
              ))}
            </div>
          )}

          <form
            onSubmit={(event) => {
              event.preventDefault();
              send(input);
            }}
            className="flex items-end gap-2 border-t border-neutral-500/10 pt-4"
          >
            <label className="sr-only" htmlFor="chat-input">
              Tulis pesan
            </label>
            <textarea
              id="chat-input"
              value={input}
              onChange={(event) => setInput(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && !event.shiftKey) {
                  event.preventDefault();
                  send(input);
                }
              }}
              rows={1}
              maxLength={appConfig.chatMaxMessageLength}
              placeholder="Tulis pertanyaan Anda…"
              className="min-h-[48px] w-full resize-none rounded-control border border-neutral-500/25 bg-white px-4 py-3 text-[14px] text-neutral-900 placeholder:text-neutral-500/60 focus:border-primary-600 focus:outline-none focus:ring-2 focus:ring-primary-600/20"
            />
            <button
              type="submit"
              disabled={sending || input.trim().length === 0}
              className="grid h-12 w-12 shrink-0 place-items-center rounded-control bg-primary-600 text-white transition-colors hover:bg-[#3B31B5] disabled:cursor-not-allowed disabled:opacity-50"
              aria-label="Kirim pesan"
            >
              <Icon name={sending ? 'loader-circle' : 'arrow-right'} size={18} className={sending ? 'animate-spin' : ''} />
            </button>
          </form>
        </section>
      </div>

      <ConfirmDialog
        open={confirmClearAll}
        title="Hapus semua riwayat"
        message="Hapus seluruh riwayat percakapan?"
        confirmLabel="Hapus"
        danger
        loading={clearingAll}
        onConfirm={confirmClearAllHistory}
        onCancel={() => setConfirmClearAll(false)}
      />

      <ConfirmDialog
        open={Boolean(pendingDeleteId)}
        title="Hapus riwayat chat"
        message="Hapus percakapan ini?"
        confirmLabel="Hapus"
        danger
        loading={deletingConversation}
        onConfirm={confirmDeleteConversation}
        onCancel={() => setPendingDeleteId(null)}
      />
    </div>
  );
}

function Bubble({ role, content }: { role: 'user' | 'assistant'; content: string }) {
  const isUser = role === 'user';

  return (
    <div className={`flex items-start gap-2 ${isUser ? 'justify-end' : ''}`}>
      {!isUser && (
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-primary-600/10 text-primary-600">
          <Icon name="sparkles" size={16} />
        </span>
      )}
      <div
        className={`max-w-[85%] whitespace-pre-wrap rounded-[14px] px-4 py-3 text-[14px] leading-6 ${
          isUser
            ? 'rounded-tr-[4px] bg-primary-600 text-white'
            : 'rounded-tl-[4px] bg-surface-50 text-neutral-900'
        }`}
      >
        {content}
      </div>
    </div>
  );
}