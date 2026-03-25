

/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/
import { BuildingConfig, BuildingType, SeasonType, WeatherType } from './types';

// Map Settings
export const GRID_SIZE = 60; 

// Game Settings
export const TICK_RATE_MS = 1000; 
export const INITIAL_MONEY = 5000; 
export const INITIAL_FOOD = 30; 
export const FOOD_IMPORT_COST = 200; 
export const FOOD_IMPORT_LIMIT = 20; 
export const FOOD_IMPORT_COOLDOWN = 5; 
export const FOOD_EXPORT_PRICE = 5; 

export const FRIENDSHIP_THRESHOLD = 15;
export const CLOSE_FRIEND_THRESHOLD = 30;

// Season & Weather Settings
export const SEASON_LENGTH = 7; // Days per season

// Probability of weather [Sunny, Cloudy, Rainy, Snowy] summing to 1.0
export const WEATHER_PROBABILITIES: Record<SeasonType, Record<WeatherType, number>> = {
  'Spring': { 'Sunny': 0.5, 'Cloudy': 0.3, 'Rainy': 0.2, 'Snowy': 0.0 },
  'Summer': { 'Sunny': 0.7, 'Cloudy': 0.2, 'Rainy': 0.1, 'Snowy': 0.0 },
  'Autumn': { 'Sunny': 0.4, 'Cloudy': 0.4, 'Rainy': 0.2, 'Snowy': 0.0 },
  'Winter': { 'Sunny': 0.3, 'Cloudy': 0.3, 'Rainy': 0.05, 'Snowy': 0.35 },
};

