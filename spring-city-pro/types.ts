

/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/
export enum BuildingType {
  None = 'None',
  Road = 'Road',
  Residential = 'Residential',
  Commercial = 'Commercial',
  Industrial = 'Industrial',
  School = 'School',
  Hospital = 'Hospital',
  PeachTree = 'PeachTree',
  Farm = 'Farm',     // Food source
  Bar = 'Bar',       // Leisure
  Library = 'Library', // Tech
  Church = 'Church', // Religion
  Supermarket = 'Supermarket', // Kwik-E-Mart
  Playground = 'Playground', // Kids (Small 2x2)
  OperaHouse = 'OperaHouse', // Maslow Tier 3: Self-Actualization
  Park = 'Park', // Large infrastructure
  Plaza = 'Plaza', // New: 2x2 Civil Square
  BotanicalGarden = 'BotanicalGarden', // New: 3x3 Nature
  Mountain = 'Mountain', // Surrounding mountains
  HighMountain = 'HighMountain', // New: 3x3 Landmark Mountain
  Cinema = 'Cinema', // Leisure
  PowerPlant = 'PowerPlant', // Industrial/Tech
  TrackField = 'TrackField', // 5x7 Sports
  BasketballCourt = 'BasketballCourt', // 3x4 Sports
  SoccerField = 'SoccerField', // 4x5 Sports
  Museum = 'Museum', // New: Night at the Museum 7x5
  Bamboo = 'Bamboo', // New: Bamboo Forest
  TaoistTemple = 'TaoistTemple', // New: Taoist Temple
}

export type WeatherType = 'Sunny' | 'Cloudy' | 'Rainy' | 'Snowy';
export type SeasonType = 'Spring' | 'Summer' | 'Autumn' | 'Winter';

export interface BuildingConfig {
  type: BuildingType;
  cost: number;
  name: string;
  description: string;
  color: string; 
  popGen: number; 
  incomeGen: number; 
  happinessGen: number;
  foodGen?: number; // New: Food generation
  techGen?: number; // New: Tech generation
  width: number; // Width in tiles (x-axis)
  depth: number; // Depth in tiles (y-axis)
}

export interface TileData {
  x: number;
  y: number;
  buildingType: BuildingType;
  variant?: number; // 0: Default, 1: Small, 2: Medium, 3: Large/Mansion
  isAnchor?: boolean; // If true, render the building here. If false but buildingType != None, it's part of a larger building.
}

export type Grid = TileData[][];

export interface CityStats {
  money: number;
  population: number;
  happiness: number; 
  day: number;
  timeOfDay: number; // 0.0 - 1.0 (0 = Midnight, 0.25 = Sunrise, 0.5 = Noon, 0.75 = Sunset)
  food: number; // New: Food storage
  tech: number; // New: Technology points
  burnsTreasury: number; // Independent economy for Burns
  lastFoodImportDay: number; // Track import cooldown
  weather: WeatherType;
  season: SeasonType;
}

export interface DiaryEntry {
  day: number;
  content: string;
}

export type AnimationStyle = 'sport' | 'dance' | 'relax' | 'observe';

export interface PersonalityTraits {
  workAversion: number; // 0-1: Higher means hates working
  greed: number;        // 0-1: Higher means gains more happiness from money
  faith: number;        // 0-1: Higher means needs Church
  gluttony: number;     // 0-1: Higher means loses happiness fast when hungry
  empathy: number;      // 0-1: Higher means votes for public good (School/Hospital)
  familyResponsibility: number; // 0-1: Higher means prioritizes family/shopping over fun
  frugality: number;    // 0-1: Higher means loses happiness when spending money
}

export interface Citizen {
  id: string;
  name: string;
  age: number;        
  familyId: string;   
  familyRole?: string;
  personality: string; 
  traits: PersonalityTraits;
  visuals: {
    primaryColor: string;
    secondaryColor: string;
    heightMod: number; 
  };
  customBehavior: string;
  animationStyle: AnimationStyle;
  happiness: number;
  diary: DiaryEntry[];
  currentActivity?: string; 
  lastActionDesc?: string;
  activityCooldown?: number; // New: Blocks AI changes to ensure travel/task completion
  job?: BuildingType;
  isWorker?: boolean; // If true, obligated to work 9-5
  relationships: Record<string, number>; // citizenId -> affinity (-100 to 100)
}

export interface FamilyData {
  id: string;
  money: number;
  groceryNeeds: number; // 0-100, 100 means need food urgently
  lastShoppingDay: number;
  happiness: number; // Aggregate happiness
  gardenLevel: number; // 0-100. 0=Weeds, 100=Perfect
  homeX?: number; // Location of their house for gardening
  homeY?: number;
}

export interface IndividualVote {
  citizenId: string;
  citizenName: string;
  choice: 'yes' | 'no' | BuildingType; // BuildingType for Nomination, Yes/No for Referendum
  reason: string;
}

export interface FamilyVote {
  familyId: string;
  familyChoice: 'yes' | 'no'; // The "Electoral Vote" of the family
  members: IndividualVote[]; // The breakdown
}

export interface Proposal {
  id: string;
  dayCreated: number;
  phase: 'nomination' | 'referendum'; // Day 1 = Nomination, Day 2 = Referendum
  
  // Nomination Data
  nominationTallies?: Record<string, number>; // BuildingType -> Count
  
  // Referendum Data
  targetBuildingType?: BuildingType; // The winner of nomination
  cost?: number;
  roadPath?: {x: number, y: number}[]; // If it's a road project, store the path here
  description?: string; // Specific description for the project (e.g. "Road to Burns Corp")

  // Results
  familyVotes?: FamilyVote[];
  
  status: 'active' | 'passed' | 'failed';
  details?: string;
}

export interface HoverInfo {
  type: 'citizen' | 'building';
  x?: number;
  y?: number;
  data: any;
}

export interface AIGoal {
  description: string;
  targetType: 'population' | 'money' | 'building_count' | 'happiness';
  targetValue: number;
  buildingType?: BuildingType; 
  reward: number;
  completed: boolean;
}

export interface NewsItem {
  id: string;
  text: string;
  type: 'positive' | 'negative' | 'neutral' | 'chat'; // Added chat type
  speakerA?: string;
  speakerB?: string;
}

export interface SocialSummary {
  day: number;
  title: string;
  content: string;
}