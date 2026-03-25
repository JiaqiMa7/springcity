
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/
import { GoogleGenAI, Type } from "@google/genai";
import { AIGoal, BuildingType, CityStats, Grid, NewsItem, Citizen, AnimationStyle, SocialSummary, Proposal } from "../types";
import { BUILDINGS } from "../constants";

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
const modelId = 'gemini-2.5-flash';

const handleGenAIError = (error: any, context: string) => {
    if (error.toString().includes('429') || error.status === 'RESOURCE_EXHAUSTED' || error.code === 429) {
        console.warn(`[Gemini] Rate limit exceeded in ${context}. Backing off.`);
    } else {
        console.error(`Error in ${context}:`, error);
    }
    return null;
};

// --- Citizen Creation ---

const citizenSchema = {
  type: Type.OBJECT,
  properties: {
    name: { type: Type.STRING, description: "A generated Chinese name based on the vibe." },
    personality: { type: Type.STRING, description: "A short personality summary (in Chinese)." },
    primaryColor: { type: Type.STRING, description: "Hex code of the dominant color from the image." },
    secondaryColor: { type: Type.STRING, description: "Hex code of the accent color." },
    isBehaviorValid: { type: Type.BOOLEAN, description: "True if the custom behavior is physically possible for a human and safe." },
    behaviorFeedback: { type: Type.STRING, description: "If invalid, why? If valid, brief confirmation (in Chinese)." },
    animationStyle: { 
      type: Type.STRING, 
      enum: ['sport', 'dance', 'relax', 'observe'],
      description: "Map behavior to: 'sport' (active/jumping), 'dance' (rhythmic/spinning), 'relax' (slow/stationary), 'observe' (looking around)." 
    },
    traits: {
      type: Type.OBJECT,
      description: "Personality traits scored 0.0 to 1.0",
      properties: {
        workAversion: { type: Type.NUMBER },
        greed: { type: Type.NUMBER },
        faith: { type: Type.NUMBER },
        gluttony: { type: Type.NUMBER },
        empathy: { type: Type.NUMBER },
        familyResponsibility: { type: Type.NUMBER },
        frugality: { type: Type.NUMBER },
      },
      required: ['workAversion', 'greed', 'faith', 'gluttony', 'empathy', 'familyResponsibility', 'frugality']
    }
  },
  required: ['name', 'personality', 'primaryColor', 'secondaryColor', 'isBehaviorValid', 'animationStyle', 'traits'],
};

export const createCitizenProfile = async (
  imageBase64: string | null, 
  description: string, 
  customBehavior: string
): Promise<Partial<Citizen> & { isBehaviorValid: boolean, behaviorFeedback: string } | null> => {
  
  const prompt = `
    Analyze the user input to create a citizen for a pixel-art Utopia simulation (Peach Blossom Spring theme).
    User Description: "${description}"
    Custom Behavior requested: "${customBehavior}"
    
    1. If an image is provided, extract the two dominant colors for their 3D avatar clothing.
    2. Analyze the Custom Behavior. Is it a realistic physical activity?
    3. Generate a Chinese Name and Personality.
    4. Map the behavior to one of the animation styles.
    5. Estimate personality traits (0.0 - 1.0) based on description.
    
    Return JSON.
  `;

  const parts: any[] = [{ text: prompt }];
  if (imageBase64) {
    parts.push({
      inlineData: {
        mimeType: "image/png",
        data: imageBase64.split(',')[1]
      }
    });
  }

  try {
    const response = await ai.models.generateContent({
      model: modelId,
      contents: { parts },
      config: {
        responseMimeType: "application/json",
        responseSchema: citizenSchema,
      },
    });

    if (response.text) {
      const data = JSON.parse(response.text);
      return {
        name: data.name,
        personality: data.personality,
        visuals: {
          primaryColor: data.primaryColor,
          secondaryColor: data.secondaryColor,
          heightMod: 0.9 + Math.random() * 0.2,
        },
        animationStyle: data.animationStyle as AnimationStyle,
        isBehaviorValid: data.isBehaviorValid,
        behaviorFeedback: data.behaviorFeedback,
        traits: data.traits,
      };
    }
  } catch (error) {
    return handleGenAIError(error, "createCitizenProfile");
  }
  return null;
};

// --- Diary Generation ---

const diarySchema = {
  type: Type.OBJECT,
  properties: {
    content: { type: Type.STRING, description: "A 1-2 sentence diary entry in Chinese." },
  },
};

export const generateDiaryEntry = async (citizen: Citizen, stats: CityStats): Promise<string | null> => {
  const mood = stats.happiness > 80 ? "ecstatic" : stats.happiness > 50 ? "content" : "depressed";
  
  // CRITICAL: Use lastActionDesc to ensure the diary is specific to the game state.
  const actionContext = citizen.lastActionDesc || citizen.customBehavior;

  const prompt = `
    Write a short diary entry (in Chinese) for ${citizen.name}.
    Personality: ${citizen.personality}.
    Role: ${citizen.familyRole || 'Resident'}.
    Context: Living in a "Peach Blossom Spring" Utopia.
    Current City Happiness: ${stats.happiness} (${mood}).
    Day: ${stats.day}.
    
    WHAT HAPPENED TODAY (MUST INCLUDE THIS): "${actionContext}"
    
    The entry should reflect how this specific action made them feel based on their personality.
  `;

  try {
    const response = await ai.models.generateContent({
      model: modelId,
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: diarySchema,
        temperature: 0.8,
      },
    });

    if (response.text) {
      return JSON.parse(response.text).content;
    }
  } catch (e) {
    return handleGenAIError(e, "generateDiaryEntry");
  }
  return null;
}

