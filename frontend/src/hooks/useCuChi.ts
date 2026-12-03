import { useEffect, useRef, useState } from "react";
import { FilesetResolver, HandLandmarker, type NormalizedLandmark } from "@mediapipe/tasks-vision";
import { CAU_HINH_MAC_DINH, type CauHinhCuChi } from "../gesture/cauHinhCuChi";
import { MayTrangThaiST1, type TrangThaiST1, type TuyChonST1 } from "../gesture/mayTrangThaiST1";
import {
  phanLoaiCuChi,
  tinhDoChumToanBan,
  type KieuCuChi,
} from "../gesture/nhanDienCuChi";
import {
  demNgonGio,
  DUNG_SAI_MAT_TU_THE_MS,
  THOI_GIAN_GIU_CHON_KIEU_MS,
  type SoNgon,
} from "../gesture/nhanDienSoNgon"; // MỚI

export type TrangThaiAI = "DANG_TAI" | "SAN_SANG" | "LOI";

const DAO_NHAN_TAY = true; // webcam không lật gương nên nhãn Left/Right của MediaPipe bị đảo; nếu camera nhỏ hiện ngược thì đổi thành false
const NGUONG_TIN_CAY_NHAN_TAY = 0.6; // chỉ tin nhãn tay trái/phải khi mô hình đủ chắc chắn

/** Dữ liệu đổi mỗi khung hình: để trong ref, KHÔNG dùng state */
export interface ThongTinTay {
  diem: NormalizedLandmark[] | null;
  kieu: KieuCuChi;
  tienTrinh: number;
  doChum: number; // độ chụm toàn bàn tay (dùng cho zoom), mặc định 1
  tayTrai: boolean | null; // true = bàn tay trái của người dùng, null = chưa xác định
}

const layTuyChon = (c: CauHinhCuChi): TuyChonST1 => ({
  thoiGianGiuOnDinhMs: c.thoiGianGiuOnDinhMs,
  khoangNghiMs: c.khoangNghiGiuaHaiLanChupMs,
  dungSaiMatCuChiMs: 200,
});

