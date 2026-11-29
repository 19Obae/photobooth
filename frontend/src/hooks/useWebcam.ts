import { useCallback, useEffect, useRef, useState } from "react";

export type TrangThaiWebcam =
  | "DANG_KHOI_DONG"
  | "SAN_SANG"
  | "BI_TU_CHOI"    // E1: khách từ chối quyền
  | "KHONG_CO"      // E2: không có webcam
  | "DANG_BAN"      // E2: webcam đang bị ứng dụng khác dùng
  | "MAT_TIN_HIEU"; // mất tín hiệu khi đang chạy

export function useWebcam() {
  const videoRef = useRef<HTMLVideoElement>(null);
  // Chỉ có giá trị khi webcam đã chạy; dùng để render lớp Konva
  const [video, setVideo] = useState<HTMLVideoElement | null>(null);
  const [trangThai, setTrangThai] = useState<TrangThaiWebcam>("DANG_KHOI_DONG");
  const [lanThu, setLanThu] = useState(0);

  useEffect(() => {
    const phanTu = videoRef.current;
    if (!phanTu) return;
    let huy = false; // chống race khi StrictMode chạy effect 2 lần
    let stream: MediaStream | null = null;

    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 } },
          audio: false,
        });
        if (huy) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        stream
          .getVideoTracks()[0]
          .addEventListener("ended", () => setTrangThai("MAT_TIN_HIEU"));
        phanTu.srcObject = stream;
        await phanTu.play();
        if (!huy) {
          setVideo(phanTu);
          setTrangThai("SAN_SANG");
        }
      } catch (loi) {
        if (huy) return;
        const ten = (loi as DOMException).name;
        if (ten === "NotAllowedError" || ten === "SecurityError") setTrangThai("BI_TU_CHOI");
        else if (ten === "NotReadableError") setTrangThai("DANG_BAN");
        else setTrangThai("KHONG_CO");
      }
    })();

    return () => {
      huy = true;
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [lanThu]);

  const thuLai = useCallback(() => {
    setVideo(null);
    setTrangThai("DANG_KHOI_DONG");
    setLanThu((n) => n + 1);
  }, []);

  return { videoRef, video, trangThai, thuLai };
}