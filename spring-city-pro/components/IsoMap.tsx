/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/
import React, { useState, useMemo, useRef, useEffect, useLayoutEffect } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { MapControls, SoftShadows, OrthographicCamera, Stars } from '@react-three/drei';
import * as THREE from 'three';
import { Grid, BuildingType, Citizen, HoverInfo, BuildingConfig, SeasonType, WeatherType, FamilyData } from '../types';
import { GRID_SIZE, BUILDINGS } from '../constants';

// Fix for missing JSX types in this environment
declare module 'react' {
  namespace JSX {
    interface IntrinsicElements {
      ambientLight: any;
      pointLight: any;
      directionalLight: any;
      group: any;
      mesh: any;
      instancedMesh: any;
      primitive: any; // Added primitive for shared geometry
      boxGeometry: any;
      sphereGeometry: any;
      cylinderGeometry: any;
      coneGeometry: any;
      torusGeometry: any;
      circleGeometry: any;
      ringGeometry: any;
      meshStandardMaterial: any;
      meshBasicMaterial: any;
    }
  }
}

// Augment global JSX namespace
declare global {
  namespace JSX {
    interface IntrinsicElements {
      ambientLight: any;
      pointLight: any;
      directionalLight: any;
      group: any;
      mesh: any;
      instancedMesh: any;
      primitive: any; // Added primitive for shared geometry
      boxGeometry: any;
      sphereGeometry: any;
      cylinderGeometry: any;
      coneGeometry: any;
      torusGeometry: any;
      circleGeometry: any;
      ringGeometry: any;
      meshStandardMaterial: any;
      meshBasicMaterial: any;
    }
  }
}

const WORLD_OFFSET = GRID_SIZE / 2 - 0.5;
const gridToWorld = (x: number, y: number) => [x - WORLD_OFFSET, 0, y - WORLD_OFFSET] as [number, number, number];
const getHash = (x: number, y: number) => Math.abs(Math.sin(x * 12.9898 + y * 78.233) * 43758.5453) % 1;

// --- STEP 1: ASSET POOLING SYSTEM ---

// 1. Shared Geometries (Unit Size)
// We use unit sizes (1x1x1) so we can scale them via props.
const GEOMETRIES = {
    box: new THREE.BoxGeometry(1, 1, 1),
    sphereLow: new THREE.SphereGeometry(1, 8, 8),
    sphereMed: new THREE.SphereGeometry(1, 12, 12), // Reduced segments
    cylinder: new THREE.CylinderGeometry(1, 1, 1, 12), // Reduced segments
    cone4: new THREE.ConeGeometry(1, 1, 4), // Pyramid style (Radius 1, Height 1)
    cone16: new THREE.ConeGeometry(1, 1, 16), // Smooth cone
    plane: new THREE.PlaneGeometry(1, 1),
};

// 2. Material Cache
const MATERIAL_CACHE: Record<string, THREE.Material> = {};

// Helper to get or create a material
const getMaterial = (color: string, type: 'standard' | 'basic' = 'standard', options: any = {}) => {
    const key = `${color}-${type}-${JSON.stringify(options)}`;
    if (!MATERIAL_CACHE[key]) {
        const matOpts = { color, ...options };
        MATERIAL_CACHE[key] = type === 'basic' 
            ? new THREE.MeshBasicMaterial(matOpts) 
            : new THREE.MeshStandardMaterial(matOpts);
    }
    return MATERIAL_CACHE[key];
};

// 3. Pre-defined Static Materials (Commonly used)
const SHARED_MATERIALS = {
    wallWhite: getMaterial('#f5f5f4'),
    wallGrey: getMaterial('#94a3b8'),
    wallBrick: getMaterial('#78350f'),
    wallSchool: getMaterial('#b45309'),
    roofDark: getMaterial('#475569'),
    roofRed: getMaterial('#b91c1c'),
    roofBlue: getMaterial('#1e3a8a'),
    roofGreen: getMaterial('#15803d'),
    wood: getMaterial('#78350f'),
    soil: getMaterial('#57534e'),
    neonSign: getMaterial('#f0abfc', 'basic'),
    glass: getMaterial('#a5f3fc', 'standard', { transparent: true, opacity: 0.8 }),
    plasticYellow: getMaterial('#facc15'),
    flower: getMaterial('#e11d48'),
    operaRed: getMaterial('#9f1239'),
    operaGold: getMaterial('#fcd34d'),
    water: getMaterial('#38bdf8'),
    pathStone: getMaterial('#d6d3d1'),
    mountainRock: getMaterial('#475569', 'standard', { roughness: 0.9, flatShading: true }),
    highMountainRock: getMaterial('#94a3b8', 'standard', { roughness: 0.8, flatShading: true }),
    mountainSnow: getMaterial('#f1f5f9', 'standard', { roughness: 0.5, flatShading: true }),
    poleMetal: getMaterial('#475569'),
    lampOn: getMaterial('#fef08a', 'basic'),
    lampOff: getMaterial('#fef9c3', 'standard', { transparent: true, opacity: 0.5 }),
    cinemaPurple: getMaterial('#6d28d9'),
    screenWhite: getMaterial('#ffffff', 'basic'),
    museumStone: getMaterial('#e5e5e5'),
    trackRed: getMaterial('#ef4444'),
    courtOrange: getMaterial('#ea580c'),
    courtBlue: getMaterial('#2563eb'),
    grassGreen: getMaterial('#15803d'),
    whiteLine: getMaterial('#ffffff'),
    bambooGreen: getMaterial('#10b981'),
    bambooDark: getMaterial('#047857'),
    templeRed: getMaterial('#991b1b'),
    templeRoof: getMaterial('#1e293b'),
    gold: getMaterial('#fbbf24', 'standard', { metalness: 0.5, roughness: 0.3 }),
    black: getMaterial('#000000'),
    white: getMaterial('#ffffff'),
};

// --- Custom Drifting Clouds ---
const DriftingClouds = React.memo(() => {
    const groupRef = useRef<THREE.Group>(null);
    
    useFrame((state, delta) => {
        if (!groupRef.current) return;
        groupRef.current.position.x += delta * 0.3;
        if (groupRef.current.position.x > 60) {
            groupRef.current.position.x = -60;
        }
    });

    const cloudPuffs = useMemo(() => {
        const puffs = [];
        for(let i=0; i<20; i++) {
            puffs.push({
                x: (Math.random() - 0.5) * 120,
                y: 35 + Math.random() * 10,
                z: (Math.random() - 0.5) * 120,
                scaleX: 4 + Math.random() * 6,
                scaleY: 1 + Math.random() * 2,
                scaleZ: 4 + Math.random() * 4,
            })
        }
        return puffs;
    }, []);

    return (
        <group ref={groupRef}>
            {cloudPuffs.map((puff, i) => (
                <mesh key={i} position={[puff.x, puff.y, puff.z]} geometry={GEOMETRIES.box} scale={[puff.scaleX, puff.scaleY, puff.scaleZ]}>
                    <meshBasicMaterial color="white" transparent opacity={0.25} />
                </mesh>
            ))}
        </group>
    )
});

// --- Weather Effects (Rain/Snow) ---
const WeatherEffects = React.memo(({ weather }: { weather: WeatherType }) => {
    const meshRef = useRef<THREE.InstancedMesh>(null);
    const count = 1000; // Reduced particle count
    const dummy = new THREE.Object3D();
    
    const particles = useMemo(() => {
        const temp = [];
        for(let i=0; i<count; i++) {
            temp.push({
                x: (Math.random() - 0.5) * 100,
                y: Math.random() * 50,
                z: (Math.random() - 0.5) * 100,
                speed: 0.2 + Math.random() * 0.3
            })
        }
        return temp;
    }, []);

    useFrame(() => {
        if (!meshRef.current) return;
        if (weather !== 'Rainy' && weather !== 'Snowy') {
            meshRef.current.visible = false;
            return;
        }
        
        meshRef.current.visible = true;

        particles.forEach((particle, i) => {
            particle.y -= particle.speed;
            if (particle.y < 0) particle.y = 50;
            
            dummy.position.set(particle.x, particle.y, particle.z);
            if (weather === 'Rainy') {
                dummy.scale.set(0.05, 1.5, 0.05);
            } else {
                dummy.scale.set(0.15, 0.15, 0.15);
                particle.x += Math.sin(Date.now() * 0.001 + i) * 0.02;
            }
            dummy.updateMatrix();
            meshRef.current!.setMatrixAt(i, dummy.matrix);
        });
        meshRef.current.instanceMatrix.needsUpdate = true;
    });

    if (weather !== 'Rainy' && weather !== 'Snowy') return null;

    return (
        <instancedMesh ref={meshRef} args={[undefined, undefined, count]} frustumCulled={false}>
            <boxGeometry />
            <meshBasicMaterial color={weather === 'Rainy' ? '#60a5fa' : '#ffffff'} transparent opacity={0.6} />
        </instancedMesh>
    )
});

// --- Sun & Day/Night Cycle ---
const Sun = React.memo(({ timeOfDay, weather }: { timeOfDay: number, weather: WeatherType }) => {
    const lightRef = useRef<THREE.DirectionalLight>(null);
    const meshRef = useRef<THREE.Mesh>(null);
    
    useFrame(() => {
        if (!lightRef.current || !meshRef.current) return;
        
        const angle = (timeOfDay - 0.2) * (Math.PI * 2);
        const radius = 60;
        const sunAngle = (timeOfDay - 0.5) * Math.PI * 2;
        const x = Math.sin(sunAngle) * radius;
        const y = Math.cos(sunAngle) * radius;
        
        meshRef.current.position.set(x, Math.max(-10, y), 20);
        lightRef.current.position.set(x, Math.max(-10, y), 20);
        
        let intensity = Math.max(0, Math.min(1.5, y / 10));

        if (weather === 'Rainy' || weather === 'Cloudy') intensity *= 0.5;
        if (weather === 'Snowy') intensity *= 0.7;

        lightRef.current.intensity = intensity;
        
        if (intensity < 0.3) {
             lightRef.current.color.setHex(0xff4500);
        } else if (intensity < 0.8) {
             lightRef.current.color.setHex(0xffd700);
        } else {
             lightRef.current.color.setHex(weather === 'Snowy' ? 0xdbeafe : 0xffffff);
        }
    });

    return (
        <group>
             <directionalLight 
                ref={lightRef}
                castShadow 
                shadow-mapSize={[2048, 2048]} // STEP 4: Reduced shadow map size from 4096
                shadow-bias={-0.0005} // Prevent shadow acne
                shadow-camera-left={-60}
                shadow-camera-right={60}
                shadow-camera-top={60}
                shadow-camera-bottom={-60}
            />
            <mesh ref={meshRef} visible={weather === 'Sunny' || weather === 'Snowy'} geometry={GEOMETRIES.sphereMed} scale={[4, 4, 4]}> 
                <meshBasicMaterial color="yellow" />
            </mesh>
        </group>
    )
});