export const BUILDINGS: Record<BuildingType, BuildingConfig> = {
  [BuildingType.None]: {
    type: BuildingType.None,
    cost: 0,
    name: '荒地 (Wild)',
    description: '荒草丛生，可开垦种田',
    color: '#86efac', 
    popGen: 0,
    incomeGen: 0,
    happinessGen: 0,
    width: 1,
    depth: 1
  },
  [BuildingType.HighMountain]: {
    type: BuildingType.HighMountain,
    cost: 0,
    name: '灵山 (High Mountain)',
    description: '仙气缭绕的隐世主峰',
    color: '#94a3b8',
    popGen: 0,
    incomeGen: 0,
    happinessGen: 0,
    width: 3,
    depth: 3
  },
  [BuildingType.Road]: {
    type: BuildingType.Road,
    cost: 50,
    name: '道路工程 (Road)',
    description: '连接城市，改善交通',
    color: '#9ca3af', 
    popGen: 0,
    incomeGen: 0,
    happinessGen: 0,
    width: 1,
    depth: 1
  },
  [BuildingType.Residential]: {
    type: BuildingType.Residential,
    cost: 8000,
    name: '民居 (Home)',
    description: '安居乐业 (+2 幸福)',
    color: '#fca5a5', 
    popGen: 4,
    incomeGen: 0, 
    happinessGen: 2,
    width: 2, 
    depth: 2
  },
  [BuildingType.Commercial]: {
    type: BuildingType.Commercial,
    cost: 12000,
    name: '市集 (Market)',
    description: '繁华交易 (-2 幸福, +$$)',
    color: '#93c5fd', 
    popGen: 0,
    incomeGen: 40,
    happinessGen: -2,
    width: 2,
    depth: 2
  },
  [BuildingType.Industrial]: {
    type: BuildingType.Industrial,
    cost: 25000,
    name: '工厂 (Factory)',
    description: '高产值，需18岁+ (-4 幸福)',
    color: '#fbbf24', 
    popGen: 0,
    incomeGen: 100,
    happinessGen: -4,
    width: 4, 
    depth: 4
  },
  [BuildingType.School]: {
    type: BuildingType.School,
    cost: 20000,
    name: '春田小学 (Elementary)',
    description: '教化万民，提升科技 (+5 幸福)',
    color: '#c084fc',
    popGen: 1,
    incomeGen: -10,
    happinessGen: 5,
    techGen: 2,
    width: 4, 
    depth: 3
  },
  [BuildingType.Hospital]: {
    type: BuildingType.Hospital,
    cost: 22000,
    name: '医馆 (Clinic)',
    description: '悬壶济世 (+6 幸福)',
    color: '#f87171',
    popGen: 2,
    incomeGen: -20,
    happinessGen: 6,
    width: 3, 
    depth: 2
  },
  [BuildingType.PeachTree]: {
    type: BuildingType.PeachTree,
    cost: 5000,
    name: '桃树 (Peach Tree)',
    description: '落英缤纷 (+10 幸福)',
    color: '#fda4af', 
    popGen: 0,
    incomeGen: -5, 
    happinessGen: 10,
    width: 1,
    depth: 1
  },
  [BuildingType.Farm]: {
    type: BuildingType.Farm,
    cost: 3000,
    name: '农田 (Farm)',
    description: '粮食之源，生存根本 (+食物)',
    color: '#bef264',
    popGen: 0,
    incomeGen: 0,
    happinessGen: 1,
    foodGen: 10,
    width: 1,
    depth: 1
  },
  [BuildingType.Bar]: {
    type: BuildingType.Bar,
    cost: 10000,
    name: '酒吧 (Bar)',
    description: '消愁解闷 (-健康, +$$)',
    color: '#7f1d1d',
    popGen: 0,
    incomeGen: 60,
    happinessGen: 3,
    width: 2, 
    depth: 2
  },
  [BuildingType.Library]: {
    type: BuildingType.Library,
    cost: 15000,
    name: '图书馆 (Lib)',
    description: '知识就是力量 (+科技)',
    color: '#1e3a8a',
    popGen: 0,
    incomeGen: -5,
    happinessGen: 3,
    techGen: 3,
    width: 2,
    depth: 2
  },
  [BuildingType.Church]: {
    type: BuildingType.Church,
    cost: 12000,
    name: '教堂 (Church)',
    description: '信仰寄托 (+精神)',
    color: '#60a5fa',
    popGen: 0,
    incomeGen: 10,
    happinessGen: 8,
    width: 2, 
    depth: 3
  },
  [BuildingType.Supermarket]: {
    type: BuildingType.Supermarket,
    cost: 12000,
    name: '便利店 (Kwik-E-Mart)',
    description: '生活必需，满足家庭需求',
    color: '#16a34a',
    popGen: 0,
    incomeGen: 50,
    happinessGen: 4,
    width: 3, 
    depth: 2
  },
  [BuildingType.Playground]: {
    type: BuildingType.Playground,
    cost: 8000,
    name: '儿童乐园 (Kids Park)',
    description: '孩童天堂 (+幸福)',
    color: '#facc15',
    popGen: 0,
    incomeGen: -5,
    happinessGen: 15,
    width: 2, 
    depth: 2
  },
  [BuildingType.OperaHouse]: {
    type: BuildingType.OperaHouse,
    cost: 50000,
    name: '大剧院 (Opera)',
    description: '精神文明的象征 (+20 幸福)',
    color: '#9f1239',
    popGen: 0,
    incomeGen: -30,
    happinessGen: 20,
    width: 3, 
    depth: 3
  },
  [BuildingType.Park]: {
    type: BuildingType.Park,
    cost: 3000,
    name: '中央公园 (Central Park)',
    description: '大型休闲圣地 (+25 幸福)',
    color: '#22c55e', // Green
    popGen: 0,
    incomeGen: -20,
    happinessGen: 25,
    width: 5, 
    depth: 5
  },
  [BuildingType.Plaza]: {
    type: BuildingType.Plaza,
    cost: 15000,
    name: '市民广场 (Plaza)',
    description: '公共集会场所 (+12 幸福)',
    color: '#e5e7eb', // Grey
    popGen: 0,
    incomeGen: -10,
    happinessGen: 12,
    width: 2, 
    depth: 2
  },
  [BuildingType.BotanicalGarden]: {
    type: BuildingType.BotanicalGarden,
    cost: 35000,
    name: '植物园 (Botanic)',
    description: '奇花异草温室 (+18 幸福)',
    color: '#06b6d4', // Cyan
    popGen: 0,
    incomeGen: -25,
    happinessGen: 18,
    width: 3, 
    depth: 3
  },
  [BuildingType.Cinema]: {
    type: BuildingType.Cinema,
    cost: 20000,
    name: '影院 (Cinema)',
    description: '流行文化圣地 (+15 幸福)',
    color: '#7c3aed', // Violet
    popGen: 0,
    incomeGen: 40,
    happinessGen: 15,
    width: 3,
    depth: 3
  },
  [BuildingType.PowerPlant]: {
    type: BuildingType.PowerPlant,
    cost: 40000,
    name: '发电厂 (Power)',
    description: '高能耗产业核心 (+科技, +$$)',
    color: '#374151', // Dark Grey
    popGen: 0,
    incomeGen: 200,
    happinessGen: -5,
    techGen: 5,
    width: 4,
    depth: 4
  },
  [BuildingType.TrackField]: {
    type: BuildingType.TrackField,
    cost: 30000,
    name: '操场 (Track Field)',
    description: '标准跑道与运动场 (+健康, +20 幸福)',
    color: '#ef4444', // Red track
    popGen: 0,
    incomeGen: -15,
    happinessGen: 20,
    width: 5,
    depth: 7
  },
  [BuildingType.BasketballCourt]: {
    type: BuildingType.BasketballCourt,
    cost: 12000,
    name: '篮球场 (Basketball)',
    description: '街头篮球圣地 (+活力, +10 幸福)',
    color: '#f97316', // Orange
    popGen: 0,
    incomeGen: -5,
    happinessGen: 10,
    width: 3,
    depth: 4
  },
  [BuildingType.SoccerField]: {
    type: BuildingType.SoccerField,
    cost: 18000,
    name: '足球场 (Soccer)',
    description: '绿茵场 (+团队, +15 幸福)',
    color: '#22c55e', // Green
    popGen: 0,
    incomeGen: -10,
    happinessGen: 15,
    width: 4,
    depth: 5
  },
  [BuildingType.Mountain]: {
    type: BuildingType.Mountain,
    cost: 0,
    name: '山脉 (Mountains)',
    description: '巍峨群山，阻挡去路',
    color: '#475569',
    popGen: 0,
    incomeGen: 0,
    happinessGen: 0,
    width: 1,
    depth: 1
  },
  [BuildingType.Museum]: {
    type: BuildingType.Museum,
    cost: 999999, // Not buyable
    name: '自然历史博物馆 (Museum)',
    description: '奇妙夜发源地 (Night at the Museum)',
    color: '#e5e5e5',
    popGen: 0,
    incomeGen: 0,
    happinessGen: 50,
    width: 7,
    depth: 5
  },
  [BuildingType.Bamboo]: {
    type: BuildingType.Bamboo,
    cost: 1500,
    name: '竹林 (Bamboo)',
    description: '清幽雅致，修身养性 (+8 幸福)',
    color: '#10b981', // Emerald Green
    popGen: 0,
    incomeGen: -2,
    happinessGen: 8,
    width: 1,
    depth: 1
  },
  [BuildingType.TaoistTemple]: {
    type: BuildingType.TaoistTemple,
    cost: 30000,
    name: '道观 (Taoist Temple)',
    description: '深山古刹，道法自然 (+25 幸福, +信仰)',
    color: '#713f12', // Wood Brown
    popGen: 0,
    incomeGen: 15,
    happinessGen: 25,
    width: 2,
    depth: 2
  }
};