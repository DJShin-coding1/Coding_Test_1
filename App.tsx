
import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Difficulty, GameState, Card } from './types';
import { ENGINEERING_TOPICS, DIFFICULTY_CONFIG } from './constants';
import MemoryCard from './components/MemoryCard';
import { StartOverlay, GameOverOverlay } from './components/GameOverlay';

const App: React.FC = () => {
  const [gameState, setGameState] = useState<GameState>({
    cards: [],
    flippedCards: [],
    moves: 0,
    matches: 0,
    isGameOver: false,
    difficulty: Difficulty.EASY,
    secondsElapsed: 0
  });

  const [isGameStarted, setIsGameStarted] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  /**
   * 모든 게임 상태를 초기화하고 메인 메뉴(시작 화면)로 돌아갑니다.
   */
  const resetToMenu = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    
    setGameState({
      cards: [],
      flippedCards: [],
      moves: 0,
      matches: 0,
      isGameOver: false,
      difficulty: Difficulty.EASY,
      secondsElapsed: 0
    });
    
    setIsProcessing(false);
    setIsGameStarted(false);
  }, []);

  /**
   * 작동 가능한 이미지를 찾아서 리턴합니다.
   */
  const fetchWorkingAssets = async (requiredPairs: number) => {
    const shuffledPool = [...ENGINEERING_TOPICS].sort(() => Math.random() - 0.5);
    const workingAssets: typeof ENGINEERING_TOPICS = [];

    for (const topic of shuffledPool) {
      if (workingAssets.length >= requiredPairs) break;

      const isWorking = await new Promise<boolean>((resolve) => {
        const img = new Image();
        img.src = topic.img;
        img.onload = () => resolve(true);
        img.onerror = () => {
          console.warn(`Asset failed validation: ${topic.id} - ${topic.label}`);
          resolve(false);
        };
        setTimeout(() => resolve(false), 5000);
      });

      if (isWorking) {
        workingAssets.push(topic);
      }
    }

    return workingAssets;
  };

  // 게임 시작 초기화
  const initGame = useCallback(async (difficulty: Difficulty) => {
    setIsLoading(true);
    const config = DIFFICULTY_CONFIG[difficulty];
    
    const finalTopics = await fetchWorkingAssets(config.pairs);
    
    if (finalTopics.length < config.pairs) {
      alert("시스템 오류: 이미지 버퍼를 충분히 확보하지 못했습니다. 네트워크 연결을 확인해주세요.");
      setIsLoading(false);
      return;
    }

    const gameCards: Card[] = [];
    finalTopics.forEach((topic, index) => {
      const cardBase = {
        id: topic.id,
        type: topic.label,
        imageUrl: topic.img,
        isFlipped: false,
        isMatched: false
      };
      gameCards.push(
        { ...cardBase, uniqueId: index * 2 },
        { ...cardBase, uniqueId: index * 2 + 1 }
      );
    });

    const shuffledCards = gameCards.sort(() => Math.random() - 0.5);

    setGameState({
      cards: shuffledCards,
      flippedCards: [],
      moves: 0,
      matches: 0,
      isGameOver: false,
      difficulty: difficulty,
      secondsElapsed: 0
    });

    setIsLoading(false);
    setIsGameStarted(true);
    
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = setInterval(() => {
      setGameState(prev => ({ ...prev, secondsElapsed: prev.secondsElapsed + 1 }));
    }, 1000);
  }, []);

  const handleCardClick = (clickedCard: Card) => {
    if (isProcessing) return;

    setGameState(prev => {
      if (prev.flippedCards.length >= 2) return prev;
      if (prev.flippedCards.some(c => c.uniqueId === clickedCard.uniqueId)) return prev;
      
      const newCards = prev.cards.map(card => 
        card.uniqueId === clickedCard.uniqueId ? { ...card, isFlipped: true } : card
      );
      
      return {
        ...prev,
        cards: newCards,
        flippedCards: [...prev.flippedCards, clickedCard]
      };
    });
  };

  useEffect(() => {
    if (gameState.flippedCards.length === 2) {
      setIsProcessing(true);
      const [card1, card2] = gameState.flippedCards;

      setTimeout(() => {
        if (card1.id === card2.id) {
          const newMatches = gameState.matches + 1;
          const isFinished = newMatches === DIFFICULTY_CONFIG[gameState.difficulty].pairs;
          
          if (isFinished && timerRef.current) {
            clearInterval(timerRef.current);
          }

          setGameState(prev => ({
            ...prev,
            matches: newMatches,
            cards: prev.cards.map(card => 
              card.id === card1.id ? { ...card, isMatched: true, isFlipped: true } : card
            ),
            flippedCards: [],
            moves: prev.moves + 1,
            isGameOver: isFinished
          }));
          setIsProcessing(false);
        } else {
          setGameState(prev => ({
            ...prev,
            cards: prev.cards.map(card => 
              card.uniqueId === card1.uniqueId || card.uniqueId === card2.uniqueId 
                ? { ...card, isFlipped: false } 
                : card
            ),
            flippedCards: [],
            moves: prev.moves + 1
          }));
          setIsProcessing(false);
        }
      }, 700);
    }
  }, [gameState.flippedCards, gameState.matches, gameState.difficulty]);

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <div className="min-h-screen flex flex-col items-center p-4 md:p-8 relative overflow-hidden bg-[#0f172a] text-slate-100">
      <div className="fixed inset-0 opacity-20 pointer-events-none overflow-hidden">
         <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-blue-600 blur-[120px] rounded-full"></div>
         <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-indigo-900 blur-[120px] rounded-full"></div>
      </div>

      {isLoading && (
        <div className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-slate-950/90 backdrop-blur-xl text-center p-6">
          <div className="w-16 h-16 border-4 border-blue-500/20 border-t-blue-500 rounded-full animate-spin mb-6"></div>
          <h2 className="text-2xl font-black text-white uppercase tracking-[0.2em] animate-pulse">System Calibration</h2>
          <div className="max-w-xs mt-4">
            <div className="h-1 bg-slate-800 rounded-full overflow-hidden">
              <div className="h-full bg-blue-500 animate-[loading_2s_ease-in-out_infinite]"></div>
            </div>
            <p className="text-slate-500 font-mono text-[10px] mt-4 uppercase tracking-widest">
              Initializing visual buffers & verifying asset integrity...
            </p>
          </div>
        </div>
      )}

      {!isGameStarted && !isLoading && <StartOverlay onStart={initGame} />}
      
      {gameState.isGameOver && (
        <GameOverOverlay 
          moves={gameState.moves} 
          time={formatTime(gameState.secondsElapsed)} 
          onRestart={resetToMenu} 
        />
      )}

      <header className="w-full max-w-4xl flex flex-wrap justify-between items-center mb-8 gap-4 z-10">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-blue-500 rounded-lg flex items-center justify-center shadow-lg shadow-blue-500/20">
            <svg className="w-6 h-6 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
            </svg>
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-white leading-tight">ENGIMEMORY</h1>
            <p className="text-[10px] font-mono text-slate-500 uppercase">Sys_v3.3 // Enhanced Stability</p>
          </div>
        </div>

        <div className="flex gap-4">
          <div className="px-4 py-2 bg-slate-900 border border-slate-800 rounded-xl flex flex-col items-center min-w-[80px]">
             <span className="text-[10px] text-slate-500 font-bold uppercase mb-1">Runtime</span>
             <span className="font-mono text-blue-400 font-bold">{formatTime(gameState.secondsElapsed)}</span>
          </div>
          <div className="px-4 py-2 bg-slate-900 border border-slate-800 rounded-xl flex flex-col items-center min-w-[80px]">
             <span className="text-[10px] text-slate-500 font-bold uppercase mb-1">Moves</span>
             <span className="font-mono text-blue-400 font-bold">{gameState.moves.toString().padStart(3, '0')}</span>
          </div>
          <div className="px-4 py-2 bg-slate-900 border border-slate-800 rounded-xl flex flex-col items-center min-w-[80px]">
             <span className="text-[10px] text-slate-500 font-bold uppercase mb-1">Matched</span>
             <span className="font-mono text-blue-400 font-bold">{gameState.matches}/{DIFFICULTY_CONFIG[gameState.difficulty].pairs}</span>
          </div>
        </div>
      </header>

      <main className={`w-full max-w-4xl grid gap-3 md:gap-4 ${DIFFICULTY_CONFIG[gameState.difficulty].grid} z-10`}>
        {gameState.cards.map(card => (
          <MemoryCard 
            key={card.uniqueId} 
            card={card} 
            onClick={handleCardClick}
            disabled={isProcessing}
          />
        ))}
      </main>

      <footer className="mt-12 w-full max-w-4xl flex justify-between items-center z-10">
        <button 
          onClick={resetToMenu}
          className="text-xs font-bold text-slate-500 hover:text-white transition-colors flex items-center gap-2 uppercase tracking-widest px-4 py-2 hover:bg-slate-900 rounded-lg"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
          </svg>
          Back to Menu
        </button>
        <div className="flex gap-1">
          {[1, 2, 3, 4, 5].map(i => (
            <div key={i} className="w-1 h-1 bg-blue-500/20 rounded-full"></div>
          ))}
        </div>
        <p className="text-[10px] font-mono text-slate-600 uppercase tracking-widest hidden sm:block">
          Secure Shell Connection: Established
        </p>
      </footer>
      
      <style>{`
        @keyframes loading {
          0% { transform: translateX(-100%); }
          50% { transform: translateX(0%); }
          100% { transform: translateX(100%); }
        }
      `}</style>
    </div>
  );
};

export default App;