// --- Social Summary ---

const summarySchema = {
  type: Type.OBJECT,
  properties: {
    title: { type: Type.STRING, description: "A poetic 4-character Chinese idiom summarizing the state." },
    content: { type: Type.STRING, description: "A paragraph describing the collective mood and behavior of the society (in Chinese)." },
  },
  required: ['title', 'content'],
};

export const generateSocialSummary = async (citizens: Citizen[], stats: CityStats): Promise<SocialSummary | null> => {
    const recentDiaries = citizens
        .map(c => `${c.name} (${c.personality}) [Activity: ${c.currentActivity}]: ${c.diary[c.diary.length - 1]?.content || "No entry"}`)
        .slice(0, 5)
        .join("\n");

    const prompt = `
      You are the Historian of a Utopia (Peach Blossom Spring).
      Day: ${stats.day}.
      Avg Happiness: ${stats.happiness}.
      Burns Corp Funds: ${stats.burnsTreasury}.
      
      Recent Citizen Diaries:
      ${recentDiaries}

      Observe the collective behavior and mood. Write a "Social Chronicle" entry (in Chinese).
      If happiness is high, describe the harmony and beauty.
      If low, describe the underlying unrest or needs.
    `;

    try {
        const response = await ai.models.generateContent({
            model: modelId,
            contents: prompt,
            config: {
                responseMimeType: "application/json",
                responseSchema: summarySchema,
            },
        });

        if (response.text) {
            const data = JSON.parse(response.text);
            return {
                day: stats.day,
                title: data.title,
                content: data.content
            };
        }
    } catch (e) {
        return handleGenAIError(e, "generateSocialSummary");
    }
    return null;
};

// --- Goal Generation ---

const goalSchema = {
  type: Type.OBJECT,
  properties: {
    description: { type: Type.STRING, description: "Goal description in Chinese." },
    targetType: { type: Type.STRING, enum: ['population', 'money', 'building_count', 'happiness'] },
    targetValue: { type: Type.INTEGER },
    buildingType: { type: Type.STRING, enum: [BuildingType.Residential, BuildingType.Commercial, BuildingType.Industrial, BuildingType.School, BuildingType.Hospital, BuildingType.PeachTree] },
    reward: { type: Type.INTEGER },
  },
  required: ['description', 'targetType', 'targetValue', 'reward'],
};

export const generateCityGoal = async (stats: CityStats, grid: Grid): Promise<AIGoal | null> => {
  const prompt = `
    You are the Elder of the Peach Blossom Spring. 
    Current Stats - Happiness: ${stats.happiness}, Money: ${stats.money}, Pop: ${stats.population}.
    Generate a goal to improve the Utopia (in Chinese). 
    Encourage balance between nature (Peach Trees), culture (School), and livelihood.
  `;

  try {
    const response = await ai.models.generateContent({
      model: modelId,
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: goalSchema,
      },
    });

    if (response.text) {
      const goalData = JSON.parse(response.text) as Omit<AIGoal, 'completed'>;
      return { ...goalData, completed: false };
    }
  } catch (error) {
    return handleGenAIError(error, "generateCityGoal");
  }
  return null;
};

// --- Proposal Generation ---

const proposalSchema = {
  type: Type.OBJECT,
  properties: {
    details: { type: Type.STRING, description: "The proposal description (e.g. 'Build a new School to improve education')." },
    targetBuildingType: { 
      type: Type.STRING, 
      enum: Object.values(BuildingType).filter(t => t !== BuildingType.None && t !== BuildingType.Road),
      description: "The building being proposed."
    },
    reason: { type: Type.STRING, description: "Why this is needed." }
  },
  required: ['details', 'targetBuildingType', 'reason']
};

export const generateProposal = async (stats: CityStats): Promise<Partial<Proposal> | null> => {
  const prompt = `
    Analyze city stats: Happiness ${stats.happiness}, Population ${stats.population}, Money ${stats.money}, Food ${stats.food}, Tech ${stats.tech}.
    Propose a new infrastructure project (Building) that the citizens should vote on to improve the city.
    If happiness is low, maybe a Park or Bar. If Tech is low, a School or Library. If Food is low, a Farm.
    Return the proposal details in Chinese.
  `;

  try {
    const response = await ai.models.generateContent({
      model: modelId,
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: proposalSchema,
      },
    });

    if (response.text) {
       const data = JSON.parse(response.text);
       return {
           details: data.details,
           targetBuildingType: data.targetBuildingType,
           id: Date.now().toString(),
       };
    }
  } catch (error) {
    return handleGenAIError(error, "generateProposal");
  }
  return null;
};

// --- News Feed ---

const newsSchema = {
  type: Type.OBJECT,
  properties: {
    text: { type: Type.STRING, description: "News/Rumor headline in Chinese." },
    type: { type: Type.STRING, enum: ['positive', 'negative', 'neutral'] },
  },
  required: ['text', 'type'],
};

export const generateNewsEvent = async (stats: CityStats): Promise<NewsItem | null> => {
  const prompt = `
    Generate a rumor or news from the Peach Blossom Spring (in Chinese).
    Stats - Happiness: ${stats.happiness}, Day: ${stats.day}.
    Style: Poetic, rustic, or interesting daily life gossip.
  `;

  try {
    const response = await ai.models.generateContent({
      model: modelId,
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: newsSchema,
        temperature: 1.1,
      },
    });

    if (response.text) {
      const data = JSON.parse(response.text);
      return {
        id: Date.now().toString() + Math.random(),
        text: data.text,
        type: data.type,
      };
    }
  } catch (error) {
    return handleGenAIError(error, "generateNewsEvent");
  }
  return null;
};