// --- Procedural Building Component ---
const ProceduralBuilding = React.memo(({ type, x, y, variant = 0, onHover, gardenLevel, config, season, isNight }: { type: BuildingType; x: number; y: number, variant?: number, onHover: (e: any) => void, gardenLevel?: number, config: BuildingConfig, season: SeasonType, isNight: boolean }) => {
  const hash = getHash(x, y);
  
  // Only allow random rotation if the building is square
  const isSquare = config.width === config.depth;
  const rotation = (type === BuildingType.Residential || !isSquare) ? 0 : Math.floor(hash * 4) * (Math.PI / 2);
  
  const xOffset = (config.width - 1) * 0.5;
  const zOffset = (config.depth - 1) * 0.5;

  let foliageColor = '#bef264';
  if (season === 'Autumn') foliageColor = '#facc15';
  if (season === 'Winter') foliageColor = '#e5e7eb';

  // Materials (Pooled)
  const foliageMat = getMaterial(foliageColor);
  const peachColor = getMaterial(season === 'Spring' ? '#fda4af' : foliageColor);
  
  // Residential Special Variant Colors
  let scale = 1;
  let houseColor = SHARED_MATERIALS.wallWhite;
  if (type === BuildingType.Residential) {
      if (variant === 1) scale = 0.9; 
      if (variant === 3) scale = 1.1; 
      if (variant === 4) { scale = 1.3; houseColor = getMaterial('#fef08a'); } 
      if (variant === 5) { scale = 0.9; houseColor = getMaterial('#fca5a5'); } 
  }

  return (
    <group 
        position={[xOffset, 0, zOffset]}
        rotation={[0, rotation, 0]} 
        scale={[scale, scale, scale]}
        onPointerEnter={(e) => { e.stopPropagation(); onHover(true); }}
        onPointerLeave={(e) => { e.stopPropagation(); onHover(false); }}
    >
        {type === BuildingType.Mountain && (
            <group>
                <mesh position={[0, 0.4, 0]} castShadow receiveShadow material={SHARED_MATERIALS.mountainRock} geometry={GEOMETRIES.box} scale={[1.05, 0.8, 1.05]} />
                <mesh position={[(hash - 0.5) * 0.2, 1.0, (getHash(y, x) - 0.5) * 0.2]} castShadow receiveShadow material={SHARED_MATERIALS.mountainRock} geometry={GEOMETRIES.box} scale={[0.85, 0.6, 0.85]} />
                <mesh position={[(hash - 0.5) * 0.1, 1.5, (getHash(y, x) - 0.5) * 0.1]} castShadow receiveShadow material={season === 'Winter' || hash > 0.6 ? SHARED_MATERIALS.mountainSnow : SHARED_MATERIALS.mountainRock} geometry={GEOMETRIES.box} scale={[0.6, 0.6 + hash * 0.5, 0.6]} />
            </group>
        )}
        {type === BuildingType.HighMountain && (
            <group scale={[1.2, 1.2, 1.2]}>
                {/* Massive Base */}
                <mesh position={[0, 1.0, 0]} castShadow receiveShadow material={SHARED_MATERIALS.highMountainRock} geometry={GEOMETRIES.cone16} scale={[2.5, 6, 2.5]} />
                {/* Secondary Peaks */}
                {[0, 90, 180, 270].map((angle, i) => (
                    <mesh key={i} position={[Math.sin(angle)*1.0, 0.5, Math.cos(angle)*1.0]} castShadow receiveShadow material={SHARED_MATERIALS.highMountainRock} geometry={GEOMETRIES.cone16} scale={[1.2, 5, 1.2]} />
                ))}
                {/* Summit Snow */}
                 <mesh position={[0, 1.8, 0]} castShadow receiveShadow material={SHARED_MATERIALS.mountainSnow} geometry={GEOMETRIES.cone16} scale={[1.0, 6, 1.0]} />
            </group>
        )}
        {type === BuildingType.Bamboo && (
            <group>
                <mesh position={[0, 0.05, 0]} receiveShadow material={SHARED_MATERIALS.soil} geometry={GEOMETRIES.box} scale={[1.0, 0.1, 1.0]} />
                {/* Denser Bamboo Stalks */}
                {[...Array(8)].map((_, i) => { // Reduced bamboo count
                    const h = 0.8 + Math.abs(Math.sin(hash * (i+1))) * 1.2;
                    const noiseX = Math.cos(i * 3.5 + hash);
                    const noiseZ = Math.sin(i * 3.5 + hash);
                    const bx = noiseX * 0.45;
                    const bz = noiseZ * 0.45;
                    const tiltX = (Math.random() - 0.5) * 0.1;
                    const tiltZ = (Math.random() - 0.5) * 0.1;
                    const mat = i % 3 === 0 ? SHARED_MATERIALS.bambooDark : SHARED_MATERIALS.bambooGreen;
                    return (
                        <group key={i} position={[bx, h/2, bz]} rotation={[tiltX, 0, tiltZ]}>
                            <mesh castShadow material={mat} geometry={GEOMETRIES.cylinder} scale={[0.03, h, 0.03]} />
                            {[0.5, 0.9].map((lvl, j) => (
                                <mesh key={j} position={[0.1, h * (lvl - 0.5), 0]} material={SHARED_MATERIALS.bambooDark} rotation={[0,0,0.5]} geometry={GEOMETRIES.box} scale={[0.15, 0.02, 0.02]} />
                            ))}
                        </group>
                    )
                })}
            </group>
        )}
        {type === BuildingType.TaoistTemple && (
            <group>
                 {/* Stone Podium */}
                <mesh position={[0, 0.2, 0]} castShadow material={SHARED_MATERIALS.pathStone} geometry={GEOMETRIES.box} scale={[1.9, 0.4, 1.9]} />
                <mesh position={[0, 0.5, 0]} castShadow material={SHARED_MATERIALS.pathStone} geometry={GEOMETRIES.box} scale={[1.6, 0.2, 1.6]} />
                
                {/* Main Hall Pillars */}
                {[-0.6, 0.6].map(px => [-0.6, 0.6].map(pz => (
                    <mesh key={`${px}-${pz}`} position={[px, 1.0, pz]} castShadow material={SHARED_MATERIALS.templeRed} geometry={GEOMETRIES.cylinder} scale={[0.08, 1.2, 0.08]} />
                )))}
                
                {/* Main Hall Core */}
                <mesh position={[0, 1.0, 0]} castShadow material={SHARED_MATERIALS.templeRed} geometry={GEOMETRIES.box} scale={[1.0, 1.0, 1.0]} />
                
                {/* Lower Roof (Eaves) */}
                <mesh position={[0, 1.5, 0]} castShadow material={SHARED_MATERIALS.templeRoof} rotation={[0, Math.PI/4, 0]} geometry={GEOMETRIES.cone4} scale={[2.0, 0.4, 2.0]} />
                
                {/* Upper Floor */}
                <mesh position={[0, 1.7, 0]} castShadow material={SHARED_MATERIALS.templeRed} geometry={GEOMETRIES.box} scale={[0.8, 0.6, 0.8]} />
                
                {/* Upper Roof */}
                <mesh position={[0, 2.1, 0]} castShadow material={SHARED_MATERIALS.templeRoof} rotation={[0, Math.PI/4, 0]} geometry={GEOMETRIES.cone4} scale={[1.4, 0.5, 1.4]} />
                {/* Finial (Gold tip) */}
                <mesh position={[0, 2.4, 0]} material={SHARED_MATERIALS.gold} geometry={GEOMETRIES.sphereLow} scale={[0.15, 0.15, 0.15]} />
                
                {/* Entrance Steps */}
                <mesh position={[0, 0.1, 1.05]} receiveShadow material={SHARED_MATERIALS.pathStone} geometry={GEOMETRIES.box} scale={[0.8, 0.2, 0.2]} />
                
                {/* Gate Pillars */}
                <mesh position={[-0.5, 0.6, 0.9]} castShadow material={SHARED_MATERIALS.templeRed} geometry={GEOMETRIES.cylinder} scale={[0.05, 0.8, 0.05]} />
                <mesh position={[0.5, 0.6, 0.9]} castShadow material={SHARED_MATERIALS.templeRed} geometry={GEOMETRIES.cylinder} scale={[0.05, 0.8, 0.05]} />
                <mesh position={[0, 1.0, 0.9]} castShadow material={SHARED_MATERIALS.templeRoof} geometry={GEOMETRIES.box} scale={[1.2, 0.1, 0.1]} />
                
                {/* Yin Yang Floor Detail */}
                <mesh position={[0, 0.61, 0]} rotation={[-Math.PI/2, 0, 0]} material={SHARED_MATERIALS.wallWhite}><circleGeometry args={[0.2, 16]} /></mesh>
                <mesh position={[0, 0.62, 0]} rotation={[-Math.PI/2, 0, 0]} material={SHARED_MATERIALS.black}><circleGeometry args={[0.1, 16, 0, Math.PI]} /></mesh>
            </group>
        )}
        {type === BuildingType.Road && (
            <group>
                {(hash > 0.6) && (
                    <group position={[0.4, 0, 0.4]}>
                        <mesh position={[0, 0.5, 0]} castShadow material={SHARED_MATERIALS.poleMetal} geometry={GEOMETRIES.cylinder} scale={[0.03, 1.0, 0.03]} />
                        <mesh position={[-0.15, 0.95, 0]} rotation={[0,0,Math.PI/2]} castShadow material={SHARED_MATERIALS.poleMetal} geometry={GEOMETRIES.cylinder} scale={[0.02, 0.3, 0.02]} />
                        <mesh position={[-0.25, 0.9, 0]} material={isNight ? SHARED_MATERIALS.lampOn : SHARED_MATERIALS.lampOff} geometry={GEOMETRIES.sphereLow} scale={[0.08, 0.08, 0.08]} />
                        {isNight && (
                            <pointLight position={[-0.25, 0.8, 0]} intensity={1.5} distance={3} color="#fef08a" />
                        )}
                    </group>
                )}
            </group>
        )}
        {type === BuildingType.Museum && (
            <group>
                <mesh position={[0, 0.4, 0]} castShadow material={SHARED_MATERIALS.museumStone} geometry={GEOMETRIES.box} scale={[6.8, 0.8, 4.8]} />
                <mesh position={[0, 0.2, 2.6]} castShadow material={SHARED_MATERIALS.museumStone} geometry={GEOMETRIES.box} scale={[3.0, 0.4, 0.4]} />
                <mesh position={[0, 1.2, 0]} castShadow material={SHARED_MATERIALS.museumStone} geometry={GEOMETRIES.box} scale={[6.4, 1.0, 4.4]} />
                {[-2, -1, 0, 1, 2].map((i) => (
                    <mesh key={i} position={[i * 1.2, 1.2, 2.3]} castShadow material={SHARED_MATERIALS.museumStone} geometry={GEOMETRIES.cylinder} scale={[0.2, 2.4, 0.2]} />
                ))}
                <mesh position={[0, 2.4, 2.3]} castShadow material={SHARED_MATERIALS.museumStone} geometry={GEOMETRIES.box} scale={[6.0, 0.2, 0.8]} />
                <mesh position={[0, 1.7, 0]} material={SHARED_MATERIALS.glass}>
                    <sphereGeometry args={[1.5, 16, 16, 0, Math.PI * 2, 0, Math.PI / 2]} />
                </mesh>
            </group>
        )}
        {type === BuildingType.TrackField && (
            <group>
                <mesh position={[0, 0.02, 0]} receiveShadow material={SHARED_MATERIALS.soil} geometry={GEOMETRIES.box} scale={[4.8, 0.05, 6.8]} />
                <group scale={[0.9, 1, 0.9]}>
                    <mesh position={[0, 0.04, 0]} material={SHARED_MATERIALS.trackRed} geometry={GEOMETRIES.box} scale={[3.0, 0.05, 6.0]} />
                    <mesh position={[0, 0.04, -3]} material={SHARED_MATERIALS.trackRed}><cylinderGeometry args={[1.5, 1.5, 0.05, 32]} /></mesh>
                    <mesh position={[0, 0.04, 3]} material={SHARED_MATERIALS.trackRed}><cylinderGeometry args={[1.5, 1.5, 0.05, 32]} /></mesh>
                </group>
                <group scale={[0.6, 1, 0.7]}>
                    <mesh position={[0, 0.05, 0]} material={SHARED_MATERIALS.grassGreen} geometry={GEOMETRIES.box} scale={[3.0, 0.05, 4.0]} />
                     <mesh position={[0, 0.05, -2]} material={SHARED_MATERIALS.grassGreen}><cylinderGeometry args={[1.5, 1.5, 0.05, 32]} /></mesh>
                    <mesh position={[0, 0.05, 2]} material={SHARED_MATERIALS.grassGreen}><cylinderGeometry args={[1.5, 1.5, 0.05, 32]} /></mesh>
                </group>
                <group position={[2.0, 0, 0]}>
                     <mesh position={[0, 0.2, 0]} material={SHARED_MATERIALS.wallGrey} geometry={GEOMETRIES.box} scale={[0.5, 0.4, 4.0]} />
                     <mesh position={[0.2, 0.4, 0]} material={SHARED_MATERIALS.wallGrey} geometry={GEOMETRIES.box} scale={[0.3, 0.8, 4.0]} />
                </group>
            </group>
        )}
        {type === BuildingType.BasketballCourt && (
            <group>
                 <mesh position={[0, 0.05, 0]} receiveShadow material={SHARED_MATERIALS.courtOrange} geometry={GEOMETRIES.box} scale={[2.8, 0.1, 3.8]} />
                 <mesh position={[0, 0.06, 1.5]} material={SHARED_MATERIALS.courtBlue} geometry={GEOMETRIES.box} scale={[1.2, 0.02, 0.8]} />
                 <mesh position={[0, 0.06, -1.5]} material={SHARED_MATERIALS.courtBlue} geometry={GEOMETRIES.box} scale={[1.2, 0.02, 0.8]} />
                 <group position={[0, 0, 1.8]}>
                     <mesh position={[0, 0.8, 0]} castShadow material={SHARED_MATERIALS.poleMetal} geometry={GEOMETRIES.cylinder} scale={[0.05, 1.6, 0.05]} />
                     <mesh position={[0, 1.4, -0.1]} material={SHARED_MATERIALS.whiteLine} geometry={GEOMETRIES.box} scale={[0.8, 0.5, 0.02]} />
                     <mesh position={[0, 1.2, -0.3]} material={SHARED_MATERIALS.trackRed} rotation={[Math.PI/2,0,0]}><torusGeometry args={[0.15, 0.02, 8, 16]} /></mesh>
                 </group>
                 <group position={[0, 0, -1.8]} rotation={[0, Math.PI, 0]}>
                     <mesh position={[0, 0.8, 0]} castShadow material={SHARED_MATERIALS.poleMetal} geometry={GEOMETRIES.cylinder} scale={[0.05, 1.6, 0.05]} />
                     <mesh position={[0, 1.4, -0.1]} material={SHARED_MATERIALS.whiteLine} geometry={GEOMETRIES.box} scale={[0.8, 0.5, 0.02]} />
                     <mesh position={[0, 1.2, -0.3]} material={SHARED_MATERIALS.trackRed} rotation={[Math.PI/2,0,0]}><torusGeometry args={[0.15, 0.02, 8, 16]} /></mesh>
                 </group>
            </group>
        )}
        {type === BuildingType.SoccerField && (
            <group>
                <mesh position={[0, 0.05, 0]} receiveShadow material={SHARED_MATERIALS.grassGreen} geometry={GEOMETRIES.box} scale={[3.8, 0.1, 4.8]} />
                <mesh position={[0, 0.06, 0]} material={SHARED_MATERIALS.whiteLine} rotation={[-Math.PI/2,0,0]}><ringGeometry args={[0.4, 0.45, 32]} /></mesh>
                <mesh position={[0, 0.06, 0]} material={SHARED_MATERIALS.whiteLine} geometry={GEOMETRIES.box} scale={[3.6, 0.02, 0.05]} />
                <group position={[0, 0, 2.2]}>
                     <mesh position={[0, 0.4, 0]} material={SHARED_MATERIALS.whiteLine} geometry={GEOMETRIES.box} scale={[1.2, 0.8, 0.05]} />
                </group>
                <group position={[0, 0, -2.2]}>
                     <mesh position={[0, 0.4, 0]} material={SHARED_MATERIALS.whiteLine} geometry={GEOMETRIES.box} scale={[1.2, 0.8, 0.05]} />
                </group>
            </group>
        )}
        {type === BuildingType.Park && (
            <group>
                <mesh position={[0, 0.05, 0]} receiveShadow material={foliageMat} geometry={GEOMETRIES.box} scale={[4.8, 0.1, 4.8]} />
                <mesh position={[0, 0.06, 0]} rotation={[-Math.PI/2, 0, 0]} material={SHARED_MATERIALS.water}><circleGeometry args={[1.2, 16]} /></mesh>
                {[[-1.8, -1.8], [1.8, -1.8], [-1.8, 1.8], [1.8, 1.8]].map(([tx, tz], i) => (
                    <group key={i} position={[tx, 0, tz]} scale={[1.2, 1.2, 1.2]}>
                        <mesh position={[0, 0.6, 0]} castShadow material={SHARED_MATERIALS.wood} geometry={GEOMETRIES.cylinder} scale={[0.1, 1.2, 0.1]} />
                        <mesh position={[0, 1.2, 0]} castShadow material={peachColor} geometry={GEOMETRIES.sphereLow} scale={[0.6, 0.6, 0.6]} />
                    </group>
                ))}
            </group>
        )}
        {type === BuildingType.Plaza && (
            <group>
                <mesh position={[0, 0.05, 0]} receiveShadow material={SHARED_MATERIALS.pathStone} geometry={GEOMETRIES.box} scale={[1.8, 0.1, 1.8]} />
                <mesh position={[0, 0.3, 0]} castShadow material={SHARED_MATERIALS.wallWhite} geometry={GEOMETRIES.cylinder} scale={[0.6, 0.4, 0.6]} />
                <mesh position={[0, 0.51, 0]} material={SHARED_MATERIALS.water} geometry={GEOMETRIES.cylinder} scale={[0.5, 0.05, 0.5]} />
            </group>
        )}
        {type === BuildingType.BotanicalGarden && (
            <group>
                <mesh position={[0, 0.1, 0]} receiveShadow material={SHARED_MATERIALS.pathStone} geometry={GEOMETRIES.box} scale={[2.8, 0.2, 2.8]} />
                <mesh position={[0, 0.8, 0]} material={SHARED_MATERIALS.glass}>
                    <sphereGeometry args={[1.3, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
                </mesh>
            </group>
        )}
        {type === BuildingType.Residential && (
             <group>
                <group position={[0, 0, -0.4]}>
                    <mesh position={[0, 0.4, 0]} castShadow receiveShadow material={houseColor} geometry={GEOMETRIES.box} scale={[1.4, 0.8, 1.0]} />
                    <mesh position={[0.5, 0.65, 0.6]} castShadow material={SHARED_MATERIALS.roofDark} geometry={GEOMETRIES.box} scale={[0.7, 0.1, 0.7]} />
                    <mesh position={[0, 1.0, 0]} rotation={[0, Math.PI/4, 0]} castShadow material={SHARED_MATERIALS.roofDark} geometry={GEOMETRIES.cone4} scale={[1.05, 0.5, 1.05]} />
                    {variant === 4 && (
                        <group>
                            <mesh position={[-0.8, 0.4, 0]} castShadow material={houseColor} geometry={GEOMETRIES.box} scale={[0.6, 0.6, 0.8]} />
                             <mesh position={[-0.8, 0.75, 0]} rotation={[0, Math.PI/4, 0]} castShadow material={SHARED_MATERIALS.roofRed} geometry={GEOMETRIES.cone4} scale={[0.5, 0.4, 0.5]} />
                        </group>
                    )}
                </group>
                {gardenLevel !== undefined && (
                    <group position={[0, 0, 0.4]}>
                         <mesh receiveShadow material={SHARED_MATERIALS.soil} geometry={GEOMETRIES.box} scale={[1.6, 0.02, 0.6]} />
                        {gardenLevel >= 30 && gardenLevel < 70 && season !== 'Winter' && (
                             <mesh position={[0, 0.02, 0]} material={foliageMat} geometry={GEOMETRIES.box} scale={[1.4, 0.05, 0.5]} />
                        )}
                        {season === 'Winter' && (
                             <mesh position={[0, 0.02, 0]} material={SHARED_MATERIALS.wallWhite} geometry={GEOMETRIES.box} scale={[1.4, 0.05, 0.5]} />
                        )}
                    </group>
                )}
             </group>
        )}
        {type === BuildingType.Commercial && (
             <group>
                <mesh position={[0, 0.4, 0]} castShadow material={SHARED_MATERIALS.wood} geometry={GEOMETRIES.box} scale={[1.8, 0.8, 1.8]} />
                <mesh position={[0, 0.85, 0]} castShadow material={SHARED_MATERIALS.roofRed} geometry={GEOMETRIES.box} scale={[1.9, 0.1, 1.9]} />
             </group>
        )}
        {type === BuildingType.Supermarket && (
            <group>
                <mesh position={[0, 0.4, 0]} castShadow material={getMaterial('#fdba74')} geometry={GEOMETRIES.box} scale={[2.8, 0.8, 1.8]} />
                <mesh position={[0, 0.85, 0]} castShadow material={SHARED_MATERIALS.roofGreen} geometry={GEOMETRIES.box} scale={[2.9, 0.15, 1.9]} />
            </group>
        )}
         {type === BuildingType.Playground && (
            <group>
                <mesh position={[-0.5, 0.4, 0.5]} rotation={[0, 0, Math.PI/6]} castShadow material={SHARED_MATERIALS.plasticYellow} geometry={GEOMETRIES.box} scale={[0.2, 0.8, 0.3]} />
                <mesh position={[0.5, 0.6, -0.5]} castShadow material={SHARED_MATERIALS.water} geometry={GEOMETRIES.box} scale={[0.1, 1.2, 0.1]} />
                <mesh position={[0, 0.05, 0]} material={season === 'Winter' ? SHARED_MATERIALS.wallGrey : SHARED_MATERIALS.plasticYellow} geometry={GEOMETRIES.cylinder} scale={[0.8, 0.05, 0.8]} />
            </group>
        )}
        {type === BuildingType.Industrial && (
             <group>
                <mesh position={[0, 0.8, 0]} castShadow material={SHARED_MATERIALS.wallGrey} geometry={GEOMETRIES.box} scale={[3.6, 1.6, 3.6]} />
                <mesh position={[1.0, 2.0, 1.0]} castShadow material={SHARED_MATERIALS.roofDark} geometry={GEOMETRIES.cylinder} scale={[0.3, 1.5, 0.3]} />
                 <mesh position={[0.2, 2.0, 1.0]} castShadow material={SHARED_MATERIALS.roofDark} geometry={GEOMETRIES.cylinder} scale={[0.3, 1.5, 0.3]} />
             </group>
        )}
        {type === BuildingType.School && (
            <group>
                <mesh position={[0, 0.6, 0]} castShadow material={SHARED_MATERIALS.wallSchool} geometry={GEOMETRIES.box} scale={[3.6, 1.2, 2.0]} />
                <mesh position={[0, 1.25, 0]} castShadow material={SHARED_MATERIALS.roofDark} geometry={GEOMETRIES.box} scale={[3.8, 0.1, 2.2]} />
                <mesh position={[0, 0.8, 1.2]} castShadow material={SHARED_MATERIALS.wallSchool} geometry={GEOMETRIES.box} scale={[0.8, 1.6, 0.6]} />
                <mesh position={[0, 1.7, 1.2]} castShadow material={SHARED_MATERIALS.wallWhite} geometry={GEOMETRIES.cone4} scale={[0.6, 0.6, 0.6]} />
            </group>
        )}
        {type === BuildingType.Hospital && (
            <group>
                <mesh position={[0, 0.5, 0]} castShadow material={SHARED_MATERIALS.wallWhite} geometry={GEOMETRIES.box} scale={[2.8, 1.0, 1.6]} />
                <mesh position={[0, 1.05, 0]} castShadow material={SHARED_MATERIALS.roofRed} geometry={GEOMETRIES.box} scale={[2.6, 0.1, 1.4]} />
                <mesh position={[0, 0.7, 0.81]} material={SHARED_MATERIALS.roofRed} geometry={GEOMETRIES.box} scale={[0.5, 0.5, 0.05]} />
            </group>
        )}
        {type === BuildingType.PeachTree && (
            <group>
                <mesh position={[0, 0.3, 0]} castShadow material={SHARED_MATERIALS.wood} geometry={GEOMETRIES.cylinder} scale={[0.05, 0.6, 0.05]} />
                <mesh position={[0, 0.7, 0]} castShadow material={peachColor} geometry={GEOMETRIES.sphereLow} scale={[0.3, 0.3, 0.3]} />
            </group>
        )}
        {type === BuildingType.Farm && (
            <group>
                <mesh position={[0, 0.02, 0]} receiveShadow material={SHARED_MATERIALS.soil} geometry={GEOMETRIES.box} scale={[1.0, 0.04, 1.0]} />
                {season !== 'Winter' && (
                     <group>
                        {[-0.3, 0, 0.3].map((z, i) => (
                            <group key={i} position={[0, 0, z]}>
                                <mesh position={[0, 0.1, 0]} material={SHARED_MATERIALS.poleMetal} geometry={GEOMETRIES.box} scale={[1.0, 0.05, 0.2]} />
                                <group>
                                    {[-0.4, -0.2, 0, 0.2, 0.4].map((x, j) => (
                                        <mesh key={j} position={[x, 0.15, 0]} material={foliageMat} geometry={GEOMETRIES.sphereLow} scale={[0.08, 0.08, 0.08]} />
                                    ))}
                                </group>
                            </group>
                        ))}
                    </group>
                )}
            </group>
        )}
        {type === BuildingType.Bar && (
            <group>
                 <mesh position={[0, 0.4, 0]} castShadow material={SHARED_MATERIALS.wallBrick} geometry={GEOMETRIES.box} scale={[1.6, 0.8, 1.6]} />
                <mesh position={[0, 0.85, 0]} castShadow material={SHARED_MATERIALS.roofDark} geometry={GEOMETRIES.box} scale={[1.8, 0.1, 1.8]} />
                <mesh position={[0, 0.6, 0.81]} material={SHARED_MATERIALS.neonSign} geometry={GEOMETRIES.box} scale={[0.6, 0.2, 0.05]} />
            </group>
        )}
        {type === BuildingType.Library && (
            <group>
                 <mesh position={[0, 0.5, 0]} castShadow material={SHARED_MATERIALS.wallGrey} geometry={GEOMETRIES.box} scale={[1.6, 1.0, 1.6]} />
                <mesh position={[0, 1.2, 0]} castShadow material={SHARED_MATERIALS.roofBlue} geometry={GEOMETRIES.cone4} scale={[1.2, 0.6, 1.2]} />
            </group>
        )}
        {type === BuildingType.Church && (
            <group>
                 <mesh position={[0, 0.4, 0]} castShadow material={SHARED_MATERIALS.wallWhite} geometry={GEOMETRIES.box} scale={[1.2, 0.8, 2.6]} />
                <mesh position={[0, 1.0, 0.8]} castShadow material={SHARED_MATERIALS.wallWhite} geometry={GEOMETRIES.box} scale={[0.4, 1.4, 0.4]} />
                <mesh position={[0, 1.8, 0.8]} castShadow material={SHARED_MATERIALS.roofBlue} geometry={GEOMETRIES.cone4} scale={[0.3, 0.6, 0.3]} />
            </group>
        )}
        {type === BuildingType.OperaHouse && (
             <group>
                <mesh position={[0, 0.6, 0]} castShadow material={SHARED_MATERIALS.operaRed} geometry={GEOMETRIES.box} scale={[2.6, 1.2, 2.6]} />
                <mesh position={[0, 1.2, 0]} castShadow material={SHARED_MATERIALS.operaGold}>
                    <sphereGeometry args={[1.0, 16, 16, 0, Math.PI * 2, 0, Math.PI / 2]} />
                </mesh>
             </group>
        )}
        {type === BuildingType.Cinema && (
            <group>
                 <mesh position={[0, 0.6, 0]} castShadow material={SHARED_MATERIALS.cinemaPurple} geometry={GEOMETRIES.box} scale={[2.8, 1.2, 2.8]} />
                <mesh position={[0, 0.8, 1.41]} material={SHARED_MATERIALS.screenWhite} geometry={GEOMETRIES.box} scale={[2.0, 1.0, 0.05]} />
            </group>
        )}
        {type === BuildingType.PowerPlant && (
            <group>
                 <mesh position={[0, 0.4, 0]} castShadow material={getMaterial('#1f2937')} geometry={GEOMETRIES.box} scale={[3.8, 0.8, 3.8]} />
                <mesh position={[-1, 1.5, -1]} castShadow material={getMaterial('#9ca3af')} geometry={GEOMETRIES.cylinder} scale={[0.4, 2.0, 0.4]} />
                <mesh position={[1, 1.5, 1]} castShadow material={getMaterial('#9ca3af')} geometry={GEOMETRIES.cylinder} scale={[0.4, 2.0, 0.4]} />
            </group>
        )}
    </group>
  );
});

// --- Character Models ---
const SIMPSON_YELLOW = "#FED90F";
const ADDAMS_BLACK = "#1a1a1a";

const CharacterModel = ({ citizen }: { citizen: Citizen }) => {
    const { id, visuals } = citizen;
    // Dragon Warrior (Po)
    if (id === 'po') {
        return (
            <group scale={[1.4, 1.3, 1.4]}>
                {/* Legs (Black) */}
                <mesh position={[-0.15, 0.15, 0]} castShadow><cylinderGeometry args={[0.1, 0.1, 0.3]} /><meshStandardMaterial color="#111" /></mesh>
                <mesh position={[0.15, 0.15, 0]} castShadow><cylinderGeometry args={[0.1, 0.1, 0.3]} /><meshStandardMaterial color="#111" /></mesh>
                {/* Belly (White) */}
                <mesh position={[0, 0.45, 0]} castShadow><sphereGeometry args={[0.32, 16, 16]} /><meshStandardMaterial color="#fff" /></mesh>
                {/* Shorts (Patchwork Brown) */}
                <mesh position={[0, 0.3, 0]}><cylinderGeometry args={[0.33, 0.33, 0.25, 16]} /><meshStandardMaterial color="#8b4513" /></mesh>
                {/* Arms (Black) */}
                <mesh position={[-0.32, 0.5, 0]} rotation={[0,0,0.5]}><capsuleGeometry args={[0.08, 0.4]} /><meshStandardMaterial color="#111" /></mesh>
                <mesh position={[0.32, 0.5, 0]} rotation={[0,0,-0.5]}><capsuleGeometry args={[0.08, 0.4]} /><meshStandardMaterial color="#111" /></mesh>
                {/* Head (White) */}
                <mesh position={[0, 0.8, 0]} castShadow><sphereGeometry args={[0.22, 16, 16]} /><meshStandardMaterial color="#fff" /></mesh>
                {/* Ears (Black) */}
                <mesh position={[-0.18, 0.95, 0]}><sphereGeometry args={[0.06]} /><meshStandardMaterial color="#111" /></mesh>
                <mesh position={[0.18, 0.95, 0]}><sphereGeometry args={[0.06]} /><meshStandardMaterial color="#111" /></mesh>
                {/* Eyes (Black patches) */}
                <mesh position={[-0.08, 0.85, 0.18]} scale={[1, 0.8, 0.2]}><sphereGeometry args={[0.05]} /><meshStandardMaterial color="#111" /></mesh>
                <mesh position={[0.08, 0.85, 0.18]} scale={[1, 0.8, 0.2]}><sphereGeometry args={[0.05]} /><meshStandardMaterial color="#111" /></mesh>
            </group>
        )
    }
    // Night at the Museum Characters
    if (id === 'rexy') {
        return (
            <group scale={[1.6, 1.6, 1.6]} position={[0, 0.1, 0]}>
                <mesh position={[0, 0.7, 0.2]} rotation={[0.2, 0, 0]} castShadow><boxGeometry args={[0.12, 0.1, 0.9]} /><meshStandardMaterial color="#f3f4f6" /></mesh>
                {[0, 0.15, 0.3, 0.45].map((z, i) => (
                     <mesh key={i} position={[0, 0.6, z]} rotation={[0, 0, Math.PI/2]}><torusGeometry args={[0.2 - (i*0.02), 0.03, 4, 12, Math.PI * 1.5]} /><meshStandardMaterial color="#e5e7eb" /></mesh>
                ))}
                <group position={[0, 1.0, 0.8]} rotation={[0.1, 0, 0]}>
                    <mesh position={[0, 0.1, 0]} castShadow><boxGeometry args={[0.28, 0.25, 0.45]} /><meshStandardMaterial color="#f3f4f6" /></mesh>
                    <mesh position={[0, -0.1, 0.2]} rotation={[0.3, 0, 0]} castShadow><boxGeometry args={[0.22, 0.05, 0.4]} /><meshStandardMaterial color="#e5e7eb" /></mesh>
                </group>
                 <mesh position={[-0.2, 0.3, -0.1]} rotation={[0.2, 0, -0.1]}><boxGeometry args={[0.08, 0.6, 0.08]} /><meshStandardMaterial color="#f3f4f6" /></mesh>
                 <mesh position={[0.2, 0.3, -0.1]} rotation={[0.2, 0, 0.1]}><boxGeometry args={[0.08, 0.6, 0.08]} /><meshStandardMaterial color="#f3f4f6" /></mesh>
            </group>
        );
    }
    if (id === 'dumdum') {
        return (
            <group scale={[1.6, 1.6, 1.6]}>
                <mesh position={[0, 0.2, 0]} castShadow><boxGeometry args={[0.3, 0.4, 0.2]} /><meshStandardMaterial color="#4b5563" /></mesh>
                <mesh position={[0, 0.8, 0.1]} castShadow><boxGeometry args={[0.5, 0.9, 0.55]} /><meshStandardMaterial color="#6b7280" /></mesh>
                <mesh position={[0, 0.8, 0.4]} castShadow><boxGeometry args={[0.15, 0.4, 0.15]} /><meshStandardMaterial color="#6b7280" /></mesh>
                <mesh position={[0, 1.15, 0.35]} castShadow><boxGeometry args={[0.52, 0.15, 0.2]} /><meshStandardMaterial color="#6b7280" /></mesh>
            </group>
        );
    }
    if (id === 'roosevelt') {
        return (
            <group scale={[1.2, 1.2, 1.2]}>
                 <mesh position={[0, 0.35, 0]} castShadow><boxGeometry args={[0.35, 0.35, 0.7]} /><meshStandardMaterial color="#78350f" /></mesh>
                <mesh position={[0, 0.55, 0.3]} rotation={[-0.5, 0, 0]} castShadow><boxGeometry args={[0.2, 0.4, 0.2]} /><meshStandardMaterial color="#78350f" /></mesh>
                <mesh position={[0, 0.75, 0.45]} rotation={[0.2, 0, 0]} castShadow><boxGeometry args={[0.22, 0.22, 0.35]} /><meshStandardMaterial color="#78350f" /></mesh>
                <mesh position={[-0.15, 0.1, 0.25]}><boxGeometry args={[0.08, 0.3, 0.08]} /><meshStandardMaterial color="#78350f" /></mesh>
                <mesh position={[0.15, 0.1, 0.25]}><boxGeometry args={[0.08, 0.3, 0.08]} /><meshStandardMaterial color="#78350f" /></mesh>
                <mesh position={[-0.15, 0.1, -0.25]}><boxGeometry args={[0.08, 0.3, 0.08]} /><meshStandardMaterial color="#78350f" /></mesh>
                <mesh position={[0.15, 0.1, -0.25]}><boxGeometry args={[0.08, 0.3, 0.08]} /><meshStandardMaterial color="#78350f" /></mesh>
                <mesh position={[0, 0.65, 0]} castShadow><boxGeometry args={[0.25, 0.35, 0.15]} /><meshStandardMaterial color="#d4d4d4" /></mesh>
                <mesh position={[0, 0.9, 0]} castShadow><sphereGeometry args={[0.13]} /><meshStandardMaterial color="#ffe4c4" /></mesh>
                 <mesh position={[0, 0.98, 0]} castShadow><cylinderGeometry args={[0.16, 0.16, 0.05]} /><meshStandardMaterial color="#57534e" /></mesh>
            </group>
        )
    }
    if (id === 'octavius') {
         return (
            <group scale={[0.6, 0.6, 0.6]}>
                <mesh position={[0, 0.25, 0]} castShadow><boxGeometry args={[0.25, 0.35, 0.15]} /><meshStandardMaterial color="gold" /></mesh>
                 <mesh position={[0, 0.3, -0.1]} rotation={[-0.2,0,0]}><boxGeometry args={[0.3, 0.5, 0.05]} /><meshStandardMaterial color="#b91c1c" /></mesh>
                <mesh position={[0, 0.55, 0]} castShadow><cylinderGeometry args={[0.12, 0.12, 0.15]} /><meshStandardMaterial color="gold" /></mesh>
            </group>
        )
    }
    if (id === 'jedediah') {
         return (
            <group scale={[0.6, 0.6, 0.6]}>
                 <mesh position={[0, 0.25, 0]} castShadow><boxGeometry args={[0.25, 0.35, 0.15]} /><meshStandardMaterial color="#92400e" /></mesh>
                 <mesh position={[0, 0.5, 0]} castShadow><sphereGeometry args={[0.12]} /><meshStandardMaterial color="#ffedd5" /></mesh>
                <mesh position={[0, 0.6, 0]}><cylinderGeometry args={[0.2, 0.12, 0.1]} /><meshStandardMaterial color="#fef3c7" /></mesh>
            </group>
         )
    }
    if (id === 'attila') {
        return (
             <group>
                <mesh position={[0, 0.2, 0]} castShadow><boxGeometry args={[0.35, 0.3, 0.25]} /><meshStandardMaterial color="#713f12" /></mesh>
               <mesh position={[0, 0.2, 0]} castShadow><boxGeometry args={[0.36, 0.2, 0.26]} /><meshStandardMaterial color="#451a03" /></mesh>
               <mesh position={[0, 0.45, 0]} castShadow><sphereGeometry args={[0.14]} /><meshStandardMaterial color="#d6d3d1" /></mesh>
           </group>
        )
    }
    if (id === 'larry') {
        return (
            <group>
                {/* Legs */}
                <mesh position={[-0.08, 0, 0]} castShadow><boxGeometry args={[0.1, 0.35, 0.12]} /><meshStandardMaterial color="#111827" /></mesh>
                <mesh position={[0.08, 0, 0]} castShadow><boxGeometry args={[0.1, 0.35, 0.12]} /><meshStandardMaterial color="#111827" /></mesh>
                {/* Body (Uniform) */}
                <mesh position={[0, 0.35, 0]} castShadow><boxGeometry args={[0.32, 0.35, 0.18]} /><meshStandardMaterial color="#1e3a8a" /></mesh>
                {/* Belt */}
                <mesh position={[0, 0.18, 0]}><boxGeometry args={[0.33, 0.05, 0.19]} /><meshStandardMaterial color="#000" /></mesh>
                {/* Flashlight/Keys */}
                <mesh position={[0.18, 0.18, 0]}><boxGeometry args={[0.05, 0.1, 0.05]} /><meshStandardMaterial color="#9ca3af" /></mesh>
                {/* Head */}
                <mesh position={[0, 0.65, 0]} castShadow><sphereGeometry args={[0.13]} /><meshStandardMaterial color="#ffccaa" /></mesh>
                {/* Cap */}
                <mesh position={[0, 0.72, 0]} castShadow><cylinderGeometry args={[0.14, 0.14, 0.1]} /><meshStandardMaterial color="#1e3a8a" /></mesh>
                <mesh position={[0, 0.72, 0.15]} rotation={[0.2, 0, 0]}><boxGeometry args={[0.2, 0.02, 0.15]} /><meshStandardMaterial color="#000" /></mesh>
            </group>
        )
    }
    
    // Addams Family
    if (id === 'addams_gomez') {
        return (
            <group>
                <mesh position={[0, 0.05, 0]} castShadow><boxGeometry args={[0.35, 0.35, 0.2]} /><meshStandardMaterial color={ADDAMS_BLACK} /></mesh>
                <mesh position={[0, 0.4, 0]} castShadow><sphereGeometry args={[0.12, 8, 8]} /><meshStandardMaterial color="#d4d4d8" /></mesh>
                <mesh position={[0, 0.38, 0.11]}><boxGeometry args={[0.12, 0.02, 0.02]} /><meshBasicMaterial color="#000" /></mesh>
            </group>
        );
    }
    if (id === 'addams_morticia') {
        return (
            <group>
                <mesh position={[0, -0.05, 0]} castShadow><cylinderGeometry args={[0.1, 0.2, 0.6, 8]} /><meshStandardMaterial color={ADDAMS_BLACK} /></mesh>
                <mesh position={[0, 0.3, 0]} castShadow><sphereGeometry args={[0.11, 8, 8]} /><meshStandardMaterial color="#f3f4f6" /></mesh>
                 <mesh position={[0, 0.3, 0]} castShadow><cylinderGeometry args={[0.13, 0.15, 0.4, 8, 1, false, 0, Math.PI]} /><meshStandardMaterial color="black" /></mesh>
            </group>
        );
    }
    if (id === 'addams_wednesday') {
        return (
            <group scale={[0.8, 0.8, 0.8]}>
                <mesh position={[0, 0.05, 0]} castShadow><boxGeometry args={[0.25, 0.3, 0.2]} /><meshStandardMaterial color={ADDAMS_BLACK} /></mesh>
                <mesh position={[0, 0.35, 0]} castShadow><sphereGeometry args={[0.12, 8, 8]} /><meshStandardMaterial color="#e5e7eb" /></mesh>
                <mesh position={[-0.15, 0.3, 0]} rotation={[0,0,0.2]} castShadow><cylinderGeometry args={[0.03, 0.04, 0.25]} /><meshStandardMaterial color="black" /></mesh>
                 <mesh position={[0.15, 0.3, 0]} rotation={[0,0,-0.2]} castShadow><cylinderGeometry args={[0.03, 0.04, 0.25]} /><meshStandardMaterial color="black" /></mesh>
            </group>
        );
    }
    if (id === 'addams_pugsley') {
        return (
            <group scale={[0.85, 0.8, 0.85]}>
                <mesh position={[0, 0.05, 0]} castShadow><boxGeometry args={[0.3, 0.3, 0.2]} /><meshStandardMaterial color="white" /></mesh>
                 <mesh position={[0, 0.05, 0.11]}><boxGeometry args={[0.28, 0.05, 0.01]} /><meshStandardMaterial color="black" /></mesh>
                 <mesh position={[0, 0.15, 0.11]}><boxGeometry args={[0.28, 0.05, 0.01]} /><meshStandardMaterial color="black" /></mesh>
                <mesh position={[0, 0.35, 0]} castShadow><sphereGeometry args={[0.13, 8, 8]} /><meshStandardMaterial color="#d1d5db" /></mesh>
            </group>
        );
    }
    if (id === 'addams_fester') {
        return (
            <group scale={[1.1, 1, 1.1]}>
                <mesh position={[0, 0.05, 0]} castShadow><cylinderGeometry args={[0.2, 0.25, 0.5, 8]} /><meshStandardMaterial color="#374151" /></mesh>
                 <mesh position={[0, 0.4, 0]} castShadow><sphereGeometry args={[0.15, 12, 12]} /><meshStandardMaterial color="#e5e7eb" /></mesh>
            </group>
        );
    }

    // Rick & Morty
    if (id === 'sanchez_rick') {
        return (
             <group>
                <mesh position={[0, 0.05, 0]} castShadow><boxGeometry args={[0.25, 0.4, 0.15]} /><meshStandardMaterial color="#a5f3fc" /></mesh>
                <mesh position={[0, 0.05, 0]} castShadow><boxGeometry args={[0.3, 0.35, 0.16]} /><meshStandardMaterial color="white" /></mesh>
                <mesh position={[0, 0.4, 0]} castShadow><sphereGeometry args={[0.12, 8, 8]} /><meshStandardMaterial color="#ffedd5" /></mesh>
                 {[0, 45, 90, 135, 180, 225, 270, 315].map((rot, i) => (
                    <mesh key={i} position={[0, 0.45, 0]} rotation={[0, 0, rot * Math.PI/180]}><coneGeometry args={[0.04, 0.2, 4]} /><meshStandardMaterial color="#60a5fa" /></mesh>
                ))}
            </group>
        )
    }
    if (id === 'smith_morty') {
        return (
             <group scale={[0.8, 0.8, 0.8]}>
                <mesh position={[0, 0.05, 0]} castShadow><boxGeometry args={[0.25, 0.3, 0.15]} /><meshStandardMaterial color="#facc15" /></mesh>
                <mesh position={[0, 0.35, 0]} castShadow><sphereGeometry args={[0.12, 8, 8]} /><meshStandardMaterial color="#ffedd5" /></mesh>
            </group>
        )
    }

    // Simpsons
    if (id === 'moe') {
         return (
            <group>
                <mesh position={[0, 0.05, 0]} castShadow><boxGeometry args={[0.3, 0.35, 0.2]} /><meshStandardMaterial color="#1e293b" /></mesh>
                <mesh position={[0, 0.05, 0.11]} castShadow><boxGeometry args={[0.25, 0.3, 0.05]} /><meshStandardMaterial color="#fff" /></mesh>
                <mesh position={[0, 0.35, 0]} castShadow><sphereGeometry args={[0.12, 8, 8]} /><meshStandardMaterial color={SIMPSON_YELLOW} /></mesh>
            </group>
        );
    }
    if (id === 'apu') {
        return (
           <group>
               <mesh position={[0, 0.05, 0]} castShadow><boxGeometry args={[0.3, 0.35, 0.2]} /><meshStandardMaterial color="#16a34a" /></mesh>
               <mesh position={[0, 0.35, 0]} castShadow><sphereGeometry args={[0.12, 8, 8]} /><meshStandardMaterial color="#854d0e" /></mesh>
           </group>
       );
   }
    if (id === 'ned' || id === 'rod' || id === 'todd') {
        const isKid = id !== 'ned';
        const scale = isKid ? 0.7 : 1;
        return (
             <group scale={[scale, scale, scale]}>
                <mesh position={[0, 0.05, 0]} castShadow><boxGeometry args={[0.3, 0.3, 0.2]} /><meshStandardMaterial color="#16a34a" /></mesh>
                <mesh position={[0, 0.22, 0]} castShadow><boxGeometry args={[0.15, 0.05, 0.21]} /><meshStandardMaterial color="#f472b6" /></mesh>
                <mesh position={[0, 0.35, 0]} castShadow><cylinderGeometry args={[0.12, 0.12, 0.3, 8]} /><meshStandardMaterial color={SIMPSON_YELLOW} /></mesh>
                 <mesh position={[0, 0.38, 0]}><boxGeometry args={[0.26, 0.1, 0.2]} /><meshStandardMaterial color="#78350f" /></mesh>
            </group>
        )
    }
    if (id === 'burns') {
        return (
            <group>
                <mesh position={[0, 0.05, 0.05]} rotation={[0.2, 0, 0]} castShadow><boxGeometry args={[0.25, 0.35, 0.15]} /><meshStandardMaterial color="#0d9488" /></mesh>
                <mesh position={[0, 0.4, 0.15]} castShadow><sphereGeometry args={[0.11, 8, 8]} /><meshStandardMaterial color="#fde047" /></mesh>
                 <mesh position={[0, 0.4, 0.25]} rotation={[0.4, 0, 0]}><coneGeometry args={[0.03, 0.1, 4]} /><meshStandardMaterial color="#fde047" /></mesh>
            </group>
        )
    }
    if (id === 'smithers') {
        return (
            <group>
                <mesh position={[0, 0.05, 0]} castShadow><boxGeometry args={[0.3, 0.35, 0.2]} /><meshStandardMaterial color="#166534" /></mesh>
                <mesh position={[0, 0.35, 0]} castShadow><cylinderGeometry args={[0.12, 0.12, 0.3, 8]} /><meshStandardMaterial color={SIMPSON_YELLOW} /></mesh>
                <mesh position={[0, 0.36, 0.12]}><boxGeometry args={[0.14, 0.04, 0.02]} /><meshBasicMaterial color="black" /></mesh>
            </group>
        )
    }
    if (id === 'clancy' || id === 'ralph') {
         const isKid = id === 'ralph';
         return (
             <group scale={isKid ? [0.8,0.8,0.8] : [1.1, 1, 1.1]}>
                <mesh position={[0, 0.05, 0]} castShadow><boxGeometry args={[0.35, 0.3, 0.25]} /><meshStandardMaterial color="#1e3a8a" /></mesh>
                 <mesh position={[0, 0.35, 0]} castShadow><sphereGeometry args={[0.14, 8, 8]} /><meshStandardMaterial color={SIMPSON_YELLOW} /></mesh>
                 <mesh position={[0, 0.5, 0]}><cylinderGeometry args={[0.15, 0.15, 0.05]} /><meshStandardMaterial color="#1e3a8a" /></mesh>
             </group>
         )
    }
    if (id === 'milhouse' || id === 'kirk' || id === 'luann') {
        return (
            <group scale={[0.9, 0.9, 0.9]}>
                 <mesh position={[0, 0.05, 0]} castShadow><boxGeometry args={[0.25, 0.3, 0.2]} /><meshStandardMaterial color={visuals.primaryColor} /></mesh>
                <mesh position={[0, 0.35, 0]} castShadow><cylinderGeometry args={[0.12, 0.12, 0.3, 8]} /><meshStandardMaterial color={SIMPSON_YELLOW} /></mesh>
                <mesh position={[0, 0.38, 0.12]}><boxGeometry args={[0.16, 0.06, 0.02]} /><meshStandardMaterial color="red" /></mesh>
            </group>
        )
    }
    if (id === 'simpson_homer') {
        return (
            <group>
                <mesh position={[0, 0.05, 0]} castShadow><boxGeometry args={[0.35, 0.3, 0.25]} /><meshStandardMaterial color="white" /></mesh>
                <mesh position={[0, -0.15, 0]} castShadow><boxGeometry args={[0.32, 0.2, 0.22]} /><meshStandardMaterial color="#3b82f6" /></mesh>
                <mesh position={[0, 0.35, 0]} castShadow><cylinderGeometry args={[0.12, 0.14, 0.3, 8]} /><meshStandardMaterial color={SIMPSON_YELLOW} /></mesh>
            </group>
        );
    }
    if (id === 'simpson_marge') {
        return (
            <group>
                <mesh position={[0, -0.05, 0]} castShadow><cylinderGeometry args={[0.1, 0.15, 0.4, 8]} /><meshStandardMaterial color="#a3e635" /></mesh>
                <mesh position={[0, 0.25, 0]} castShadow><sphereGeometry args={[0.12, 8, 8]} /><meshStandardMaterial color={SIMPSON_YELLOW} /></mesh>
                <mesh position={[0, 0.6, 0]} castShadow><cylinderGeometry args={[0.14, 0.12, 0.6, 8]} /><meshStandardMaterial color="#2563eb" /></mesh>
            </group>
        );
    }
    if (id === 'simpson_bart' || id === 'simpson_lisa' || id.startsWith('kid_')) {
        const isBart = id === 'simpson_bart';
        return (
            <group scale={[0.8, 0.8, 0.8]}>
                <mesh position={[0, 0.05, 0]} castShadow><boxGeometry args={[0.25, 0.25, 0.15]} /><meshStandardMaterial color={visuals.primaryColor} /></mesh>
                 <mesh position={[0, -0.15, 0]} castShadow><boxGeometry args={[0.25, 0.15, 0.15]} /><meshStandardMaterial color={visuals.secondaryColor} /></mesh>
                <mesh position={[0, 0.3, 0]} castShadow><cylinderGeometry args={[0.12, 0.12, 0.25, 8]} /><meshStandardMaterial color={SIMPSON_YELLOW} /></mesh>
                {isBart ? (
                     <mesh position={[0, 0.45, 0]}><cylinderGeometry args={[0.12, 0.12, 0.1, 8]} /><meshStandardMaterial color={SIMPSON_YELLOW} /></mesh>
                ) : (
                    [0, 45, 90, 135, 180, 225, 270, 315].map((rot, i) => (
                        <mesh key={i} position={[0, 0.32, 0]} rotation={[0, 0, rot * Math.PI/180]}><coneGeometry args={[0.05, 0.15, 4]} /><meshStandardMaterial color={SIMPSON_YELLOW} /></mesh>
                    ))
                )}
            </group>
        );
    }
    if (id === 'bolt') {
        return (
             <group>
                <mesh position={[0, 0.05, 0]} castShadow><boxGeometry args={[0.25, 0.35, 0.15]} /><meshStandardMaterial color="#fbbf24" /></mesh>
                <mesh position={[0, -0.15, 0]} castShadow><boxGeometry args={[0.23, 0.2, 0.13]} /><meshStandardMaterial color="#10b981" /></mesh>
                <mesh position={[0, 0.35, 0]} castShadow><sphereGeometry args={[0.13, 8, 8]} /><meshStandardMaterial color="#3b0764" /></mesh>
            </group>
        )
    }

    // Jordan & Kobe
    if (id === 'jordan' || id === 'kobe') {
        const isKobe = id === 'kobe';
        const skinColor = "#5C4033"; // Dark Brown
        const number = isKobe ? "24" : "23";
        return (
            <group>
                {/* Jersey Body */}
                <mesh position={[0, 0.1, 0]} castShadow>
                    <boxGeometry args={[0.3, 0.4, 0.15]} />
                    <meshStandardMaterial color={visuals.primaryColor} />
                </mesh>
                {/* Shorts */}
                <mesh position={[0, -0.2, 0]} castShadow>
                    <boxGeometry args={[0.28, 0.25, 0.16]} />
                    <meshStandardMaterial color={visuals.primaryColor} />
                </mesh>
                {/* Head */}
                <mesh position={[0, 0.4, 0]} castShadow>
                    <sphereGeometry args={[0.13, 16, 16]} />
                    <meshStandardMaterial color={skinColor} />
                </mesh>
                {/* Armbands / Accessories */}
                <mesh position={[isKobe ? 0.2 : -0.2, 0.15, 0]}>
                    <cylinderGeometry args={[0.04, 0.04, 0.15, 8]} />
                    <meshStandardMaterial color={isKobe ? "yellow" : "black"} />
                </mesh>
                 {/* Legs */}
                 <mesh position={[-0.08, -0.4, 0]}><cylinderGeometry args={[0.05, 0.04, 0.3]} /><meshStandardMaterial color={skinColor} /></mesh>
                 <mesh position={[0.08, -0.4, 0]}><cylinderGeometry args={[0.05, 0.04, 0.3]} /><meshStandardMaterial color={skinColor} /></mesh>
                
                {/* Jersey Number (Approximate with small blocks) */}
                <group position={[0, 0.1, 0.08]}>
                     <mesh position={[0, 0, 0]}><boxGeometry args={[0.15, 0.12, 0.01]} /><meshBasicMaterial color="white" /></mesh>
                </group>
            </group>
        )
    }

    if (id === 'vincent') {
        return (
            <group>
                <mesh position={[0, 0.05, 0]} castShadow><boxGeometry args={[0.25, 0.35, 0.15]} /><meshStandardMaterial color="#1e3a8a" /></mesh>
                <mesh position={[0, 0.35, 0]} castShadow><sphereGeometry args={[0.13, 8, 8]} /><meshStandardMaterial color="#ffedd5" /></mesh>
                <mesh position={[0, 0.32, 0.1]}><boxGeometry args={[0.14, 0.08, 0.05]} /><meshStandardMaterial color="#ea580c" /></mesh>
                <mesh position={[0, 0.45, 0]} rotation={[0,0,0.1]}><cylinderGeometry args={[0.2, 0.2, 0.02, 16]} /><meshStandardMaterial color="#fcd34d" /></mesh>
                 <mesh position={[0, 0.5, 0]} rotation={[0,0,0.1]}><cylinderGeometry args={[0.1, 0.1, 0.1, 16]} /><meshStandardMaterial color="#fcd34d" /></mesh>
            </group>
        )
    }

    return (
        <group>
            <mesh position={[0, 0, 0]} castShadow><boxGeometry args={[0.2, 0.3 * visuals.heightMod, 0.15]} /><meshStandardMaterial color={visuals.primaryColor} /></mesh>
            <mesh position={[0, 0.25 * visuals.heightMod, 0]} castShadow><boxGeometry args={[0.15, 0.15, 0.15]} /><meshStandardMaterial color="#ffccaa" /></mesh>
            <mesh position={[0, -0.05, -0.1]} scale={[0.12, 0.12, 0.05]}><boxGeometry /><meshStandardMaterial color={visuals.secondaryColor} /></mesh>
        </group>
    )
}

const HeroCitizen: React.FC<{ citizen: Citizen, grid: Grid, onHover: (e: any) => void, isNight: boolean, homeCoords?: {x: number, y: number} }> = ({ citizen, grid, onHover, isNight, homeCoords }) => {
    const ref = useRef<THREE.Group>(null);
    const ballRef = useRef<THREE.Mesh>(null);
    
    // Museum offsets to keep exhibits inside during the day
    const MUSEUM_OFFSETS: Record<string, {x: number, y: number}> = {
        'rexy': {x: 3.5, y: 2.5}, // Center
        'roosevelt': {x: 1.5, y: 3.5},
        'dumdum': {x: 5.5, y: 3.5},
        'octavius': {x: 2.5, y: 1.5},
        'jedediah': {x: 4.5, y: 1.5},
        'attila': {x: 3.5, y: 4.0}
    };

    const findSmartTarget = (preferredType?: BuildingType | 'Wander', currentPos?: {x: number, y: number}): {x: number, y: number} => {
        const entranceSpots: {x: number, y: number}[] = [];

        // If Wandering, find a random road tile FAR from current position
        if (preferredType === 'Wander' && currentPos) {
             const candidateSpots: {x: number, y: number}[] = [];
             for(let y=1; y<GRID_SIZE-1; y++) {
                for(let x=1; x<GRID_SIZE-1; x++) {
                    if (grid[y][x].buildingType === BuildingType.Road) {
                         // Check distance
                         const dist = Math.sqrt(Math.pow(x - currentPos.x, 2) + Math.pow(y - currentPos.y, 2));
                         if (dist > 15) { // Must be at least 15 tiles away
                             candidateSpots.push({x, y});
                         }
                    }
                }
             }
             if (candidateSpots.length > 0) {
                 return candidateSpots[Math.floor(Math.random() * candidateSpots.length)];
             }
             // Fallback if no far spots
        }

        // Scan grid for potential spots
        for(let y=1; y<GRID_SIZE-1; y++) {
            for(let x=1; x<GRID_SIZE-1; x++) {
                const tile = grid[y][x];
                
                if (preferredType && preferredType !== 'Wander' && tile.buildingType === preferredType) {
                    const neighbors = [{nx: x+1, ny: y}, {nx: x-1, ny: y}, {nx: x, ny: y+1}, {nx: x, ny: y-1}];
                    neighbors.forEach(({nx, ny}) => {
                        if (nx>=0 && nx<GRID_SIZE && ny>=0 && ny<GRID_SIZE) {
                            const nTile = grid[ny][nx];
                            if (nTile.buildingType === BuildingType.Road) {
                                entranceSpots.push({x: nx, y: ny});
                            }
                        }
                    });
                }
                if ((!preferredType || preferredType === 'Wander') && tile.buildingType === BuildingType.Road) {
                    entranceSpots.push({x: tile.x, y: tile.y});
                }
            }
        }

        if (entranceSpots.length > 0) return entranceSpots[Math.floor(Math.random() * entranceSpots.length)];
        if (preferredType && preferredType !== BuildingType.None && preferredType !== BuildingType.Road && preferredType !== 'Wander' && homeCoords) return homeCoords;
        for(let y=10; y<GRID_SIZE-10; y++) {
            for(let x=10; x<GRID_SIZE-10; x+=2) { // Step 2 optimization
                if(grid[y][x].buildingType === BuildingType.Road) return {x, y};
            }
        }
        return { x: GRID_SIZE / 2, y: GRID_SIZE / 2 };
    };

    const findHome = (): {x: number, y: number} => {
         if (homeCoords) {
             const neighbors = [{x: homeCoords.x+1, y: homeCoords.y}, {x: homeCoords.x-1, y: homeCoords.y}, {x: homeCoords.x, y: homeCoords.y+1}, {x: homeCoords.x, y: homeCoords.y-1}];
             const valid = neighbors.filter(n => n.x >= 0 && n.x < GRID_SIZE && n.y >= 0 && n.y < GRID_SIZE && (grid[n.y][n.x].buildingType === BuildingType.Road || grid[n.y][n.x].buildingType === BuildingType.None));
             if (valid.length > 0) return valid[0];
             return homeCoords;
         }
         return findSmartTarget(BuildingType.Residential);
    }

    const startPos = useMemo(() => findHome(), []);
    const pos = useRef({ x: startPos.x, y: startPos.y });
    const target = useRef({ x: startPos.x, y: startPos.y });
    
    // Activity specific centers
    const trackCenter = useRef({ x: GRID_SIZE / 2 - 8, y: GRID_SIZE / 2 + 14 }); 
    const bballCenter = useRef<{x: number, y: number} | null>(null);

    // Update Target
    useEffect(() => {
        let typePreference: BuildingType | 'Wander' | undefined;
        let newTarget = { x: GRID_SIZE / 2, y: GRID_SIZE / 2 };
        const activity = citizen.currentActivity;

        if (activity === 'Museum' && citizen.familyId === 'museum' && homeCoords) {
             // Museum Exhibits Stay Inside Logic
             const offset = MUSEUM_OFFSETS[citizen.id] || {x: 3.5, y: 2.5};
             newTarget = { x: homeCoords.x + offset.x, y: homeCoords.y + offset.y };
        }
        else if (activity === 'TrackField') {
            const candidates: {x: number, y: number}[] = [];
            grid.forEach(row => row.forEach(tile => { if (tile.buildingType === BuildingType.TrackField && tile.isAnchor) candidates.push({x: tile.x, y: tile.y}); }));
            if (candidates.length > 0) {
                const anchor = candidates[0];
                const isRunner = (citizen.id === 'bolt' && citizen.lastActionDesc !== '原地休息') || citizen.lastActionDesc === '全镇马拉松';
                if (isRunner) {
                     trackCenter.current = { x: anchor.x + 2, y: anchor.y + 3.5 };
                     newTarget = { x: anchor.x, y: anchor.y + 3 }; 
                } else {
                     newTarget = { x: anchor.x, y: anchor.y }; // Spectator placeholder
                }
            }
        } 
        else if (activity === BuildingType.BasketballCourt) {
            const candidates: {x: number, y: number}[] = [];
            grid.forEach(row => row.forEach(tile => { if (tile.buildingType === BuildingType.BasketballCourt && tile.isAnchor) candidates.push({x: tile.x, y: tile.y}); }));
            if (candidates.length > 0) {
                const anchor = candidates[0];
                bballCenter.current = { x: anchor.x + 1.5, y: anchor.y + 2 };
                newTarget = { x: anchor.x + 1, y: anchor.y + 1 };
            } else {
                newTarget = findSmartTarget(BuildingType.BasketballCourt);
            }
        }
        else if (activity === 'Home') newTarget = findHome();
        else {
            if (activity === 'Idle') typePreference = undefined; 
            else if (activity === 'Wander') typePreference = 'Wander';
            else if (activity === 'Work' && citizen.job) typePreference = citizen.job;
            else if (Object.values(BuildingType).includes(activity as BuildingType)) typePreference = activity as BuildingType;
            if (citizen.id === 'moe' && activity === 'Work') typePreference = BuildingType.Bar;
            if (citizen.id === 'apu' && activity === 'Work') typePreference = BuildingType.Supermarket;
            newTarget = findSmartTarget(typePreference, pos.current);
        }

        // Clamp Target to Grid Size to prevent NaN/Infinity targets
        newTarget.x = Math.max(1, Math.min(GRID_SIZE - 2, newTarget.x));
        newTarget.y = Math.max(1, Math.min(GRID_SIZE - 2, newTarget.y));
        target.current = newTarget;

    }, [grid, citizen.currentActivity, citizen.id, citizen.lastActionDesc]);

    useFrame((state, delta) => {
        if (!ref.current) return;
        
        // 1. Cap delta to prevent massive jumps on lag spikes
        const safeDelta = Math.min(delta, 0.1);

        // 2. NaN Check
        if (isNaN(pos.current.x) || isNaN(pos.current.y)) {
            pos.current.x = target.current.x;
            pos.current.y = target.current.y;
        }

        const time = state.clock.elapsedTime;
        
        // --- Basketball Logic ---
        if (citizen.currentActivity === BuildingType.BasketballCourt && bballCenter.current) {
             const distToCourt = Math.sqrt(Math.pow(pos.current.x - bballCenter.current.x, 2) + Math.pow(pos.current.y - bballCenter.current.y, 2));
             if (distToCourt > 4) {
                 // Walk to court...
             } else {
                 const isPlayer = citizen.id === 'jordan' || citizen.id === 'kobe';
                 const cx = bballCenter.current.x;
                 const cy = bballCenter.current.y;
                 
                 if (isPlayer && ballRef.current) {
                    if (citizen.lastActionDesc?.includes('战术')) {
                        // Resting
                        pos.current.x = cx + (citizen.id === 'jordan' ? 0.5 : -0.5);
                        pos.current.y = cy - 1.5;
                        const [wx, _, wz] = gridToWorld(pos.current.x, pos.current.y);
                        ref.current.position.set(wx, 0, wz);
                        ref.current.rotation.y = 0;
                        ballRef.current.visible = true;
                        ballRef.current.position.set(0.3, 0.2, 0); // Ball next to player
                    } 
                    else if (citizen.lastActionDesc?.includes('教学')) {
                        // Teaching
                         pos.current.x = cx + (citizen.id === 'jordan' ? 0.5 : -0.5);
                         pos.current.y = cy;
                         const [wx, _, wz] = gridToWorld(pos.current.x, pos.current.y);
                         ref.current.position.set(wx, 0.15, wz);
                         ballRef.current.visible = true;
                         ballRef.current.position.set(0.3, 0.5, 0); // Holding ball
                    }
                    else {
                        // 1v1 Playing & Shooting
                        const animCycle = time % 4; // 4s Loop
                        const t = time * 3;
                        const offsetX = Math.sin(t + (citizen.id === 'jordan' ? 0 : Math.PI)) * 0.8;
                        const offsetY = Math.cos(t * 0.7) * 1.5;

                        if (animCycle < 2) {
                             // Dribble Phase
                             pos.current.x = cx + offsetX;
                             pos.current.y = cy + offsetY;
                             const [wx, _, wz] = gridToWorld(pos.current.x, pos.current.y);
                             ref.current.position.set(wx, 0.15, wz);
                             ref.current.rotation.y = Math.atan2(-offsetY, offsetX) + Math.PI/2; 
                             
                             ballRef.current.visible = true;
                             // Dribble up/down
                             ballRef.current.position.set(0.3, 0.2 + Math.abs(Math.sin(time * 15))*0.4, 0.2); 
                        } else if (animCycle < 3) {
                             // Shoot Phase (Jump)
                             const [wx, _, wz] = gridToWorld(pos.current.x, pos.current.y);
                             ref.current.position.set(wx, 0.6, wz); // Jump High
                             
                             // Aim at Hoop (Hoop 1: z -1.8 local -> North)
                             const hoopZ = offsetY > 0 ? -1.8 : 1.8;
                             const shotProgress = (animCycle - 2); // 0 to 1
                             ballRef.current.visible = true;
                             // Parabola
                             const by = 0.8 + Math.sin(shotProgress * Math.PI) * 2.0; 
                             const bz = 0.5 - (shotProgress * 3.0); 
                             ballRef.current.position.set(0, by, bz);
                        } else {
                             // Reset / Land
                             const [wx, _, wz] = gridToWorld(pos.current.x, pos.current.y);
                             ref.current.position.set(wx, 0.15, wz);
                             ballRef.current.visible = false; 
                        }
                        return;
                    }
                 }
             }
        }

        // --- Track Logic ---
        const isRunningActivity = citizen.currentActivity === 'TrackField';
        const isRunner = (citizen.id === 'bolt' && citizen.lastActionDesc !== '原地休息') || citizen.lastActionDesc === '全镇马拉松';
        if (isRunningActivity && isRunner && citizen.id !== 'simpson_homer') {
             const cx = trackCenter.current.x; 
             const cy = trackCenter.current.y;
             const rx = 2.0; 
             const ry = 3.0; 
             const distToCenter = Math.sqrt(Math.pow(pos.current.x - cx, 2) + Math.pow(pos.current.y - cy, 2));
             if (distToCenter > 5) {
                 const dx = target.current.x - pos.current.x;
                 const dy = target.current.y - pos.current.y;
                 const dist = Math.sqrt(dx*dx + dy*dy);
                 if (dist > 0.1) {
                     const speed = 3.0 * safeDelta; 
                     pos.current.x += (dx/dist) * speed;
                     pos.current.y += (dy/dist) * speed;
                     ref.current.rotation.y = Math.atan2(-dy, dx);
                 }
                 const [wx, _, wz] = gridToWorld(pos.current.x, pos.current.y);
                 ref.current.position.set(wx, 0.15, wz);
             } else {
                 const offset = citizen.id.charCodeAt(0); 
                 const speed = citizen.id === 'bolt' ? 3.5 : 2.0;
                 const angle = (time * speed * 0.5 + offset) % (Math.PI * 2);
                 pos.current.x = cx + Math.cos(angle) * rx;
                 pos.current.y = cy + Math.sin(angle) * ry;
                 ref.current.rotation.y = -angle; 
                 const bounceY = Math.abs(Math.sin(time * 12)) * 0.15;
                 const [wx, _, wz] = gridToWorld(pos.current.x, pos.current.y);
                 ref.current.position.set(wx, 0.25 + bounceY, wz);
             }
             return;
        }

        // --- Standard Movement ---
        const currentX = pos.current.x;
        const currentY = pos.current.y;
        const targetX = target.current.x;
        const targetY = target.current.y;

        const dx = targetX - currentX;
        const dy = targetY - currentY;
        const dist = Math.sqrt(dx*dx + dy*dy);

        if (dist > 0.2) {
            const speed = 2.5 * safeDelta; 
            pos.current.x += (dx/dist) * speed;
            pos.current.y += (dy/dist) * speed;
            ref.current.rotation.y = Math.atan2(-dy, dx);
            const bounceY = Math.abs(Math.sin(time * 10)) * 0.05;
            const [wx, _, wz] = gridToWorld(pos.current.x, pos.current.y);
            ref.current.position.set(wx, 0.15 + bounceY, wz);
        } else {
            pos.current.x = targetX;
            pos.current.y = targetY;
            
            // Random Idle Rotation if Wandering and stopped
            if (citizen.currentActivity === 'Wander') {
                 ref.current.rotation.y += Math.sin(time) * 0.01;
            }

            const bounceY = Math.abs(Math.sin(time * 2)) * 0.02;
            const [wx, _, wz] = gridToWorld(pos.current.x, pos.current.y);
            ref.current.position.set(wx, 0.15 + bounceY, wz);
        }

        // 3. FINAL SAFETY CLAMP
        pos.current.x = Math.max(0, Math.min(GRID_SIZE, pos.current.x));
        pos.current.y = Math.max(0, Math.min(GRID_SIZE, pos.current.y));
        
    });

    const isMuseumExhibit = citizen.familyId === 'museum';
    const isActiveExhibit = isMuseumExhibit && citizen.currentActivity !== 'Museum' && isNight;

    return (
        <group 
            ref={ref} 
            onPointerEnter={(e) => { e.stopPropagation(); onHover(true); }}
            onPointerLeave={(e) => { e.stopPropagation(); onHover(false); }}
        >
            <CharacterModel citizen={citizen} />
            
            {(citizen.id === 'jordan' || citizen.id === 'kobe') && (
                <mesh ref={ballRef} visible={false}>
                    <sphereGeometry args={[0.15, 12, 12]} />
                    <meshStandardMaterial color="#ea580c" />
                    <mesh rotation={[0,0,0]}><torusGeometry args={[0.15, 0.01, 8, 16]} /><meshBasicMaterial color="black" /></mesh>
                </mesh>
            )}

            {isActiveExhibit && (
                <group>
                    <pointLight position={[0, 0.5, 0]} distance={3} intensity={2} color="#fcd34d" />
                    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.1, 0]}>
                         <ringGeometry args={[0.3, 0.4, 32]} />
                         <meshBasicMaterial color="#fcd34d" transparent opacity={0.6} />
                    </mesh>
                </group>
            )}
            {citizen.id === 'vincent' && (citizen.currentActivity === 'Farm' || citizen.currentActivity === 'Park' || citizen.currentActivity === 'Church' || citizen.currentActivity === 'Plaza') && (
                 <group position={[0.4, 0.2, 0.2]} rotation={[0, -Math.PI/4, 0]}>
                     <mesh position={[0, 0.3, 0]} rotation={[0.2, 0, 0]} material={SHARED_MATERIALS.white} geometry={GEOMETRIES.box} scale={[0.3, 0.4, 0.02]} />
                     <mesh position={[0, 0.1, 0.1]} rotation={[-0.2, 0, 0]} material={SHARED_MATERIALS.wood} geometry={GEOMETRIES.cylinder} scale={[0.02, 0.4, 0.02]} />
                 </group>
            )}
            {citizen.id === 'simpson_bart' && (
                 <mesh position={[0, -0.25, 0]} scale={[0.4, 0.05, 0.8]} material={SHARED_MATERIALS.bambooGreen} geometry={GEOMETRIES.box} />
            )}
            {(citizen.id === 'simpson_homer' || citizen.id === 'clancy') && (citizen.currentActivity === 'TrackField' || citizen.currentActivity === 'Idle' || citizen.currentActivity === 'Factory' || citizen.currentActivity === BuildingType.BasketballCourt) && (
                <mesh position={[0.3, 0.5, 0.2]} rotation={[Math.PI/2, 0, 0]} material={getMaterial('#f472b6')}><torusGeometry args={[0.08, 0.03, 8, 16]} /></mesh>
            )}
        </group>
    );
};

