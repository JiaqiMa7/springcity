

/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/
import React, { useEffect, useRef, useState, useMemo } from 'react';
import { BuildingType, CityStats, AIGoal, NewsItem, Citizen, SocialSummary, Proposal, HoverInfo, FamilyData, FamilyVote } from '../types';
import { BUILDINGS } from '../constants';

interface UIOverlayProps {
  stats: CityStats;
  selectedTool: BuildingType;
  onSelectTool: (type: BuildingType) => void;
  currentGoal: AIGoal | null;
  newsFeed: NewsItem[];
  onClaimReward: () => void;
  isGeneratingGoal: boolean;
  aiEnabled: boolean;
  onOpenCreator: () => void;
  citizens: Citizen[];
  socialSummary: SocialSummary | null;
  activeProposal: Proposal | null;
  hoveredInfo: HoverInfo | null;
  families: Record<string, FamilyData>;
  timeSpeed: number;
  onSetTimeSpeed: (speed: number) => void;
}

const tools = [
  BuildingType.None,
  BuildingType.Road,
  BuildingType.Farm,
  BuildingType.Residential,
  BuildingType.Supermarket,
  BuildingType.Commercial,
  BuildingType.Industrial,
  BuildingType.Bar,
  BuildingType.School,
  BuildingType.TrackField, // New
  BuildingType.BasketballCourt, // New
  BuildingType.SoccerField, // New
  BuildingType.Library,
  BuildingType.Church,
  BuildingType.TaoistTemple, // New
  BuildingType.Hospital,
  BuildingType.Playground,
  BuildingType.PeachTree,
  BuildingType.Bamboo, // New
  BuildingType.OperaHouse,
  BuildingType.Cinema,
  BuildingType.PowerPlant,
  BuildingType.Park,
  BuildingType.Plaza,
  BuildingType.BotanicalGarden,
];

const ToolButton: React.FC<{ type: BuildingType; isSelected: boolean; onClick: () => void; money: number; }> = ({ type, isSelected, onClick, money }) => {
  const config = BUILDINGS[type];
  const canAfford = money >= config.cost;
  const isBulldoze = type === BuildingType.None;
  
  return (
    <button
      onClick={onClick}
      disabled={!isBulldoze && !canAfford}
      className={`
        relative flex flex-col items-center justify-center rounded-lg border-2 transition-all shadow-lg backdrop-blur-sm flex-shrink-0
        w-12 h-12 md:w-14 md:h-14
        ${isSelected ? 'border-white bg-white/20 scale-110 z-10' : 'border-slate-600 bg-slate-900/80 hover:bg-slate-800'}
        ${!isBulldoze && !canAfford ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}
      `}
      title={config.description}
    >
      <div className="w-4 h-4 md:w-6 md:h-6 rounded mb-0.5 flex items-center justify-center overflow-hidden" style={{ backgroundColor: isBulldoze ? 'transparent' : config.color }}>
        {isBulldoze && <div className="text-red-600 font-bold">✕</div>}
      </div>
      <span className="text-[8px] font-bold text-white text-center leading-none truncate w-full px-1">{config.name.split(' ')[0]}</span>
      {config.cost > 0 && (
        <span className={`text-[8px] font-mono leading-none ${canAfford ? 'text-green-300' : 'text-red-400'}`}>${config.cost}</span>
      )}
    </button>
  );
};

