export type TrangThaiST1 = "CHO" | "DANG_GIU" | "XAC_NHAN" | "KHOANG_NGHI";

export type SuKienST1 =
  | { loai: "THONG_BAO"; noiDung: string }
  | { loai: "XOA_THONG_BAO" }
  | { loai: "PHAT_LENH_CHUP" };

export interface TuyChonST1 {
  thoiGianGiuOnDinhMs: number;
  khoangNghiMs: number;
  dungSaiMatCuChiMs: number; // cho phép mất cử chỉ ngắn do nhiễu mà không hủy tiến trình giữ
}

const thongBao = (noiDung: string): SuKienST1 => ({ loai: "THONG_BAO", noiDung });
const XOA: SuKienST1 = { loai: "XOA_THONG_BAO" };

export class MayTrangThaiST1 {
  trangThai: TrangThaiST1 = "CHO";
  tienTrinh = 0; // 0..1
  private tuyChon: TuyChonST1;
  private batDauGiu = 0;
  private lanMatDau: number | null = null;
  private hetNghi = 0;
  private canHaTay = false; // sau khoảng nghỉ phải hạ cử chỉ rồi mới chụp tiếp

  constructor(tuyChon: TuyChonST1) {
    this.tuyChon = tuyChon;
  }

  capNhatTuyChon(tuyChon: TuyChonST1) {
    this.tuyChon = tuyChon;
  }

  /** Gọi mỗi khung hình. tm: mốc thời gian (ms). */
  capNhat(tm: number, thayTay: boolean, dungCuChi: boolean): SuKienST1[] {
    const sk: SuKienST1[] = [];

    switch (this.trangThai) {
      case "CHO": {
        if (this.canHaTay) {
          if (!dungCuChi) this.canHaTay = false;
          else sk.push(thongBao("Hạ tay xuống rồi giơ lại để chụp tiếp"));
          if (this.canHaTay || dungCuChi) break;
        }
        if (!thayTay) {
          sk.push(thongBao("Đưa tay vào khung hình")); // T2 (E2)
        } else if (dungCuChi) {
          this.trangThai = "DANG_GIU"; // T3
          this.batDauGiu = tm;
          this.lanMatDau = null;
          this.tienTrinh = 0;
          sk.push(XOA);
        } else {
          sk.push(XOA);
        }
        break;
      }

      case "DANG_GIU": {
        if (dungCuChi) {
          this.lanMatDau = null;
        } else {
          this.lanMatDau ??= tm;
          if (tm - this.lanMatDau > this.tuyChon.dungSaiMatCuChiMs) {
            this.trangThai = "CHO"; // T4 (A2): giữ không ổn định
            this.tienTrinh = 0;
            break;
          }
        }
        this.tienTrinh = Math.min(1, (tm - this.batDauGiu) / this.tuyChon.thoiGianGiuOnDinhMs);
        if (this.tienTrinh >= 1) {
          // T5 -> XAC_NHAN (trạng thái tức thời) -> T6
          this.trangThai = "XAC_NHAN";
          sk.push({ loai: "PHAT_LENH_CHUP" });
          this.hetNghi = tm + this.tuyChon.khoangNghiMs; // batDauKhoangNghiMoi()
          this.trangThai = "KHOANG_NGHI";
          this.tienTrinh = 0;
          sk.push(XOA);
        }
        break;
      }

      case "KHOANG_NGHI": {
        if (tm >= this.hetNghi) {
          this.trangThai = "CHO"; // T8
          this.canHaTay = true;
          sk.push(XOA);
        } else if (dungCuChi) {
          sk.push(thongBao("Vui lòng chờ")); // T7 (E3)
        } else {
          sk.push(XOA);
        }
        break;
      }

      default:
        break;
    }
    return sk;
  }
}