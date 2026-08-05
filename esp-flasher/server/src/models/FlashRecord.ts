import { DataTypes, Model, type InferAttributes, type InferCreationAttributes, type CreationOptional } from "sequelize";
import { sequelize } from "../config/database.js";

export type DeviceType = "hub" | "pod";
export type FlashStatus = "success" | "failed";

export class FlashRecord extends Model<InferAttributes<FlashRecord>, InferCreationAttributes<FlashRecord>> {
  declare id: CreationOptional<number>;
  declare deviceType: DeviceType;
  declare deviceMac: string | null;
  declare parentHubId: number | null;
  declare firmwareVersion: string;
  declare status: FlashStatus;
  declare errorMessage: string | null;
  declare createdAt: CreationOptional<Date>;
  declare updatedAt: CreationOptional<Date>;
}

FlashRecord.init(
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    deviceType: { type: DataTypes.STRING(8), allowNull: false },
    deviceMac: { type: DataTypes.STRING(17), allowNull: true },
    parentHubId: { type: DataTypes.INTEGER, allowNull: true },
    firmwareVersion: { type: DataTypes.STRING(32), allowNull: false },
    status: { type: DataTypes.STRING(8), allowNull: false },
    errorMessage: { type: DataTypes.TEXT, allowNull: true },
    createdAt: DataTypes.DATE,
    updatedAt: DataTypes.DATE,
  },
  { sequelize, tableName: "flash_records", modelName: "FlashRecord" },
);
