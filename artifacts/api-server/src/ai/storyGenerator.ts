import { openai } from "@workspace/integrations-openai-ai-server";
import { prisma } from "../lib/prisma.js";

const MODEL = "gpt-5.2";

export interface StoryInput {
  projectId: string;
  outlineId: string;
}

export interface GeneratedStory {
  content: string;
  wordCount: number;
  outlineTitle: string;
}

function buildPrompt(outline: {
  title: string;
  concept: string;
  characters: string;
  conflict: string;
  ending: string;
}): string {
  return `You are a professional fiction writer.

Write a complete short novel based on the outline below.

Title: ${outline.title}

Story Concept:
${outline.concept}

Characters:
${outline.characters}

Main Conflict:
${outline.conflict}

Ending Direction:
${outline.ending}

Requirements:
- Write between 1500 and 2500 words
- Use engaging storytelling
- Write in clear paragraphs
- Use strong emotional scenes
- Include dialogue
- Structure the story with beginning, middle, and end

Return only the story text.`;
}

export async function generateStory(input: StoryInput): Promise<GeneratedStory> {
  const { projectId, outlineId } = input;

  // Step 1: Fetch the selected outline from the database
  const outline = await prisma.outline.findUnique({
    where: { id: outlineId },
    select: {
      title: true,
      concept: true,
      characters: true,
      conflict: true,
      ending: true,
      projectId: true,
    },
  });

  if (!outline) {
    throw new Error(`Outline not found: ${outlineId}`);
  }

  if (outline.projectId !== projectId) {
    throw new Error(`Outline ${outlineId} does not belong to project ${projectId}`);
  }

  // Step 2: Build structured AI prompt
  const prompt = buildPrompt(outline);

  // Step 3: Send to OpenAI
  const response = await openai.chat.completions.create({
    model: MODEL,
    max_completion_tokens: 8192,
    messages: [
      {
        role: "user",
        content: prompt,
      },
    ],
  });

  // Step 4: Receive the generated story
  const content = response.choices[0]?.message?.content;
  if (!content || !content.trim()) {
    throw new Error("AI returned an empty story — please try again");
  }

  const wordCount = content.trim().split(/\s+/).filter(Boolean).length;

  return {
    content: content.trim(),
    wordCount,
    outlineTitle: outline.title,
  };
}