// --- NEW LAYERS FOR STEP 2 ---

const EnvironmentLayer = React.memo(({ timeOfDay, weather }: { timeOfDay: number, weather: WeatherType }) => {
    return (
        <group>
            <ambientLight intensity={timeOfDay > 0.2 && timeOfDay < 0.8 ? 0.6 : 0.2} color={weather === 'Rainy' ? '#94a3b8' : '#e0f2fe'} />
            <Sun timeOfDay={timeOfDay} weather={weather} />
            {timeOfDay < 0.2 || timeOfDay > 0.8 ? <Stars radius={80} depth={50} count={2000} factor={4} saturation={0} fade speed={1} /> : null}
            {(weather === 'Cloudy' || weather === 'Rainy' || weather === 'Snowy') && <DriftingClouds />}
            <WeatherEffects weather={weather} />
        </group>
    )
});

// Helper component for rendering a batch of instances
// STEP 4: Explicitly use receiveShadow only, disable castShadow
const GroundInstance = React.memo(({ data, color, onTileClick, onHover, name }: { data: {x:number, y:number, type: BuildingType}[], color: string, onTileClick: (x:number, y:number)=>void, onHover: (info: any)=>void, name: string }) => {
    const meshRef = useRef<THREE.InstancedMesh>(null);
    const mat = getMaterial(color);

    useLayoutEffect(() => {
        if (!meshRef.current) return;
        const tempObject = new THREE.Object3D();
        data.forEach((d, i) => {
            const [wx, _, wz] = gridToWorld(d.x, d.y);
            tempObject.position.set(wx, -0.25, wz);
            tempObject.scale.set(1.02, 0.5, 1.02);
            tempObject.updateMatrix();
            meshRef.current!.setMatrixAt(i, tempObject.matrix);
        });
        meshRef.current.instanceMatrix.needsUpdate = true;
    }, [data,mat]);

    return (
        <instancedMesh
            ref={meshRef}
            args={[GEOMETRIES.box, mat, data.length]}
            material={mat} // Explicitly set material prop
            receiveShadow // Optimization: Ground receives shadows but does not cast them
            // castShadow is explicitly removed
            frustumCulled={false}
            onClick={(e) => {
                e.stopPropagation();
                const instanceId = e.instanceId;
                if (instanceId !== undefined && data[instanceId]) {
                    const {x, y} = data[instanceId];
                    onTileClick(x, y);
                }
            }}
            onPointerMove={(e) => {
                e.stopPropagation();
                const instanceId = e.instanceId;
                if (instanceId !== undefined && data[instanceId]) {
                    const {x, y, type} = data[instanceId];
                    onHover({ type: 'building', x, y, data: BUILDINGS[type] });
                }
            }}
            onPointerLeave={(e) => {
                e.stopPropagation();
                onHover(null);
            }}
        />
    )
});

