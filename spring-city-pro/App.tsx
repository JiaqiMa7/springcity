
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/
import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Grid, TileData, BuildingType, CityStats, AIGoal, NewsItem, Citizen, SocialSummary, Proposal, HoverInfo, FamilyData, FamilyVote, IndividualVote, WeatherType, SeasonType } from './types';
import { GRID_SIZE, BUILDINGS, TICK_RATE_MS, INITIAL_MONEY, INITIAL_FOOD, FOOD_IMPORT_COST, FOOD_EXPORT_PRICE, FOOD_IMPORT_LIMIT, FOOD_IMPORT_COOLDOWN, FRIENDSHIP_THRESHOLD, CLOSE_FRIEND_THRESHOLD, SEASON_LENGTH, WEATHER_PROBABILITIES } from './constants';
import IsoMap from './components/IsoMap';
import UIOverlay from './components/UIOverlay';
import StartScreen from './components/StartScreen';
import CitizenCreator from './components/CitizenCreator';
import { generateCityGoal, generateNewsEvent, generateSocialSummary } from './services/geminiService';

// Grid Center
const CX = Math.floor(GRID_SIZE / 2);
const CY = Math.floor(GRID_SIZE / 2);

const HOUSE_LOCATIONS = {
    'simpson': { x: CX - 6, y: CY - 4 },
    'flanders': { x: CX - 9, y: CY - 4 },
    'moe': { x: CX + 11, y: CY + 6 }, // Moved to avoid Museum Road collision (Was CX+8)
    'burns': { x: GRID_SIZE - 6, y: 8 },
    'van_houten': { x: CX - 12, y: CY + 3 },
    'wiggum': { x: CX + 6, y: CY - 8 },
    'addams': { x: 5, y: 40 }, // Secluded
    'sanchez': { x: 40, y: 5 }, // Secluded
    'museum': { x: 35, y: 45 }, // Museum location
    'bolt': { x: CX - 10, y: CY + 16 }, // Lives near the track field
    'vincent': { x: 8, y: 48 }, // Near the Farms
    'jordan': { x: CX + 2, y: CY + 14 },
    'kobe': { x: CX - 2, y: CY + 14 },
    'larry': { x: 32, y: 42 }, // Small apartment near Museum
    'po': { x: 4, y: 7 }, // Lives in the Taoist Temple complex
};

const createInitialGrid = (): Grid => {
  const grid: Grid = [];
  for (let y = 0; y < GRID_SIZE; y++) {
    const row: TileData[] = [];
    for (let x = 0; x < GRID_SIZE; x++) {
      let type = BuildingType.None;
      
      // Strict Boundary Wall (Outermost layer is solid)
      const isStrictBoundary = x === 0 || x === GRID_SIZE - 1 || y === 0 || y === GRID_SIZE - 1;
      
      // Secondary Mountain Range (Inner layers have gaps for visual depth)
      const isInnerMountain = !isStrictBoundary && (x <= 2 || x >= GRID_SIZE - 3 || y <= 2 || y >= GRID_SIZE - 3);

      if (isStrictBoundary) {
          type = BuildingType.Mountain;
      } else if (isInnerMountain && Math.random() < 0.6) {
          // 60% chance of mountain in the second/third ring
          type = BuildingType.Mountain;
      }
      
      // Random sporadic hills further inside (rare)
      if (!isStrictBoundary && !isInnerMountain && (x <= 5 || x >= GRID_SIZE - 6 || y <= 5 || y >= GRID_SIZE - 6) && Math.random() < 0.1) {
           type = BuildingType.Mountain;
      }

      row.push({ x, y, buildingType: type, isAnchor: true });
    }
    grid.push(row);
  }

  const place = (x: number, y: number, type: BuildingType, variant: number = 0) => {
      const config = BUILDINGS[type];
      if (!config) return;
      if (x + config.width > GRID_SIZE || y + config.depth > GRID_SIZE) return;

      for (let dy = 0; dy < config.depth; dy++) {
          for (let dx = 0; dx < config.width; dx++) {
              grid[y + dy][x + dx] = {
                  x: x + dx, 
                  y: y + dy, 
                  buildingType: type, 
                  variant, 
                  isAnchor: (dx === 0 && dy === 0)
              };
          }
      }
  }

  const placeRoad = (x: number, y: number) => place(x, y, BuildingType.Road);
  const fillRectRoad = (x1: number, y1: number, x2: number, y2: number) => {
      for(let y=y1; y<=y2; y++) {
          for(let x=x1; x<=x2; x++) placeRoad(x,y);
      }
  }

  fillRectRoad(4, CY, GRID_SIZE-5, CY); // Don't overwrite mountains at edges
  fillRectRoad(CX, 4, CX, GRID_SIZE-5);

  place(CX - 6, CY - 10, BuildingType.Church); 
  place(CX - 10, CY + 8, BuildingType.School); 
  
  // Place Basketball Court next to School (Right Side)
  // School is 4x3 at x:-10, y:+8. Ends at x:-6, y:+11.
  // Court is 3x4. Place at x:-5, y:+8.
  place(CX - 5, CY + 8, BuildingType.BasketballCourt);
  // Add light (Road) next to Basketball Court (Front Right corner x:-2, y:+12 is road?)
  // Place specific road with lamp next to it
  placeRoad(CX - 2, CY + 9); 
  placeRoad(CX - 2, CY + 10); // More road to ensure connectivity
  
  // Place TrackField next to school (below it)
  place(CX - 10, CY + 12, BuildingType.TrackField); 

  place(CX - 14, CY + 8, BuildingType.Library); 
  place(CX + 4, CY - 4, BuildingType.Supermarket);
  place(CX - 4, CY - 8, BuildingType.Playground);

  const hSimp = HOUSE_LOCATIONS['simpson'];
  place(hSimp.x, hSimp.y, BuildingType.Residential, 3); 
  
  const hFland = HOUSE_LOCATIONS['flanders'];
  place(hFland.x, hFland.y, BuildingType.Residential, 2); 
  
  const hVan = HOUSE_LOCATIONS['van_houten'];
  place(hVan.x, hVan.y, BuildingType.Residential, 1); 

  const hWig = HOUSE_LOCATIONS['wiggum'];
  place(hWig.x, hWig.y, BuildingType.Residential, 1); 

  place(CX + 6, CY + 6, BuildingType.Bar); 
  const hMoe = HOUSE_LOCATIONS['moe'];
  place(hMoe.x, hMoe.y, BuildingType.Residential, 1); 

  place(GRID_SIZE - 12, 10, BuildingType.Industrial); 
  const hBurns = HOUSE_LOCATIONS['burns'];
  place(hBurns.x, hBurns.y, BuildingType.Residential, 4); 

  // New Houses
  const hAddams = HOUSE_LOCATIONS['addams'];
  place(hAddams.x, hAddams.y, BuildingType.Residential, 4); // Mansion
  // Road to Addams
  for(let x=4; x<6; x++) placeRoad(x, 40);

  const hSanchez = HOUSE_LOCATIONS['sanchez'];
  place(hSanchez.x, hSanchez.y, BuildingType.Residential, 1); // Garage house
  // Road to Sanchez
  for(let y=4; y<6; y++) placeRoad(40, y);

  // Museum Placement
  const hMuseum = HOUSE_LOCATIONS['museum'];
  place(hMuseum.x, hMuseum.y, BuildingType.Museum);
  // Road to Museum
  for(let y=CY; y<46; y++) placeRoad(38, y); // Connect vertical road near museum
  for(let x=35; x<42; x++) placeRoad(x, 44); // Horizontal road in front of museum

  for (let y=GRID_SIZE-16; y<GRID_SIZE-10; y++) {
      for(let x=10; x<16; x++) place(x, y, BuildingType.Farm);
  }

  // Vincent's Cottage (Near Farms)
  const hVincent = HOUSE_LOCATIONS['vincent'];
  place(hVincent.x, hVincent.y, BuildingType.Residential, 5); // Variant 5 is Rustic
  // Road to Vincent
  for(let y=48; y<50; y++) placeRoad(10, y);
  placeRoad(9, 48);

  // Jordan & Kobe Houses (Near Court)
  place(HOUSE_LOCATIONS['jordan'].x, HOUSE_LOCATIONS['jordan'].y, BuildingType.Residential, 1);
  place(HOUSE_LOCATIONS['kobe'].x, HOUSE_LOCATIONS['kobe'].y, BuildingType.Residential, 1);

  // Larry's Apartment
  place(HOUSE_LOCATIONS['larry'].x, HOUSE_LOCATIONS['larry'].y, BuildingType.Residential, 1);

 // --- NEW: Taoist Retreat Layout (Back Left Corner) ---
  // 1. Clear Area for the large landscape
  for(let y=1; y<12; y++) {
      for(let x=1; x<12; x++) {
          grid[y][x] = { x, y, buildingType: BuildingType.None, isAnchor: true };
      }
  }

  // 2. High Mountain (3x3) placed deeper in the corner
  place(2, 2, BuildingType.HighMountain);

  // 3. Taoist Temple (2x2) placed in front of the mountain
  place(3, 6, BuildingType.TaoistTemple);

  // 4. Dense Bamboo Forest surrounding them
  for(let y=1; y<11; y++) {
      for(let x=1; x<10; x++) {
          // Check if spot is empty (not occupied by mountain or temple)
          if (grid[y][x].buildingType === BuildingType.None) {
            // Leave a small path to the temple entrance
              if (x === 3 && y === 8) {
                  placeRoad(x, y); // Path leading in
                  continue;
              }
              if (x === 3 && y === 9) {
                  placeRoad(x, y); // Connection to main road?
                  continue;
              }
              // 85% chance for bamboo to make it natural but dense
              if (Math.random() < 0.85) place(x, y, BuildingType.Bamboo);
          }
      }
  }

  return grid;
};

const MUSEUM_EXHIBITS: Citizen[] = [
    {
        id: 'dumdum', name: '复活节岛石像 (Dum Dum)', age: 1000, familyId: 'museum', familyRole: 'Exhibit',
        personality: '只会要口香糖，脑袋很大。',
        traits: { workAversion: 1.0, greed: 1.0, faith: 0.0, gluttony: 1.0, empathy: 0.1, familyResponsibility: 0.0, frugality: 0.0 },
        visuals: { primaryColor: '#9ca3af', secondaryColor: '#9ca3af', heightMod: 1.5 },
        customBehavior: '要糖吃', animationStyle: 'observe', happiness: 50, diary: [], relationships: {},
    },
    {
        id: 'roosevelt', name: '罗斯福 (Teddy)', age: 60, familyId: 'museum', familyRole: 'Exhibit',
        personality: '英勇，充满领导力，喜欢探险。',
        traits: { workAversion: 0.0, greed: 0.1, faith: 0.5, gluttony: 0.2, empathy: 0.9, familyResponsibility: 1.0, frugality: 0.5 },
        visuals: { primaryColor: '#d4d4d4', secondaryColor: '#78350f', heightMod: 1.1 },
        customBehavior: '骑马', animationStyle: 'sport', happiness: 90, diary: [], relationships: {},
    },
    {
        id: 'rexy', name: '雷克斯 (Rexy)', age: 65000000, familyId: 'museum', familyRole: 'Exhibit',
        personality: '看起来凶猛，其实像只小狗，喜欢玩骨头。',
        traits: { workAversion: 0.0, greed: 0.0, faith: 0.0, gluttony: 0.8, empathy: 0.5, familyResponsibility: 0.0, frugality: 0.0 },
        visuals: { primaryColor: '#e5e7eb', secondaryColor: '#e5e7eb', heightMod: 1.5 },
        customBehavior: '摇尾巴', animationStyle: 'dance', happiness: 90, diary: [], relationships: {},
    },
    {
        id: 'octavius', name: '屋大维 (Octavius)', age: 30, familyId: 'museum', familyRole: 'Exhibit',
        personality: '罗马将军，非常微小但非常自信。',
        traits: { workAversion: 0.0, greed: 0.4, faith: 0.5, gluttony: 0.2, empathy: 0.4, familyResponsibility: 1.0, frugality: 0.2 },
        visuals: { primaryColor: 'gold', secondaryColor: 'red', heightMod: 0.5 },
        customBehavior: '指挥军队', animationStyle: 'sport', happiness: 80, diary: [], relationships: {},
    },
    {
        id: 'jedediah', name: '杰迪戴亚 (Jedediah)', age: 30, familyId: 'museum', familyRole: 'Exhibit',
        personality: '狂野西部牛仔，不喜欢被叫小个子。',
        traits: { workAversion: 0.1, greed: 0.3, faith: 0.1, gluttony: 0.3, empathy: 0.5, familyResponsibility: 0.6, frugality: 0.3 },
        visuals: { primaryColor: '#4b5563', secondaryColor: '#78350f', heightMod: 0.5 },
        customBehavior: '开枪', animationStyle: 'sport', happiness: 80, diary: [], relationships: {},
    },
    {
        id: 'attila', name: '阿提拉 (Attila)', age: 40, familyId: 'museum', familyRole: 'Exhibit',
        personality: '匈奴王，外表可怕内心脆弱，喜欢拥抱。',
        traits: { workAversion: 0.2, greed: 0.5, faith: 0.2, gluttony: 0.6, empathy: 0.8, familyResponsibility: 0.4, frugality: 0.1 },
        visuals: { primaryColor: '#713f12', secondaryColor: '#1f2937', heightMod: 1.2 },
        customBehavior: '咆哮', animationStyle: 'observe', happiness: 70, diary: [], relationships: {},
    }
];

