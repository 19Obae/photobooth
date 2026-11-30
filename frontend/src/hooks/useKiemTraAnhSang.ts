import { useEffect, useState } from "react";

const MAU_W = 64;
const MAU_H = 36;
const CHU_KY_MS = 500;
const NGUONG_YEU = 60;
const NGUONG_DU = 80;

/** SF05: kiểm tra độ sáng môi trường từ chính khung hình webcam */
export function useKiemTraAnhSang(video: HTMLVideoElement | null) {
  const [anhSangYeu, setAnhSangYeu] = useState(false);
  const [doSang, setDoSang] = useState(0);

  useEffect(() => {
    if (!video) return;
    const canvas = document.createElement("canvas");
    canvas.width = MAU_W;
    canvas.height = MAU_H;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return;

    let yeu = false;
    const id = window.setInterval(() => {
      if (video.readyState < 2 || video.videoWidth === 0) return;
      try {
        ctx.drawImage(video, 0, 0, MAU_W, MAU_H);
        const { data } = ctx.getImageData(0, 0, MAU_W, MAU_H);
        let tong = 0;
        for (let i = 0; i < data.length; i += 4) {
          tong += 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
        }
        const sang = tong / (data.length / 4);

        if (!yeu && sang < NGUONG_YEU) yeu = true;
        else if (yeu && sang > NGUONG_DU) yeu = false;

        setDoSang(Math.round(sang));
        setAnhSangYeu(yeu);
      } catch (loi) {
        console.error("Không đo được độ sáng:", loi);
      }
    }, CHU_KY_MS);

    return () => window.clearInterval(id);
  }, [video]);

  return { anhSangYeu, doSang };
}