const GroundLayer = React.memo(({ grid, season, onTileClick, onHover }: { grid: Grid, season: SeasonType, onTileClick: (x: number, y: number) => void, onHover: (info: any) => void }) => {
    
    // 1. Group tiles by type/appearance to minimize draw calls
    const buckets = useMemo(() => {
        const temp = {
            grass: [] as {x:number, y:number, type: BuildingType}[],
            road: [] as {x:number, y:number, type: BuildingType}[],
            farm: [] as {x:number, y:number, type: BuildingType}[],
            mountain: [] as {x:number, y:number, type: BuildingType}[],
            museum: [] as {x:number, y:number, type: BuildingType}[],
            foundation: [] as {x:number, y:number, type: BuildingType}[],
        };
        
        grid.forEach((row) => {
            row.forEach((tile) => {
                const t = tile.buildingType;
                const data = { x: tile.x, y: tile.y, type: t };
                
                if (t === BuildingType.None) temp.grass.push(data);
                else if (t === BuildingType.Road) temp.road.push(data);
                else if (t === BuildingType.Farm) temp.farm.push(data);
                else if (t === BuildingType.Mountain || t === BuildingType.HighMountain) temp.mountain.push(data);
                else if (t === BuildingType.Museum) temp.museum.push(data);
                else temp.foundation.push(data); // Default concrete for buildings
            });
        });
        return temp;
    }, [grid]);

    // 2. Dynamic Grass Color
    const grassColor = useMemo(() => {
        if (season === 'Autumn') return '#fcd34d';
        if (season === 'Winter') return '#f3f4f6';
        if (season === 'Summer') return '#4ade80';
        return '#86efac';
    }, [season]);

    return (
        <group>
            {buckets.grass.length > 0 && <GroundInstance key="grass" data={buckets.grass} color={grassColor} onTileClick={onTileClick} onHover={onHover} name="grass" />}
            {buckets.road.length > 0 && <GroundInstance key="road" data={buckets.road} color="#9ca3af" onTileClick={onTileClick} onHover={onHover} name="road" />}
            {buckets.farm.length > 0 && <GroundInstance key="farm" data={buckets.farm} color="#57534e" onTileClick={onTileClick} onHover={onHover} name="farm" />}
            {buckets.mountain.length > 0 && <GroundInstance key="mountain" data={buckets.mountain} color="#334155" onTileClick={onTileClick} onHover={onHover} name="mountain" />}
            {buckets.museum.length > 0 && <GroundInstance key="museum" data={buckets.museum} color="#e5e5e5" onTileClick={onTileClick} onHover={onHover} name="museum" />}
            {buckets.foundation.length > 0 && <GroundInstance key="foundation" data={buckets.foundation} color="#e5e7eb" onTileClick={onTileClick} onHover={onHover} name="foundation" />}
        </group>
    )
});

