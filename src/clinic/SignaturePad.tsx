// 손가락이나 펜으로 서명하는 칸. 그림은 화면(메모리)에만 있고 저장하지 않는다.
import { useEffect, useRef, type PointerEvent } from "react";

export function SignaturePad({ onChange, label }: { onChange: (dataUrl: string) => void; label: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);
  const inked = useRef(false);

  useEffect(() => {
    const c = canvas.current!;
    const fit = () => {
      const ratio = window.devicePixelRatio || 1;
      const { width, height } = c.getBoundingClientRect();
      c.width = Math.round(width * ratio);
      c.height = Math.round(height * ratio);
      const ctx = c.getContext("2d")!;
      ctx.scale(ratio, ratio);
      ctx.lineWidth = 2.5;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.strokeStyle = "#161b1a";
      inked.current = false;
      onChange("");
    };
    fit();
    // 화면을 돌리면 칸 크기가 바뀌므로 다시 그리게 한다(서명도 지워진다).
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, [onChange]);

  const point = (e: PointerEvent<HTMLCanvasElement>) => {
    const r = canvas.current!.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top] as const;
  };

  return (
    <canvas
      ref={canvas}
      className="sign-pad"
      role="img"
      aria-label={label}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        drawing.current = true;
        const ctx = canvas.current!.getContext("2d")!;
        const [x, y] = point(e);
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + 0.1, y + 0.1);
        ctx.stroke();
      }}
      onPointerMove={(e) => {
        if (!drawing.current) return;
        const ctx = canvas.current!.getContext("2d")!;
        const [x, y] = point(e);
        ctx.lineTo(x, y);
        ctx.stroke();
        inked.current = true;
      }}
      onPointerUp={() => {
        drawing.current = false;
        if (inked.current) onChange(canvas.current!.toDataURL("image/png"));
      }}
    />
  );
}

/** 서명 칸을 비운다. 칸 자체를 다시 그리려면 key를 바꿔 새로 만든다. */
export const clearKey = (n: number) => "sign-" + n;
