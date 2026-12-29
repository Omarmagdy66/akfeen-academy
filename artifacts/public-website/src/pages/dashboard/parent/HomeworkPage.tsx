import { useState, useEffect } from "react";
import { Mic, ClipboardList, CheckCircle, AlertTriangle } from "lucide-react";
import { useGetMyChildren, useGetChildHomework } from "@workspace/api-client-react";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import {
  DashCard,
  StatCard,
  TabBar,
  AvatarInitials,
  EmptyState,
  ErrorState,
} from "@/components/dashboard/shared";
import { parentNavItems } from "./shared";
import { formatDueDate } from "@/lib/apiHelpers";

const statusStyle: Record<string, string> = {
  معلق: "bg-[#C9A84C]/10 border-[#C9A84C]/25 text-[#C9A84C]",
  "قيد التنفيذ": "bg-blue-500/10 border-blue-500/25 text-blue-400",
  مكتمل: "bg-emerald-500/10 border-emerald-500/25 text-emerald-400",
  متأخر: "bg-red-500/10 border-red-500/25 text-red-400",
};

export default function ParentHomeworkPage() {
  const {
    data: childrenData,
    isLoading: cLoading,
    isError: cError,
    refetch: cRefetch,
  } = useGetMyChildren();
  const children = childrenData?.children ?? [];
  const [selectedChildId, setSelectedChildId] = useState<number>(0);
  const [tab, setTab] = useState<"active" | "done">("active");

  useEffect(() => {
    if (!selectedChildId && children.length > 0) {
      setSelectedChildId(children[0].id);
    }
  }, [selectedChildId, children]);

  const {
    data: hwData,
    isLoading: hLoading,
    isError: hError,
    refetch: hRefetch,
  } = useGetChildHomework(selectedChildId, {
    query: { enabled: Boolean(selectedChildId) } as any,
  });

  const selectedChild = children.find((c) => c.id === selectedChildId);
  const homework = hwData?.homework ?? [];
  const active = homework.filter(
    (h) => h.status === "معلق" || h.status === "قيد التنفيذ" || h.status === "متأخر",
  );
  const done = homework.filter((h) => h.status === "مكتمل");
  const overdue = active.filter(
    (h) =>
      h.status === "متأخر" ||
      (h.dueDate ? new Date(h.dueDate).getTime() < Date.now() : false),
  );

  const list = tab === "active" ? active : done;

  return (
    <DashboardLayout
      navItems={parentNavItems}
      roleLabel="ولي أمر"
      roleBadgeClass="text-emerald-400"
      pageTitle="واجبات الأبناء"
    >
      {cLoading ? (
        <div className="h-44 bg-[#162F20] rounded-2xl animate-pulse" />
      ) : cError ? (
        <ErrorState onRetry={() => cRefetch()} />
      ) : children.length === 0 ? (
        <EmptyState title="لا يوجد أبناء مرتبطون بحسابك بعد" />
      ) : (
        <div className="space-y-5">
          <div className="flex flex-wrap gap-2">
            {children.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setSelectedChildId(c.id)}
                className={`px-4 py-2 rounded-xl text-sm font-bold border ${
                  selectedChildId === c.id
                    ? "bg-[#C9A84C] text-[#0B1F14] border-[#C9A84C]"
                    : "bg-[#162F20] text-[#C8B89A] border-[#C9A84C]/15"
                }`}
              >
                {c.name}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-3 gap-4">
            <StatCard icon={ClipboardList} value={active.length} label="واجبات نشطة" />
            <StatCard
              icon={AlertTriangle}
              value={overdue.length}
              label="متأخرة"
              color="text-red-400"
              borderColor="border-red-500/20"
            />
            <StatCard
              icon={CheckCircle}
              value={done.length}
              label="مكتملة"
              color="text-emerald-400"
              borderColor="border-emerald-500/20"
            />
          </div>

          <TabBar
            tabs={[
              { label: "النشطة", value: "active", count: active.length },
              { label: "المكتملة", value: "done", count: done.length },
            ]}
            active={tab}
            onChange={setTab}
          />

          {hLoading ? (
            <div className="h-36 bg-[#162F20] rounded-2xl animate-pulse" />
          ) : hError ? (
            <ErrorState onRetry={() => hRefetch()} />
          ) : list.length === 0 ? (
            <EmptyState
              title={tab === "active" ? "لا توجد واجبات نشطة حالياً" : "لا توجد واجبات مكتملة بعد"}
            />
          ) : (
            <div className="space-y-3">
              {list.map((hw) => (
                <DashCard key={hw.id} className="p-5 space-y-3">
                  <div className="flex items-start gap-3">
                    <AvatarInitials name={selectedChild?.name ?? "؟"} size={9} />
                    <div className="flex-1 min-w-0 space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="text-[#F0E6D3] font-bold text-sm">{hw.title}</h3>
                        <span
                          className={`text-[10px] px-2.5 py-0.5 rounded-full border font-bold ${
                            statusStyle[hw.status] ?? statusStyle["معلق"]
                          }`}
                        >
                          {hw.status}
                        </span>
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#0B1F14] border border-[#C9A84C]/15 text-[#C8B89A]/70 font-bold">
                          {hw.priority}
                        </span>
                      </div>
                      <p className="text-[#C8B89A]/55 text-xs">
                        {selectedChild?.name} · المعلم: {hw.teacherName ?? "—"} · الموعد:{" "}
                        {formatDueDate(hw.dueDate)}
                      </p>
                      {hw.instructions && (
                        <p className="text-[#C8B89A]/80 text-xs">{hw.instructions}</p>
                      )}
                      {hw.audioRequired && (
                        <span className="inline-flex items-center gap-1 text-[11px] text-[#C9A84C]">
                          <Mic className="w-3.5 h-3.5" /> يتطلب تسجيلاً صوتياً
                        </span>
                      )}
                    </div>
                  </div>
                  {hw.teacherFeedback && (
                    <div className="bg-emerald-500/8 border border-emerald-500/20 rounded-xl px-4 py-2.5 text-xs text-emerald-300">
                      <span className="font-bold">ملاحظة المعلم: </span>
                      {hw.teacherFeedback}
                    </div>
                  )}
                </DashCard>
              ))}
            </div>
          )}
        </div>
      )}
    </DashboardLayout>
  );
}
