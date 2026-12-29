export const VERSION = "v1.7"; // 要和 CHANGELOG.md 最上面那一版相同
// slots：可以逛街的地區與大約時段，用來判斷店有沒有開
// stops：當天路線。at 是公開景點的座標；stores 是順路的店；picks 是幾選一的候選；spots 是這一站本身
// meal 是吃飯，不算進順序的號碼
// 這個檔案是公開的：不要寫訂位、確切時間或過夜的地方
const ECHO_BEACH = [-8.65481, 115.12489];
export const DAYS = [
  { date: "2026-12-30", label: "12/30", week: "三", place: "長谷", title: "抵達長谷", slots: [{ area: "canggu", from: "18:00", to: "24:00" }], stops: [
    { when: "晚上", name: "長谷散步、補日用品", at: [-8.64960, 115.13890], note: "先買水、零食、防蚊用品。", stores: ["junglegold-canggu", "mmart-batu-bolong"] },
    { when: "晚餐", name: "晚餐", meal: true, picks: ["crate-cafe", "varuna-warung"] },
  ] },
  { date: "2026-12-31", label: "12/31", week: "四", place: "長谷", title: "逛街、夕陽、跨年", slots: [{ area: "canggu", from: "00:00", to: "24:00" }], stops: [
    { when: "早餐", name: "早餐", meal: true, picks: ["sensorium", "crate-cafe", "baked-berawa", "copenhagen-cafe"] },
    { when: "白天", name: "Batu Bolong 街逛街", spots: ["batu-bolong-street"], at: [-8.6565, 115.1310], stores: ["sensatia-canggu", "isha-canggu"] },
    { when: "傍晚", name: "海灘看夕陽", spots: ["echo-beach"], at: ECHO_BEACH },
    { when: "晚上", name: "海灘跨年", spots: ["echo-beach"], at: ECHO_BEACH, note: "想看更多煙火、不怕人多，可以改去這裡：", picks: ["batu-bolong-beach"] },
  ] },
  { date: "2027-01-01", label: "1/1", week: "五", place: "長谷", title: "按摩、吃大餐", slots: [{ area: "canggu", from: "00:00", to: "24:00" }], stops: [
    { when: "早餐", name: "早餐", meal: true, picks: ["sensorium", "milu"] },
    { when: "下午", name: "按摩，順路買巧克力", at: [-8.66086, 115.14686], stores: ["onuka"], picks: ["koya-spa", "spring-spa"] },
    { when: "晚上", name: "晚餐" },
  ] },
  { date: "2027-01-02", label: "1/2", week: "六", place: "換區", title: "市集，然後到烏布", slots: [{ area: "canggu", from: "00:00", to: "12:00" }, { area: "ubud", from: "14:00", to: "24:00" }], stops: [
    { when: "早餐", name: "早餐", meal: true, picks: ["bread-basket", "hanaka-coffee"] },
    { when: "早上", name: "Love Anchor 市集", at: [-8.65182, 115.13374], stores: ["love-anchor"] },
    { when: "下午", name: "烏布市區逛街", at: [-8.50790, 115.26410], note: "藝術市場比較早關，先逛。", stores: ["ubud-art-market", "oemah-herborist", "junglegold-ubud", "secret-garden-ubud", "sensatia-ubud"] },
    { when: "晚餐", name: "晚餐", meal: true, picks: ["pison-ubud", "bebek-bengil", "clear-cafe"] },
  ] },
  { date: "2027-01-03", label: "1/3", week: "日", place: "烏布", title: "火山日出、瀑布、村落", slots: [{ area: "ubud", from: "12:00", to: "24:00" }], stops: [
    { when: "清晨", name: "巴杜爾火山日出", spots: ["batur"], at: [-8.23942, 115.37796] },
    { when: "上午", name: "Tukad Cepung 瀑布", spots: ["tukad-cepung"], at: [-8.44232, 115.38790] },
    { when: "上午", name: "Penglipuran 傳統村落", spots: ["penglipuran"], at: [-8.42235, 115.35931] },
    { when: "下午", name: "烏布散步採買", at: [-8.51184, 115.26448], note: "建議超市今天逛，最後一天只補漏買的。", stores: ["coco-ubud"] },
  ] },
  { date: "2027-01-04", label: "1/4", week: "一", place: "烏布", title: "泛舟、越野車", slots: [{ area: "ubud", from: "18:00", to: "24:00" }], stops: [
    { when: "上午", name: "阿勇河泛舟" },
    { when: "下午", name: "ATV 越野車" },
    { when: "晚餐", name: "晚餐", meal: true, picks: ["naughty-nuris-ubud", "merlins"] },
    { when: "晚上", name: "按摩" },
  ] },
  { date: "2027-01-05", label: "1/5", week: "二", place: "烏布", title: "最後採買、回家", slots: [{ area: "ubud", from: "00:00", to: "12:00" }], stops: [
    { when: "上午", name: "最後採買", at: [-8.52700, 115.26650], note: "時間很趕，先去最想逛的那家。", stores: ["bazaar-keramik", "falala-ubud", "pepito-peliatan"] },
    { when: "中午", name: "出發去機場" },
  ] },
];
export const AREA_NAME = { canggu: "長谷", ubud: "烏布", other: "不順路" };
