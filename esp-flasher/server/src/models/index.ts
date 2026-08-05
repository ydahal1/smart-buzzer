import { Hub } from "./Hub.js";
import { FlashRecord } from "./FlashRecord.js";
import { Pod } from "./Pod.js";

Hub.hasMany(FlashRecord, { foreignKey: "parentHubId", as: "flashRecords", onDelete: "SET NULL" });
FlashRecord.belongsTo(Hub, { foreignKey: "parentHubId", as: "parentHub", onDelete: "SET NULL" });
Hub.hasMany(Pod, { foreignKey: "parentHubId", as: "pods", onDelete: "SET NULL" });
Pod.belongsTo(Hub, { foreignKey: "parentHubId", as: "parentHub", onDelete: "SET NULL" });

export { Hub, FlashRecord, Pod };
export type { DeviceType, FlashStatus } from "./FlashRecord.js";