const BuildingLayer = React.memo(({ grid, season, isNight, gardenData, onHover }: { grid: Grid, season: SeasonType, isNight: boolean, gardenData: Map<string, number>, onHover: (info: any) => void }) => {
    return (
        <group>
            {grid.map((row, y) =>
                row.map((tile, x) => (
                    tile.isAnchor && tile.buildingType !== BuildingType.None && (
                        <group key={`b-${x}-${y}`} position={[gridToWorld(x, y)[0], 0, gridToWorld(x, y)[2]]}>
                             <ProceduralBuilding 
                                type={tile.buildingType} x={x} y={y} variant={tile.variant} 
                                season={season}
                                isNight={isNight}
                                onHover={(isHovering) => onHover(isHovering ? { type: 'building', x, y, data: BUILDINGS[tile.buildingType] } : null)}
                                gardenLevel={tile.buildingType === BuildingType.Residential ? gardenData.get(`${x},${y}`) : undefined}
                                config={BUILDINGS[tile.buildingType]}
                            />
                        </group>
                    )
                ))
            )}
        </group>
    )
});

const CharacterLayer = React.memo(({ citizens, grid, isNight, families, onHover }: { citizens: Citizen[], grid: Grid, isNight: boolean, families: Record<string, FamilyData>, onHover: (info: any) => void }) => {
    return (
        <group>
          {citizens.map(c => {
             const fam = families[c.familyId];
             const homeCoords = (fam && fam.homeX !== undefined) ? {x: fam.homeX, y: fam.homeY} : undefined;
             return (
                <HeroCitizen 
                    key={c.id} citizen={c} grid={grid} 
                    isNight={isNight}
                    homeCoords={homeCoords}
                    onHover={(isHovering) => onHover(isHovering ? { type: 'citizen', data: c } : null)}
                />
            )
          })}
        </group>
    )
});


