export const VERSION = "v1.1"; // 要和 CHANGELOG.md 最上面那一版相同
// 每天可以逛街的地區與時段（依行程空檔）
export const DAYS = [
  { date: "2026-12-30", label: "12/30", week: "三", place: "長谷", slots: [{ area: "canggu", from: "17:30", to: "24:00" }] },
  { date: "2026-12-31", label: "12/31", week: "四", place: "長谷", slots: [{ area: "canggu", from: "00:00", to: "24:00" }] },
  { date: "2027-01-01", label: "1/1", week: "五", place: "長谷", slots: [{ area: "canggu", from: "00:00", to: "24:00" }] },
  { date: "2027-01-02", label: "1/2", week: "六", place: "長谷→烏布", slots: [{ area: "canggu", from: "00:00", to: "11:00" }, { area: "ubud", from: "14:00", to: "24:00" }] },
  { date: "2027-01-03", label: "1/3", week: "日", place: "烏布", slots: [{ area: "ubud", from: "12:00", to: "24:00" }] },
  { date: "2027-01-04", label: "1/4", week: "一", place: "烏布", slots: [{ area: "ubud", from: "17:00", to: "24:00" }] },
  { date: "2027-01-05", label: "1/5", week: "二", place: "烏布", slots: [{ area: "ubud", from: "00:00", to: "11:30" }] },
];
export const AREA_NAME = { canggu: "長谷", ubud: "烏布", other: "不順路" };
