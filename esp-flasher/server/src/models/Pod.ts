import { DataTypes, Model, type InferAttributes, type InferCreationAttributes, type CreationOptional, type NonAttribute } from "sequelize";
import { sequelize } from "../config/database.js";
import type { Hub } from "./Hub.js";

export class Pod extends Model<InferAttributes<Pod>, InferCreationAttributes<Pod>> {
  declare id: CreationOptional<number>;
  declare name: string;
  declare macAddress: string;
  declare parentHubId: number | null;
  declare firmwareVersion: string;
  declare lastFlashedAt: Date;
  declare createdAt: CreationOptional<Date>;
  declare updatedAt: CreationOptional<Date>;
  declare parentHub?: NonAttribute<Hub | null>;
}

Pod.init(
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    name: { type: DataTypes.STRING(9), allowNull: true, unique: true },
    macAddress: { type: DataTypes.STRING(17), allowNull: false, unique: true },
    parentHubId: { type: DataTypes.INTEGER, allowNull: true },
    firmwareVersion: { type: DataTypes.STRING(32), allowNull: false },
    lastFlashedAt: { type: DataTypes.DATE, allowNull: false },
    createdAt: DataTypes.DATE,
    updatedAt: DataTypes.DATE,
  },
  { sequelize, tableName: "pods", modelName: "Pod" },
);