// --- Relationship Graph Component ---
const RelationshipGraph: React.FC<{ citizens: Citizen[], onClose: () => void }> = ({ citizens, onClose }) => {
    const [hoveredId, setHoveredId] = useState<string | null>(null);
    
    // Layout Calculation: Circle
    const radius = 220;
    const centerX = 300;
    const centerY = 300;
    
    const nodePositions = useMemo(() => {
        return citizens.map((c, i) => {
            const angle = (i / citizens.length) * 2 * Math.PI;
            return {
                id: c.id,
                x: centerX + radius * Math.cos(angle),
                y: centerY + radius * Math.sin(angle),
                data: c
            };
        });
    }, [citizens]);

    const getPos = (id: string) => nodePositions.find(n => n.id === id);

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4 pointer-events-auto" onClick={onClose}>
            <div className="relative bg-slate-900 border border-cyan-800 rounded-2xl w-[600px] h-[650px] shadow-2xl overflow-hidden flex flex-col" onClick={e => e.stopPropagation()}>
                <div className="p-4 border-b border-slate-700 flex justify-between items-center bg-slate-800/50">
                    <div>
                        <h2 className="text-xl font-bold text-cyan-300 flex items-center gap-2">
                             ❤️ 桃源关系网 (Social Web)
                        </h2>
                        <p className="text-xs text-slate-400">悬停头像查看人际关系。绿色=友好，红色=敌对。</p>
                    </div>
                    <button onClick={onClose} className="text-slate-400 hover:text-white text-2xl">&times;</button>
                </div>
                
                <div className="flex-1 relative overflow-hidden bg-[#0f172a]">
                    <svg className="absolute inset-0 w-full h-full pointer-events-none">
                        {/* Lines */}
                        {nodePositions.map(source => {
                            const relations = source.data.relationships;
                            return Object.entries(relations).map(([targetId, affinity]) => {
                                const target = getPos(targetId);
                                if (!target) return null;
                                // Only draw one way to avoid duplicates, or draw all? simpler to draw all for now but check ID order
                                if (source.id > targetId) return null; 

                                const isHovered = hoveredId === source.id || hoveredId === targetId;
                                const isRelevant = hoveredId === null || isHovered;
                                
                                // Skip drawing if we are focusing on someone else
                                if (!isRelevant) return null;

                                const opacity = hoveredId ? (isHovered ? 1 : 0.1) : (Math.abs(affinity) / 100 * 0.8 + 0.1);
                                const strokeWidth = Math.max(1, Math.abs(affinity) / 10);
                                const color = affinity > 0 ? '#4ade80' : '#f87171';

                                return (
                                    <line 
                                        key={`${source.id}-${targetId}`}
                                        x1={source.x} y1={source.y}
                                        x2={target.x} y2={target.y}
                                        stroke={color}
                                        strokeWidth={strokeWidth}
                                        strokeOpacity={opacity}
                                        strokeLinecap="round"
                                    />
                                );
                            });
                        })}
                    </svg>

                    {/* Nodes */}
                    {nodePositions.map(node => {
                        const isDimmed = hoveredId && hoveredId !== node.id && !node.data.relationships[hoveredId];
                        return (
                            <div 
                                key={node.id}
                                className={`absolute transform -translate-x-1/2 -translate-y-1/2 transition-all duration-300 cursor-pointer group flex flex-col items-center
                                    ${isDimmed ? 'opacity-20 scale-75' : 'opacity-100 scale-100'}
                                    ${hoveredId === node.id ? 'z-50 scale-110' : 'z-10'}
                                `}
                                style={{ left: node.x, top: node.y }}
                                onMouseEnter={() => setHoveredId(node.id)}
                                onMouseLeave={() => setHoveredId(null)}
                            >
                                <div 
                                    className="w-10 h-10 rounded-full border-2 border-slate-600 shadow-lg flex items-center justify-center text-xs relative bg-slate-800"
                                    style={{ borderColor: node.data.visuals.primaryColor }}
                                >
                                    {/* Simple Avatar Representation */}
                                    <div className="w-full h-full rounded-full overflow-hidden opacity-80" style={{backgroundColor: node.data.visuals.primaryColor}}></div>
                                    <span className="absolute inset-0 flex items-center justify-center font-bold text-white drop-shadow-md">
                                        {node.data.name.substring(0,1)}
                                    </span>
                                </div>
                                <span className={`mt-1 text-[10px] font-bold px-1.5 py-0.5 rounded bg-black/60 text-white backdrop-blur whitespace-nowrap transition-colors
                                    ${hoveredId === node.id ? 'text-cyan-300 bg-black/80' : 'text-slate-300'}
                                `}>
                                    {node.data.name}
                                </span>
                                
                                {/* Hover Detail Popup */}
                                {hoveredId === node.id && (
                                    <div className="absolute top-12 bg-slate-900 border border-slate-600 p-2 rounded z-50 w-32 pointer-events-none shadow-xl">
                                         <div className="text-[10px] text-slate-400 mb-1">亲密度 Top 3:</div>
                                         {Object.entries(node.data.relationships)
                                            .sort(([,a], [,b]) => Math.abs(b) - Math.abs(a))
                                            .slice(0,3)
                                            .map(([rid, val]) => {
                                                const rName = citizens.find(c => c.id === rid)?.name;
                                                return (
                                                    <div key={rid} className="flex justify-between text-[9px]">
                                                        <span className="truncate w-16">{rName}</span>
                                                        <span className={val > 0 ? 'text-green-400' : 'text-red-400'}>{Math.round(val)}</span>
                                                    </div>
                                                )
                                            })
                                         }
                                         {Object.keys(node.data.relationships).length === 0 && <div className="text-[9px] text-slate-600">孤单一人</div>}
                                    </div>
                                )}
                            </div>
                        );
                    })}
                </div>
            </div>
        </div>
    )
}

