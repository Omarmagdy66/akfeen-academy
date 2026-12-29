import { useState, useEffect, useMemo, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Send, Search, Plus, X, MessageSquare, ArrowRight } from "lucide-react";
import {
  useGetMessages,
  useGetMessageContacts,
  useSendMessage,
  useMarkThreadRead,
  getGetMessagesQueryKey,
} from "@workspace/api-client-react";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { ErrorState, AvatarInitials } from "@/components/dashboard/shared";
import { formatArabicShortDate, formatArabicTime } from "@/lib/apiHelpers";

const roleLabelAr: Record<string, string> = {
  admin: "إدارة",
  teacher: "معلم",
  student: "طالب",
  parent: "ولي أمر",
};

interface ThreadSummary {
  otherId: number;
  name: string;
  role?: string;
  lastMsg: string;
  lastAt: string;
  unread: number;
}

export default function MessagesView() {
  const { user } = useAuth();
  const myId = user?.id ?? 0;
  const qc = useQueryClient();
  const { toast } = useToast();

  const { data, isLoading, isError, refetch } = useGetMessages({
    query: { refetchInterval: 10_000, enabled: Boolean(myId) } as any,
  });
  const { data: contactsData } = useGetMessageContacts({
    query: { enabled: Boolean(myId) } as any,
  });
  const sendMessage = useSendMessage();
  const markThreadRead = useMarkThreadRead();

  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [reply, setReply] = useState("");
  const [search, setSearch] = useState("");
  const [showNew, setShowNew] = useState(false);
  const [mobileShowChat, setMobileShowChat] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const messages = data?.messages ?? [];
  const allowedContacts = contactsData?.contacts ?? [];

  const contactLookup = useMemo(() => {
    const map = new Map<number, { name: string; role: string }>();
    for (const c of allowedContacts) {
      map.set(c.id, { name: c.name, role: c.role });
    }
    return map;
  }, [allowedContacts]);

  const threads = useMemo(() => {
    const byOther = new Map<number, typeof messages>();
    for (const m of messages) {
      const otherId = m.fromUserId === myId ? m.toUserId : m.fromUserId;
      if (!byOther.has(otherId)) byOther.set(otherId, []);
      byOther.get(otherId)!.push(m);
    }

    const list: ThreadSummary[] = [];
    for (const [otherId, msgs] of byOther.entries()) {
      const sorted = [...msgs].sort(
        (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
      );
      const last = sorted[sorted.length - 1];
      const nameFromMsg =
        sorted.find((m) => m.fromUserId === otherId && m.fromName)?.fromName ??
        sorted.find((m) => m.toUserId === otherId && m.toName)?.toName;
      const contactMeta = contactLookup.get(otherId);
      const unread = sorted.filter((m) => m.toUserId === myId && !m.read).length;

      list.push({
        otherId,
        name: nameFromMsg ?? contactMeta?.name ?? `مستخدم #${otherId}`,
        role: contactMeta?.role,
        lastMsg: last.body,
        lastAt: last.createdAt,
        unread,
      });
    }

    if (selectedId !== null && !list.some((t) => t.otherId === selectedId)) {
      const meta = contactLookup.get(selectedId);
      if (meta) {
        list.unshift({
          otherId: selectedId,
          name: meta.name,
          role: meta.role,
          lastMsg: "محادثة جديدة",
          lastAt: new Date().toISOString(),
          unread: 0,
        });
      }
    }

    return list.sort(
      (a, b) => new Date(b.lastAt).getTime() - new Date(a.lastAt).getTime(),
    );
  }, [messages, myId, contactLookup, selectedId]);

  const filteredThreads = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return threads;
    return threads.filter(
      (t) =>
        t.name.toLowerCase().includes(q) || t.lastMsg.toLowerCase().includes(q),
    );
  }, [threads, search]);

  useEffect(() => {
    if (selectedId === null && threads.length > 0) {
      setSelectedId(threads[0].otherId);
    }
  }, [selectedId, threads]);

  const activeThread = threads.find((t) => t.otherId === selectedId) ?? null;

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [selectedId, messages.length]);

  useEffect(() => {
    if (!selectedId || !myId) return;
    const hasUnread = messages.some(
      (m) => m.fromUserId === selectedId && m.toUserId === myId && !m.read,
    );
    if (!hasUnread) return;
    markThreadRead
      .mutateAsync({ otherUserId: selectedId })
      .then(() => {
        qc.invalidateQueries({ queryKey: getGetMessagesQueryKey() });
      })
      .catch(() => {});
  }, [selectedId, myId, messages.length]);

  const threadMessages = useMemo(() => {
    if (!selectedId) return [];
    return messages
      .filter(
        (m) =>
          (m.fromUserId === myId && m.toUserId === selectedId) ||
          (m.fromUserId === selectedId && m.toUserId === myId),
      )
      .sort(
        (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
      );
  }, [messages, myId, selectedId]);

  const handleSend = async () => {
    const text = reply.trim();
    if (!text || !selectedId || sendMessage.isPending) return;
    try {
      await sendMessage.mutateAsync({ data: { toUserId: selectedId, body: text } });
      setReply("");
      qc.invalidateQueries({ queryKey: getGetMessagesQueryKey() });
    } catch (err: any) {
      toast({
        variant: "destructive",
        title: "تعذر إرسال الرسالة",
        description: err?.data?.error ?? err?.message ?? "حاول مرة أخرى",
      });
    }
  };

  if (isLoading) {
    return (
      <div className="bg-[#162F20] rounded-2xl border border-[#C9A84C]/15 h-80 flex items-center justify-center">
        <p className="text-[#C8B89A]/50 text-sm">جارٍ تحميل الرسائل...</p>
      </div>
    );
  }

  if (isError) {
    return <ErrorState onRetry={() => refetch()} />;
  }

  return (
    <div className="h-[calc(100dvh-11rem)] min-h-[480px] lg:grid lg:grid-cols-3 lg:gap-4 flex flex-col">
      {/* Threads sidebar */}
      <div
        className={`${
          mobileShowChat ? "hidden lg:flex" : "flex"
        } flex-col h-full bg-[#162F20] rounded-2xl border border-[#C9A84C]/15 overflow-hidden`}
      >
        <div className="p-3 border-b border-[#C9A84C]/10 space-y-2.5 shrink-0">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-[#F0E6D3] font-bold text-sm">المحادثات</h2>
            <button
              type="button"
              onClick={() => setShowNew(true)}
              className="flex items-center gap-1 min-h-[36px] px-3 py-1.5 rounded-lg bg-[#C9A84C] text-[#0B1F14] text-xs font-bold hover:bg-[#E2C06E] transition-colors"
            >
              <Plus className="w-3.5 h-3.5" /> محادثة جديدة
            </button>
          </div>
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#C8B89A]/40 absolute right-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="بحث في المحادثات..."
              className="w-full bg-[#0B1F14] border border-[#C9A84C]/15 rounded-xl pr-9 pl-3 py-2 text-xs text-[#F0E6D3] placeholder:text-[#C8B89A]/45 focus:outline-none focus:border-[#C9A84C]/40"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-[#C9A84C]/8">
          {filteredThreads.length === 0 ? (
            <div className="text-center py-12 px-4">
              <MessageSquare className="w-7 h-7 text-[#C8B89A]/30 mx-auto mb-2" />
              <p className="text-[#C8B89A]/60 text-xs">لا توجد محادثات بعد</p>
              {allowedContacts.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowNew(true)}
                  className="mt-3 text-[#C9A84C] text-xs font-bold hover:underline"
                >
                  ابدأ محادثة جديدة
                </button>
              )}
            </div>
          ) : (
            filteredThreads.map((t) => (
              <button
                key={t.otherId}
                type="button"
                onClick={() => {
                  setSelectedId(t.otherId);
                  setMobileShowChat(true);
                }}
                className={`w-full flex items-center gap-3 p-3.5 text-right transition-colors ${
                  selectedId === t.otherId
                    ? "bg-[#C9A84C]/12 border-r-2 border-[#C9A84C]"
                    : "hover:bg-white/5"
                }`}
              >
                <AvatarInitials name={t.name} size={9} />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[#F0E6D3] text-xs font-bold truncate">{t.name}</p>
                    <span className="text-[10px] text-[#C8B89A]/50 shrink-0">
                      {formatArabicShortDate(t.lastAt)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 mt-0.5">
                    <p className="text-[#C8B89A]/65 text-[11px] truncate">{t.lastMsg}</p>
                    {t.unread > 0 && (
                      <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-[#C9A84C] text-[#0B1F14] text-[10px] font-black flex items-center justify-center shrink-0">
                        {t.unread}
                      </span>
                    )}
                  </div>
                </div>
              </button>
            ))
          )}
        </div>
      </div>

      {/* Chat area */}
      <div
        className={`${
          mobileShowChat ? "flex" : "hidden lg:flex"
        } lg:col-span-2 h-full bg-[#162F20] rounded-2xl border border-[#C9A84C]/15 overflow-hidden flex-col`}
      >
        {!activeThread ? (
          <div className="flex-1 flex flex-col items-center justify-center text-center p-10">
            <MessageSquare className="w-10 h-10 text-[#C8B89A]/25 mb-3" />
            <p className="text-[#F0E6D3] font-bold text-sm">اختر محادثة أو ابدأ محادثة جديدة</p>
            <p className="text-[#C8B89A]/60 text-xs mt-1">
              يمكنك التواصل مع المعلمين والطلاب وأولياء الأمور المرتبطين بك والإدارة.
            </p>
          </div>
        ) : (
          <>
            <div className="px-4 sm:px-5 py-3 border-b border-[#C9A84C]/10 flex items-center gap-3 shrink-0">
              <button
                type="button"
                aria-label="العودة للمحادثات"
                onClick={() => setMobileShowChat(false)}
                className="lg:hidden w-9 h-9 rounded-xl bg-[#0B1F14] border border-[#C9A84C]/20 flex items-center justify-center text-[#C9A84C] shrink-0"
              >
                <ArrowRight className="w-4 h-4" />
              </button>
              <AvatarInitials name={activeThread.name} size={9} />
              <div className="min-w-0">
                <p className="text-[#F0E6D3] text-sm font-bold truncate">{activeThread.name}</p>
                {activeThread.role && (
                  <p className="text-[#C9A84C]/80 text-[11px] font-medium">
                    {roleLabelAr[activeThread.role] ?? activeThread.role}
                  </p>
                )}
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-3.5 sm:p-4 space-y-3 bg-[#0B1F14]/35">
              {threadMessages.length === 0 ? (
                <p className="text-center text-xs text-[#C8B89A]/50 py-12">
                  ابدأ المحادثة بإرسال رسالتك الأولى
                </p>
              ) : (
                threadMessages.map((m) => {
                  const isMine = m.fromUserId === myId;
                  return (
                    <div
                      key={m.id}
                      className={`flex ${isMine ? "justify-start" : "justify-end"}`}
                    >
                      <div
                        className={`max-w-[85%] sm:max-w-[78%] rounded-2xl px-3.5 sm:px-4 py-2.5 text-sm leading-relaxed ${
                          isMine
                            ? "bg-[#C9A84C] text-[#0B1F14] rounded-br-sm"
                            : "bg-[#162F20] border border-[#C9A84C]/20 text-[#F0E6D3] rounded-bl-sm"
                        }`}
                      >
                        <p className="whitespace-pre-wrap break-words">{m.body}</p>
                        <p
                          className={`text-[10px] mt-1 ${
                            isMine ? "text-[#0B1F14]/70" : "text-[#C8B89A]/55"
                          }`}
                        >
                          {formatArabicShortDate(m.createdAt)} · {formatArabicTime(m.createdAt)}
                        </p>
                      </div>
                    </div>
                  );
                })
              )}
              <div ref={messagesEndRef} />
            </div>

            <div className="p-3 border-t border-[#C9A84C]/10 flex items-center gap-2 shrink-0">
              <input
                type="text"
                value={reply}
                onChange={(e) => setReply(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    void handleSend();
                  }
                }}
                placeholder="اكتب رسالتك..."
                className="flex-1 min-w-0 bg-[#0B1F14] border border-[#C9A84C]/20 rounded-xl px-4 py-2.5 text-base sm:text-sm text-[#F0E6D3] placeholder:text-[#C8B89A]/45 focus:outline-none focus:border-[#C9A84C]/50"
              />
              <button
                type="button"
                aria-label="إرسال الرسالة"
                disabled={!reply.trim() || sendMessage.isPending}
                onClick={() => void handleSend()}
                className="w-10 h-10 shrink-0 rounded-xl bg-[#C9A84C] text-[#0B1F14] flex items-center justify-center hover:bg-[#E2C06E] transition-colors disabled:opacity-40"
              >
                <Send className="w-4 h-4 -scale-x-100" />
              </button>
            </div>
          </>
        )}
      </div>

      {/* New conversation modal */}
      {showNew && (
        <div
          className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4"
          onClick={() => setShowNew(false)}
        >
          <div
            className="bg-[#0D2318] border border-[#C9A84C]/25 rounded-2xl w-full max-w-md max-h-[90dvh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-[#C9A84C]/15 flex items-center justify-between">
              <h3 className="text-[#F0E6D3] font-bold text-sm">بدء محادثة جديدة</h3>
              <button
                type="button"
                aria-label="إغلاق"
                onClick={() => setShowNew(false)}
                className="text-[#C8B89A]/60 hover:text-[#C9A84C]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="max-h-80 overflow-y-auto divide-y divide-[#C9A84C]/10 p-2">
              {allowedContacts.length === 0 ? (
                <p className="text-center text-xs text-[#C8B89A]/50 py-8">
                  لا توجد جهات اتصال متاحة حالياً
                </p>
              ) : (
                allowedContacts.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      setSelectedId(c.id);
                      setShowNew(false);
                    }}
                    className="w-full flex items-center gap-3 p-3 rounded-xl hover:bg-white/5 text-right transition-colors"
                  >
                    <AvatarInitials name={c.name} size={9} />
                    <div>
                      <p className="text-sm font-bold text-[#F0E6D3]">{c.name}</p>
                      <p className="text-[11px] text-[#C9A84C]/70">
                        {roleLabelAr[c.role] ?? c.role}
                      </p>
                    </div>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
