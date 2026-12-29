import { useCallback, useEffect, useRef, useState } from "react";
import { PenTool, Trash2 } from "lucide-react";

export interface WhiteboardStroke {
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  color: string;
  width: number;
}

interface LiveWhiteboardProps {
  strokes: WhiteboardStroke[];
  onStroke: (stroke: WhiteboardStroke) => void;
  onClear: () => void;
}

const COLORS = [
  { hex: "#E2C06E", label: "ذهبي" },
  { hex: "#FFFFFF", label: "أبيض" },
  { hex: "#F87171", label: "أحمر" },
  { hex: "#38BDF8", label: "أزرق" },
  { hex: "#34D399", label: "أخضر" },
];

export default function LiveWhiteboard({
  strokes,
  onStroke,
  onClear,
}: LiveWhiteboardProps) {
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const lastPosRef = useRef<{ x: number; y: number } | null>(null);
  const renderedCountRef = useRef(0);
  const sizeRef = useRef<{ w: number; h: number }>({ w: 0, h: 0 });
  const strokesRef = useRef<WhiteboardStroke[]>(strokes);
  strokesRef.current = strokes;

  const [color, setColor] = useState("#E2C06E");
  const [lineWidth, setLineWidth] = useState(4);

  const drawSegment = useCallback(
    (ctx: CanvasRenderingContext2D, w: number, h: number, s: WhiteboardStroke) => {
      ctx.strokeStyle = s.color;
      ctx.lineWidth = s.width;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.beginPath();
      ctx.moveTo(s.fromX * w, s.fromY * h);
      ctx.lineTo(s.toX * w, s.toY * h);
      ctx.stroke();
    },
    [],
  );

  const fullRedraw = useCallback(() => {
    const canvas = canvasRef.current;
    const wrapper = wrapperRef.current;
    if (!canvas || !wrapper) return;
    const rect = wrapper.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    const dpr = Math.max(1, window.devicePixelRatio || 1);
    sizeRef.current = { w: rect.width, h: rect.height };
    canvas.width = Math.round(rect.width * dpr);
    canvas.height = Math.round(rect.height * dpr);

    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, rect.width, rect.height);

    const list = strokesRef.current;
    for (const s of list) {
      drawSegment(ctx, rect.width, rect.height, s);
    }
    renderedCountRef.current = list.length;
  }, [drawSegment]);

  // ResizeObserver handles window resizes AND side-panel/chat toggles
  useEffect(() => {
    const wrapper = wrapperRef.current;
    if (!wrapper) return;
    fullRedraw();
    const ro = new ResizeObserver(() => fullRedraw());
    ro.observe(wrapper);
    return () => ro.disconnect();
  }, [fullRedraw]);

  // Incremental draw avoids reallocating canvas.width on every pointermove pixel
  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    const { w, h } = sizeRef.current;
    if (!canvas || !ctx || w === 0 || h === 0) return;

    if (strokes.length < renderedCountRef.current) {
      fullRedraw();
      return;
    }
    if (strokes.length > renderedCountRef.current) {
      for (let i = renderedCountRef.current; i < strokes.length; i++) {
        drawSegment(ctx, w, h, strokes[i]);
      }
      renderedCountRef.current = strokes.length;
    }
  }, [strokes, drawSegment, fullRedraw]);

  const getNormalizedPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return null;
    return {
      x: Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)),
      y: Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height)),
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const pt = getNormalizedPoint(e);
    if (!pt) return;
    drawingRef.current = true;
    lastPosRef.current = pt;
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current || !lastPosRef.current) return;
    const pt = getNormalizedPoint(e);
    if (!pt) return;
    const stroke: WhiteboardStroke = {
      fromX: lastPosRef.current.x,
      fromY: lastPosRef.current.y,
      toX: pt.x,
      toY: pt.y,
      color,
      width: lineWidth,
    };
    lastPosRef.current = pt;
    onStroke(stroke);
  };

  const handlePointerUp = () => {
    drawingRef.current = false;
    lastPosRef.current = null;
  };

  return (
    <div className="h-full flex flex-col bg-[#0D2317] border border-[#C9A84C]/25 rounded-2xl overflow-hidden">
      <div className="shrink-0 px-3 sm:px-4 py-2 sm:py-2.5 bg-[#102A1B] border-b border-[#C9A84C]/20 flex flex-wrap items-center justify-between gap-2 sm:gap-3">
        <div className="flex items-center gap-2 text-xs font-bold text-[#F0E6D3]">
          <PenTool className="w-4 h-4 text-[#C9A84C] shrink-0" />
          <span className="hidden sm:inline">سبورة الشرح المتزامنة (مخارج الحروف والتجويد)</span>
          <span className="sm:hidden">السبورة التفاعلية</span>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center gap-1.5">
            {COLORS.map((c) => (
              <button
                key={c.hex}
                type="button"
                aria-label={c.label}
                title={c.label}
                onClick={() => setColor(c.hex)}
                style={{ backgroundColor: c.hex }}
                className={`w-7 h-7 sm:w-6 sm:h-6 rounded-full border-2 transition ${
                  color === c.hex ? "border-white scale-110" : "border-transparent"
                }`}
              />
            ))}
          </div>
          <select
            value={lineWidth}
            onChange={(e) => setLineWidth(Number(e.target.value))}
            aria-label="سُمك الخط"
            className="bg-[#0B1F14] border border-[#C9A84C]/25 rounded-lg px-2 py-1.5 text-xs text-[#E2C06E]"
          >
            <option value={2}>رفيع</option>
            <option value={4}>متوسط</option>
            <option value={8}>عريض</option>
          </select>
          <button
            type="button"
            onClick={onClear}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-red-500/15 border border-red-500/30 text-red-200 text-xs font-bold hover:bg-red-500/25"
          >
            <Trash2 className="w-3.5 h-3.5" /> مسح
          </button>
        </div>
      </div>

      <div ref={wrapperRef} className="flex-1 relative bg-[#07140C] min-h-0">
        <canvas
          ref={canvasRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className="w-full h-full block touch-none cursor-crosshair"
        />
      </div>
    </div>
  );
}