const CitizenDetailModal: React.FC<{ citizen: Citizen; onClose: () => void; citizens: Citizen[] }> = ({ citizen, onClose, citizens }) => {
    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4 pointer-events-auto" onClick={onClose}>
            <div className="bg-slate-900 border border-cyan-700 rounded-xl w-full max-w-md shadow-2xl overflow-hidden animate-fade-in text-white" onClick={e => e.stopPropagation()}>
                <div className="bg-cyan-900/50 p-4 border-b border-cyan-700 flex justify-between items-center">
                    <h2 className="text-xl font-bold text-cyan-100">{citizen.name} ({citizen.age}岁)</h2>
                    <button onClick={onClose} className="text-cyan-300 hover:text-white">&times;</button>
                </div>
                <div className="p-6 max-h-[70vh] overflow-y-auto">
                    <div className="flex gap-4 mb-4">
                         <div className="w-16 h-16 rounded bg-slate-800 border border-slate-600 flex items-center justify-center" style={{ backgroundColor: citizen.visuals.primaryColor }}>
                            <span className="text-2xl">👤</span>
                         </div>
                         <div>
                             <p className="text-sm text-slate-300">当前行为: <span className="text-cyan-400 font-bold">{citizen.currentActivity || '发呆'}</span></p>
                             <p className="text-xs text-slate-400 mt-1">{citizen.lastActionDesc}</p>
                             <p className="text-xs text-slate-500 mt-2">{citizen.personality}</p>
                             <div className="grid grid-cols-3 gap-2 mt-2 text-[9px]">
                                <span className="bg-slate-800 px-1 rounded">厌工: {citizen.traits?.workAversion.toFixed(1)}</span>
                                <span className="bg-slate-800 px-1 rounded">贪婪: {citizen.traits?.greed.toFixed(1)}</span>
                                <span className="bg-slate-800 px-1 rounded">信仰: {citizen.traits?.faith.toFixed(1)}</span>
                                <span className="bg-slate-800 px-1 rounded">同理心: {citizen.traits?.empathy.toFixed(1)}</span>
                                <span className="bg-slate-800 px-1 rounded text-yellow-200">责任: {citizen.traits?.familyResponsibility.toFixed(1)}</span>
                                <span className="bg-slate-800 px-1 rounded text-green-200">节俭: {citizen.traits?.frugality.toFixed(1)}</span>
                             </div>
                         </div>
                    </div>

                    {/* Relationships */}
                    <h3 className="font-bold text-sm text-pink-300 mb-2 border-b border-slate-700 pb-1">人际关系</h3>
                    <div className="grid grid-cols-2 gap-2 mb-4">
                        {Object.entries(citizen.relationships).sort(([,a], [,b]) => b-a).slice(0, 6).map(([id, affinity]) => {
                             const other = citizens.find(c => c.id === id);
                             if (!other) return null;
                             return (
                                 <div key={id} className="flex justify-between text-xs bg-slate-800 p-1 rounded">
                                     <span className="truncate">{other.name}</span>
                                     <span className={affinity > 50 ? 'text-pink-400' : affinity < 0 ? 'text-red-400' : 'text-slate-300'}>
                                         {Math.round(affinity)}
                                     </span>
                                 </div>
                             )
                        })}
                        {Object.keys(citizen.relationships).length === 0 && <p className="text-xs text-slate-500">暂无熟人</p>}
                    </div>

                    <h3 className="font-bold text-sm text-cyan-200 mb-2 border-b border-slate-700 pb-1">生活日记</h3>
                    <div className="space-y-3">
                        {citizen.diary.length === 0 ? <p className="text-slate-500 text-sm">暂无记录...</p> : 
                         [...citizen.diary].reverse().map((entry, i) => (
                             <div key={i} className="bg-slate-800/50 p-2 rounded border-l-2 border-cyan-600">
                                 <span className="text-[10px] text-slate-400 block">Day {entry.day}</span>
                                 <p className="text-sm text-slate-200">{entry.content}</p>
                             </div>
                         ))
                        }
                    </div>
                </div>
            </div>
        </div>
    )
}

