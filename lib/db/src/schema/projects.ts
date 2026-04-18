import { pgTable, text, serial, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const projectsTable = pgTable("projects", {
  id: serial("id").primaryKey(),
  idea: text("idea").notNull(),
  genre: text("genre"),
  title: text("title"),
  subtitle: text("subtitle"),
  step: text("step").notNull().default("idea"),
  selectedOutline: text("selected_outline"),
  outlines: text("outlines"),
  story: text("story"),
  keywords: text("keywords"),
  description: text("description"),
  coverPrompt: text("cover_prompt"),
  coverImageUrl: text("cover_image_url"),
  chapters: text("chapters"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const insertProjectSchema = createInsertSchema(projectsTable).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertProject = z.infer<typeof insertProjectSchema>;
export type Project = typeof projectsTable.$inferSelect;
