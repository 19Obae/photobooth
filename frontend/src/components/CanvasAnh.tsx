import { useEffect, useRef } from "react";

interface Props {
  anh: HTMLCanvasElement | null;
  maxW: number;
  maxH: number;
}

export default function CanvasAnh({ anh, maxW, maxH }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const c = ref.current;
    if (!c || !anh) return;
    c.width = anh.width;
    c.height = anh.height;
    c.getContext("2d")?.drawImage(anh, 0, 0);
  }, [anh]);

  if (!anh) return null;
  return (
    <canvas
      ref={ref}
      style={{
        maxWidth: maxW,
        maxHeight: maxH,
        width: "auto",
        height: "auto",
        border: "1px solid #444",
        background: "#222",
      }}
    />
  );
}