const Tooltip: React.FC<{ info: HoverInfo; allCitizens: Citizen[]; families: Record<string, FamilyData> }> = ({ info, allCitizens, families }) => {
    if (info.type === 'citizen') {
        const c = info.data as Citizen;
        return (
            <div className="fixed bottom-20 left-4 z-50 bg-slate-900/95 border border-cyan-500 text-white p-3 rounded-lg shadow-2xl backdrop-blur animate-fade-in max-w-xs pointer-events-none">
                <div className="flex items-center gap-2 mb-1">
                    <span className="w-3 h-3 rounded-full" style={{ backgroundColor: c.visuals.primaryColor }}></span>
                    <span className="font-bold text-cyan-300">{c.name}</span>
                    <span className="text-xs text-slate-400">({c.age}岁)</span>
                </div>
                <div className="text-xs text-slate-300 mb-1">{c.currentActivity}</div>
                <div className="text-[10px] text-slate-500 italic">"{c.lastActionDesc || c.personality}"</div>
            </div>
        )
    }
    if (info.type === 'building') {
        const b = info.data;
        const occupants = allCitizens.filter(c => c.currentActivity === b.type || (c.job === b.type && c.currentActivity === 'Work'));
        const displayOccupants = b.type === BuildingType.Residential ? [] : occupants;

        let homeOwner = null;
        if (b.type === BuildingType.Residential && info.x !== undefined && info.y !== undefined) {
             const ownerFamily = Object.values(families).find(f => f.homeX === info.x && f.homeY === info.y);
             if (ownerFamily) {
                 homeOwner = ownerFamily.id;
             }
        }

        return (
            <div className="fixed bottom-20 left-4 z-50 bg-slate-900/95 border border-amber-500 text-white p-3 rounded-lg shadow-2xl backdrop-blur animate-fade-in min-w-[200px] max-w-xs pointer-events-none">
                <div className="font-bold text-amber-300 mb-1">{b.name}</div>
                {homeOwner && <div className="text-xs font-bold text-cyan-300 mb-1">🏠 {homeOwner} 的家</div>}
                <div className="text-xs text-slate-300">{b.description}</div>
                <div className="flex gap-2 mt-1 text-[10px] border-b border-slate-700 pb-1 mb-1">
                     {b.incomeGen > 0 && <span className="text-green-400">💰 +{b.incomeGen}</span>}
                     {b.happinessGen !== 0 && <span className={b.happinessGen > 0 ? "text-yellow-400" : "text-red-400"}>😊 {b.happinessGen > 0 ? '+' : ''}{b.happinessGen}</span>}
                </div>
                {displayOccupants.length > 0 ? (
                    <div className="mt-1">
                        <div className="text-[10px] font-bold text-slate-500 mb-1">当前访客 ({displayOccupants.length}):</div>
                        {displayOccupants.slice(0, 5).map(occ => (
                            <div key={occ.id} className="text-[9px] flex justify-between text-slate-200">
                                <span>{occ.name}</span>
                                <span className="text-amber-500">{occ.lastActionDesc}</span>
                            </div>
                        ))}
                        {displayOccupants.length > 5 && <div className="text-[9px] text-slate-500">...还有 {displayOccupants.length - 5} 人</div>}
                    </div>
                ) : (
                     b.type !== BuildingType.Residential && <div className="text-[9px] text-slate-500 mt-1">空无一人</div>
                )}
            </div>
        )
    }
    return null;
}

const FamilyVoteRow: React.FC<{ vote: FamilyVote }> = ({ vote }) => {
    const [expanded, setExpanded] = useState(false);

    return (
        <div className="bg-slate-800/50 rounded border-l-4 border-slate-600 overflow-hidden mb-2">
             <div 
                className="flex justify-between items-center p-2 cursor-pointer hover:bg-slate-700/50"
                onClick={() => setExpanded(!expanded)}
             >
                 <div className="flex items-center gap-2">
                     <span className="text-[10px] text-slate-400">{expanded ? '▼' : '▶'}</span>
                     <span className="font-bold text-slate-200 text-xs">{vote.familyId} 家</span>
                 </div>
                 <span className={`font-mono text-xs font-bold ${vote.familyChoice === 'yes' ? 'text-green-400' : 'text-red-400'}`}>
                     {vote.familyChoice === 'yes' ? '赞成 (YES)' : '反对 (NO)'}
                 </span>
             </div>
             
             {expanded && (
                 <div className="p-2 bg-black/20 space-y-1 border-t border-slate-700">
                     {vote.members.map(m => (
                         <div key={m.citizenId} className="flex justify-between text-[10px] pl-4">
                             <span className="text-slate-300">{m.citizenName}</span>
                             <div className="flex flex-col items-end">
                                 <span className={m.choice === 'yes' ? 'text-green-500' : 'text-red-500'}>
                                     {m.choice === 'yes' ? '✔' : '✖'}
                                 </span>
                                 <span className="text-[9px] text-slate-500 italic">{m.reason}</span>
                             </div>
                         </div>
                     ))}
                 </div>
             )}
        </div>
    )
}