const IsoMap: React.FC<{ 
    grid: Grid; 
    onTileClick: any; 
    citizens: Citizen[]; 
    timeOfDay: number;
    onHover: (info: HoverInfo | null) => void;
    gardenData: Map<string, number>;
    season: SeasonType;
    weather: WeatherType;
    families: Record<string, FamilyData>;
}> = ({ grid, onTileClick, citizens, timeOfDay, onHover, gardenData, season, weather, families }) => {
  
  const bgColor = useMemo(() => {
      if (timeOfDay > 0.2 && timeOfDay < 0.8) {
          if (weather === 'Rainy') return '#93c5fd';
          if (weather === 'Cloudy') return '#cbd5e1';
          return '#7dd3fc';
      } 
      if (timeOfDay > 0.15 && timeOfDay <= 0.2) return '#fdba74';
      if (timeOfDay >= 0.8 && timeOfDay < 0.85) return '#f472b6';
      return '#0f172a';
  }, [timeOfDay, weather]);

  const isNight = timeOfDay < 0.2 || timeOfDay > 0.8;

  return (
    <div className="absolute inset-0 touch-none transition-colors duration-1000" style={{ backgroundColor: bgColor }}> 
      <Canvas 
        shadows 
        dpr={[1, 1.5]} // STEP 4: Cap DPR at 1.5
        gl={{ antialias: true, powerPreference: "high-performance" }}
        camera={{ near: 1, far: 500 }}
      >
        <OrthographicCamera makeDefault zoom={20} position={[50, 50, 50]} near={-100} far={200} />
        <MapControls enableRotate={true} enableZoom={true} maxPolarAngle={Math.PI / 2.2} target={[0,-0.5,0]} />
        
        <EnvironmentLayer timeOfDay={timeOfDay} weather={weather} />
        
        <GroundLayer grid={grid} season={season} onTileClick={onTileClick} onHover={onHover} />
        
        <BuildingLayer grid={grid} season={season} isNight={isNight} gardenData={gardenData} onHover={onHover} />
        
        <CharacterLayer citizens={citizens} grid={grid} isNight={isNight} families={families} onHover={onHover} />

        {/* STEP 4: Optimized SoftShadows */}
        <SoftShadows size={12} samples={5} />
      </Canvas>
    </div>
  );
};

export default IsoMap;