export function useCuChi(
  video: HTMLVideoElement | null,
  onLenhChup: () => void,
  cauHinh: CauHinhCuChi = CAU_HINH_MAC_DINH,
  onChonKieu?: (soKhung: 3 | 4) => void, // MỚI: giữ 3 hoặc 4 ngón đủ lâu thì gọi
) {
  const [trangThaiAI, setTrangThaiAI] = useState<TrangThaiAI>("DANG_TAI");
  const [trangThaiST1, setTrangThaiST1] = useState<TrangThaiST1>("CHO");
  const [kieuCuChi, setKieuCuChi] = useState<KieuCuChi>("KHONG");
  const [thongBao, setThongBao] = useState("");
  const [coTay, setCoTay] = useState(false);
  const [fpsAI, setFpsAI] = useState(0);
  const [soNgonGiu, setSoNgonGiu] = useState<SoNgon>(0); // MỚI: đang giữ tư thế 3 hoặc 4 ngón
  const thongTinRef = useRef<ThongTinTay>({
    diem: null,
    kieu: "KHONG",
    tienTrinh: 0,
    doChum: 1,
    tayTrai: null,
  });
  const cbRef = useRef(onLenhChup);
  const cbKieuRef = useRef(onChonKieu); // MỚI
  const cauHinhRef = useRef(cauHinh);

  useEffect(() => {
    cbRef.current = onLenhChup;
    cbKieuRef.current = onChonKieu; // MỚI
    cauHinhRef.current = cauHinh;
  });

  useEffect(() => {
    if (!video) return;
    let huy = false;
    let landmarker: HandLandmarker | null = null;
    let idLap = 0;
    let lanCuoi = -1;
    let demAI = 0;
    let nhanTayOnDinh: boolean | null = null; // nhãn tay trái/phải đã ổn định (khung theo dõi điểm 0 giữ nhãn cũ)
    let mocAI = performance.now();
    const coRVFC = "requestVideoFrameCallback" in video;
    const may = new MayTrangThaiST1(layTuyChon(cauHinhRef.current));

    // MỚI: trạng thái chọn kiểu bằng số ngón
    let ngonDangGiu: SoNgon = 0;
    let batDauGiu = 0;
    let lanKhopCuoi = 0;
    let daKichHoat = false;
    const capNhatChonKieu = (tm: number, soNgon: SoNgon) => {
      if (soNgon !== 0 && soNgon === ngonDangGiu) {
        lanKhopCuoi = tm;
        if (!daKichHoat && tm - batDauGiu >= THOI_GIAN_GIU_CHON_KIEU_MS) {
          daKichHoat = true; // mỗi lần giữ chỉ đổi một lần, phải đổi tư thế hoặc hạ tay mới đổi tiếp
          cbKieuRef.current?.(soNgon);
        }
        return;
      }
      // nhận diện chớp tắt ngắn: vẫn coi là đang giữ tư thế cũ
      if (ngonDangGiu !== 0 && soNgon === 0 && tm - lanKhopCuoi < DUNG_SAI_MAT_TU_THE_MS) return;
      ngonDangGiu = soNgon;
      batDauGiu = tm;
      lanKhopCuoi = tm;
      daKichHoat = false;
    };

    const datLich = () => {
      idLap = coRVFC
        ? video.requestVideoFrameCallback((tm) => xuLy(tm))
        : requestAnimationFrame((tm) => xuLy(tm));
    };

    const xuLy = (tm: number) => {
      if (huy || !landmarker) return;
      try {
        if (video.readyState >= 2 && video.videoHeight > 0 && tm > lanCuoi) {
          lanCuoi = tm;
          const cfg = cauHinhRef.current;
          const tyLe = video.videoWidth / video.videoHeight;

          const kq = landmarker.detectForVideo(video, tm);
          const diem = kq.landmarks[0] ?? null;
          const nhan = kq.handedness?.[0]?.[0];
          if (!diem) {
            nhanTayOnDinh = null;
          } else if (nhan && nhan.score >= NGUONG_TIN_CAY_NHAN_TAY) {
            const laTrai = nhan.categoryName === "Left";
            nhanTayOnDinh = DAO_NHAN_TAY ? !laTrai : laTrai;
          }
          const kieu: KieuCuChi = diem ? phanLoaiCuChi(diem, tyLe) : "KHONG";

          // MỚI: 3 hoặc 4 ngón là lệnh chọn kiểu, không tính là zoom/vẽ/chụp
          const soNgon: SoNgon = diem ? demNgonGio(diem, tyLe) : 0;
          capNhatChonKieu(tm, soNgon);
          setSoNgonGiu(ngonDangGiu);
          const kieuDung: KieuCuChi = soNgon !== 0 ? "KHONG" : kieu;

          setCoTay(diem !== null);
          demAI++;
          if (tm - mocAI >= 1000) {
            setFpsAI(demAI);
            demAI = 0;
            mocAI = tm;
          }

          may.capNhatTuyChon(layTuyChon(cfg));
          const suKien = may.capNhat(tm, diem !== null, kieuDung === "CHUP");
          thongTinRef.current = {
            diem,
            kieu: kieuDung,
            tienTrinh: may.tienTrinh,
            doChum: diem ? tinhDoChumToanBan(diem, tyLe) : 1,
            tayTrai: nhanTayOnDinh,
          };

          setTrangThaiST1(may.trangThai);
          setKieuCuChi(kieuDung);
          for (const sk of suKien) {
            if (sk.loai === "THONG_BAO") setThongBao(sk.noiDung);
            else if (sk.loai === "XOA_THONG_BAO") setThongBao("");
            else cbRef.current(); // phatLenhChup()
          }
        }
      } catch (loi) {
        console.error("Lỗi nhận diện bàn tay:", loi);
        setTrangThaiAI("LOI");
        return;
      }
      datLich();
    };

    (async () => {
      try {
        const vision = await FilesetResolver.forVisionTasks(`${import.meta.env.BASE_URL}wasm`);
        const tao = (delegate: "GPU" | "CPU") =>
          HandLandmarker.createFromOptions(vision, {
            baseOptions: {
              modelAssetPath: `${import.meta.env.BASE_URL}models/hand_landmarker.task`,
              delegate,
            },
            runningMode: "VIDEO",
            numHands: 1,
            minHandDetectionConfidence: cauHinhRef.current.nguongNhanBietCuChi,
            minHandPresenceConfidence: cauHinhRef.current.nguongNhanBietCuChi,
            minTrackingConfidence: 0.7,
          });
        let lm: HandLandmarker;
        try {
          lm = await tao("GPU");
        } catch {
          lm = await tao("CPU");
        }
        if (huy) {
          lm.close();
          return;
        }
        landmarker = lm;
        setTrangThaiAI("SAN_SANG");
        datLich();
      } catch (loi) {
        console.error("Không tải được mô hình nhận diện:", loi);
        if (!huy) setTrangThaiAI("LOI");
      }
    })();

    return () => {
      huy = true;
      if (coRVFC) video.cancelVideoFrameCallback(idLap);
      else cancelAnimationFrame(idLap);
      landmarker?.close();
    };
  }, [video]);

  return { trangThaiAI, trangThaiST1, kieuCuChi, thongBao, thongTinRef, coTay, fpsAI, soNgonGiu };
}