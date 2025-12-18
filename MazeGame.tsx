
import React, { useState, useEffect, useCallback, useRef } from 'react';
import { TileType, Position, Character, CharacterClass } from '../types';
import { generateMaze } from '../services/mazeGenerator';
import Tile from './Tile';
import { TILE_SIZE } from '../constants';

interface MazeGameProps {
  character: Character;
  onWin: (time: number) => void;
  onLose: () => void;
}

const MazeGame: React.FC<MazeGameProps> = ({ character, onWin, onLose }) => {
  const [level, setLevel] = useState(1);
  const [grid, setGrid] = useState<TileType[][]>([]);
  const [playerPos, setPlayerPos] = useState<Position>({ x: 1, y: 1 });
  const [keys, setKeys] = useState(0);
  const [timeLeft, setTimeLeft] = useState(60);
  const [isPaused, setIsPaused] = useState(false);
  const [revealedTiles, setRevealedTiles] = useState<Set<string>>(new Set());
  const [abilityCharges, setAbilityCharges] = useState(character.id === CharacterClass.GHOST ? 1 : 3);
  const [abilityActive, setAbilityActive] = useState(false);

  const mazeContainerRef = useRef<HTMLDivElement>(null);

  const initLevel = useCallback((lvl: number) => {
    const size = 13 + Math.floor(lvl / 5) * 2;
    const { grid: newGrid, startPos } = generateMaze(size, size);
    setGrid(newGrid);
    setPlayerPos(startPos);
    setKeys(0);
    setTimeLeft(Math.max(30, 80 - lvl * 2));
    setRevealedTiles(new Set());
    setAbilityActive(false);
    setAbilityCharges(character.id === CharacterClass.GHOST ? 1 : 3);
  }, [character.id]);

  useEffect(() => {
    initLevel(level);
  }, [level, initLevel]);

  useEffect(() => {
    if (grid.length === 0) return;
    const visibilityRadius = character.id === CharacterClass.EXPLORER ? 4 : 2;
    setRevealedTiles(prev => {
      const newRevealed = new Set(prev);
      for (let dy = -visibilityRadius; dy <= visibilityRadius; dy++) {
        for (let dx = -visibilityRadius; dx <= visibilityRadius; dx++) {
          const nx = playerPos.x + dx;
          const ny = playerPos.y + dy;
          if (ny >= 0 && ny < grid.length && nx >= 0 && nx < grid[0].length) {
            newRevealed.add(`${nx},${ny}`);
          }
        }
      }
      return newRevealed;
    });
  }, [playerPos, grid, character.id]);

  useEffect(() => {
    if (isPaused || grid.length === 0) return;
    const timer = setInterval(() => {
      setTimeLeft(prev => {
        if (prev <= 1) {
          clearInterval(timer);
          onLose();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [isPaused, grid.length, onLose]);

  const movePlayer = useCallback((dx: number, dy: number) => {
    if (grid.length === 0) return;

    const nx = playerPos.x + dx;
    const ny = playerPos.y + dy;

    if (ny < 0 || ny >= grid.length || nx < 0 || nx >= grid[0].length) return;

    const targetTile = grid[ny][nx];

    if (targetTile === TileType.WALL) {
      if (abilityActive && character.id === CharacterClass.GHOST) {
        setAbilityActive(false);
        setAbilityCharges(c => c - 1);
      } else {
        return;
      }
    }

    let nextGrid = grid.map(row => [...row]);
    
    if (targetTile === TileType.KEY) {
      setKeys(k => k + 1);
      nextGrid[ny][nx] = TileType.PATH;
    } else if (targetTile === TileType.EXIT) {
      onWin(timeLeft);
      return;
    } else if (targetTile === TileType.TRAP) {
      if (character.id !== CharacterClass.MECHANIC) {
        setTimeLeft(t => Math.max(0, t - 10));
      }
      nextGrid[ny][nx] = TileType.PATH;
    }

    if (grid[playerPos.y][playerPos.x] === TileType.CRUMBLING) {
      nextGrid[playerPos.y][playerPos.x] = TileType.WALL;
    }

    setGrid(nextGrid);
    setPlayerPos({ x: nx, y: ny });
  }, [grid, playerPos, abilityActive, character.id, onWin, timeLeft]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (isPaused) return;
      switch (e.key) {
        case 'ArrowUp': case 'w': e.preventDefault(); movePlayer(0, -1); break;
        case 'ArrowDown': case 's': e.preventDefault(); movePlayer(0, 1); break;
        case 'ArrowLeft': case 'a': e.preventDefault(); movePlayer(-1, 0); break;
        case 'ArrowRight': case 'd': e.preventDefault(); movePlayer(1, 0); break;
        case ' ':
          e.preventDefault();
          if (abilityCharges > 0 && !abilityActive) {
            if (character.id === CharacterClass.TIME_WEAVER) {
              setIsPaused(true);
              setAbilityCharges(c => c - 1);
              setTimeout(() => setIsPaused(false), 5000);
            } else if (character.id === CharacterClass.GHOST) {
              setAbilityActive(true);
            }
          }
          break;
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [movePlayer, isPaused, abilityCharges, abilityActive, character.id]);

  if (grid.length === 0) return <div className="text-white font-orbitron">INITIALIZING MAZE...</div>;

  const mazeWidth = grid[0].length * TILE_SIZE;
  const mazeHeight = grid.length * TILE_SIZE;
  const scale = Math.min(1, (window.innerWidth * 0.9) / mazeWidth, (window.innerHeight * 0.6) / mazeHeight);

  return (
    <div className="relative flex flex-col items-center justify-center w-full h-full overflow-hidden bg-zinc-950 p-4">
      <div className="absolute top-0 left-0 w-full p-4 md:p-8 flex justify-between items-start z-20 pointer-events-none">
        <div className="flex flex-col gap-1">
          <div className="text-zinc-500 font-orbitron text-[10px] tracking-widest uppercase">Layer</div>
          <div className="text-xl md:text-3xl font-orbitron font-bold text-white">L-{level.toString().padStart(2, '0')}</div>
        </div>
        
        <div className="bg-zinc-900/90 border border-zinc-800 px-4 py-2 md:px-8 md:py-3 rounded-xl backdrop-blur-md flex items-center gap-4 md:gap-8 shadow-2xl">
          <div className="flex flex-col items-center">
            <span className="text-[10px] text-zinc-500 font-bold uppercase">Time</span>
            <span className={`font-orbitron text-xl md:text-2xl ${timeLeft < 10 ? 'text-red-500 animate-pulse' : 'text-emerald-400'}`}>
              {timeLeft}s
            </span>
          </div>
          <div className="w-px h-8 bg-zinc-800" />
          <div className="flex flex-col items-center">
            <span className="text-[10px] text-zinc-500 font-bold uppercase">Keys</span>
            <span className="font-orbitron text-xl md:text-2xl text-yellow-400">{keys}</span>
          </div>
        </div>

        <div className="flex flex-col items-end gap-1">
          <div className="text-zinc-500 font-orbitron text-[10px] tracking-widest uppercase">Operator</div>
          <div className="text-sm md:text-lg font-orbitron font-bold text-blue-400 flex items-center gap-2">
            {character.icon} {character.name.split(' ')[0]}
          </div>
        </div>
      </div>

      <div 
        ref={mazeContainerRef}
        className="relative shadow-[0_0_50px_rgba(0,0,0,1)] border-4 border-zinc-900 overflow-hidden bg-black transition-transform duration-500"
        style={{
          width: mazeWidth,
          height: mazeHeight,
          transform: `scale(${scale})`,
        }}
      >
        <div className="flex flex-col">
          {grid.map((row, y) => (
            <div key={y} className="flex">
              {row.map((cell, x) => (
                <Tile 
                  key={`${x}-${y}`} 
                  type={cell} 
                  isRevealed={revealedTiles.has(`${x},${y}`)}
                  isFoggy={true}
                />
              ))}
            </div>
          ))}
        </div>

        <div 
          className={`absolute transition-all duration-150 ease-out z-10 flex items-center justify-center
            ${abilityActive ? 'opacity-50 scale-110' : ''}`}
          style={{
            width: TILE_SIZE,
            height: TILE_SIZE,
            left: playerPos.x * TILE_SIZE,
            top: playerPos.y * TILE_SIZE,
          }}
        >
          <div className="w-8 h-8 bg-blue-500 rounded-lg shadow-[0_0_20px_rgba(59,130,246,0.8)] flex items-center justify-center relative border border-blue-300">
            <div className="absolute inset-0 bg-blue-400 opacity-20 animate-ping rounded-lg"></div>
            <span className="text-lg relative z-10">{character.icon}</span>
          </div>
        </div>
      </div>

      <div className="absolute bottom-6 w-full px-6 flex justify-between items-end z-20 pointer-events-none">
        <div className="flex flex-col gap-3 pointer-events-auto">
          <div className="text-zinc-500 text-[10px] font-bold uppercase tracking-widest">Active Skill</div>
          <button 
            onClick={() => {
               if (abilityCharges > 0 && !abilityActive) {
                if (character.id === CharacterClass.TIME_WEAVER) {
                  setIsPaused(true);
                  setAbilityCharges(c => c - 1);
                  setTimeout(() => setIsPaused(false), 5000);
                } else if (character.id === CharacterClass.GHOST) {
                  setAbilityActive(true);
                }
              }
            }}
            disabled={abilityCharges <= 0 || abilityActive}
            className={`w-16 h-16 md:w-20 md:h-20 rounded-2xl border-2 flex flex-col items-center justify-center transition-all shadow-xl
              ${abilityCharges > 0 && !abilityActive
                ? 'bg-blue-600/20 border-blue-500 text-white hover:bg-blue-600/40 hover:scale-105 active:scale-95' 
                : 'bg-zinc-900/50 border-zinc-800 text-zinc-700'}`}
          >
            <span className="text-2xl">{character.icon}</span>
            <span className="text-[8px] mt-1 font-bold">{character.abilityName}</span>
          </button>
          <div className="flex gap-1.5 justify-center">
            {Array.from({ length: character.id === CharacterClass.GHOST ? 1 : 3 }).map((_, i) => (
              <div key={i} className={`w-2.5 h-1 rounded-full transition-colors ${i < abilityCharges ? 'bg-blue-400 shadow-[0_0_5px_rgba(96,165,250,0.8)]' : 'bg-zinc-800'}`} />
            ))}
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2 pointer-events-auto md:hidden">
          <div />
          <button onClick={() => movePlayer(0, -1)} className="w-12 h-12 bg-zinc-800/80 rounded-xl flex items-center justify-center text-xl">↑</button>
          <div />
          <button onClick={() => movePlayer(-1, 0)} className="w-12 h-12 bg-zinc-800/80 rounded-xl flex items-center justify-center text-xl">←</button>
          <button onClick={() => movePlayer(0, 1)} className="w-12 h-12 bg-zinc-800/80 rounded-xl flex items-center justify-center text-xl">↓</button>
          <button onClick={() => movePlayer(1, 0)} className="w-12 h-12 bg-zinc-800/80 rounded-xl flex items-center justify-center text-xl">→</button>
        </div>

        <div className="hidden md:block w-64 text-right text-zinc-600 text-[10px] leading-relaxed uppercase tracking-widest font-bold">
          [W,A,S,D] Move Subject<br/>
          [SPACE] Trigger Protocol<br/>
          [ESC] Terminate Session
        </div>
      </div>
      
      {isPaused && character.id === CharacterClass.TIME_WEAVER && (
        <div className="absolute inset-0 bg-blue-500/10 pointer-events-none z-30 flex items-center justify-center">
          <div className="text-3xl md:text-5xl font-orbitron text-blue-400 font-bold tracking-widest animate-pulse drop-shadow-lg uppercase">
            Time Stalled
          </div>
        </div>
      )}
    </div>
  );
};

export default MazeGame;