const INITIAL_CITIZENS: Citizen[] = [
    // --- The Dragon Warrior ---
    {
        id: 'po', name: '阿宝 (Po)', age: 25, familyId: 'dragon_warrior', familyRole: 'Hero',
        personality: '义薄云天，乐于助人，但非常贪吃。神龙大侠。',
        traits: { workAversion: 0.3, greed: 0.1, faith: 0.8, gluttony: 1.0, empathy: 1.0, familyResponsibility: 0.8, frugality: 0.2 },
        visuals: { primaryColor: '#ffffff', secondaryColor: '#000000', heightMod: 1.3 }, // Panda Colors
        customBehavior: '修炼内功', animationStyle: 'sport', happiness: 90, diary: [], relationships: {}
    },
    // --- Larry Daley ---
    {
        id: 'larry', name: '赖瑞 (Larry)', age: 35, familyId: 'daley', familyRole: 'Guardian',
        personality: '尽职尽责的夜班守卫，同时也守护着孩子们的安全。',
        traits: { workAversion: 0.1, greed: 0.2, faith: 0.3, gluttony: 0.2, empathy: 0.9, familyResponsibility: 0.9, frugality: 0.6 },
        visuals: { primaryColor: '#1e3a8a', secondaryColor: '#171717', heightMod: 1.0 }, // Security Uniform Blue
        customBehavior: '巡逻', animationStyle: 'observe', happiness: 85, diary: [], relationships: {},
        job: BuildingType.Museum
    },
    // --- Vincent (The Painter) ---
    {
        id: 'vincent', name: '文森特 (Vincent)', age: 37, familyId: 'van_gogh', familyRole: 'Artist',
        personality: '忧郁的画家，眼中燃烧着星空的火焰。',
        traits: { workAversion: 0.7, greed: 0.1, faith: 0.8, gluttony: 0.2, empathy: 0.9, familyResponsibility: 0.2, frugality: 0.8 },
        visuals: { primaryColor: '#1e3a8a', secondaryColor: '#fcd34d', heightMod: 1.0 },
        customBehavior: '户外写生', animationStyle: 'observe', happiness: 50, diary: [], relationships: {}
    },
    // --- The Mystery Runner ---
    {
        id: 'bolt', name: '博尔特 (Bolt)', age: 30, familyId: 'bolt', familyRole: 'Athlete',
        personality: '不知疲倦的跑者，沉默寡言，坚毅。',
        traits: { workAversion: 0.0, greed: 0.0, faith: 0.5, gluttony: 0.1, empathy: 0.8, familyResponsibility: 0.0, frugality: 0.8 },
        visuals: { primaryColor: '#fbbf24', secondaryColor: '#10b981', heightMod: 1.1 }, // Jamaica colors
        customBehavior: '冲刺训练', animationStyle: 'sport', happiness: 95, diary: [], relationships: {}
    },
    // --- The Basketball Stars ---
    {
        id: 'jordan', name: '乔丹 (MJ)', age: 23, familyId: 'bulls', familyRole: 'Legend',
        personality: '篮球之神，求胜欲极强，喜欢喷垃圾话。',
        traits: { workAversion: 0.0, greed: 0.3, faith: 0.2, gluttony: 0.1, empathy: 0.3, familyResponsibility: 0.5, frugality: 0.5 },
        visuals: { primaryColor: '#ef4444', secondaryColor: '#1a1a1a', heightMod: 1.15 }, // Red Jersey
        customBehavior: '单挑', animationStyle: 'sport', happiness: 90, diary: [], relationships: {}
    },
    {
        id: 'kobe', name: '科比 (Mamba)', age: 24, familyId: 'lakers', familyRole: 'Legend',
        personality: '黑曼巴精神，偏执的努力家。',
        traits: { workAversion: 0.0, greed: 0.3, faith: 0.3, gluttony: 0.1, empathy: 0.4, familyResponsibility: 0.6, frugality: 0.5 },
        visuals: { primaryColor: '#a855f7', secondaryColor: '#facc15', heightMod: 1.12 }, // Purple/Gold Jersey
        customBehavior: '凌晨四点训练', animationStyle: 'sport', happiness: 90, diary: [], relationships: {}
    },
    {
        id: 'apu', name: '阿普 (Apu)', age: 35, familyId: 'nahasapeemapetilon', familyRole: 'Owner',
        personality: '勤奋，信仰虔诚，素食主义。',
        traits: { workAversion: 0.0, greed: 0.6, faith: 0.9, gluttony: 0.1, empathy: 0.5, familyResponsibility: 0.9, frugality: 0.8 },
        visuals: { primaryColor: '#16a34a', secondaryColor: '#fde047', heightMod: 1.0 },
        customBehavior: '工作96小时', animationStyle: 'observe', happiness: 75, diary: [], relationships: {},
        job: BuildingType.Supermarket, isWorker: true
    },
    {
        id: 'moe', name: '西斯拉克 (Moe)', age: 45, familyId: 'szyslak', familyRole: 'Owner',
        personality: '愤世嫉俗，但在乎他的酒吧。',
        traits: { workAversion: 0.4, greed: 0.7, faith: 0.1, gluttony: 0.3, empathy: 0.2, familyResponsibility: 0.1, frugality: 0.5 },
        visuals: { primaryColor: '#1e293b', secondaryColor: '#fff', heightMod: 1.0 },
        customBehavior: '擦拭吧台', animationStyle: 'observe', happiness: 60, diary: [], relationships: {},
        job: BuildingType.Bar
    },
    {
        id: 'ned', name: '弗兰德 (Ned)', age: 60, familyId: 'flanders', familyRole: 'Father',
        personality: '极度虔诚，总是友好的邻居。',
        traits: { workAversion: 0.1, greed: 0.1, faith: 1.0, gluttony: 0.2, empathy: 0.9, familyResponsibility: 1.0, frugality: 0.4 },
        visuals: { primaryColor: '#16a34a', secondaryColor: '#f472b6', heightMod: 1.1 },
        customBehavior: '祷告', animationStyle: 'relax', happiness: 90, diary: [], relationships: {},
    },
    {
        id: 'rod', name: '罗德 (Rod)', age: 12, familyId: 'flanders', familyRole: 'Son',
        personality: '单纯，害怕上帝。',
        traits: { workAversion: 0.2, greed: 0.0, faith: 0.9, gluttony: 0.2, empathy: 0.6, familyResponsibility: 0.5, frugality: 0.1 },
        visuals: { primaryColor: '#bae6fd', secondaryColor: '#fff', heightMod: 0.7 },
        customBehavior: '读圣经', animationStyle: 'observe', happiness: 85, diary: [], relationships: {},
    },
    {
        id: 'todd', name: '托德 (Todd)', age: 10, familyId: 'flanders', familyRole: 'Son',
        personality: '跟随哥哥，也害怕上帝。',
        traits: { workAversion: 0.2, greed: 0.0, faith: 0.9, gluttony: 0.2, empathy: 0.5, familyResponsibility: 0.5, frugality: 0.1 },
        visuals: { primaryColor: '#bae6fd', secondaryColor: '#fff', heightMod: 0.65 },
        customBehavior: '唱赞美诗', animationStyle: 'dance', happiness: 85, diary: [], relationships: {},
    },
    {
        id: 'burns', name: '伯恩斯 (Burns)', age: 104, familyId: 'burns_corp', familyRole: 'Boss',
        personality: '贪婪，邪恶，脆弱。',
        traits: { workAversion: 1.0, greed: 1.0, faith: 0.0, gluttony: 0.1, empathy: 0.0, familyResponsibility: 0.0, frugality: 0.9 },
        visuals: { primaryColor: '#0d9488', secondaryColor: '#fde047', heightMod: 0.9 },
        customBehavior: '数钱', animationStyle: 'observe', happiness: 99, diary: [], relationships: {},
        job: BuildingType.Industrial
    },
    {
        id: 'smithers', name: '史密瑟斯 (Smithers)', age: 40, familyId: 'burns_corp', familyRole: 'Assistant',
        personality: '忠诚，暗恋老板。',
        traits: { workAversion: 0.2, greed: 0.3, faith: 0.0, gluttony: 0.2, empathy: 0.4, familyResponsibility: 0.8, frugality: 0.2 },
        visuals: { primaryColor: '#166534', secondaryColor: '#713f12', heightMod: 1.05 },
        customBehavior: '侍奉老板', animationStyle: 'relax', happiness: 70, diary: [], relationships: {},
        job: BuildingType.Industrial, isWorker: true
    },
    {
        id: 'simpson_homer', name: '侯莫 (Homer)', age: 39, familyId: 'simpson', familyRole: 'Father',
        personality: '乐天派，懒惰贪吃。',
        traits: { workAversion: 0.9, greed: 0.6, faith: 0.1, gluttony: 0.9, empathy: 0.3, familyResponsibility: 0.4, frugality: 0.2 },
        visuals: { primaryColor: '#FFFFFF', secondaryColor: '#4285F4', heightMod: 1.0 },
        customBehavior: '吃甜甜圈', animationStyle: 'relax', happiness: 85, diary: [], relationships: {},
        job: BuildingType.Industrial, isWorker: true
    },
    {
        id: 'simpson_marge', name: '玛奇 (Marge)', age: 36, familyId: 'simpson', familyRole: 'Mother',
        personality: '温柔耐心，顾家。',
        traits: { workAversion: 0.2, greed: 0.3, faith: 0.4, gluttony: 0.3, empathy: 0.9, familyResponsibility: 1.0, frugality: 0.7 },
        visuals: { primaryColor: '#a3e635', secondaryColor: '#2563eb', heightMod: 1.2 },
        customBehavior: '购物', animationStyle: 'observe', happiness: 90, diary: [], relationships: {},
    },
    {
        id: 'simpson_bart', name: '巴特 (Bart)', age: 10, familyId: 'simpson', familyRole: 'Son',
        personality: '淘气包。',
        traits: { workAversion: 0.8, greed: 0.2, faith: 0.0, gluttony: 0.5, empathy: 0.1, familyResponsibility: 0.1, frugality: 0.0 },
        visuals: { primaryColor: '#f97316', secondaryColor: '#3b82f6', heightMod: 0.8 },
        customBehavior: '玩滑板', animationStyle: 'sport', happiness: 88, diary: [], relationships: {},
    },
    {
        id: 'simpson_lisa', name: '丽萨 (Lisa)', age: 8, familyId: 'simpson', familyRole: 'Daughter',
        personality: '天才少女。',
        traits: { workAversion: 0.1, greed: 0.1, faith: 0.1, gluttony: 0.1, empathy: 0.9, familyResponsibility: 0.6, frugality: 0.5 },
        visuals: { primaryColor: '#f97316', secondaryColor: '#f97316', heightMod: 0.78 },
        customBehavior: '吹萨克斯', animationStyle: 'dance', happiness: 80, diary: [], relationships: {},
    },
    {
        id: 'kirk', name: '柯克 (Kirk)', age: 40, familyId: 'van_houten', familyRole: 'Father',
        personality: '总是运气不好，有些焦虑。',
        traits: { workAversion: 0.4, greed: 0.3, faith: 0.2, gluttony: 0.4, empathy: 0.5, familyResponsibility: 0.6, frugality: 0.5 },
        visuals: { primaryColor: '#64748b', secondaryColor: '#94a3b8', heightMod: 1.0 },
        customBehavior: '叹气', animationStyle: 'observe', happiness: 50, diary: [], relationships: {},
        job: BuildingType.Industrial, isWorker: true
    },
    {
        id: 'luann', name: '露安 (Luann)', age: 38, familyId: 'van_houten', familyRole: 'Mother',
        personality: '独立，有点强势。',
        traits: { workAversion: 0.3, greed: 0.4, faith: 0.2, gluttony: 0.3, empathy: 0.6, familyResponsibility: 0.7, frugality: 0.4 },
        visuals: { primaryColor: '#f0abfc', secondaryColor: '#a855f7', heightMod: 1.05 },
        customBehavior: '购物', animationStyle: 'relax', happiness: 70, diary: [], relationships: {}
    },
    {
        id: 'milhouse', name: '米尔豪斯 (Milhouse)', age: 10, familyId: 'van_houten', familyRole: 'Son',
        personality: '巴特的跟班，容易过敏。',
        traits: { workAversion: 0.5, greed: 0.1, faith: 0.1, gluttony: 0.3, empathy: 0.8, familyResponsibility: 0.4, frugality: 0.2 },
        visuals: { primaryColor: '#fca5a5', secondaryColor: '#ef4444', heightMod: 0.8 },
        customBehavior: '被欺负', animationStyle: 'observe', happiness: 60, diary: [], relationships: {}
    },
    {
        id: 'clancy', name: '克兰西 (Clancy)', age: 42, familyId: 'wiggum', familyRole: 'Father',
        personality: '懒惰的警长，爱吃甜甜圈。',
        traits: { workAversion: 0.9, greed: 0.5, faith: 0.1, gluttony: 1.0, empathy: 0.4, familyResponsibility: 0.5, frugality: 0.2 },
        visuals: { primaryColor: '#1e3a8a', secondaryColor: '#facc15', heightMod: 1.1 },
        customBehavior: '吃甜甜圈', animationStyle: 'relax', happiness: 80, diary: [], relationships: {},
        job: BuildingType.Supermarket 
    },
    {
        id: 'sarah', name: '萨拉 (Sarah)', age: 40, familyId: 'wiggum', familyRole: 'Mother',
        personality: '安静，存在感低。',
        traits: { workAversion: 0.5, greed: 0.3, faith: 0.3, gluttony: 0.3, empathy: 0.5, familyResponsibility: 0.8, frugality: 0.5 },
        visuals: { primaryColor: '#e2e8f0', secondaryColor: '#94a3b8', heightMod: 1.0 },
        customBehavior: '发呆', animationStyle: 'observe', happiness: 75, diary: [], relationships: {}
    },
    {
        id: 'ralph', name: '拉尔夫 (Ralph)', age: 8, familyId: 'wiggum', familyRole: 'Son',
        personality: '天真，行为古怪。',
        traits: { workAversion: 1.0, greed: 0.0, faith: 0.0, gluttony: 0.5, empathy: 0.9, familyResponsibility: 0.1, frugality: 0.0 },
        visuals: { primaryColor: '#3b82f6', secondaryColor: '#ef4444', heightMod: 0.75 },
        customBehavior: '吃胶水', animationStyle: 'dance', happiness: 95, diary: [], relationships: {}
    },
    // --- The Addams Family ---
    {
        id: 'addams_gomez', name: '戈麦斯 (Gomez)', age: 45, familyId: 'addams', familyRole: 'Father',
        personality: '热情奔放，极其富有，深爱妻子。',
        traits: { workAversion: 0.0, greed: 0.1, faith: 0.3, gluttony: 0.5, empathy: 0.9, familyResponsibility: 1.0, frugality: 0.0 },
        visuals: { primaryColor: '#1a1a1a', secondaryColor: '#ffffff', heightMod: 0.95 },
        customBehavior: '击剑', animationStyle: 'sport', happiness: 95, diary: [], relationships: {}
    },
    {
        id: 'addams_morticia', name: '莫蒂西亚 (Morticia)', age: 42, familyId: 'addams', familyRole: 'Mother',
        personality: '优雅，哥特，痴迷于死亡。',
        traits: { workAversion: 0.3, greed: 0.1, faith: 0.8, gluttony: 0.2, empathy: 0.8, familyResponsibility: 1.0, frugality: 0.2 },
        visuals: { primaryColor: '#1a1a1a', secondaryColor: '#1a1a1a', heightMod: 1.1 },
        customBehavior: '剪玫瑰花刺', animationStyle: 'relax', happiness: 95, diary: [], relationships: {}
    },
    {
        id: 'addams_wednesday', name: '星期三 (Wednesday)', age: 10, familyId: 'addams', familyRole: 'Daughter',
        personality: '阴郁，毫无表情，喜欢危险实验。',
        traits: { workAversion: 0.1, greed: 0.2, faith: 0.0, gluttony: 0.1, empathy: 0.1, familyResponsibility: 0.4, frugality: 0.5 },
        visuals: { primaryColor: '#1a1a1a', secondaryColor: '#fff', heightMod: 0.8 },
        customBehavior: '折磨弟弟', animationStyle: 'observe', happiness: 80, diary: [], relationships: {}
    },
    {
        id: 'addams_pugsley', name: '帕斯利 (Pugsley)', age: 12, familyId: 'addams', familyRole: 'Son',
        personality: '容易受骗，喜欢被姐姐折磨。',
        traits: { workAversion: 0.5, greed: 0.5, faith: 0.1, gluttony: 0.8, empathy: 0.5, familyResponsibility: 0.5, frugality: 0.5 },
        visuals: { primaryColor: '#ffffff', secondaryColor: '#000000', heightMod: 0.85 },
        customBehavior: '玩炸药', animationStyle: 'sport', happiness: 85, diary: [], relationships: {}
    },
    {
        id: 'addams_fester', name: '费斯特叔叔 (Fester)', age: 50, familyId: 'addams', familyRole: 'Uncle',
        personality: '古怪，能导电。',
        traits: { workAversion: 0.8, greed: 0.2, faith: 0.2, gluttony: 0.6, empathy: 0.7, familyResponsibility: 0.8, frugality: 0.3 },
        visuals: { primaryColor: '#374151', secondaryColor: '#e5e7eb', heightMod: 1.0 },
        customBehavior: '点亮灯泡', animationStyle: 'dance', happiness: 90, diary: [], relationships: {}
    },
    // --- Rick & Morty ---
    {
        id: 'sanchez_rick', name: '瑞克 (Rick)', age: 70, familyId: 'sanchez', familyRole: 'Grandfather',
        personality: '疯狂科学家，愤世嫉俗，酗酒。',
        traits: { workAversion: 0.0, greed: 0.4, faith: 0.0, gluttony: 0.6, empathy: 0.0, familyResponsibility: 0.1, frugality: 0.1 },
        visuals: { primaryColor: '#a5f3fc', secondaryColor: '#fff', heightMod: 1.1 },
        customBehavior: '制造传送门', animationStyle: 'observe', happiness: 40, diary: [], relationships: {},
        job: BuildingType.Industrial // For Science!
    },
    {
        id: 'smith_morty', name: '莫蒂 (Morty)', age: 14, familyId: 'sanchez', familyRole: 'Grandson',
        personality: '焦虑，容易紧张，经常被瑞克拖累。',
        traits: { workAversion: 0.6, greed: 0.2, faith: 0.2, gluttony: 0.4, empathy: 0.8, familyResponsibility: 0.5, frugality: 0.5 },
        visuals: { primaryColor: '#facc15', secondaryColor: '#1e3a8a', heightMod: 0.85 },
        customBehavior: '惊慌失措', animationStyle: 'sport', happiness: 30, diary: [], relationships: {}
    },
    // --- Museum Exhibits Added to Initial List ---
    ...MUSEUM_EXHIBITS
];

