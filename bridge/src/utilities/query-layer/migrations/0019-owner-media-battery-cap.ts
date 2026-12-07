import type { Migration } from "./migration.ts";

export const OWNER_MEDIA_BATTERY_CAP: Migration = {
  version: 19,
  name: "owner-media-battery-cap",
  statements: {
    sqlite: ["ALTER TABLE owner_media_change ADD COLUMN battery_cap INTEGER"],
    tsql: ["ALTER TABLE owner_media_change ADD battery_cap INT NULL"],
  },
};
