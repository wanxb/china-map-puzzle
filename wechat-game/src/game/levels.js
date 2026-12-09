// Practice coverage and national paging share province IDs, with separate progress for each mode.
const chapters = [
  { id: "northeast", name: "东北", color: "#d9f0da", codes: ["230000", "220000", "210000"] },
  { id: "central", name: "华中", color: "#ffedc7", codes: ["410000", "420000", "430000"] },
  { id: "southwest", name: "西南", color: "#fce1d4", codes: ["510000", "500000", "520000", "530000", "540000"] },
  { id: "northwest", name: "西北", color: "#d8ecfa", codes: ["650000", "620000", "630000", "640000", "610000"] },
  { id: "east", name: "华东", color: "#ebdef5", codes: ["370000", "320000", "310000", "340000", "330000", "360000"] },
  { id: "north", name: "华北", color: "#edf2cc", codes: ["150000", "140000", "130000", "110000", "120000"] },
  { id: "strait", name: "海峡两岸", color: "#d8efea", codes: ["350000", "710000"] },
  { id: "south", name: "华南", color: "#ffe6b7", codes: ["450000", "440000", "460000", "810000", "820000"] }
];
const first = ["230000", "370000", "420000", "510000", "530000", "650000"];
const all = first.concat(chapters.flatMap(chapter => chapter.codes).filter(code => !first.includes(code)));
const national = { id: "national", name: "拼全国", codes: all };

// Stable page boundaries keep a saved page index meaningful across launches.
function pagesFor(level) {
  if (level !== national) return [level.codes];
  const starts = [0, 6, 12, 18, 24, 29, 34];
  return starts.slice(1).map((end, i) => all.slice(starts[i], end));
}

module.exports = { chapters, national, pagesFor };
