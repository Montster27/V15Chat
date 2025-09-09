import React, { useState, useEffect, useCallback } from 'react';
import type { MiniGameComponentProps, MiniGameResult } from '../../types/minigame';

interface WordPuzzleState {
  currentWord: string;
  scrambledWord: string;
  userInput: string;
  hints: string[];
  hintsUsed: number;
  wordsCompleted: number;
  targetWords: number;
  attempts: number;
  score: number;
  gamePhase: 'instructions' | 'playing' | 'feedback';
}

const WordPuzzleGame: React.FC<MiniGameComponentProps> = ({
  minigame,
  isPaused,
  onComplete,
  onPause
}) => {
  // Default word list if not provided in config
  const defaultWords = [
    { word: 'MYSTERY', hint: 'Something unexplained or secret' },
    { word: 'ADVENTURE', hint: 'An exciting journey or experience' },
    { word: 'TREASURE', hint: 'Valuable items or wealth' },
    { word: 'ANCIENT', hint: 'Very old, from long ago' },
    { word: 'LEGEND', hint: 'A traditional story or myth' },
    { word: 'PUZZLE', hint: 'A problem designed to test ingenuity' },
    { word: 'SECRET', hint: 'Hidden knowledge or information' },
    { word: 'JOURNEY', hint: 'A traveling from one place to another' }
  ];

  const wordList = minigame.config.symbols || defaultWords;
  const targetWords = Math.min(5, wordList.length); // Complete 5 words or all available

  const [state, setState] = useState<WordPuzzleState>({
    currentWord: '',
    scrambledWord: '',
    userInput: '',
    hints: [],
    hintsUsed: 0,
    wordsCompleted: 0,
    targetWords,
    attempts: 0,
    score: 0,
    gamePhase: 'instructions'
  });

  const [timeLeft, setTimeLeft] = useState<number>(minigame.timeLimit);
  const [feedback, setFeedback] = useState<string>('');
  const [currentWordData, setCurrentWordData] = useState<any>(null);

  // Scramble a word
  const scrambleWord = useCallback((word: string): string => {
    const chars = word.split('');
    for (let i = chars.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [chars[i], chars[j]] = [chars[j], chars[i]];
    }
    return chars.join('');
  }, []);

  // Get a random word that hasn't been used
  const getNextWord = useCallback(() => {
    const availableWords = wordList.filter((_, index) => index >= state.wordsCompleted);
    if (availableWords.length === 0) return null;
    
    const randomIndex = Math.floor(Math.random() * availableWords.length);
    return availableWords[randomIndex];
  }, [wordList, state.wordsCompleted]);

  // Initialize new word
  const initializeNewWord = useCallback(() => {
    const wordData = getNextWord();
    if (!wordData) {
      // No more words, game complete
      handleGameEnd(true);
      return;
    }

    const word = typeof wordData === 'string' ? wordData : wordData.word;
    const scrambled = scrambleWord(word);
    const hints = typeof wordData === 'object' ? [wordData.hint] : minigame.config.hints || [];

    setCurrentWordData(wordData);
    setState(prev => ({
      ...prev,
      currentWord: word.toUpperCase(),
      scrambledWord: scrambled,
      userInput: '',
      hints,
      hintsUsed: 0,
      gamePhase: 'playing'
    }));

    setFeedback(`Word ${state.wordsCompleted + 1} of ${targetWords}`);
  }, [getNextWord, scrambleWord, minigame.config.hints, state.wordsCompleted, targetWords]);

  // Timer countdown
  useEffect(() => {
    if (isPaused || state.gamePhase !== 'playing') return;
    
    let timer: number;
    if (timeLeft > 0) {
      timer = setTimeout(() => {
        setTimeLeft(prev => prev - 1);
      }, 1000);
    } else {
      // Time's up
      handleGameEnd(false);
    }

    return () => clearTimeout(timer);
  }, [timeLeft, isPaused, state.gamePhase]);

  // Handle input change
  const handleInputChange = useCallback((event: React.ChangeEvent<HTMLInputElement>) => {
    const value = event.target.value.toUpperCase();
    setState(prev => ({ ...prev, userInput: value }));
  }, []);

  // Handle word submission
  const handleSubmit = useCallback((event: React.FormEvent) => {
    event.preventDefault();
    
    if (isPaused || state.gamePhase !== 'playing') return;
    
    const trimmedInput = state.userInput.trim();
    const newAttempts = state.attempts + 1;
    
    if (trimmedInput === state.currentWord) {
      // Correct!
      const wordScore = (state.currentWord.length * 10) + (timeLeft * 2) - (state.hintsUsed * 5);
      const newScore = state.score + Math.max(wordScore, 10);
      const newWordsCompleted = state.wordsCompleted + 1;
      
      setState(prev => ({
        ...prev,
        score: newScore,
        wordsCompleted: newWordsCompleted,
        attempts: newAttempts,
        gamePhase: 'feedback'
      }));
      
      if (newWordsCompleted >= targetWords) {
        // All words completed!
        setFeedback('Excellent! All words completed!');
        setTimeout(() => handleGameEnd(true, newScore), 2000);
      } else {
        setFeedback('Correct! Get ready for the next word...');
        setTimeout(() => initializeNewWord(), 2000);
      }
    } else {
      // Wrong answer
      setState(prev => ({
        ...prev,
        attempts: newAttempts,
        userInput: ''
      }));
      
      if (newAttempts >= (minigame.maxAttempts || 3)) {
        handleGameEnd(false);
      } else {
        setFeedback(`Incorrect. ${(minigame.maxAttempts || 3) - newAttempts} attempts remaining.`);
      }
    }
  }, [isPaused, state, timeLeft, targetWords, minigame.maxAttempts, initializeNewWord]);

  // Use hint
  const useHint = useCallback(() => {
    if (state.hintsUsed >= state.hints.length || state.gamePhase !== 'playing') return;
    
    setState(prev => ({ ...prev, hintsUsed: prev.hintsUsed + 1 }));
    setFeedback(`Hint: ${state.hints[state.hintsUsed]}`);
  }, [state.hintsUsed, state.hints, state.gamePhase]);

  // Shuffle letters
  const shuffleLetters = useCallback(() => {
    if (state.gamePhase !== 'playing') return;
    
    const newScrambled = scrambleWord(state.currentWord);
    setState(prev => ({ ...prev, scrambledWord: newScrambled }));
    setFeedback('Letters shuffled!');
  }, [state.currentWord, state.gamePhase, scrambleWord]);

  const handleGameEnd = useCallback((success: boolean, finalScore?: number) => {
    const result: MiniGameResult = {
      success,
      score: finalScore || state.score,
      timeElapsed: 0, // Will be calculated by overlay
      attempts: state.attempts,
      data: {
        wordsCompleted: state.wordsCompleted,
        targetWords: targetWords,
        hintsUsed: state.hintsUsed
      }
    };
    
    onComplete(result);
  }, [state.score, state.attempts, state.wordsCompleted, state.hintsUsed, targetWords, onComplete]);

  const startGame = useCallback(() => {
    initializeNewWord();
  }, [initializeNewWord]);

  if (state.gamePhase === 'instructions') {
    return (
      <div className="minigame-instructions">
        <h3>Word Puzzle</h3>
        <div className="instructions-content">
          <p>Unscramble the letters to form words!</p>
          <ul>
            <li>Look at the scrambled letters</li>
            <li>Type the correct word</li>
            <li>Use hints if you get stuck</li>
            <li>Complete {targetWords} words to win</li>
            <li>You have {minigame.maxAttempts || 3} attempts per word</li>
          </ul>
          
          <div className="game-info">
            <p><strong>Difficulty:</strong> {minigame.difficulty}</p>
            <p><strong>Time Limit:</strong> {minigame.timeLimit}s</p>
            <p><strong>Words to Complete:</strong> {targetWords}</p>
          </div>
        </div>
        
        <button 
          className="btn btn-primary start-game"
          onClick={startGame}
          autoFocus
          aria-describedby="start-desc"
        >
          Start Game
        </button>
        <div id="start-desc" className="sr-only">
          Begin the word puzzle challenge
        </div>
      </div>
    );
  }

  return (
    <div className="word-puzzle-game">
      <div className="game-status">
        <div className="status-item">
          <span className="status-label">Words:</span>
          <span className="status-value">{state.wordsCompleted}/{targetWords}</span>
        </div>
        <div className="status-item">
          <span className="status-label">Score:</span>
          <span className="status-value">{state.score}</span>
        </div>
        <div className="status-item">
          <span className="status-label">Attempts:</span>
          <span className="status-value">{state.attempts}/{minigame.maxAttempts || 3}</span>
        </div>
        <div className="status-item">
          <span className="status-label">Time:</span>
          <span className="status-value time-critical">{timeLeft}s</span>
        </div>
      </div>

      {feedback && (
        <div className="game-feedback" role="status" aria-live="polite">
          {feedback}
        </div>
      )}

      <div className="puzzle-area">
        <div className="scrambled-word">
          <span className="word-label">Scrambled Letters:</span>
          <div className="letter-display">
            {state.scrambledWord.split('').map((letter, index) => (
              <span key={index} className="letter-tile">
                {letter}
              </span>
            ))}
          </div>
        </div>

        <form onSubmit={handleSubmit} className="word-input-form">
          <label htmlFor="word-input" className="sr-only">
            Enter your answer
          </label>
          <input
            id="word-input"
            type="text"
            value={state.userInput}
            onChange={handleInputChange}
            placeholder="Enter the word..."
            className="word-input"
            maxLength={state.currentWord.length}
            autoFocus
            autoComplete="off"
          />
          <button type="submit" className="btn btn-primary submit-word">
            Submit
          </button>
        </form>

        <div className="puzzle-progress">
          <div className="letters-count">
            Length: {state.currentWord.length} letters
          </div>
          <div className="input-progress">
            <div 
              className="input-progress-bar"
              style={{ width: `${(state.userInput.length / state.currentWord.length) * 100}%` }}
            ></div>
          </div>
        </div>
      </div>

      <div className="game-controls">
        <button 
          className="btn btn-secondary"
          onClick={shuffleLetters}
          aria-describedby="shuffle-desc"
        >
          🔄 Shuffle
        </button>
        <div id="shuffle-desc" className="sr-only">
          Rearrange the scrambled letters
        </div>

        <button 
          className="btn btn-secondary"
          onClick={useHint}
          disabled={state.hintsUsed >= state.hints.length}
          aria-describedby="hint-desc"
        >
          💡 Hint ({state.hintsUsed}/{state.hints.length})
        </button>
        <div id="hint-desc" className="sr-only">
          Get a hint for the current word
        </div>

        <button 
          className="btn btn-secondary"
          onClick={onPause}
          aria-describedby="pause-desc"
        >
          Pause
        </button>
        <div id="pause-desc" className="sr-only">
          Pause the game
        </div>
      </div>
    </div>
  );
};

export default WordPuzzleGame;