const INITIAL_FAMILIES: Record<string, FamilyData> = {
    'simpson': { 
        id: 'simpson', money: 500, groceryNeeds: 80, lastShoppingDay: 0, 
        happiness: 80, gardenLevel: 50, homeX: HOUSE_LOCATIONS.simpson.x, homeY: HOUSE_LOCATIONS.simpson.y 
    },
    'flanders': { 
        id: 'flanders', money: 800, groceryNeeds: 20, lastShoppingDay: 0, 
        happiness: 90, gardenLevel: 90, homeX: HOUSE_LOCATIONS.flanders.x, homeY: HOUSE_LOCATIONS.flanders.y
    },
    'nahasapeemapetilon': { 
        id: 'nahasapeemapetilon', money: 1200, groceryNeeds: 0, lastShoppingDay: 0, 
        happiness: 75, gardenLevel: 40 
    },
    'szyslak': { 
        id: 'szyslak', money: 200, groceryNeeds: 50, lastShoppingDay: 0, 
        happiness: 60, gardenLevel: 10, homeX: HOUSE_LOCATIONS.moe.x, homeY: HOUSE_LOCATIONS.moe.y
    },
    'burns_corp': { 
        id: 'burns_corp', money: 999999, groceryNeeds: 0, lastShoppingDay: 0, 
        happiness: 99, gardenLevel: 0, homeX: HOUSE_LOCATIONS.burns.x, homeY: HOUSE_LOCATIONS.burns.y
    },
    'van_houten': { 
        id: 'van_houten', money: 400, groceryNeeds: 40, lastShoppingDay: 0, 
        happiness: 60, gardenLevel: 30, homeX: HOUSE_LOCATIONS.van_houten.x, homeY: HOUSE_LOCATIONS.van_houten.y
    },
    'wiggum': { 
        id: 'wiggum', money: 600, groceryNeeds: 60, lastShoppingDay: 0, 
        happiness: 85, gardenLevel: 20, homeX: HOUSE_LOCATIONS.wiggum.x, homeY: HOUSE_LOCATIONS.wiggum.y
    },
    'addams': {
        id: 'addams', money: 50000, groceryNeeds: 10, lastShoppingDay: 0,
        happiness: 95, gardenLevel: 100, homeX: HOUSE_LOCATIONS.addams.x, homeY: HOUSE_LOCATIONS.addams.y
    },
    'sanchez': {
        id: 'sanchez', money: 100, groceryNeeds: 90, lastShoppingDay: 0,
        happiness: 40, gardenLevel: 0, homeX: HOUSE_LOCATIONS.sanchez.x, homeY: HOUSE_LOCATIONS.sanchez.y
    },
    'museum': {
        id: 'museum', money: 0, groceryNeeds: 0, lastShoppingDay: 0,
        happiness: 100, gardenLevel: 0, homeX: HOUSE_LOCATIONS.museum.x, homeY: HOUSE_LOCATIONS.museum.y
    },
    'bolt': {
        id: 'bolt', money: 1000, groceryNeeds: 20, lastShoppingDay: 0,
        happiness: 95, gardenLevel: 0, homeX: HOUSE_LOCATIONS.bolt.x, homeY: HOUSE_LOCATIONS.bolt.y
    },
    'van_gogh': {
        id: 'van_gogh', money: 50, groceryNeeds: 50, lastShoppingDay: 0,
        happiness: 50, gardenLevel: 0, homeX: HOUSE_LOCATIONS.vincent.x, homeY: HOUSE_LOCATIONS.vincent.y
    },
    'bulls': {
        id: 'bulls', money: 10000, groceryNeeds: 10, lastShoppingDay: 0,
        happiness: 90, gardenLevel: 0, homeX: HOUSE_LOCATIONS.jordan.x, homeY: HOUSE_LOCATIONS.jordan.y
    },
    'lakers': {
        id: 'lakers', money: 10000, groceryNeeds: 10, lastShoppingDay: 0,
        happiness: 90, gardenLevel: 0, homeX: HOUSE_LOCATIONS.kobe.x, homeY: HOUSE_LOCATIONS.kobe.y
    },
    'daley': {
        id: 'daley', money: 800, groceryNeeds: 30, lastShoppingDay: 0,
        happiness: 85, gardenLevel: 0, homeX: HOUSE_LOCATIONS.larry.x, homeY: HOUSE_LOCATIONS.larry.y
    },
    'dragon_warrior': {
        id: 'dragon_warrior', money: 50, groceryNeeds: 90, lastShoppingDay: 0,
        happiness: 90, gardenLevel: 0, homeX: HOUSE_LOCATIONS.po.x, homeY: HOUSE_LOCATIONS.po.y
    }
};

// Pre-set some relationships
const setupRelationships = (citizens: Citizen[]): Citizen[] => {
    // Deep copy
    const newCitizens = JSON.parse(JSON.stringify(citizens)) as Citizen[];
    const find = (id: string) => newCitizens.find(c => c.id === id);
    const setRel = (id1: string, id2: string, val: number) => {
        const c1 = find(id1);
        const c2 = find(id2);
        if(c1 && c2) {
            c1.relationships[id2] = val;
            c2.relationships[id1] = val;
        }
    }

    setRel('simpson_homer', 'moe', 80); // Drinking buddies
    setRel('simpson_homer', 'flanders', -20); // Annoyed
    setRel('simpson_homer', 'simpson_marge', 90); // Married
    setRel('simpson_bart', 'milhouse', 95); // Best friends
    setRel('burns', 'smithers', 50); // One way mostly
    setRel('clancy', 'simpson_homer', 60); // Donut friends
    
    // New Relationships
    setRel('addams_gomez', 'addams_morticia', 100); // Passionate
    setRel('sanchez_rick', 'smith_morty', 40); // Complicated
    setRel('addams_wednesday', 'simpson_lisa', 30); // Intelectual respect but weird
    setRel('sanchez_rick', 'simpson_homer', 50); // Drinking buddies potentially
    setRel('addams_fester', 'burns', 20); // Both weird
    setRel('sanchez_rick', 'burns', -50); // Rick hates authority
    
    // Museum Relationships
    setRel('jedediah', 'octavius', 80); // Best buddies
    setRel('rexy', 'roosevelt', 40); // Play fetch
    setRel('attila', 'dumdum', 20); // Odd pair

    // Larry's Relationships
    setRel('larry', 'rexy', 95); // Pet
    setRel('larry', 'roosevelt', 90); // Mentor
    setRel('larry', 'dumdum', 70); // Gum buddy
    setRel('larry', 'simpson_bart', 60); // School guard relationship
    setRel('larry', 'vincent', 50); // Art appreciator

    // Bolt's Relationships
    setRel('bolt', 'roosevelt', 80); // Night runners
    setRel('bolt', 'simpson_marge', 60); // Marge feeds him
    setRel('bolt', 'ned', 60); // Ned admires discipline

    // Basketball Rivals
    setRel('jordan', 'kobe', 90); // Deep respect rivalry
    setRel('simpson_bart', 'jordan', 80); // Fan
    setRel('simpson_bart', 'kobe', 80); // Fan

    // Po's Relationships
    setRel('po', 'simpson_bart', 70); // Master/Student
    setRel('po', 'simpson_homer', 80); // Food buddies
    setRel('po', 'apu', 60); // Kwik-E-Mart regular
    setRel('po', 'burns', -20); // Burns judges him

    return newCitizens;
}

// Simple Pathfinding for Road Construction
const findRoadPath = (start: {x:number, y:number}, end: {x:number, y:number}, grid: Grid): {x:number, y:number}[] => {
    const queue: {x:number, y:number, path:{x:number, y:number}[]}[] = [];
    queue.push({ x: start.x, y: start.y, path: [] });
    
    const visited = new Set<string>();
    visited.add(`${start.x},${start.y}`);
    
    // Safety Break
    let iterations = 0;

    while(queue.length > 0 && iterations < 5000) {
        iterations++;
        const curr = queue.shift()!;
        
        // Check distance to target (approximation of arrival)
        // Allow arrival next to the target
        if (Math.abs(curr.x - end.x) <= 1 && Math.abs(curr.y - end.y) <= 1) {
            return curr.path;
        }
        
        // Directions: Up, Down, Left, Right
        const dirs = [[0,1], [0,-1], [1,0], [-1,0]];
        for(let d of dirs) {
            const nx = curr.x + d[0];
            const ny = curr.y + d[1];
            
            if (nx >= 0 && nx < GRID_SIZE && ny >= 0 && ny < GRID_SIZE) {
                const key = `${nx},${ny}`;
                if (!visited.has(key)) {
                    // Check if walkable (Empty or existing Road)
                    // Allows moving through existing roads OR None, effectively allowing construction between buildings
                    const tile = grid[ny][nx];
                    // IMPORTANT: We check for None or Road. This allows traversing empty space.
                    if (tile.buildingType === BuildingType.None || tile.buildingType === BuildingType.Road) {
                         visited.add(key);
                         queue.push({ x: nx, y: ny, path: [...curr.path, {x:nx, y:ny}] });
                    }
                }
            }
        }
    }
    return [];
};

// Check if two points are connected by existing roads
const checkConnectivity = (start: {x:number, y:number}, end: {x:number, y:number}, grid: Grid): boolean => {
    const queue: {x:number, y:number}[] = [start];
    const visited = new Set<string>();
    visited.add(`${start.x},${start.y}`);
    
    let iterations = 0;
    while(queue.length > 0 && iterations < 5000) {
        iterations++;
        const curr = queue.shift()!;
        
        // Approx arrival
        if (Math.abs(curr.x - end.x) <= 1 && Math.abs(curr.y - end.y) <= 1) {
            return true;
        }

        const dirs = [[0,1], [0,-1], [1,0], [-1,0]];
        for(let d of dirs) {
            const nx = curr.x + d[0];
            const ny = curr.y + d[1];
            if (nx >= 0 && nx < GRID_SIZE && ny >= 0 && ny < GRID_SIZE) {
                const key = `${nx},${ny}`;
                if (!visited.has(key)) {
                    const tile = grid[ny][nx];
                    // Strict Check: Only traverse EXISTING Roads.
                    // Or if we are adjacent to the target, that counts as connected.
                    if (tile.buildingType === BuildingType.Road || (Math.abs(nx - end.x) <= 1 && Math.abs(ny - end.y) <= 1)) {
                         visited.add(key);
                         queue.push({ x: nx, y: ny });
                    }
                }
            }
        }
    }
    return false;
}

