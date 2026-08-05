import { DataTypes } from "sequelize";
import { sequelize } from "./database.js";

/** Lightweight startup migrations for installations created before a field existed. */
export async function runMigrations() {
  const queryInterface = sequelize.getQueryInterface();
  const tables = await queryInterface.showAllTables();
  if (!tables.includes("pods")) return;

  const columns = await queryInterface.describeTable("pods");
  if (!columns.name) {
    await queryInterface.addColumn("pods", "name", {
      type: DataTypes.STRING(9),
      allowNull: true,
    });
  }
}