const VotingDetailPanel: React.FC<{ proposal: Proposal }> = ({ proposal }) => {
    // Nomination Phase View
    if (proposal.phase === 'nomination') {
        const sorted = Object.entries(proposal.nominationTallies || {})
            .sort((a: [string, number], b: [string, number]) => b[1] - a[1]);
        const leader = sorted[0];

        return (
             <div className="fixed top-24 left-4 z-40 bg-slate-900/95 border-2 border-blue-600 text-white p-4 rounded-xl shadow-2xl max-w-md animate-fade-in max-h-[70vh] overflow-y-auto pointer-events-auto w-64">
                <h3 className="font-bold text-blue-400 text-lg mb-1">🗳️ 初选日 (Nomination)</h3>
                <p className="text-xs text-slate-400 mb-3">每个市民都投出了自己最想建造的设施。</p>
                
                <div className="space-y-2">
                    {sorted.map(([bType, count], idx) => (
                        <div key={bType} className={`flex justify-between items-center p-2 rounded ${idx === 0 ? 'bg-blue-900/40 border border-blue-500' : 'bg-slate-800'}`}>
                            <span className="text-xs text-slate-200">{BUILDINGS[bType as BuildingType].name}</span>
                            <span className="font-mono font-bold text-blue-300">{count} 票</span>
                        </div>
                    ))}
                </div>
                <div className="mt-3 text-[10px] text-slate-500 text-center">
                    当前领先: {leader ? BUILDINGS[leader[0] as BuildingType].name : '无'}
                </div>
             </div>
        );
    }

    // Referendum Phase View
    const yesVotes = proposal.familyVotes?.filter(v => v.familyChoice === 'yes').length || 0;
    const noVotes = proposal.familyVotes?.filter(v => v.familyChoice === 'no').length || 0;

    return (
        <div className="fixed top-24 left-4 z-40 bg-slate-900/95 border-2 border-yellow-600 text-white p-4 rounded-xl shadow-2xl max-w-md animate-fade-in max-h-[70vh] overflow-y-auto pointer-events-auto w-72">
             <div className="flex justify-between items-start mb-2">
                <div>
                    <h3 className="font-bold text-yellow-400 text-lg">🗳️ 全民公投 (Referendum)</h3>
                    <p className="text-sm text-slate-300">目标: 建造 <span className="text-yellow-200 font-bold">{BUILDINGS[proposal.targetBuildingType!].name}</span></p>
                    <p className="text-xs text-slate-500 mt-1">花费: ${proposal.cost}</p>
                </div>
             </div>
             
             <div className="flex gap-2 mb-4 text-sm font-mono border-b border-slate-700 pb-2">
                 <div className="bg-green-900/50 px-2 py-1 rounded border border-green-700 text-green-300 flex-1 text-center">
                     YES: {yesVotes} 家
                 </div>
                 <div className="bg-red-900/50 px-2 py-1 rounded border border-red-700 text-red-300 flex-1 text-center">
                     NO: {noVotes} 家
                 </div>
             </div>

             <div className="text-xs font-bold text-slate-500 uppercase mb-2">各家庭投票详情 (点击展开)</div>
             <div className="space-y-1">
                 {proposal.familyVotes?.map((vote) => (
                     <FamilyVoteRow key={vote.familyId} vote={vote} />
                 ))}
             </div>
        </div>
    )
}