function App() {
  const [gameStarted, setGameStarted] = useState(false);
  const [aiEnabled, setAiEnabled] = useState(true);
  const [showCreator, setShowCreator] = useState(false);
  const [timeSpeed, setTimeSpeed] = useState(1); 

  const [grid, setGrid] = useState<Grid>(createInitialGrid);
  const [stats, setStats] = useState<CityStats>({ 
      money: INITIAL_MONEY, 
      population: INITIAL_CITIZENS.length, 
      happiness: 70, 
      day: 1,
      timeOfDay: 0.3, 
      food: INITIAL_FOOD,
      tech: 0,
      burnsTreasury: 5000,
      lastFoodImportDay: -10, // allow immediate import if needed
      weather: 'Sunny',
      season: 'Spring'
  });
  const [citizens, setCitizens] = useState<Citizen[]>(setupRelationships(INITIAL_CITIZENS));
  const [families, setFamilies] = useState<Record<string, FamilyData>>(INITIAL_FAMILIES);
  const [selectedTool, setSelectedTool] = useState<BuildingType>(BuildingType.Road);
  const [currentGoal, setCurrentGoal] = useState<AIGoal | null>(null);
  const [isGeneratingGoal, setIsGeneratingGoal] = useState(false);
  const [newsFeed, setNewsFeed] = useState<NewsItem[]>([]);
  const [socialSummary, setSocialSummary] = useState<SocialSummary | null>(null);
  const [activeProposal, setActiveProposal] = useState<Proposal | null>(null);
  const [hoveredInfo, setHoveredInfo] = useState<HoverInfo | null>(null);
  
  const gridRef = useRef<Grid>(grid);
  const statsRef = useRef<CityStats>(stats);
  const citizensRef = useRef<Citizen[]>(citizens);
  const familiesRef = useRef<Record<string, FamilyData>>(families);
  const activeProposalRef = useRef<Proposal | null>(activeProposal);
  
  const isBartTruantRef = useRef(false);
  const bartTruantLocationRef = useRef<BuildingType | null>(null);
  const hasPanicKissed = useRef(false);
  const lastBurnsCharityDay = useRef(0);

  // Garden Map
  const gardenDataMap = React.useMemo(() => {
      const map = new Map<string, number>();
      Object.values(families).forEach((f: FamilyData) => {
          if (f.homeX !== undefined && f.homeY !== undefined) {
              map.set(`${f.homeX},${f.homeY}`, f.gardenLevel);
          }
      });
      return map;
  }, [families]);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  useEffect(() => { gridRef.current = grid; }, [grid]);
  useEffect(() => { statsRef.current = stats; }, [stats]);
  useEffect(() => { citizensRef.current = citizens; }, [citizens]);
  useEffect(() => { familiesRef.current = families; }, [families]);
  useEffect(() => { activeProposalRef.current = activeProposal; }, [activeProposal]);
  useEffect(() => {
    if (gameStarted) {
      if (!audioRef.current) {
        // 使用一个 royalty-free 的音乐链接作为测试音源
        const bgMusicUrl = '/audio/release.mp3';
        audioRef.current = new Audio(bgMusicUrl);
        audioRef.current.loop = true; // 循环播放
        audioRef.current.volume = 0.3; // 设置一个合适的初始音量
      }
      
      // play() 方法返回一个 Promise，最好处理一下可能出现的错误
      audioRef.current.play().catch(error => {
        console.warn("背景音乐自动播放被浏览器阻止:", error);
      });
    }
  }, [gameStarted]);
  const addNewsItem = useCallback((item: NewsItem) => {
    setNewsFeed(prev => [...prev.slice(-15), item]); // Keep more news
  }, []);

  const handleCitizenBoundary = (citizen: Citizen, dist: number) => {
      // Cooldown check via memory? Simulating by random chance
      if (Math.random() > 0.05) return;

      const lines: string[] = [];
      
      // Generic
      lines.push(`在这高墙之外，还有什么呢？`);
      lines.push(`多高的峭壁啊，像世界的尽头。`);

      // Character Specific
      if (citizen.id === 'sanchez_rick') {
          lines.push(`Rick: 典型的体素边界盒，开发者连个像样的天空盒都懒得做。`);
          lines.push(`Rick: 我能看到那里的纹理接缝，Morty。`);
      } else if (citizen.id === 'ned') {
          lines.push(`Ned: 感谢主赐予我们这坚固的堡垒，保护我们的纯洁！`);
      } else if (citizen.id === 'addams_morticia') {
          lines.push(`Morticia: 多么令人窒息的幽闭感，真是太浪漫了。`);
      } else if (citizen.id === 'simpson_homer') {
          lines.push(`Homer: 那些方块看起来像巨大的巧克力蛋糕...流口水...`);
      } else if (citizen.id === 'simpson_bart') {
          lines.push(`Bart: 我敢打赌我能爬上去！`);
      }

      const text = lines[Math.floor(Math.random() * lines.length)];
      addNewsItem({ id: Date.now().toString(), text: `${citizen.name} 望着绝壁感叹: "${text}"`, type: 'neutral' });
  };

  // ---------------------------
  // WEATHER & SEASON SYSTEM
  // ---------------------------
  const calculateWeather = (season: SeasonType): WeatherType => {
      const probs = WEATHER_PROBABILITIES[season];
      const r = Math.random();
      let sum = 0;
      if (r < (sum += probs.Sunny)) return 'Sunny';
      if (r < (sum += probs.Cloudy)) return 'Cloudy';
      if (r < (sum += probs.Rainy)) return 'Rainy';
      return 'Snowy';
  }

  const updateWeatherAndSeason = (day: number) => {
      const seasonIndex = Math.floor((day - 1) / SEASON_LENGTH) % 4;
      const seasons: SeasonType[] = ['Spring', 'Summer', 'Autumn', 'Winter'];
      const newSeason = seasons[seasonIndex];
      const newWeather = calculateWeather(newSeason);

      if (newSeason !== statsRef.current.season) {
          addNewsItem({ id: Date.now().toString(), text: `🍂 季节更替: ${newSeason} 来了!`, type: 'neutral' });
      }
      if (newWeather !== statsRef.current.weather) {
           let icon = '☀️';
           if (newWeather === 'Rainy') icon = '🌧️';
           if (newWeather === 'Snowy') icon = '❄️';
           if (newWeather === 'Cloudy') icon = '☁️';
           addNewsItem({ id: Date.now().toString(), text: `${icon} 天气更新: 今天是 ${newWeather}`, type: 'neutral' });
      }

      setStats(prev => ({ ...prev, season: newSeason, weather: newWeather }));
  }

  // ---------------------------
  // VOTING & POLITICS SYSTEM
  // ---------------------------
  // ... (Previous logic for Voting/Politics preserved) ...
  const findConstructionSite = (type: BuildingType, grid: Grid, nearTarget?: {x:number, y:number}): {x: number, y: number} | null => {
      const config = BUILDINGS[type];
      const candidates: {x: number, y: number, score: number}[] = [];
      const isIndustrial = type === BuildingType.Industrial || type === BuildingType.PowerPlant;
      const isAmenity = type === BuildingType.School || type === BuildingType.Hospital || type === BuildingType.Playground || type === BuildingType.Supermarket || type === BuildingType.OperaHouse || type === BuildingType.Park || type === BuildingType.Cinema || type === BuildingType.Plaza || type === BuildingType.BotanicalGarden || type === BuildingType.TrackField || type === BuildingType.BasketballCourt || type === BuildingType.SoccerField;

      for (let y = 0; y <= GRID_SIZE - config.depth; y++) {
          for (let x = 0; x <= GRID_SIZE - config.width; x++) {
              let valid = true;
              for (let dy = 0; dy < config.depth; dy++) {
                  for (let dx = 0; dx < config.width; dx++) {
                      if (grid[y + dy][x + dx].buildingType !== BuildingType.None) {
                          valid = false;
                          break;
                      }
                  }
                  if (!valid) break;
              }
              if (valid) {
                  let score = 0;
                  if (nearTarget) {
                      const dx = x - nearTarget.x;
                      const dy = y - nearTarget.y;
                      const dist = Math.sqrt(dx*dx + dy*dy);
                      score = 1000 - dist; 
                  } else {
                      const dx = x - CX;
                      const dy = y - CY;
                      const distCenter = Math.sqrt(dx*dx + dy*dy);
                      if (isIndustrial) {
                          score = distCenter + (Math.random() * 10);
                      } else if (isAmenity) {
                          score = (100 - distCenter) + (Math.random() * 10);
                      } else {
                          score = Math.random() * 100;
                      }
                  }
                  candidates.push({ x, y, score });
              }
          }
      }
      if (candidates.length === 0) return null;
      candidates.sort((a: {score: number}, b: {score: number}) => b.score - a.score);
      return candidates[0]; 
  };

  const findClusterSite = (type: BuildingType, grid: Grid): {x: number, y: number, width: number, depth: number} | null => {
      const existing = [];
      for(let y=0; y<GRID_SIZE; y++){
          for(let x=0; x<GRID_SIZE; x++){
              if (grid[y][x].buildingType === type && grid[y][x].isAnchor) {
                  existing.push({x, y});
              }
          }
      }
      const sizes = [3, 2];
      for(const size of sizes) {
          if (existing.length > 0) {
              for(const b of existing) {
                  const neighbors = [
                      {x: b.x + 1, y: b.y}, {x: b.x - size, y: b.y},
                      {x: b.x, y: b.y + 1}, {x: b.x, y: b.y - size}
                  ];
                  for(const n of neighbors) {
                      if (n.x >= 0 && n.y >= 0 && n.x + size <= GRID_SIZE && n.y + size <= GRID_SIZE) {
                          let valid = true;
                          for(let dy=0; dy<size; dy++) {
                              for(let dx=0; dx<size; dx++) {
                                  if (grid[n.y+dy][n.x+dx].buildingType !== BuildingType.None) valid = false;
                              }
                          }
                          if (valid) return { x: n.x, y: n.y, width: size, depth: size };
                      }
                  }
              }
          } else {
             for(let y=10; y<GRID_SIZE-10; y+=2) {
                 for(let x=10; x<GRID_SIZE-10; x+=2) {
                     let valid = true;
                     for(let dy=0; dy<size; dy++) {
                         for(let dx=0; dx<size; dx++) {
                             if (grid[y+dy][x+dx].buildingType !== BuildingType.None) valid = false;
                         }
                     }
                     if (valid) return { x, y, width: size, depth: size };
                 }
             }
          }
      }
      return null;
  }

  const handleVotingCycle = () => {
      const stats = statsRef.current;
      const proposal = activeProposalRef.current;
      const grid = gridRef.current;
      const citizens = citizensRef.current;
      
      if (proposal && proposal.phase === 'referendum' && stats.day % 2 !== 0) {
           const yesVotes = proposal.familyVotes?.filter(v => v.familyChoice === 'yes').length || 0;
           const noVotes = proposal.familyVotes?.filter(v => v.familyChoice === 'no').length || 0;
           
           if (yesVotes > noVotes) {
               let cost = proposal.cost || 0;
               if (stats.money >= cost) {
                   if (proposal.targetBuildingType === BuildingType.Road) {
                        // Standard Road Logic (Connection or Expansion)
                        if (proposal.roadPath) {
                            const newGrid = grid.map(row => [...row]);
                            let tilesBuilt = 0;
                            proposal.roadPath.forEach(pt => {
                                if (newGrid[pt.y][pt.x].buildingType === BuildingType.None) {
                                    newGrid[pt.y][pt.x] = {
                                        x: pt.x, y: pt.y, buildingType: BuildingType.Road, isAnchor: true
                                    };
                                    tilesBuilt++;
                                }
                            });
                            const actualCost = tilesBuilt * 50; 
                            setStats(prev => ({ ...prev, money: prev.money - actualCost }));
                            setGrid(newGrid);
                            addNewsItem({ id: Date.now().toString(), text: `✅ 交通大基建! ${proposal.description} 提案通过，新增路段 ${tilesBuilt} 格!`, type: 'positive' });
                            setActiveProposal(null);
                            return;
                        } 
                   }
                   setStats(prev => ({ ...prev, money: prev.money - cost }));
                   if (proposal.targetBuildingType === BuildingType.Farm) {
                       const cluster = findClusterSite(BuildingType.Farm, grid);
                       if (cluster) {
                           const newGrid = grid.map(row => [...row]);
                           for(let dy=0; dy<cluster.depth; dy++){
                               for(let dx=0; dx<cluster.width; dx++){
                                   newGrid[cluster.y+dy][cluster.x+dx] = {
                                       x: cluster.x+dx, y: cluster.y+dy, 
                                       buildingType: BuildingType.Farm, 
                                       isAnchor: (dx===0 && dy===0) 
                                   };
                               }
                           }
                           setGrid(newGrid);
                           addNewsItem({ id: Date.now().toString(), text: `✅ 农业大跃进! 规模化农场 (${cluster.width}x${cluster.depth}) 已建成!`, type: 'positive' });
                           setActiveProposal(null);
                           return;
                       }
                   }
                   const site = findConstructionSite(proposal.targetBuildingType!, gridRef.current);
                   if (site) {
                        const config = BUILDINGS[proposal.targetBuildingType!];
                        const newGrid = gridRef.current.map(row => [...row]);
                        for(let dy=0; dy<config.depth; dy++){
                            for(let dx=0; dx<config.width; dx++){
                                newGrid[site.y+dy][site.x+dx] = {
                                    x: site.x+dx, y: site.y+dy, 
                                    buildingType: proposal.targetBuildingType!, 
                                    isAnchor: (dx===0 && dy===0) 
                                };
                            }
                        }
                        setGrid(newGrid);
                        addNewsItem({ id: Date.now().toString(), text: `✅ 众望所归! ${BUILDINGS[proposal.targetBuildingType!].name} 提案通过，已自动选址开工!`, type: 'positive' });
                        setActiveProposal(null); 
                   } else {
                        addNewsItem({ id: Date.now().toString(), text: `⚠️ 提案通过，但找不到合适的建筑空地！`, type: 'negative' });
                        setActiveProposal(null);
                   }

               } else {
                   addNewsItem({ id: Date.now().toString(), text: `❌ 提案通过但国库空虚，建造取消。`, type: 'negative' });
                   setActiveProposal(null);
               }
           } else {
               addNewsItem({ id: Date.now().toString(), text: `❌ 提案未获半数家庭支持。`, type: 'negative' });
               setActiveProposal(null);
           }
           return;
      }
      if (!proposal && stats.day % 2 !== 0) {
          const counts: Record<string, number> = {};
          const buildingCounts: Record<string, number> = {};
          let totalRoads = 0;
          let totalTiles = GRID_SIZE * GRID_SIZE;
          grid.flat().forEach(t => {
              if (t.buildingType !== BuildingType.None && t.isAnchor) {
                 buildingCounts[t.buildingType] = (buildingCounts[t.buildingType] || 0) + 1;
              }
              if (t.buildingType === BuildingType.Road) totalRoads++;
          });
          const population = citizens.length;
          const weightFarm = stats.food < 50 ? 5 : 1;
          const weightInd = stats.money < 2000 ? 5 : 1;
          const roadRatio = totalRoads / totalTiles;
          const weightRoad = roadRatio < 0.10 ? 1 : 0; 

          const getNoveltyWeight = (type: BuildingType) => {
             const count = buildingCounts[type] || 0;
             if (count === 0) return 5.0; 
             if (count < 2) return 2.0;   
             return 1.0 / Math.sqrt(count + 1); 
          };

          citizensRef.current.forEach(c => {
              if (c.age < 10 || c.familyId === 'museum') return; 
              const fam = familiesRef.current[c.familyId];
              const familyWealth = fam ? fam.money : 0;
              let options: {type: BuildingType, weight: number}[] = [];
              if (familyWealth < 500) {
                  options = [
                      { type: BuildingType.Farm, weight: 1.0 * weightFarm },
                      { type: BuildingType.Industrial, weight: 1.0 * weightInd },
                      { type: BuildingType.Supermarket, weight: 0.8 }
                  ];
              } else if (familyWealth < 2500) {
                  options = [
                      { type: BuildingType.School, weight: 1.0 },
                      { type: BuildingType.Hospital, weight: 1.0 },
                      { type: BuildingType.Bar, weight: 0.8 },
                      { type: BuildingType.Playground, weight: 1.0 },
                      { type: BuildingType.Plaza, weight: 1.2 },
                      { type: BuildingType.Cinema, weight: 1.2 },
                      { type: BuildingType.BasketballCourt, weight: 1.2 },
                      { type: BuildingType.SoccerField, weight: 1.2 },
                      { type: BuildingType.TrackField, weight: 1.0 }
                  ];
              } else {
                  options = [
                      { type: BuildingType.OperaHouse, weight: 1.2 },
                      { type: BuildingType.Library, weight: 0.8 },
                      { type: BuildingType.Church, weight: 0.8 },
                      { type: BuildingType.PeachTree, weight: 0.5 },
                      { type: BuildingType.Park, weight: 1.0 },
                      { type: BuildingType.BotanicalGarden, weight: 1.0 },
                      { type: BuildingType.PowerPlant, weight: 0.5 } 
                  ]; 
              }
              options = options.map(o => ({
                  ...o,
                  weight: o.weight * getNoveltyWeight(o.type)
              }));
              if (weightRoad > 0) {
                  let personalRoadW = weightRoad;
                  if (c.traits.workAversion > 0.6) personalRoadW *= 1.2;
                  options.push({ type: BuildingType.Road, weight: personalRoadW });
              }
              if (c.traits.faith > 0.9) options.push({ type: BuildingType.Church, weight: 10 });
              if (c.id === 'moe') options.push({ type: BuildingType.Bar, weight: 20 });
              if (c.traits.gluttony > 0.8 && stats.food < 100) options.push({ type: BuildingType.Farm, weight: 5 });

              let totalW = options.reduce((sum, item) => sum + item.weight, 0);
              let r = Math.random() * totalW;
              let choice = options[0].type;
              for(const opt of options) {
                  if (r < opt.weight) {
                      choice = opt.type;
                      break;
                  }
                  r -= opt.weight;
              }
              counts[choice] = (counts[choice] || 0) + 1;
          });

          setActiveProposal({
              id: Date.now().toString(),
              dayCreated: stats.day,
              phase: 'nomination',
              nominationTallies: counts,
              status: 'active'
          });
          addNewsItem({ id: Date.now().toString(), text: `🗳️ 提名日: 市民们正在热议建设方案 (倾向新鲜事物)...`, type: 'neutral' });
      }

      if (proposal && proposal.phase === 'nomination' && stats.day % 2 === 0) {
          const winner = Object.entries(proposal.nominationTallies || {}).sort(([,a], [,b]) => b-a)[0];
          if (!winner) { setActiveProposal(null); return; }
          let targetType = winner[0] as BuildingType;
          let cost = BUILDINGS[targetType].cost;
          let roadPath: {x:number, y:number}[] | undefined;
          let description = `建造 ${BUILDINGS[targetType].name}`;
          if (targetType === BuildingType.Farm) {
               cost = BUILDINGS[BuildingType.Farm].cost * 4;
               description = `农业扩建计划 (Farm Expansion Logic)`;
          }
          if (targetType === BuildingType.Road) {
               const targets: {x:number, y:number, name:string}[] = [];
               grid.forEach(row => row.forEach(tile => {
                   if ((tile.buildingType === BuildingType.Industrial || tile.buildingType === BuildingType.Residential || tile.buildingType === BuildingType.PowerPlant) && tile.isAnchor) {
                       targets.push({x:tile.x, y:tile.y, name: BUILDINGS[tile.buildingType].name});
                   }
               }));
               const start = {x: CX, y: CY}; 
               const disconnectedTargets = targets.filter(t => !checkConnectivity(start, t, grid));
               const candidateTargets = disconnectedTargets.length > 0 ? disconnectedTargets : targets;
               candidateTargets.sort((a,b) => {
                   const da = Math.sqrt(Math.pow(a.x-CX,2) + Math.pow(a.y-CY,2));
                   const db = Math.sqrt(Math.pow(b.x-CX,2) + Math.pow(b.y-CY,2));
                   return db - da; 
               });
               let validRoadFound = false;
               if (candidateTargets.length > 0) {
                   for(let i=0; i<Math.min(3, candidateTargets.length); i++) {
                       const target = candidateTargets[i];
                       roadPath = findRoadPath(start, target, grid);
                       const newTilesCount = roadPath.filter(pt => grid[pt.y][pt.x].buildingType === BuildingType.None).length;
                       if (newTilesCount > 0) {
                           cost = newTilesCount * 50; 
                           description = `修筑通往偏远${target.name}的公路 (${newTilesCount}格新路)`;
                           validRoadFound = true;
                           break; 
                       }
                   }
               }
               
               if (!validRoadFound) {
                   let expansionSpot: {x:number, y:number} | null = null;
                   const roadTiles: {x:number, y:number}[] = [];
                   grid.flat().forEach(t => { if (t.buildingType === BuildingType.Road) roadTiles.push({x:t.x, y:t.y}); });
                   
                   for (const tile of roadTiles.sort(() => 0.5 - Math.random())) {
                        const neighbors = [{x: tile.x+1, y:tile.y}, {x: tile.x-1, y:tile.y}, {x:tile.x, y:tile.y+1}, {x:tile.x, y:tile.y-1}];
                        const emptyNeighbors = neighbors.filter(n => 
                            n.x > 5 && n.x < GRID_SIZE-5 && n.y > 5 && n.y < GRID_SIZE-5 && 
                            grid[n.y][n.x].buildingType === BuildingType.None
                        );
                        if (emptyNeighbors.length > 0) {
                            expansionSpot = emptyNeighbors[0];
                            break;
                        }
                   }

                   if (expansionSpot) {
                        targetType = BuildingType.Road;
                        cost = 50;
                        roadPath = [expansionSpot];
                        description = `城市道路网扩建计划`;
                   } else {
                        const fallbackOptions = [
                            BuildingType.Park, BuildingType.Plaza, BuildingType.BotanicalGarden
                        ];
                        targetType = fallbackOptions[Math.floor(Math.random() * fallbackOptions.length)];
                        cost = BUILDINGS[targetType].cost;
                        description = `道路饱和，转而建造${BUILDINGS[targetType].name}`;
                        roadPath = undefined;
                   }
               }
          }

          const familyVotes: FamilyVote[] = [];
          const families = familiesRef.current;
          Object.values(families).forEach(fam => {
               const members = citizensRef.current.filter(c => c.familyId === fam.id && c.age >= 10);
               let buildingTier = 1;
               if ([BuildingType.School, BuildingType.Hospital, BuildingType.Bar, BuildingType.Playground, BuildingType.Park, BuildingType.Cinema, BuildingType.Plaza, BuildingType.TrackField, BuildingType.BasketballCourt, BuildingType.SoccerField].includes(targetType)) buildingTier = 2;
               if ([BuildingType.OperaHouse, BuildingType.Library, BuildingType.Church, BuildingType.PeachTree, BuildingType.PowerPlant, BuildingType.BotanicalGarden].includes(targetType)) buildingTier = 3;

               let familyTier = 1;
               if (fam.money > 500) familyTier = 2;
               if (fam.money > 2500) familyTier = 3;

               const memberVotes: IndividualVote[] = members.map(m => {
                   let probabilityYes = 0.5;
                   if (familyTier >= buildingTier) probabilityYes += 0.4; 
                   else probabilityYes -= 0.3; 
                   if (m.traits.empathy > 0.6 && (targetType === BuildingType.School || targetType === BuildingType.Hospital || targetType === BuildingType.Park || targetType === BuildingType.Road || targetType === BuildingType.Plaza || targetType === BuildingType.TrackField)) {
                       probabilityYes += 0.2;
                   }
                   if (targetType === BuildingType.Road && m.traits.workAversion > 0.5) probabilityYes += 0.4;
                   if (targetType === BuildingType.Farm && stats.food < 50) probabilityYes = 0.95;
                   if ((targetType === BuildingType.Industrial || targetType === BuildingType.PowerPlant) && stats.money < 1000) probabilityYes = 0.9;
                   if (m.traits.frugality > 0.7 && cost > 1000 && stats.money < cost * 2) probabilityYes -= 0.2;
                   const isYes = Math.random() < probabilityYes;
                   let reason = isYes ? '我们需要它!' : '没什么用。';
                   if (targetType === BuildingType.Road && isYes) reason = '路通财通/少走路!';
                   else if (familyTier < buildingTier && !isYes) reason = '太奢侈了，我们需要温饱!';
                   else if (familyTier > buildingTier && !isYes) reason = '太低级了，我们需要艺术!';
                   else if (cost > 3000 && !isYes) reason = '太贵了!';
                   else if (targetType === BuildingType.Farm && stats.food < 50) reason = '我们需要食物!';

                   return {
                       citizenId: m.id,
                       citizenName: m.name,
                       choice: isYes ? 'yes' : 'no',
                       reason: reason
                   };
               });
               const yesCount = memberVotes.filter(v => v.choice === 'yes').length;
               const noCount = memberVotes.length - yesCount;
               familyVotes.push({
                   familyId: fam.id,
                   familyChoice: yesCount > noCount ? 'yes' : 'no',
                   members: memberVotes
               });
          });

          setActiveProposal({
              ...proposal,
              phase: 'referendum',
              targetBuildingType: targetType,
              cost: cost,
              familyVotes: familyVotes,
              roadPath: roadPath,
              description: description,
              status: 'active'
          });
          addNewsItem({ id: Date.now().toString(), text: `🗳️ 公投日: 各大家族正在对【${description}】进行表决!`, type: 'neutral' });
      }
  }

  const generateDialogue = (c1: Citizen, c2: Citizen, affinity: number) => {
      // ... (Dialogue Logic Preserved) ...
      // --- Po (Dragon Warrior) Dialogues ---
      if (c1.id === 'po' || c2.id === 'po') {
          const po = c1.id === 'po' ? c1 : c2;
          const other = c1.id === 'po' ? c2 : c1;

          if (other.id === 'simpson_homer') {
              const lines = [
                  [`Po: 你看起来很有潜力，大师。`, `Homer: 谢谢，你也很有"分量"。`],
                  [`Po: 那个粉红色的圆环是什么？`, `Homer: 这是力量之源——甜甜圈。`],
                  [`Homer: 比比谁肚子大？`, `Po: 没问题，但我刚吃过五碗面。`]
              ];
              const pick = lines[Math.floor(Math.random() * lines.length)];
              return `${pick[0]} | ${pick[1]}`;
          }
          if (other.id === 'burns') {
              return `Burns: 离我远点，你这只巨大的黑白熊！ | Po: 放松点，小老头。你可以用无指神功点我的穴。`;
          }
          if (other.id === 'simpson_bart') {
              return `Bart: 教我那招会发光的指头！ | Po: 只有当你不再逃学的时候，我才考虑。`;
          }
          if (other.id === 'apu') {
              return `Po: 还有方便面吗？ | Apu: 神龙大侠，您已经买光了所有库存...`;
          }
          if (other.id === 'ned') {
              return `Ned: 你的黑白颜色是上帝创造的完美平衡吗？ | Po: 这是阴阳，邻居。内心的平静。`;
          }
          if (other.id === 'jordan' || other.id === 'kobe') {
              return `${other.name}: 你这身材怎么练的？ | Po: 主要是靠饺子和面条，加上一点点拯救世界。`;
          }
          if (other.id === 'larry') {
              return `Larry: 博物馆里要是有一只真熊猫就好了。 | Po: 我可不想变成石头，兄弟。`;
          }
      }

      // --- Larry Daley Dialogues ---
      const isLarry1 = c1.id === 'larry';
      const isLarry2 = c2.id === 'larry';
      if (isLarry1 || isLarry2) {
          const larry = isLarry1 ? c1 : c2;
          const other = isLarry1 ? c2 : c1;

          if (other.id === 'rexy') {
              const lines = [
                  [`Larry: 坐下！坐下！`, `Rexy: (开心地摇尾巴)`],
                  [`Larry: 谁是好恐龙？你是好恐龙！`, `Rexy: (咆哮)`],
                  [`Larry: 把骨头捡回来！`, `Rexy: (冲向骨头)`]
              ];
              const pick = lines[Math.floor(Math.random() * lines.length)];
              return `${pick[0]} | ${pick[1]}`;
          }
          if (other.id === 'roosevelt') {
               return `Larry: 晚上好，总统先生。 | Teddy: 晚上好，劳伦斯。今晚是个冒险的好日子！`;
          }
          if (other.id === 'simpson_bart') {
              return `Larry: 别在学校走廊里玩滑板，Bart。 | Bart: 别那么无聊嘛，Larry。`;
          }
          if (other.id === 'vincent') {
              return `Larry: 我很喜欢你那幅星空的画。 | Vincent: 谢谢你，守夜人。你也懂得孤独吗？`;
          }
           if (other.id === 'jordan' || other.id === 'kobe') {
              return `Larry: 嘿，打烊了，该回家了。 | ${other.name}: 再投一个球，Larry，就一个。`;
          }
      }

      // --- Jordan & Kobe Dialogues ---
      const isPlayer1 = c1.id === 'jordan' || c1.id === 'kobe';
      const isPlayer2 = c2.id === 'jordan' || c2.id === 'kobe';
      
      if (isPlayer1 && isPlayer2) {
          const lines = [
              [`Jordan: 你永远赢不了我，年轻人。`, `Kobe: 走着瞧，老头。再来一局。`],
              [`Kobe: 刚才那个后仰跳投怎么样？`, `Jordan: 还可以，但你步伐错了。看着点。`],
              [`Jordan: 累了吗？要不你去旁边歇会？`, `Kobe: 休息？我不知道这个词怎么写。`],
              [`Kobe: 我看到了你的防守漏洞。`, `Jordan: 你看到的只是我想让你看到的。`],
              [`Jordan: 传球？你字典里有这个词吗？`, `Kobe: 只要能进球，就是好球。`]
          ];
          const pick = lines[Math.floor(Math.random() * lines.length)];
          return `${pick[0]} | ${pick[1]}`;
      }
      
      // Homer & Players interaction
      if ((c1.id === 'simpson_homer' && isPlayer2) || (c2.id === 'simpson_homer' && isPlayer1)) {
          const player = isPlayer1 ? c1 : c2;
          const homer = isPlayer1 ? c2 : c1;
          return `${homer.name}: 嘿大个子！打得不错！要吃个甜甜圈吗？ | ${player.name}: 谢了，但我还在训练。`;
      }

      // Bart & Players interaction
      if ((c1.id === 'simpson_bart' && isPlayer2) || (c2.id === 'simpson_bart' && isPlayer1)) {
          const player = isPlayer1 ? c1 : c2;
          const bart = isPlayer1 ? c2 : c1;
           const lines = [
              [`${bart.name}: 酷毙了！教我那个扣篮动作！`, `${player.name}: 只要你好好上学，我就教你。`],
              [`${player.name}: 嘿孩子，别逃课，这才是真正的比赛。`, `${bart.name}: 是是是，我知道了！`],
          ];
          const pick = lines[Math.floor(Math.random() * lines.length)];
          return `${pick[0]} | ${pick[1]}`;
      }

      // --- Night at the Museum Special Dialogues ---
      const isMuseum1 = c1.familyId === 'museum';
      const isMuseum2 = c2.familyId === 'museum';

      if (isMuseum1 || isMuseum2) {
          const exhibit = isMuseum1 ? c1 : c2;
          const other = isMuseum1 ? c2 : c1;

          if (exhibit.id === 'dumdum') {
              return `Dum Dum: HEY! Dum-dum. You give me gum-gum! | ${other.name}: ...我没有口香糖。`;
          }
          if (exhibit.id === 'roosevelt') {
              const lines = [
                  "Some men are born great, others have greatness thrust upon them.",
                  "Charge! For the glory of exploration!",
                  "Keep your eyes on the stars, and your feet on the ground."
              ];
              return `${exhibit.name}: ${lines[Math.floor(Math.random()*lines.length)]} | ${other.name}: 受教了，总统先生。`;
          }
          if (exhibit.id === 'attila') {
               return `${exhibit.name}: *咆哮* 撕碎敌人！ | ${other.name}: 冷静点，这里没人要伤害你。`;
          }
           if (exhibit.id === 'jedediah' && other.id === 'octavius') {
               return `Jedediah: 别挡我的路，罗马人！ | Octavius: 这是一个战术性撤退，牛仔！`;
          }
      }

      // --- Vincent's Interactions ---
      if (c1.id === 'vincent' || c2.id === 'vincent') {
          const vincent = c1.id === 'vincent' ? c1 : c2;
          const other = c1.id === 'vincent' ? c2 : c1;
          
          if (other.id === 'simpson_marge') {
              return `Marge: 亲爱的，记得吃点东西，别太累了。 | Vincent: 谢谢你，善良的天使。这面包的颜色...像金色的麦田。`;
          }
          if (other.id === 'ned') {
              return `Ned: 嘿，邻居！上帝创造了风景，而你把它画下来，真是神圣的工作！ | Vincent: 我在试图捕捉神性，但这光...有时候太刺眼了。`;
          }
          if (other.id === 'simpson_bart') {
              return `Bart: 酷！这棵树看起来像在着火！ | Vincent: 那就是生命，孩子！生命就是燃烧！`;
          }
          if (other.id === 'addams_morticia') {
              return `Morticia: 你的画里有一种绝望的美，我喜欢。 | Vincent: 悲伤将永恒...`;
          }
          if (other.id === 'sanchez_rick') {
              return `Rick: 呃，Vincent，你的透视关系完全错了，这根本不符合物理。 | Vincent: 我画的是灵魂的颤动，不是物理！`;
          }
          
          const genericLines = [
               `${vincent.name}: 星空在旋转...你看到了吗？ | ${other.name}: 呃，也许你需要休息一下。`,
               `${vincent.name}: 黄色...我需要更多的黄色...`,
               `${other.name}: 你的耳朵还好吗？ | ${vincent.name}: 我听得见颜色的声音。`
          ];
          return genericLines[Math.floor(Math.random() * genericLines.length)];
      }

      // --- Bolt's Interactions ---
      if (c1.id === 'bolt' || c2.id === 'bolt') {
          const bolt = c1.id === 'bolt' ? c1 : c2;
          const other = c1.id === 'bolt' ? c2 : c1;

          if (other.id === 'roosevelt') {
               const lines = [
                  [`${bolt.name}: 总统先生，你的马跑得真快。`, `${other.name}: 哈哈哈！这就是荒野精神，孩子！`],
                  [`${other.name}: 坚持住！痛苦只是软弱离开身体的感觉！`, `${bolt.name}: ......(点头)`],
                  [`${other.name}: 再跑一圈！为了荣耀！`, `${bolt.name}: ......(加速)`]
              ];
              const pick = lines[Math.floor(Math.random() * lines.length)];
              return `${pick[0]} | ${pick[1]}`;
          }
          if (other.id === 'simpson_marge') {
               return `${other.name}: 你需要补充能量。给你，这是刚烤好的曲奇。 | ${bolt.name}: ...谢谢，但我必须保持体脂率。`;
          }
           if (other.id === 'ned') {
               return `${other.name}: 嘟哩嘟哩！你真是上帝赐予的自律典范！ | ${bolt.name}: 跑步就是我的信仰。`;
          }
          if (other.id === 'simpson_homer') {
              return `${other.name}: 你为什么一直在跑？有人在追你吗？ | ${bolt.name}: 我在追逐极限。 | ${other.name}: 无聊。`;
          }
          
          const genericLines = [
               `${other.name}: 看着你跑我都累了。`,
               `${other.name}: 你不休息吗？ | ${bolt.name}: 终点线就是休息的地方。`,
               `${other.name}: 哇，好快！就像一道闪电！`
          ];
          return genericLines[Math.floor(Math.random() * genericLines.length)];
      }

      // --- WEATHER / SEASON SPECIFIC (New) ---
      const season = statsRef.current.season;
      const weather = statsRef.current.weather;

      if (weather === 'Rainy' && Math.random() < 0.2) {
           return `${c1.name}: 这雨下得没完没了，真想回家睡觉。| ${c2.name}: 我倒觉得挺浪漫的。`;
      }
      if (weather === 'Snowy' && Math.random() < 0.2) {
           return `${c1.name}: 嘿，小心路滑！| ${c2.name}: 别担心，我走路带风。`;
      }
      if (season === 'Spring' && Math.random() < 0.2) {
           return `${c1.name}: 花开得真好，不是吗？| ${c2.name}: 哈欠...我对花粉过敏。`;
      }

      // --- Canon Specifics ---

      // Addams Family Interactions
      if (c1.id === 'addams_gomez' && c2.id === 'addams_morticia' || c2.id === 'addams_gomez' && c1.id === 'addams_morticia') {
           const lines = [
              [`Gomez: Cara Mia! 你看起来苍白得可爱。`, `Morticia: Gomez，你总是这么甜言蜜语。`],
              [`Gomez: 看那暴风雨，多么壮观！`, `Morticia: 就跟我们的爱情一样，亲爱的。`],
              [`Morticia: 孩子们今天在玩断头台。`, `Gomez: 充满活力，不是吗？`],
              [`Gomez: 想要来一支雪茄吗，提西娅？`, `Morticia: 哦，不，亲爱的，我只吸烟雾。`]
          ];
          const pick = lines[Math.floor(Math.random() * lines.length)];
          return `${pick[0]} | ${pick[1]}`;
      }
      
      if ((c1.id === 'addams_wednesday' && c2.id === 'simpson_lisa') || (c2.id === 'addams_wednesday' && c1.id === 'simpson_lisa')) {
          const lines = [
              [`Lisa: 这个世界充满希望！`, `Wednesday: 希望是给弱者的幻觉。`],
              [`Lisa: 你想要读这本关于环保的书吗？`, `Wednesday: 只有它在燃烧的时候我才感兴趣。`],
              [`Wednesday: 我在研究如何把这只猫变成标本。`, `Lisa: 那太残忍了！`],
          ];
          const pick = lines[Math.floor(Math.random() * lines.length)];
          return `${pick[0]} | ${pick[1]}`;
      }

      // Rick & Morty Interactions
      if ((c1.id === 'sanchez_rick' && c2.id === 'smith_morty') || (c2.id === 'sanchez_rick' && c1.id === 'smith_morty')) {
          const lines = [
              [`Rick: 听着，Morty，我需要你把这个种子...`, `Morty: 哦，不，Rick，我不干了！`],
              [`Morty: 我们在哪？这个桃源看起来很奇怪。`, `Rick: 别犯傻了，Morty，这只是一个低分辨率的模拟。`],
              [`Rick: 我需要喝一杯。`, `Morty: Rick，现在才早上十点！`],
              [`Rick: Wubba Lubba Dub Dub!`, `Morty: 呃，好吧...`]
          ];
          const pick = lines[Math.floor(Math.random() * lines.length)];
          return `${pick[0]} | ${pick[1]}`;
      }

      if ((c1.id === 'sanchez_rick' && c2.id === 'simpson_homer') || (c2.id === 'sanchez_rick' && c1.id === 'simpson_homer')) {
          const lines = [
              [`Rick: 你这个黄皮肤的胖子，给我拿瓶酒来。`, `Homer: 你有甜甜圈吗？`],
              [`Homer: 你的头发看起来像Marge的蓝色版本。`, `Rick: 闭嘴，你这个低智商的碳基生物。`],
              [`Rick: 我们去喝一杯？`, `Homer: 只要你请客！`]
          ];
          const pick = lines[Math.floor(Math.random() * lines.length)];
          return `${pick[0]} | ${pick[1]}`;
      }

      // Ralph Wiggum (The chaotic element)
      if (c1.id === 'ralph' || c2.id === 'ralph') {
          const ralph = c1.id === 'ralph' ? c1 : c2;
          const other = c1.id === 'ralph' ? c2 : c1;
          const lines = [
              [`${ralph.name}: 我的猫嘴里有猫粮的味道。`, `${other.name}: ...好极了，拉尔夫。`],
              [`${ralph.name}: 医生说我的鼻子会流鼻血是因为我在挖宝藏。`, `${other.name}: 离我远点。`],
              [`${ralph.name}: 我是独角兽！`, `${other.name}: 你只是把冰淇淋筒粘在头上了。`],
              [`${ralph.name}: 鸭子说你要倒霉了。`, `${other.name}: 什么鸭子？`],
              [`${ralph.name}: 老师说我以后可以当消防车。`, `${other.name}: 呃，是消防员吧？`],
              [`${ralph.name}: 睡觉就是当维京海盗的时间。`, `${other.name}: 你真奇怪。`]
          ];
          const pick = lines[Math.floor(Math.random() * lines.length)];
          return `${pick[0]} | ${pick[1]}`;
      }

      // Burns & Smithers
      if ((c1.id === 'burns' && c2.id === 'smithers') || (c2.id === 'burns' && c1.id === 'smithers')) {
          const isBurns1 = c1.id === 'burns';
          const speaker = isBurns1 ? c1.name : c2.name;
          const listener = isBurns1 ? c2.name : c1.name;
          const lines = [
              [`${speaker}: 史密瑟斯，我的茶呢？`, `${listener}: 就在这里，先生，刚泡好的。`],
              [`${speaker}: 这些懒惰的工人...`, `${listener}: 是的先生，他们不懂您的伟大。`],
              [`${listener}: 先生，您今天看起来棒极了。`, `${speaker}: 我知道。`],
              [`${speaker}: 释放猎犬！...哦，等等，这里没有猎犬。`, `${listener}: 我会去做一只，先生。`],
              [`${speaker}: 那个发光的绿色东西是什么？`, `${listener}: 那是放射性废料，先生，还是别碰为好。`]
          ];
          const pick = lines[Math.floor(Math.random() * lines.length)];
          return `${pick[0]} | ${pick[1]}`;
      }

      // Homer & Marge
      if ((c1.id === 'simpson_homer' && c2.id === 'simpson_marge') || (c2.id === 'simpson_homer' && c1.id === 'simpson_marge')) {
          const lines = [
              [`侯莫: 玛奇，家里还有甜甜圈吗？`, `玛奇: 侯莫！你已经吃了一整盒了！`],
              [`侯莫: 我爱你，玛奇。`, `玛奇: 哦，侯莫...`],
              [`玛奇: 孩子们最近很乖。`, `侯莫: 是啊，特别是那个不说话的。`],
              [`侯莫: 为什么我有三个孩子却没钱，只有三个钱却没孩子？`, `玛奇: 侯莫，你在说什么啊？`]
          ];
          const pick = lines[Math.floor(Math.random() * lines.length)];
          return `${pick[0]} | ${pick[1]}`;
      }

      // Homer & Flanders
      if ((c1.id === 'simpson_homer' && c2.id === 'ned') || (c2.id === 'simpson_homer' && c1.id === 'ned')) {
          const isHomer1 = c1.id === 'simpson_homer';
          const homer = isHomer1 ? c1.name : c2.name;
          const ned = isHomer1 ? c2.name : c1.name;
           const lines = [
              [`${ned}: 嘿，邻居！今天是个美好的日子！`, `${homer}: 闭嘴，弗兰德。`],
              [`${ned}: 想要来点无咖啡因咖啡吗？`, `${homer}: 走开，弗兰德。`],
              [`${homer}: 把我的割草机还给我！`, `${ned}: 可那是我的割草机...`],
              [`${ned}: 嘟哩嘟哩，邻居！`, `${homer}: 愚蠢的性感弗兰德...`]
          ];
          const pick = lines[Math.floor(Math.random() * lines.length)];
          return `${pick[0]} | ${pick[1]}`;
      }
      
      // Bart & Lisa
      if ((c1.id === 'simpson_bart' && c2.id === 'simpson_lisa') || (c2.id === 'simpson_bart' && c1.id === 'simpson_lisa')) {
           const lines = [
              [`巴特: 吃我的短裤！`, `丽萨: 你真幼稚，巴特。`],
              [`丽萨: 我在练习萨克斯。`, `巴特: 别吹了！`],
              [`巴特: 我敢打赌你不敢做这个。`, `丽萨: 我才不跟你赌。`],
              [`丽萨: 只要有书，我就不孤单。`, `巴特: 书呆子警告！`]
          ];
          const pick = lines[Math.floor(Math.random() * lines.length)];
          return `${pick[0]} | ${pick[1]}`;
      }

      // Contextual: Activity Based
      const activity = c1.currentActivity;
      if (activity === c2.currentActivity && activity !== 'Idle' && activity !== 'Home' && activity !== 'Museum') {
          if (activity === BuildingType.Bar && Math.random() < 0.6) {
              const lines = [
                  "再来一杯，这顿我请！",
                  "这就是生活，朋友。",
                  "听说了吗？隔壁那家超市在打折。",
                  "为了桃源，干杯！",
                  "我老婆如果知道我在这...嘘。"
              ];
              return `${c1.name}: ${lines[Math.floor(Math.random() * lines.length)]}`;
          }
          if (activity === BuildingType.School && Math.random() < 0.6) {
              const lines = [
                  "作业借我抄抄？",
                  "放学别走！",
                  "这道题太难了...",
                  "我想回家看电视。",
                  "其实我也不是很讨厌上学，只要没有考试。"
              ];
              return `${c1.name}: ${lines[Math.floor(Math.random() * lines.length)]}`;
          }
          if (activity === BuildingType.Farm && Math.random() < 0.6) {
              const lines = [
                  "这瓜保熟吗？",
                  "锄禾日当午...",
                  "这一季的收成肯定不错。",
                  "累死了，歇会儿吧。",
                  "这种田的生活虽然累，但也踏实。"
              ];
               return `${c1.name}: ${lines[Math.floor(Math.random() * lines.length)]}`;
          }
          if (activity === BuildingType.Industrial && Math.random() < 0.6) {
               const lines = [
                  "又是一天，又是同样的螺丝钉。",
                  "小心那台机器，它咬人。",
                  "主管看过来了，快装作很忙。",
                  "为了薪水，忍了。",
                  "安全第一，比赛第二。"
              ];
              return `${c1.name}: ${lines[Math.floor(Math.random() * lines.length)]}`;
          }
          if (activity === BuildingType.BasketballCourt && Math.random() < 0.6) {
              const lines = [
                  "传球！传球！",
                  "这球投得太准了！",
                  "防守！",
                  "我也想扣篮。",
                  "再来一局！"
              ];
              return `${c1.name}: ${lines[Math.floor(Math.random() * lines.length)]}`;
          }
          if (activity === BuildingType.SoccerField && Math.random() < 0.6) {
              const lines = [
                  "射门！",
                  "越位了！",
                  "好球！",
                  "注意配合！",
                  "裁判，那是犯规！"
              ];
              return `${c1.name}: ${lines[Math.floor(Math.random() * lines.length)]}`;
          }
      }

      // ... (Rest of Dialogue Logic) ...
      // --- Trait Based Generic Dialogues ---
      
      let speaker = c1;
      let listener = c2;
      
      // High Faith Interaction
      if (speaker.traits.faith > 0.8) {
          const lines = [
              "愿主保佑你。",
              "这周日来教堂吗？",
              "我为你的灵魂祈祷。",
              "这真是神迹啊。",
              "心中的宁静比金钱更重要。"
          ];
          return `${speaker.name}: ${lines[Math.floor(Math.random() * lines.length)]}`;
      }

      // High Greed Interaction
      if (speaker.traits.greed > 0.8) {
           const lines = [
              "时间就是金钱，朋友。",
              "你知道怎么赚快钱吗？",
              "这东西太贵了，不值。",
              "嘿，借我点钱？",
              "我看那个空地可以盖个赌场。"
          ];
          return `${speaker.name}: ${lines[Math.floor(Math.random() * lines.length)]}`;
      }

      // High Gluttony
      if (speaker.traits.gluttony > 0.8) {
           const lines = [
              "我好饿...",
              "那边好像有香味。",
              "甜甜圈...流口水...",
              "午饭吃什么？",
              "人生在世，吃喝二字。"
          ];
          return `${speaker.name}: ${lines[Math.floor(Math.random() * lines.length)]}`;
      }
      
      // High Work Aversion
      if (speaker.traits.workAversion > 0.8) {
           const lines = [
              "我想回家躺着。",
              "还没下班吗？",
              "这就是所谓的生活吗？累。",
              "咱们溜吧？",
              "如果能一辈子不工作该多好。"
          ];
          return `${speaker.name}: ${lines[Math.floor(Math.random() * lines.length)]}`;
      }

      // Generic based on affinity
      if (affinity > 60) { // Close Friends
           const opts = [
               "嘿！老伙计，见到你真高兴！",
               "这周末来我家烧烤怎么样？我准备了上好的牛排。",
               "咱们真是心有灵犀！",
               "哈哈，你总是这么幽默！",
               "最近怎么样？家里都好吧？",
               "有你在，这地方也没那么糟糕了。"
           ];
           return `${speaker.name}: ${opts[Math.floor(Math.random() * opts.length)]}`;
      } else if (affinity > 20) { // Friends
            const opts = [
                "哟，是你啊。",
                "最近忙吗？",
                "听说最近有些新八卦。",
                "下次一起去喝一杯？",
                "你的新衣服不错。"
            ];
            return `${speaker.name}: ${opts[Math.floor(Math.random() * opts.length)]}`;
      } else if (affinity < -20) {
           const opts = [
               "离我远点。",
               "我不同意你的看法。",
               "别挡路。",
               "哼，又是你。",
               "真是令人讨厌。",
               "看到你我就头疼。"
           ];
           return `${speaker.name}: ${opts[Math.floor(Math.random() * opts.length)]}`;
      } else {
           // Neutral/Acquaintance
           const opts = [
               "今天天气不错。",
               "工作还顺利吗？",
               "最近有没有看新闻？",
               "你好啊。",
               "嗯...借过。"
           ];
           return `${speaker.name}: ${opts[Math.floor(Math.random() * opts.length)]}`;
      }
  };

  // --- Game Loop ---
  useEffect(() => {
    if (!gameStarted) return;

    const intervalId = setInterval(async () => {
      // ... (Stats Logic preserved) ...
      const currentStats = statsRef.current;
      const currentGrid = gridRef.current;
      let currentCitizens = [...citizensRef.current];
      let currentFamilies: Record<string, FamilyData> = { ...familiesRef.current };

      let newTime = currentStats.timeOfDay + (0.005 * timeSpeed);
      let newDay = currentStats.day;
      
      if (newTime >= 1.0) {
          newTime = 0.0;
          newDay += 1;
          updateWeatherAndSeason(newDay);
          // ... (Existing Day-change logic preserved) ...
          currentCitizens = currentCitizens.map(c => {
              const fam = currentFamilies[c.familyId];
              const friends = Object.entries(c.relationships)
                  .filter(([, val]) => val > FRIENDSHIP_THRESHOLD)
                  .map(([id]) => currentCitizens.find(cit => cit.id === id))
                  .filter(x => x !== undefined) as Citizen[];
              let newTraits = { ...c.traits };
              if (c.happiness > 85) {
                  newTraits.empathy += 0.01; 
                  newTraits.greed -= 0.01;
              } else if (c.happiness < 40) {
                  newTraits.greed += 0.01; 
                  newTraits.workAversion += 0.01;
              }
              if (friends.length > 0) {
                  const avgFaith = friends.reduce((sum, f) => sum + f.traits.faith, 0) / friends.length;
                  const avgEmpathy = friends.reduce((sum, f) => sum + f.traits.empathy, 0) / friends.length;
                  newTraits.faith = newTraits.faith * 0.98 + avgFaith * 0.02;
                  newTraits.empathy = newTraits.empathy * 0.98 + avgEmpathy * 0.02;
              }
              if (fam) {
                  if (fam.money > 2000) {
                      newTraits.frugality -= 0.01;
                      newTraits.faith += 0.005;
                  } else if (fam.money < 300) {
                      newTraits.frugality += 0.01;
                      newTraits.greed += 0.005;
                  }
              }
              (Object.keys(newTraits) as (keyof typeof newTraits)[]).forEach(k => {
                  newTraits[k] = Math.max(0.0, Math.min(1.0, newTraits[k]));
              });
              return { ...c, traits: newTraits };
          });
          
          // ... (Economy Logic preserved) ...
          const targetBuffer = 30;
          let moneyDelta = 0;
          let newFood = currentStats.food;
          let newLastImportDay = currentStats.lastFoodImportDay;

          if (newFood > targetBuffer) {
              const surplus = Math.floor(newFood - targetBuffer);
              const profit = surplus * FOOD_EXPORT_PRICE;
              moneyDelta += profit;
              addNewsItem({ id: Date.now().toString(), text: `💰 出售了 ${surplus} 份余粮，获利 $${profit}。`, type: 'positive' });
              newFood = targetBuffer;
          } 
          else if (newFood < targetBuffer) {
              const daysSinceImport = currentStats.day - currentStats.lastFoodImportDay;
              if (daysSinceImport >= FOOD_IMPORT_COOLDOWN) {
                  const deficit = Math.floor(targetBuffer - newFood);
                  const buyAmount = Math.min(deficit, FOOD_IMPORT_LIMIT); 
                  const cost = buyAmount * FOOD_IMPORT_COST;
                  if (currentStats.money >= cost) {
                       moneyDelta -= cost;
                       newFood += buyAmount;
                       newLastImportDay = newDay;
                       addNewsItem({ id: Date.now().toString(), text: `📉 紧急进口: 斥巨资$${cost} 购入 ${buyAmount} 份粮食 (限额20/5天)。`, type: 'neutral' });
                  } else {
                       addNewsItem({ id: Date.now().toString(), text: `💸 国库空虚，无力进口粮食！饥荒蔓延...`, type: 'negative' });
                  }
              } else {
                   addNewsItem({ id: Date.now().toString(), text: `🚫 进口限额冷却中 (还需 ${FOOD_IMPORT_COOLDOWN - daysSinceImport} 天)，无法购买粮食！`, type: 'negative' });
              }
          }

          setStats(prev => ({ 
              ...prev, 
              money: prev.money + moneyDelta, 
              day: newDay, 
              food: Math.round(newFood),
              lastFoodImportDay: newLastImportDay
          }));
          
          handleVotingCycle();

          isBartTruantRef.current = false;
          bartTruantLocationRef.current = null;
          Object.values(currentFamilies).forEach(f => f.gardenLevel = Math.max(0, f.gardenLevel - 5));

          if (aiEnabled) {
             generateSocialSummary(currentCitizens, { ...currentStats, day: newDay }).then(summary => {
                 if (summary) {
                     setSocialSummary(summary);
                     setTimeSpeed(1);
                 }
             });
          }
      } else {
          setStats(prev => ({ ...prev, timeOfDay: newTime }));
      }

      const minutesTotal = Math.floor(newTime * 1440);
      const currentHour = Math.floor(minutesTotal / 60);
      const isNight = currentHour >= 21 || currentHour < 6; // Expanded Night (6 AM sunrise)
      const isLateNight = currentHour >= 23 || currentHour < 5;
      const isSchoolHours = currentHour >= 9 && currentHour < 15;
      const schoolMinutes = minutesTotal - 540;
      let isRecess = false;
      if (isSchoolHours && schoolMinutes >= 0) {
          if ((schoolMinutes % 50) >= 40) isRecess = true;
      }
      const isLunch = minutesTotal >= 720 && minutesTotal < 750;
      const isWorkHours = currentHour >= 9 && currentHour < 17;
      const isMuseumActiveHours = currentHour >= 22 || currentHour < 5;

      // Day 9 Marathon Event Logic
      const isMarathonEvent = currentStats.day === 9 && currentHour >= 8 && currentHour < 10;
      if (isMarathonEvent && currentHour === 8 && minutesTotal % 60 === 0) {
           addNewsItem({ id: Date.now().toString(), text: `🏃‍♂️ 桃源马拉松开跑！全镇居民都在操场集合！`, type: 'positive' });
      }

      // Art Class Event (Day % 7 == 2, 13:00 - 16:00)
      const isArtClass = (currentStats.day % 7 === 2) && (currentHour >= 13 && currentHour < 16);
      if (isArtClass && currentHour === 13 && minutesTotal % 60 === 0) {
           addNewsItem({ id: Date.now().toString(), text: `🎨 户外写生课: 孩子们都去农田跟 Vincent 学画画了！`, type: 'positive' });
      }

      // PE Class Event (Day % 7 == 3, 13:00 - 16:00)
      const isPEClass = (currentStats.day % 7 === 3) && (currentHour >= 13 && currentHour < 16);
      if (isPEClass && currentHour === 13 && minutesTotal % 60 === 0) {
            addNewsItem({ id: Date.now().toString(), text: `🏀 体育公开课: 乔丹和科比正在篮球场指导全校学生！`, type: 'positive' });
      }

      const isFoodCrisis = currentStats.food < 10;
      if (!isFoodCrisis) hasPanicKissed.current = false; 

      const buildingCounts: Record<string, number> = {};
      const presentBuildingTypes = new Set<BuildingType>();
      currentGrid.flat().forEach(tile => {
          if (tile.buildingType !== BuildingType.None && tile.isAnchor) {
              buildingCounts[tile.buildingType] = (buildingCounts[tile.buildingType] || 0) + 1;
              presentBuildingTypes.add(tile.buildingType);
          }
      });
      const hasSchool = buildingCounts[BuildingType.School] > 0;
      const hasFactory = buildingCounts[BuildingType.Industrial] > 0;
      const hasFarm = buildingCounts[BuildingType.Farm] > 0;
      const hasBar = buildingCounts[BuildingType.Bar] > 0;
      const hasSupermarket = buildingCounts[BuildingType.Supermarket] > 0;
      const hasPlayground = buildingCounts[BuildingType.Playground] > 0;
      const hasOpera = buildingCounts[BuildingType.OperaHouse] > 0;
      const hasPark = buildingCounts[BuildingType.Park] > 0;
      const hasCinema = buildingCounts[BuildingType.Cinema] > 0;
      const hasPower = buildingCounts[BuildingType.PowerPlant] > 0;
      const hasTrack = buildingCounts[BuildingType.TrackField] > 0;
      const hasBasket = buildingCounts[BuildingType.BasketballCourt] > 0;
      const hasSoccer = buildingCounts[BuildingType.SoccerField] > 0;
      const hasPlaza = buildingCounts[BuildingType.Plaza] > 0;
      const hasLibrary = buildingCounts[BuildingType.Library] > 0;
      const hasChurch = buildingCounts[BuildingType.Church] > 0;
      const hasTaoistTemple = buildingCounts[BuildingType.TaoistTemple] > 0;
      
      const farmTileCount = buildingCounts[BuildingType.Farm] || 0;
      const dailyFarmProdPerPerson = Math.round(10 + (farmTileCount * 0.25));
      const tickFarmProdPerPerson = dailyFarmProdPerPerson / 200;

      // Burns Charity Logic
      if (currentStats.burnsTreasury > 10000 && (currentStats.day - lastBurnsCharityDay.current > 3)) {
         // ... (Logic preserved) ...
         const workers = currentCitizens.filter(c => c.isWorker || c.job === BuildingType.Industrial);
          if (workers.length > 0) {
              const avgHappiness = workers.reduce((sum, w) => sum + w.happiness, 0) / workers.length;
              if (avgHappiness < 45) {
                   // Define charity options with limits
                   const charityOptions = [
                       { type: BuildingType.Park, limit: 2 },
                       { type: BuildingType.Bar, limit: 2 },
                       { type: BuildingType.BasketballCourt, limit: 2 },
                       { type: BuildingType.SoccerField, limit: 2 },
                       { type: BuildingType.Bamboo, limit: 2 },
                       { type: BuildingType.PeachTree, limit: 8 }
                   ];

                   // Filter options based on current building counts
                   const validOptions = charityOptions.filter(opt => 
                       (buildingCounts[opt.type] || 0) < opt.limit
                   );

                   if (validOptions.length > 0) {
                       const selection = validOptions[Math.floor(Math.random() * validOptions.length)];
                       const type = selection.type;
                   let factoryLoc: {x: number, y: number} | undefined = undefined;
                   for(let y=0; y<GRID_SIZE; y++){
                       for(let x=0; x<GRID_SIZE; x++){
                           if (currentGrid[y][x].buildingType === BuildingType.Industrial && currentGrid[y][x].isAnchor) {
                               factoryLoc = {x, y};
                               break;
                           }
                       }
                       if (factoryLoc) break;
                   }
                   const site = findConstructionSite(type, currentGrid, factoryLoc);
                   if (site) {
                       const cost = BUILDINGS[type].cost;
                       setStats(prev => ({ ...prev, burnsTreasury: prev.burnsTreasury - cost }));
                       const config = BUILDINGS[type];
                       const newGrid = currentGrid.map(row => [...row]);
                       for(let dy=0; dy<config.depth; dy++){
                           for(let dx=0; dx<config.width; dx++){
                               newGrid[site.y+dy][site.x+dx] = {
                                   x: site.x+dx, y: site.y+dy, 
                                   buildingType: type, 
                                   isAnchor: (dx===0 && dy===0) 
                               };
                           }
                       }
                       setGrid(newGrid);
                       lastBurnsCharityDay.current = currentStats.day;
                       addNewsItem({ id: Date.now().toString(), text: `🎩 伯恩斯善心大发! 为了安抚愤怒的工人，他在工厂旁建造了 ${config.name}!`, type: 'positive' });
                   }
              }
          }
      }
    }
      let farmingOutput = 0;
      let factoryIncome = 0;
      let supermarketIncome = 0;
      let barIncome = 0;
      let dailyTechGen = 0;
      let crisisCooperation = false;

      Object.keys(currentFamilies).forEach(fid => {
          if (fid === 'museum') return;
          currentFamilies[fid].groceryNeeds += (0.05 * timeSpeed); 
          if (currentFamilies[fid].groceryNeeds > 100) currentFamilies[fid].groceryNeeds = 100;
      });

      // Bart Truancy Logic (Check once per afternoon)
      if (currentHour >= 13 && currentHour < 15 && isSchoolHours && !isBartTruantRef.current) {
          // 15% chance, but NOT if it's Art Class day OR PE Class day (he likes PE and Art)
          if (!isArtClass && !isPEClass && Math.random() < 0.15) {
              isBartTruantRef.current = true;
              // 50% Playground, 50% Taoist Temple (Po)
              if (hasTaoistTemple && Math.random() < 0.5) {
                   bartTruantLocationRef.current = BuildingType.TaoistTemple;
                   addNewsItem({ 
                      id: Date.now().toString(), 
                      text: `🐼 巴特逃学去山上找神龙大侠学功夫了！`, 
                      type: 'neutral' 
                  });
              } else {
                   bartTruantLocationRef.current = BuildingType.Playground;
                   addNewsItem({ 
                      id: Date.now().toString(), 
                      text: `😈 捣蛋时刻: 巴特逃学去了乐园！玛奇被老师叫到了学校！`, 
                      type: 'negative' 
                  });
              }
          }
      }

      // ------------------------------------
      // ACTIVITY & BEHAVIOR LOGIC
      // ------------------------------------
      currentCitizens = currentCitizens.map(citizen => {
          let activity = citizen.currentActivity || 'Idle';
          let actionDesc = citizen.lastActionDesc || '';
          const famData = currentFamilies[citizen.familyId];
          const isAdult = citizen.age >= 18;
          const isKid = citizen.age < 18;
          const isExhibit = citizen.familyId === 'museum';

          // --- COOLDOWN LOGIC (Fixing random wandering) ---
          const isCooldownActive = (citizen.activityCooldown || 0) > 0;
          let newCooldown = citizen.activityCooldown || 0;

          if (!isCooldownActive) {
                // Determine NEW Activity only if cooldown is expired
                
                // --- Priority 1: Events (Art Class / PE Class / Marathon) ---
                if (isPEClass && isKid && hasBasket) {
                    activity = BuildingType.BasketballCourt;
                    actionDesc = '体育课(篮球)';
                    newCooldown = 10;
                }
                else if (isArtClass && isKid && hasFarm) {
                    activity = 'Farm';
                    actionDesc = '户外写生课';
                    newCooldown = 10;
                }
                else if (citizen.id === 'bolt') {
                    // Runs every 2 hours, rests for 1 hour
                    if (currentHour % 3 === 2) {
                        activity = 'TrackField';
                        actionDesc = '原地休息';
                        newCooldown = 5; // Short cooldown for state check
                    } else {
                        activity = 'TrackField';
                        actionDesc = '冲刺训练';
                        newCooldown = 10;
                    }
                }
                // --- Dragon Warrior (Po) Logic ---
                else if (citizen.id === 'po') {
                    // 1. Crisis: Food < 10
                    if (currentStats.food < 10 && hasFarm) {
                        activity = 'Farm';
                        actionDesc = '神龙收割(救灾)';
                        newCooldown = 10;
                    }
                    // 2. Bart Interaction: Teaching Kung Fu
                    else if (isBartTruantRef.current && bartTruantLocationRef.current === BuildingType.TaoistTemple && isSchoolHours) {
                        activity = BuildingType.TaoistTemple;
                        actionDesc = '教巴特功夫';
                        newCooldown = 10;
                    }
                    // 3. Bart Escort Mission (7PM - 7:30PM)
                    else if (currentHour === 19 && minutesTotal < 1170) { // 19:30
                         // Logic handled below in Bart's section mostly, but Po needs to mimic movement
                         activity = BuildingType.Residential; // Walking to Bart's home area essentially
                         actionDesc = '护送巴特回家';
                         newCooldown = 10;
                    }
                    // 4. Hunger Logic (Lunch or Grocery Needs)
                    else if ((isLunch || famData.groceryNeeds > 80) && hasSupermarket) {
                        activity = 'Supermarket';
                        actionDesc = '买干脆面';
                        newCooldown = 15;
                    }
                    // 5. Default Routine
                    else {
                        const rand = Math.random();
                        if (rand < 0.7) {
                            activity = BuildingType.TaoistTemple;
                            actionDesc = '修炼内功';
                        } else {
                            activity = BuildingType.HighMountain; // Stand on mountain
                            actionDesc = '冥想';
                        }
                        newCooldown = 20;
                    }
                }
                // --- Larry Daley Logic ---
                else if (citizen.id === 'larry') {
                    if (currentHour >= 9 && currentHour < 10) {
                        activity = 'School';
                        actionDesc = '校门口迎接';
                        newCooldown = 20;
                    } else if (currentHour >= 16 && currentHour < 17) {
                        activity = 'School';
                        actionDesc = '维持放学秩序';
                        newCooldown = 20;
                    } else if (isNight && (currentHour >= 21 || currentHour < 5)) {
                        // Night Shift - Patrol Randomly
                        const nightActs: (BuildingType | 'Wander')[] = ['Wander'];
                        if (hasPark) nightActs.push(BuildingType.Park);
                        if (hasPlaza) nightActs.push(BuildingType.Plaza);
                        if (hasTrack) nightActs.push(BuildingType.TrackField);
                        if (hasBasket) nightActs.push(BuildingType.BasketballCourt);
                        nightActs.push(BuildingType.Museum); // Sometimes return to base

                        const choice = nightActs[Math.floor(Math.random()*nightActs.length)];
                        activity = choice;
                        actionDesc = choice === 'Wander' ? '夜间巡逻' : '重点排查';
                        newCooldown = 15;
                    } else {
                        // Daytime Free Roam
                         const rand = Math.random();
                         if (rand < 0.3 && hasFarm) {
                             activity = 'Farm';
                             actionDesc = '看Vincent画画';
                         } else if (rand < 0.5 && hasBasket) {
                             activity = 'BasketballCourt';
                             actionDesc = '看球赛';
                         } else if (rand < 0.7 && hasSupermarket) {
                             activity = 'Supermarket';
                             actionDesc = '买电池';
                         } else {
                             activity = 'Plaza';
                             actionDesc = '闲逛';
                         }
                         newCooldown = 20;
                    }
                }
                // --- Basketball Stars Logic ---
                else if (citizen.id === 'jordan' || citizen.id === 'kobe') {
                    if (isPEClass && hasBasket) {
                        activity = BuildingType.BasketballCourt;
                        actionDesc = '战术教学'; // Teaching kids
                        newCooldown = 10;
                    } else if (isNight && currentHour >= 2 && currentHour < 5) {
                         // Sleep only briefly 2AM-5AM
                        activity = 'Home';
                        actionDesc = '极短睡眠';
                        newCooldown = 10;
                    } else {
                        // Training all day
                        if (Math.random() < 0.2) {
                            activity = BuildingType.BasketballCourt;
                            actionDesc = '坐下研究战术'; // Rest
                            newCooldown = 15;
                        } else {
                            activity = BuildingType.BasketballCourt;
                            actionDesc = '没日没夜的单挑'; // 1v1
                            newCooldown = 20;
                        }
                    }
                }
                // Day 9 Marathon Event
                else if (isMarathonEvent) {
                    if (citizen.id === 'simpson_homer') {
                        activity = 'TrackField'; 
                        actionDesc = '围观吃甜甜圈'; 
                    } else {
                        activity = 'TrackField';
                        actionDesc = '全镇马拉松';
                    }
                    newCooldown = 20; // Re-check periodically
                }
                // --- Priority 2: Vincent (Painter) ---
                else if (citizen.id === 'vincent') {
                    if (isNight) {
                        activity = 'Home';
                        actionDesc = '休息';
                        newCooldown = 20;
                    } else if (isArtClass && hasFarm) {
                        activity = 'Farm';
                        actionDesc = '教授绘画';
                        newCooldown = 10;
                    } else {
                        // Vincent's wandering
                        const rand = Math.random();
                        if (rand < 0.3 && hasFarm) {
                            activity = 'Farm';
                            actionDesc = '田野写生';
                        } else if (rand < 0.5 && hasChurch) {
                            activity = 'Church';
                            actionDesc = '描绘教堂';
                        } else if (rand < 0.7 && hasPark) {
                            activity = 'Park';
                            actionDesc = '公园速写';
                        } else if (hasPlaza) {
                            activity = 'Plaza';
                            actionDesc = '观察行人';
                        } else {
                            activity = 'Home';
                            actionDesc = '整理画作';
                        }
                        newCooldown = 25; // Paints for a while
                    }
                }
                // --- Priority 3: Museum Exhibits (Optimized Night Life) ---
                else if (isExhibit) {
                    if (isMuseumActiveHours) {
                        // Helper to pick random active building
                        const pickRandomBuilding = () => {
                             const types = Array.from(presentBuildingTypes).filter(t => t !== BuildingType.None && t !== BuildingType.Road && t !== BuildingType.Mountain);
                             if (types.length > 0) return types[Math.floor(Math.random() * types.length)];
                             return 'Wander';
                        };

                        // 1. Force Return to Museum at dawn (4AM-5AM)
                        if (currentHour >= 4 && currentHour < 5) {
                            activity = 'Museum';
                            actionDesc = '归位';
                            newCooldown = 20;
                        } 
                        // 2. Active Roaming Logic
                        else {
                            let choices: { type: BuildingType | 'Wander', weight: number, desc: string }[] = [];
                            
                            // Base option for everyone: Explore randomly
                            choices.push({ type: 'Wander', weight: 3, desc: '夜间探险' });

                            // Character Preferences
                            if (citizen.id === 'roosevelt') {
                                if (hasTrack) choices.push({ type: BuildingType.TrackField, weight: 4, desc: '指导博尔特' });
                                if (hasPark) choices.push({ type: BuildingType.Park, weight: 3, desc: '夜间骑行' });
                                if (hasPlaza) choices.push({ type: BuildingType.Plaza, weight: 3, desc: '巡视领地' });
                                if (hasSchool) choices.push({ type: BuildingType.School, weight: 2, desc: '视察学校' });
                            } 
                            else if (citizen.id === 'dumdum') {
                                if (hasSupermarket) choices.push({ type: BuildingType.Supermarket, weight: 5, desc: '找口香糖' });
                                if (hasFactory) choices.push({ type: BuildingType.Industrial, weight: 2, desc: '寻找巨石亲戚' });
                                choices.push({ type: 'Wander', weight: 2, desc: '寻找糖果' });
                            } 
                            else if (citizen.id === 'rexy') {
                                if (hasPlayground) choices.push({ type: BuildingType.Playground, weight: 3, desc: '追逐尾巴' });
                                if (hasPark) choices.push({ type: BuildingType.Park, weight: 4, desc: '寻找骨头' });
                                if (hasFarm) choices.push({ type: BuildingType.Farm, weight: 3, desc: '奔跑' });
                                choices.push({ type: 'Wander', weight: 5, desc: '狩猎本能' }); // Loves to roam
                            } 
                            else if (citizen.id === 'octavius' || citizen.id === 'jedediah') {
                                if (hasLibrary) choices.push({ type: BuildingType.Library, weight: 3, desc: '研习兵法' });
                                if (hasBar) choices.push({ type: BuildingType.Bar, weight: 3, desc: '微型醉酒' });
                                if (hasPlaza) choices.push({ type: BuildingType.Plaza, weight: 2, desc: '微型战争' });
                            } 
                            else if (citizen.id === 'attila') {
                                if (hasFactory) choices.push({ type: BuildingType.Industrial, weight: 3, desc: '破坏冲动' });
                                if (hasPark) choices.push({ type: BuildingType.Park, weight: 3, desc: '拥抱树木' });
                                if (hasBar) choices.push({ type: BuildingType.Bar, weight: 2, desc: '大吼大叫' });
                            }

                            // Add a random existing building as a "Curiosity" target
                            const randomB = pickRandomBuilding();
                            if (randomB !== 'Wander') {
                                choices.push({ type: randomB, weight: 1, desc: '好奇参观' });
                            }

                            // Select based on weight
                            let totalWeight = choices.reduce((sum, c) => sum + c.weight, 0);
                            let r = Math.random() * totalWeight;
                            let selected = choices[0];
                            for(const c of choices) {
                                if (r < c.weight) { selected = c; break; }
                                r -= c.weight;
                            }

                            activity = selected.type;
                            actionDesc = selected.desc;
                            newCooldown = 15; // Move fairly often
                        }
                    } else {
                        activity = 'Museum';
                        actionDesc = '化石/雕像状态';
                        newCooldown = 20;
                    }
                } 
                // --- Priority 4: Regular Citizens (Night Life & Day Life) ---
                else {
                    // Care Package Logic for Vincent
                    let isVisitingVincent = false;
                    if ((citizen.id === 'simpson_marge' || citizen.id === 'ned') && !isNight && !isWorkHours) {
                        const vincent = currentCitizens.find(c => c.id === 'vincent');
                        if (vincent && (vincent.currentActivity === 'Farm' || vincent.currentActivity === 'Park') && Math.random() < 0.2) {
                             activity = vincent.currentActivity;
                             actionDesc = '给文森特送食物';
                             newCooldown = 15;
                             isVisitingVincent = true;
                        }
                    }

                    if (!isVisitingVincent) {
                        // Volunteer Logic during crisis
                        let volunteerToFarm = false;
                        if (isFoodCrisis && isAdult && citizen.traits.familyResponsibility > 0.6 && hasFarm) {
                            volunteerToFarm = true;
                            crisisCooperation = true;
                        }

                        if (volunteerToFarm) {
                            activity = 'Farm';
                            actionDesc = '志愿救灾(耕种)';
                            newCooldown = 10;
                        } 
                        // --- NIGHT LOGIC (More dynamic now) ---
                        else if (isNight) {
                            // Late night -> mostly home
                            if (isLateNight) {
                                activity = 'Home';
                                actionDesc = '睡觉';
                                newCooldown = 15; // Sleep for a while
                            } else {
                                // Early Night (21:00 - 23:00)
                                if (isKid) {
                                    if (hasPlayground && Math.random() < 0.3) {
                                        activity = 'Playground';
                                        actionDesc = '夜间玩耍';
                                        newCooldown = 10;
                                    } else {
                                        activity = 'Home';
                                        actionDesc = '写作业/睡觉';
                                        newCooldown = 10;
                                    }
                                } else {
                                    // Adults
                                    const rand = Math.random();
                                    if (hasBar && rand < 0.15 && famData.money > 200) {
                                        activity = 'Bar';
                                        actionDesc = '夜生活';
                                        newCooldown = 20;
                                    } else if (hasCinema && rand < 0.25 && rand >= 0.15 && famData.money > 300) {
                                        activity = 'Cinema';
                                        actionDesc = '午夜场电影';
                                        newCooldown = 20;
                                    } else if (hasOpera && rand < 0.3 && rand >= 0.25 && famData.money > 2000) {
                                        activity = 'OperaHouse';
                                        actionDesc = '听歌剧';
                                        newCooldown = 20;
                                    } else if ((hasPark || hasPlaza) && rand < 0.45 && rand >= 0.3) {
                                        activity = hasPlaza ? 'Plaza' : 'Park';
                                        actionDesc = '夜跑/散步';
                                        newCooldown = 10;
                                    } else if (hasTrack && citizen.traits.workAversion < 0.3 && Math.random() < 0.1) {
                                        activity = 'TrackField';
                                        actionDesc = '夜跑';
                                        newCooldown = 10;
                                    } else {
                                        activity = 'Home';
                                        actionDesc = '休息';
                                        newCooldown = 20;
                                    }
                                }
                            }
                        } 
                        // --- DAY LOGIC ---
                        else if (isLunch) {
                            activity = hasSupermarket && Math.random() < 0.5 ? 'Supermarket' : 'Idle';
                            actionDesc = '午休';
                            newCooldown = 10;
                        } else if (citizen.isWorker && isWorkHours && hasFactory) {
                            activity = BuildingType.Industrial;
                            actionDesc = '工作中';
                            newCooldown = 10; // Work blocks
                        } else if (isKid && hasSchool && isSchoolHours) {
                            if (isRecess) {
                                if (hasTrack && Math.random() < 0.5) activity = 'TrackField';
                                else if (hasBasket && Math.random() < 0.3) activity = 'BasketballCourt';
                                else if (hasSoccer && Math.random() < 0.3) activity = 'SoccerField';
                                else activity = 'Playground';
                                actionDesc = '课间活动';
                                newCooldown = 5;
                            } else {
                                activity = 'School';
                                actionDesc = '上课';
                                newCooldown = 15;
                            }
                            
                            // Bart Truancy Override (Unless it's Art Class day OR PE Class day)
                            if (citizen.id === 'simpson_bart' && isBartTruantRef.current && !isArtClass && !isPEClass) {
                                // Bart Logic: If Po's Temple, go there. Else Playground.
                                if (bartTruantLocationRef.current === BuildingType.TaoistTemple) {
                                    activity = BuildingType.TaoistTemple;
                                    actionDesc = '偷学功夫';
                                } else {
                                    activity = 'Playground';
                                    actionDesc = '逃学中';
                                }
                                newCooldown = 15;
                            }

                        } else {
                            // Free time (Day)
                            if (isAdult && hasFarm && currentStats.food < 20) { activity = 'Farm'; newCooldown=10; }
                            // Homer watching Basketball (After Work: 17:00+)
                            else if (citizen.id === 'simpson_homer' && !isWorkHours && hasBasket && Math.random() < 0.5) {
                                 activity = BuildingType.BasketballCourt;
                                 actionDesc = '看球吃甜甜圈';
                                 newCooldown = 20;
                            }
                            else if (hasBar && Math.random() < 0.1 && citizen.age > 18) { activity = 'Bar'; newCooldown=5; }
                            else if (hasSupermarket && famData.groceryNeeds > 80) { activity = 'Supermarket'; newCooldown=10; }
                            else if (hasPark && Math.random() < 0.2) { activity = 'Park'; newCooldown=20; }
                            else if (hasCinema && Math.random() < 0.1) { activity = 'Cinema'; newCooldown=20; }
                            else if (hasTrack && Math.random() < 0.1) { activity = 'TrackField'; newCooldown=20; }
                            else if (hasBasket && Math.random() < 0.1) { activity = 'BasketballCourt'; newCooldown=20; }
                            else if (hasSoccer && Math.random() < 0.1) { activity = 'SoccerField'; newCooldown=20; }
                            else if (Math.random() < 0.2 && hasPlaza) { activity = 'Plaza'; newCooldown=20; }
                            else if (Math.random() < 0.3) { activity = 'Idle'; newCooldown=10; }
                            else { activity = 'Home'; newCooldown=15; }
                        }
                    }
                }

                // Marge Truancy Override (Must check last)
                if (citizen.id === 'simpson_marge' && isBartTruantRef.current && isSchoolHours && hasSchool && !isArtClass && !isPEClass) {
                    // Check if Bart is at Temple. If so, Marge might not find him or might go there.
                    // For simplicity, let's say Marge goes to School to find him first.
                    activity = 'School';
                    actionDesc = '被老师请家长';
                    newCooldown = 10;
                }
                
                // --- PO & BART ESCORT LOGIC (Time-based override) ---
                if (citizen.id === 'simpson_bart' && currentHour === 19 && minutesTotal < 1170) {
                     if (bartTruantLocationRef.current === BuildingType.TaoistTemple) {
                         activity = 'Home'; // Forced home
                         actionDesc = '被神龙大侠送回家';
                         newCooldown = 10;
                         if (minutesTotal === 1140) { // Exact 19:00 trigger news once
                            addNewsItem({ id: Date.now().toString(), text: `🐼 傍晚时刻: 神龙大侠亲自护送逃学的巴特回家，并劝导他要走正道。`, type: 'neutral' });
                         }
                     }
                }

                // Safety fallback: Ensure activity exists on map, else Idle
                if (activity !== 'Idle' && activity !== 'Home' && activity !== 'Museum' && activity !== 'Wander' && !BUILDINGS[activity as BuildingType]) {
                    if (!buildingCounts[activity]) {
                        activity = 'Wander'; 
                        actionDesc = '寻找新去处';
                        newCooldown = 10;
                    }
                }
          } else {
              // Decrement cooldown if active
              newCooldown = (citizen.activityCooldown || 0) - 1;
          }

          let happinessDelta = 0;
          // --- Step 2: Happiness & Economy Updates (Runs every tick regardless of cooldown) ---
          // Use 'activity' local variable which is either new or persisted from state
          if (activity === BuildingType.Industrial || activity === BuildingType.PowerPlant) {
              factoryIncome += (25 * timeSpeed);
              currentFamilies[citizen.familyId].money += (5 * timeSpeed); 
              happinessDelta -= (5 * timeSpeed);
          } else if (activity === 'Farm') {
              // Standard production
              farmingOutput += (tickFarmProdPerPerson * timeSpeed); 
              happinessDelta -= (3 * timeSpeed);
              
              // Po's Special Production
              if (citizen.id === 'po') {
                  // Po adds massive bonus: Net +15/day
                  // Standard is roughly 10/day total for farm. Po does 20/day alone, eats 5.
                  // 15 per day / 200 ticks = 0.075 per tick.
                  farmingOutput += (0.075 * timeSpeed);
                  
                  // Easter Egg Chance (Once per farming session approx)
                  if (Math.random() < 0.001 * timeSpeed) {
                      addNewsItem({ 
                          id: Date.now().toString(), 
                          text: `🍜 功夫农耕: 神龙大侠阿宝收割了20份粮食，但忍不住偷吃了5份！净产出15份。`, 
                          type: 'neutral' 
                      });
                  }
              }

          } else if (activity === 'Supermarket' && !isExhibit) {
              if (famData.money >= 20) {
                  currentFamilies[citizen.familyId].money -= 20; 
                  currentFamilies[citizen.familyId].groceryNeeds = 0;
                  supermarketIncome += 20; 
              }
          } else if (activity === 'Bar' && !isExhibit) {
              if (famData.money >= 15) {
                  currentFamilies[citizen.familyId].money -= 15; 
                  barIncome += 15; 
                  happinessDelta += (5 * timeSpeed);
              } else {
                  // If broke, go home next check (not immediate force to allow cooldown expire naturally or handle next decision)
                  happinessDelta -= 2;
              }
          } else if (activity === 'OperaHouse') {
              happinessDelta += (10 * timeSpeed); 
          } else if (activity === 'Park') {
              happinessDelta += (8 * timeSpeed); 
          } else if (activity === 'Cinema' && !isExhibit) {
              if (famData.money >= 30) {
                  currentFamilies[citizen.familyId].money -= 30;
                  barIncome += 30; 
                  happinessDelta += (8 * timeSpeed);
              }
          } else if (activity === 'TrackField' || activity === 'BasketballCourt' || activity === 'SoccerField') {
              happinessDelta += (5 * timeSpeed); 
          } else if (activity === 'Plaza') {
              happinessDelta += (4 * timeSpeed); 
          } 
          
          if (activity === BuildingType.TaoistTemple && citizen.id === 'po') {
              happinessDelta += (2 * timeSpeed); // Po loves his temple
          }

          // Weather Effects on Happiness
          const weather = currentStats.weather;
          let weatherMood = 0;
          if (weather === 'Rainy') {
              if (citizen.id === 'bolt') {
                  // Bolt loves rain running
                  weatherMood += 2;
              } else if (citizen.traits.workAversion > 0.7) weatherMood += 1; 
              else if (citizen.traits.empathy > 0.6) weatherMood -= 0.5; 
              else weatherMood -= 1;
          } else if (weather === 'Sunny') {
              if (citizen.traits.faith > 0.6) weatherMood += 1;
              weatherMood += 0.5;
          } else if (weather === 'Snowy') {
              if (isKid || citizen.id === 'po') weatherMood += 3; 
              else weatherMood -= 2; 
          }
          happinessDelta += (weatherMood * 0.1 * timeSpeed);

          // --- Step 3: Social Interactions ---
          // NOW uses the *calculated* activity variable, not the stale one
          let interactionChance = 0.10;
          
          if (activity !== 'Home' && activity !== 'Idle' && activity !== 'Museum') {
              // Find peers who share the SAME activity (check their old state or assume synchronicity? 
              // Simplification: Check old state of others. This works because probability handles drift.)
              const peers = currentCitizens.filter(c => c.id !== citizen.id && c.currentActivity === activity);
              
              if (peers.length > 0) {
                  const peer = peers[Math.floor(Math.random() * peers.length)];

                  // Massive boost for Night at the Museum
                  if ((isExhibit || peer.familyId === 'museum') && isNight) {
                      interactionChance = 0.60; 
                  }
                  // People watching Bolt
                  if (peer.id === 'bolt') {
                      interactionChance = 0.40;
                  }
                  // Art Class boost
                  if (isArtClass && isKid) {
                      interactionChance = 0.50;
                  }
                  // PE Class boost
                  if (isPEClass && isKid) {
                      interactionChance = 0.50;
                  }
                  // Po Teaching Bart
                  if (citizen.id === 'po' && peer.id === 'simpson_bart') {
                      interactionChance = 0.80;
                  }

                  if (Math.random() < interactionChance) {
                      const traitDiff = Math.abs(citizen.traits.greed - peer.traits.greed) + Math.abs(citizen.traits.faith - peer.traits.faith);
                      const isCompatible = traitDiff < 1.2; 
                      const currentAffinity = citizen.relationships[peer.id] || 0;
                      const oldAffinity = currentAffinity;
                      const change = isCompatible ? 5 : -2; 
                      const newAffinity = Math.max(-100, Math.min(100, currentAffinity + change));
                      citizen.relationships[peer.id] = newAffinity;

                      if (!famData.id || famData.id !== peer.familyId) { 
                           if (oldAffinity < FRIENDSHIP_THRESHOLD && newAffinity >= FRIENDSHIP_THRESHOLD) {
                               addNewsItem({ id: Date.now().toString(), text: `🤝 ${citizen.name} 和 ${peer.name} 意气相投，成为了朋友！`, type: 'positive' });
                           }
                           if (oldAffinity < CLOSE_FRIEND_THRESHOLD && newAffinity >= CLOSE_FRIEND_THRESHOLD) {
                               addNewsItem({ id: Date.now().toString(), text: `🌟 ${citizen.name} 和 ${peer.name} 关系升温，成为了密友！`, type: 'positive' });
                           }
                      }
                      
                      if ((newAffinity >= FRIENDSHIP_THRESHOLD || newAffinity < -20 || (isExhibit || peer.familyId === 'museum') || peer.id === 'bolt' || peer.id === 'vincent' || peer.id === 'jordan' || peer.id === 'kobe' || peer.id === 'larry' || peer.id === 'po') && Math.random() < 0.15) {
                          const dialogue = generateDialogue(citizen, peer, newAffinity);
                          if (dialogue) {
                              addNewsItem({ id: Date.now().toString(), text: dialogue, type: 'chat', speakerA: citizen.name, speakerB: peer.name });
                          }
                      }
                  }
              }
          }

          if (isFoodCrisis && citizen.id === 'smithers' && !hasPanicKissed.current) {
             hasPanicKissed.current = true;
             addNewsItem({ 
                 id: Date.now().toString(), 
                 text: "😱 史密瑟斯以为世界末日到了，深情地亲吻了伯恩斯！", 
                 type: 'chat', 
                 speakerA: '史密瑟斯', 
                 speakerB: '伯恩斯' 
             });
             actionDesc = "世界末日之吻";
             citizen.happiness = 100; 
          }
          
          // Random Boundary Thoughts (Flavor)
          if (activity === 'Idle' && Math.random() < 0.02) {
             handleCitizenBoundary(citizen, 0);
          }

          let newHappiness = Math.max(0, Math.min(100, citizen.happiness + happinessDelta));
          if (isFoodCrisis && currentStats.food <= 0) newHappiness -= 5; 

          return { ...citizen, currentActivity: activity, happiness: newHappiness, lastActionDesc: actionDesc || activity, activityCooldown: newCooldown };
      });

      if (crisisCooperation) {
           currentCitizens.forEach(c => {
               Object.keys(c.relationships).forEach(relId => {
                   c.relationships[relId] += 0.1;
               });
               c.happiness += 0.1;
           });
      }

      const tickConsumption = currentCitizens.length * (1/200) * timeSpeed;
      let newFood = currentStats.food + farmingOutput - tickConsumption;
      
      if (hasSchool) dailyTechGen += (2 * timeSpeed);
      if (hasPower) dailyTechGen += (5 * timeSpeed);
      
      setStats(prev => ({
          ...prev,
          money: prev.money + factoryIncome + supermarketIncome + barIncome,
          population: currentCitizens.length,
          happiness: currentCitizens.reduce((a,b)=>a+b.happiness,0)/currentCitizens.length,
          timeOfDay: newTime,
          food: newFood,
          tech: prev.tech + dailyTechGen,
          burnsTreasury: prev.burnsTreasury + (factoryIncome * 0.5) 
      }));
      
      setCitizens(currentCitizens);
      setFamilies(currentFamilies);

    }, TICK_RATE_MS);

    return () => clearInterval(intervalId);
  }, [gameStarted, aiEnabled, timeSpeed]);

  const handleTileClick = useCallback((x: number, y: number) => {
    if (!gameStarted) return;
    const currentGrid = gridRef.current;
    const currentStats = statsRef.current;
    const tool = selectedTool; 
    if (x < 0 || x >= GRID_SIZE || y < 0 || y >= GRID_SIZE) return;
    const config = BUILDINGS[tool];
    if (tool === BuildingType.None) {
       if (currentGrid[y][x].buildingType !== BuildingType.None) {
            const newGrid = currentGrid.map(row => [...row]);
            newGrid[y][x] = { ...currentGrid[y][x], buildingType: BuildingType.None, isAnchor: false };
            setGrid(newGrid);
       }
    } else {
        if (x + config.width > GRID_SIZE || y + config.depth > GRID_SIZE) {
            addNewsItem({id: Date.now().toString(), text: "位置不足！", type: 'negative'});
             return;
        }
        let canBuild = true;
        for(let dy=0; dy<config.depth; dy++){
            for(let dx=0; dx<config.width; dx++){
                if (currentGrid[y+dy][x+dx].buildingType !== BuildingType.None) canBuild = false;
            }
        }
        if (!canBuild) {
             addNewsItem({id: Date.now().toString(), text: "此处已有建筑！", type: 'negative'});
             return;
        }
        if (currentStats.money >= config.cost) {
            setStats(prev => ({ ...prev, money: prev.money - config.cost }));
            const newGrid = currentGrid.map(row => [...row]);
            for(let dy=0; dy<config.depth; dy++){
                for(let dx=0; dx<config.width; dx++){
                    newGrid[y+dy][x+dx] = {
                        x: x+dx, y: y+dy, 
                        buildingType: tool, 
                        isAnchor: (dx === 0 && dy === 0) 
                    };
                }
            }
            setGrid(newGrid);
            if (activeProposalRef.current && activeProposalRef.current.phase === 'referendum' && activeProposalRef.current.targetBuildingType === tool) {
                 setActiveProposal(null); 
            }
        } else {
            addNewsItem({id: Date.now().toString(), text: "资金不足！", type: 'negative'});
        }
    }
  }, [selectedTool, addNewsItem, gameStarted]);

  const handleClaimReward = () => {
    if (currentGoal?.completed) {
      setStats(prev => ({ ...prev, money: prev.money + currentGoal.reward }));
      setCurrentGoal(null);
    }
  };

  const handleCreateCitizen = (newCitizen: Citizen) => {
      setCitizens(prev => [...prev, newCitizen]);
      if (newCitizen.familyId && !families[newCitizen.familyId]) {
           setFamilies(prev => ({
               ...prev,
               [newCitizen.familyId]: { id: newCitizen.familyId, money: 200, groceryNeeds: 0, lastShoppingDay: 0, happiness: 50, gardenLevel: 0 }
           }));
      }
      setShowCreator(false);
  };

  return (
    <div className="relative w-full h-screen overflow-hidden bg-slate-900 text-white select-none">
      <IsoMap 
        grid={grid} 
        onTileClick={handleTileClick} 
        citizens={citizens} 
        timeOfDay={stats.timeOfDay} 
        onHover={setHoveredInfo}
        gardenData={gardenDataMap}
        season={stats.season}
        weather={stats.weather}
        families={families}
      />
      
      {!gameStarted && <StartScreen onStart={(enableAI) => { setAiEnabled(enableAI); setGameStarted(true); }} />}

      {gameStarted && (
        <UIOverlay 
          stats={stats} 
          selectedTool={selectedTool} 
          onSelectTool={setSelectedTool} 
          currentGoal={currentGoal} 
          newsFeed={newsFeed}
          onClaimReward={handleClaimReward}
          isGeneratingGoal={isGeneratingGoal}
          aiEnabled={aiEnabled}
          onOpenCreator={() => setShowCreator(true)}
          citizens={citizens}
          socialSummary={socialSummary}
          activeProposal={activeProposal}
          hoveredInfo={hoveredInfo}
          families={families}
          timeSpeed={timeSpeed}
          onSetTimeSpeed={setTimeSpeed}
        />
      )}

      {showCreator && (
        <CitizenCreator onClose={() => setShowCreator(false)} onSave={handleCreateCitizen} />
      )}
    </div>
  );
}

export default App;
