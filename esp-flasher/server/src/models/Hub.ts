import { DataTypes, Model, type InferAttributes, type InferCreationAttributes, type CreationOptional } from "sequelize";
import { sequelize } from "../config/database.js";

export class Hub extends Model<InferAttributes<Hub>, InferCreationAttributes<Hub>> {
  declare id: CreationOptional<number>;
  declare name: string;
  declare macAddress: string;
  declare firmwareVersion: string;
  declare lastFlashedAt: Date;
  declare createdAt: CreationOptional<Date>;
  declare updatedAt: CreationOptional<Date>;
}

Hub.init(
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    name: { type: DataTypes.STRING(80), allowNull: false },
    macAddress: { type: DataTypes.STRING(17), allowNull: false, unique: true },
    firmwareVersion: { type: DataTypes.STRING(32), allowNull: false },
    lastFlashedAt: { type: DataTypes.DATE, allowNull: false },
    createdAt: DataTypes.DATE,
    updatedAt: DataTypes.DATE,
  },
  { sequelize, tableName: "hubs", modelName: "Hub" },
);