const FamilyPanel: React.FC<{ families: Record<string, FamilyData> }> = ({ families }) => {
    return (
        <div className="absolute right-4 top-24 w-48 bg-slate-900/80 backdrop-blur rounded-xl border border-slate-700 pointer-events-auto p-2 z-10">
            <div className="text-[10px] font-bold text-slate-400 uppercase border-b border-slate-700 pb-1 mb-2 flex items-center gap-2">
                <span>🏡 家庭状况</span>
            </div>
            <div className="space-y-2 max-h-40 overflow-y-auto">
                {Object.values(families).map((f: FamilyData) => (
                    <div key={f.id} className="bg-slate-800/50 p-1.5 rounded border-l-2 border-blue-500">
                        <div className="flex justify-between items-center mb-1">
                            <span className="text-xs font-bold text-slate-200 truncate max-w-[80px]">{f.id}</span>
                            <span className={`text-[10px] font-mono ${f.money < 100 ? 'text-red-400' : 'text-green-300'}`}>${Math.round(f.money)}</span>
                        </div>
                        <div className="flex justify-between text-[9px] text-slate-400">
                             <span>😊 {Math.round(f.happiness)}</span>
                             <span className={f.gardenLevel < 30 ? 'text-amber-600' : f.gardenLevel > 70 ? 'text-pink-400' : 'text-green-600'}>
                                 🌻 {Math.round(f.gardenLevel)}%
                             </span>
                        </div>
                    </div>
                ))}
            </div>
        </div>
    )
}

