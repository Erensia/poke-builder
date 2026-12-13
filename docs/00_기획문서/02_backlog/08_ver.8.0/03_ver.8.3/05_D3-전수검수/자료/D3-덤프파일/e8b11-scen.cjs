const fs = require("fs");
const table = fs.readFileSync(process.env.E8TABLE, "utf8");
const abId = {}; for (const m of table.matchAll(/^\| ([^|\s]+) \| `([a-z]+)` \|/gm)) abId[m[1]] = m[2];
const AB = (ko) => [ko, abId[ko]];
const M = (sp, ab, moves, item = null) => ({ sp, ab, moves, item });
const SLAM = ["누르기", "Body Slam"]; const SNOR = ["잠만보", "Snorlax"], GAR = ["한카리아스", "Garchomp"], SPL = ["잠꼬대", "Sleep Talk"], SAP = ["힘흡수", "Strength Sap"], REST = ["잠자기", "Rest"];
const CTL = AB("먹보");
const S = [{ id: "sap-minus6", a: [Object.assign(M(GAR, CTL, [SAP]), { half: true }), M(SNOR, CTL, [SPL])], d: [M(SNOR, CTL, [SLAM]), M(SNOR, CTL, [SPL])], plan: [[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0]], acc6: true }];
module.exports = { S };