const UIOverlay: React.FC<UIOverlayProps> = ({
  stats, selectedTool, onSelectTool, currentGoal, newsFeed, onClaimReward, isGeneratingGoal, aiEnabled, onOpenCreator, citizens, socialSummary, activeProposal, hoveredInfo, families, timeSpeed, onSetTimeSpeed
}) => {
  const newsRef = useRef<HTMLDivElement>(null);
  const [selectedCitizen, setSelectedCitizen] = useState<Citizen | null>(null);
  const [showSocialSummary, setShowSocialSummary] = useState(false);
  const [showRelationshipMap, setShowRelationshipMap] = useState(false);

  useEffect(() => { if (newsRef.current) newsRef.current.scrollTop = newsRef.current.scrollHeight; }, [newsFeed]);
  useEffect(() => { if (socialSummary) setShowSocialSummary(true); }, [socialSummary?.day]);
  
  // Format Time
  const hour = Math.floor(stats.timeOfDay * 24);
  const minute = Math.floor((stats.timeOfDay * 24 * 60) % 60);
  const timeStr = `${hour.toString().padStart(2, '0')}:${minute.toString().padStart(2, '0')}`;

  // Weather Icon
  let weatherIcon = '☀️';
  if (stats.weather === 'Rainy') weatherIcon = '🌧️';
  if (stats.weather === 'Snowy') weatherIcon = '❄️';
  if (stats.weather === 'Cloudy') weatherIcon = '☁️';

  // Season Name Mapping
  const seasonMap = { 'Spring': '春', 'Summer': '夏', 'Autumn': '秋', 'Winter': '冬' };

  return (
    <div className="absolute inset-0 pointer-events-none flex flex-col justify-between p-2 md:p-4 font-sans z-10">
      
      {/* Tooltip */}
      {hoveredInfo && <Tooltip info={hoveredInfo} allCitizens={citizens} families={families} />}

      {/* Voting Panel */}
      {activeProposal && <VotingDetailPanel proposal={activeProposal} />}

      {/* Family Status */}
      <FamilyPanel families={families} />

      {/* Relationship Graph Modal */}
      {showRelationshipMap && <RelationshipGraph citizens={citizens} onClose={() => setShowRelationshipMap(false)} />}

      {/* Top Stats */}
      <div className="flex flex-col md:flex-row md:justify-between gap-2 w-full pointer-events-auto">
        <div className="bg-slate-900/90 text-white p-2 rounded-xl border border-slate-700 shadow-2xl backdrop-blur-md flex flex-wrap gap-4 items-center">
           <div className="flex flex-col">
            <span className="text-[9px] text-slate-400 uppercase">时间 (Day {stats.day})</span>
            <div className="flex items-center gap-2">
                <span className="text-lg font-black text-white font-mono">{timeStr}</span>
                <div className="flex bg-slate-800 rounded p-0.5 gap-1">
                    <button onClick={() => onSetTimeSpeed(1)} className={`text-[8px] px-1 rounded ${timeSpeed === 1 ? 'bg-cyan-600 text-white' : 'text-slate-400'}`}>▶</button>
                    <button onClick={() => onSetTimeSpeed(5)} className={`text-[8px] px-1 rounded ${timeSpeed === 5 ? 'bg-cyan-600 text-white' : 'text-slate-400'}`}>⏩</button>
                    <button onClick={() => onSetTimeSpeed(20)} className={`text-[8px] px-1 rounded ${timeSpeed === 20 ? 'bg-cyan-600 text-white' : 'text-slate-400'}`}>⏭️</button>
                </div>
            </div>
          </div>
          <div className="w-px h-8 bg-slate-700"></div>
          <div className="flex flex-col items-center px-2">
             <span className="text-[9px] text-slate-400 uppercase mb-1">季节/天气</span>
             <div className="flex items-center gap-2 font-bold">
                 <span className={stats.season === 'Autumn' ? 'text-yellow-500' : stats.season === 'Winter' ? 'text-blue-200' : 'text-green-400'}>
                    {seasonMap[stats.season]}
                 </span>
                 <span className="text-xl">{weatherIcon}</span>
             </div>
          </div>
          <div className="w-px h-8 bg-slate-700"></div>
          <div className="flex flex-col">
            <span className="text-[9px] text-slate-400 uppercase">市政资金</span>
            <span className="text-lg font-black text-green-400 font-mono">${stats.money.toLocaleString()}</span>
          </div>
          <div className="w-px h-8 bg-slate-700"></div>
          <div className="flex flex-col">
            <span className="text-[9px] text-slate-400 uppercase">扒皮金库</span>
            <span className={`text-lg font-black font-mono ${stats.burnsTreasury < 500 ? 'text-red-500 animate-pulse' : 'text-amber-400'}`}>${Math.round(stats.burnsTreasury).toLocaleString()}</span>
          </div>
          <div className="w-px h-8 bg-slate-700"></div>
          <div className="flex flex-col">
            <span className="text-[9px] text-slate-400 uppercase">粮食</span>
            <span className={`text-lg font-bold font-mono ${stats.food < 30 ? 'text-red-500 animate-pulse' : 'text-yellow-300'}`}>{Math.round(stats.food)}</span>
          </div>
           <div className="w-px h-8 bg-slate-700"></div>
          <div className="flex flex-col w-24">
             <span className="text-[9px] text-slate-400 uppercase">幸福感</span>
             <div className="h-3 w-full bg-slate-800 rounded-full overflow-hidden mt-1">
                <div 
                    className="h-full bg-gradient-to-r from-red-400 via-yellow-300 to-green-400 transition-all duration-1000" 
                    style={{ width: `${Math.max(0, Math.min(100, stats.happiness))}%` }}
                />
             </div>
          </div>
        </div>

        {/* AI Goal */}
        <div className={`w-full md:w-80 bg-indigo-900/90 text-white rounded-xl border-2 border-indigo-500/50 backdrop-blur-md overflow-hidden ${!aiEnabled && 'opacity-50'}`}>
          <div className="bg-indigo-800/80 px-3 py-2 flex justify-between items-center border-b border-indigo-600">
            <span className="font-bold text-xs tracking-widest flex items-center gap-2">
              桃源指引
            </span>
          </div>
          <div className="p-3">
            {currentGoal ? (
                <>
                  <p className="text-xs font-medium text-indigo-100 mb-2">"{currentGoal.description}"</p>
                  <button onClick={onClaimReward} disabled={!currentGoal.completed} className={`w-full py-1 rounded text-xs font-bold ${currentGoal.completed ? 'bg-green-600 animate-bounce' : 'bg-gray-700 text-gray-400'}`}>
                    {currentGoal.completed ? '领取赏赐' : '修行中'}
                  </button>
                </>
            ) : <div className="text-xs text-gray-400">冥想中...</div>}
          </div>
        </div>
      </div>

      {/* Right Sidebar: Citizen List */}
      <div className="absolute right-4 top-64 bottom-40 w-12 hover:w-64 transition-all duration-300 bg-slate-900/80 backdrop-blur rounded-l-xl border-l border-y border-slate-700 pointer-events-auto overflow-hidden group flex flex-col z-20">
         <div className="p-3 border-b border-slate-700 flex items-center gap-2 text-cyan-400">
            <div className="w-6 h-6 flex items-center justify-center font-bold">👥</div>
            <span className="text-sm font-bold whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity">居民名录</span>
         </div>
         {/* Toggle Relationship Map Button inside sidebar */}
         <div className="p-2 border-b border-slate-700 opacity-0 group-hover:opacity-100 transition-opacity">
             <button 
                onClick={() => setShowRelationshipMap(true)}
                className="w-full bg-pink-900/50 hover:bg-pink-800 text-pink-300 border border-pink-700 rounded py-1 text-xs font-bold flex items-center justify-center gap-2"
             >
                 <span>❤️</span> 查看关系网
             </button>
         </div>

         <div className="flex-1 overflow-y-auto p-2 space-y-2 opacity-0 group-hover:opacity-100 transition-opacity duration-300">
            {citizens.map(c => (
                <div key={c.id} onClick={() => setSelectedCitizen(c)} className="bg-slate-800 p-2 rounded border border-slate-600 text-xs hover:bg-slate-700 cursor-pointer transition-colors">
                    <div className="flex justify-between text-cyan-300 font-bold"><span>{c.name}</span><span>{Math.round(c.happiness)}%</span></div>
                    <div className="text-slate-400 mt-1 flex justify-between">
                        <span>{c.age}岁</span>
                        <span className={c.currentActivity === 'Factory' ? 'text-amber-400' : c.currentActivity === 'Farm' ? 'text-green-400' : 'text-blue-300'}>
                           {c.currentActivity || '闲逛'}
                        </span>
                    </div>
                </div>
            ))}
         </div>
      </div>
      
      {/* Social Summary Button */}
      {socialSummary && !showSocialSummary && (
          <div className="absolute left-4 top-40 pointer-events-auto">
              <button 
                onClick={() => setShowSocialSummary(true)}
                className="bg-amber-600/90 text-white p-3 rounded-full shadow-lg animate-bounce border-2 border-amber-300"
              >
                  📜
              </button>
          </div>
      )}

      {/* Social Summary Modal */}
      {showSocialSummary && socialSummary && (
          <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/60 backdrop-blur-sm p-6 pointer-events-auto" onClick={() => setShowSocialSummary(false)}>
              <div className="bg-[#fdf6e3] text-slate-800 max-w-lg w-full p-8 rounded-sm shadow-2xl border-4 border-[#d6cda4]" onClick={e => e.stopPropagation()}>
                   <h2 className="text-2xl font-serif font-bold text-center text-[#8c7b55] mb-4 border-b-2 border-[#d6cda4] pb-2">
                       社会风貌志 · 第 {socialSummary.day} 日
                   </h2>
                   <div className="text-center text-xl font-bold text-red-800 mb-6">{socialSummary.title}</div>
                   <p className="text-lg leading-relaxed font-serif text-slate-700 indent-8 text-justify">
                       {socialSummary.content}
                   </p>
              </div>
          </div>
      )}

      {selectedCitizen && <CitizenDetailModal citizen={selectedCitizen} citizens={citizens} onClose={() => setSelectedCitizen(null)} />}

      {/* Bottom Tools & News */}
      <div className="flex flex-col-reverse md:flex-row md:justify-between md:items-end pointer-events-auto gap-2">
        <div className="flex gap-2 bg-slate-900/80 p-2 rounded-2xl border border-slate-600/50 overflow-x-auto max-w-[60vw]">
          {tools.map(t => <ToolButton key={t} type={t} isSelected={selectedTool === t} onClick={() => onSelectTool(t)} money={stats.money} />)}
        </div>

        <div className="w-full md:w-80 h-40 bg-black/80 text-white rounded-xl border border-slate-700 flex flex-col shadow-xl">
          <div className="bg-slate-800 px-3 py-1 text-[10px] font-bold border-b border-slate-600">街谈巷议</div>
          <div ref={newsRef} className="flex-1 overflow-y-auto p-2 space-y-1.5 text-[10px] font-mono">
            {newsFeed.map(n => (
                <div key={n.id} className={`
                    ${n.type === 'positive' ? 'text-green-300' : n.type === 'negative' ? 'text-red-300' : n.type === 'chat' ? 'text-cyan-300' : 'text-slate-300'}
                    ${n.type === 'chat' ? 'bg-slate-800/50 p-1 rounded border-l-2 border-cyan-500' : ''}
                `}>
                    {n.type === 'chat' ? (
                        <div className="flex flex-col">
                            <span className="font-bold text-[9px] text-slate-400">{n.speakerA} 与 {n.speakerB} 闲聊:</span>
                            <span className="italic">"{n.text}"</span>
                        </div>
                    ) : (
                        n.text
                    )}
                </div>
            ))}
          </div>
        </div>
      </div>

    </div>
  );
};

export default UIOverlay;