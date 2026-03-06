import { useEffect, useRef, useState, useCallback } from 'react';
import VRScene from '../../three/VRScene';
import useSpeechRecognition from '../../hooks/useSpeechRecognition';
import { AI_WORDS, TURN_TIME_LIMIT, SELECTION_TIME_LIMIT, PLAYER_SELECT_WEIGHT } from '../../utils/constants';
import ExitDialog from '../ExitDialog/ExitDialog';
import './GameView.css';

function weightedPickNext(gamePlayers, currentTurnIdx) {
  const available = gamePlayers.filter((_, i) => i !== currentTurnIdx);
  const humanPlayer = available.find(p => p.id === 1);
  if (!humanPlayer) {
    return available[Math.floor(Math.random() * available.length)];
  }
  if (Math.random() < PLAYER_SELECT_WEIGHT) {
    return humanPlayer;
  }
  const others = available.filter(p => p.id !== 1);
  return others.length > 0
    ? others[Math.floor(Math.random() * others.length)]
    : humanPlayer;
}

export default function GameView({ gamePlayers, onExit }) {
  const containerRef = useRef(null);
  const vrSceneRef = useRef(null);
  const turnTimerRef = useRef(null);
  const countdownRef = useRef(null);
  const selectionTimerRef = useRef(null);
  const selectionCountdownRef = useRef(null);
  const wordsRef = useRef([]);

  const [currentTurnIndex, setCurrentTurnIndex] = useState(0);
  const [roundNumber, setRoundNumber] = useState(1);
  const [collectedWords, setCollectedWords] = useState([]);
  const [isMyTurn, setIsMyTurn] = useState(false);
  const [currentWord, setCurrentWord] = useState('START');
  const [speakerName, setSpeakerName] = useState('');
  const [speakerCountdown, setSpeakerCountdown] = useState(0);
  const [myCountdown, setMyCountdown] = useState(0);
  const [showYourTurn, setShowYourTurn] = useState(false);
  const [showSelectionPrompt, setShowSelectionPrompt] = useState(false);
  const [selectionCountdown, setSelectionCountdown] = useState(0);
  const [showExitDialog, setShowExitDialog] = useState(false);
  const [inputValue, setInputValue] = useState('');

  const { isListening, transcript, supported, startListening, stopListening, resetTranscript } =
    useSpeechRecognition();

  useEffect(() => {
    if (transcript) setInputValue(transcript);
  }, [transcript]);

  // Keep wordsRef in sync
  useEffect(() => {
    wordsRef.current = collectedWords;
  }, [collectedWords]);

  // Initialize Three.js scene
  useEffect(() => {
    if (!containerRef.current) return;

    const vrScene = new VRScene(containerRef.current);
    vrScene.init();
    vrSceneRef.current = vrScene;

    vrScene.createPlayerAvatar(gamePlayers[0], true);
    gamePlayers.slice(1).forEach(p => vrScene.createPlayerAvatar(p, false));
    vrScene.positionRemotePlayers(1);

    return () => {
      clearTimeout(turnTimerRef.current);
      clearInterval(countdownRef.current);
      clearTimeout(selectionTimerRef.current);
      clearInterval(selectionCountdownRef.current);
      vrScene.dispose();
    };
  }, [gamePlayers]);

  const clearAllTimers = useCallback(() => {
    clearTimeout(turnTimerRef.current);
    clearInterval(countdownRef.current);
    clearTimeout(selectionTimerRef.current);
    clearInterval(selectionCountdownRef.current);
  }, []);

  // Handle turn logic
  const startTurn = useCallback((turnIndex, words) => {
    clearAllTimers();
    setSpeakerCountdown(0);
    setMyCountdown(0);
    setSelectionCountdown(0);
    setShowSelectionPrompt(false);

    const vrScene = vrSceneRef.current;
    if (!vrScene) return;

    const playerData = gamePlayers[turnIndex];
    vrScene.showTimerOnPlayer(turnIndex);
    vrScene.currentTurnIndex = turnIndex;

    if (words.length > 0) {
      setCurrentWord(words[words.length - 1].word);
    } else {
      setCurrentWord('START');
    }

    const totalSec = TURN_TIME_LIMIT / 1000;

    if (playerData.id === 1) {
      // My turn
      setIsMyTurn(true);
      setShowYourTurn(true);
      setSpeakerName('');
      setInputValue('');
      setMyCountdown(totalSec);
      resetTranscript();
      setTimeout(() => setShowYourTurn(false), 2000);

      // My countdown
      let timeLeft = totalSec;
      countdownRef.current = setInterval(() => {
        timeLeft = Math.max(0, timeLeft - 0.1);
        setMyCountdown(Math.ceil(timeLeft));
        if (timeLeft <= 0) clearInterval(countdownRef.current);
      }, 100);
    } else {
      // AI turn
      setIsMyTurn(false);
      setSpeakerName(playerData.name);
      setSpeakerCountdown(totalSec);

      let timeLeft = totalSec;
      countdownRef.current = setInterval(() => {
        timeLeft = Math.max(0, timeLeft - 0.1);
        setSpeakerCountdown(Math.ceil(timeLeft));
        vrScene.updateCardTimer(turnIndex, timeLeft);
        if (timeLeft <= 0) clearInterval(countdownRef.current);
      }, 100);

      // AI responds
      turnTimerRef.current = setTimeout(() => {
        clearInterval(countdownRef.current);
        const word = AI_WORDS[Math.floor(Math.random() * AI_WORDS.length)];
        handleSubmitWord(word, playerData, turnIndex, words);
      }, Math.random() * 2500 + 1000);
    }

    // Auto-skip
    const skipTimer = setTimeout(() => {
      clearInterval(countdownRef.current);
      handleSkipTurn(turnIndex, words);
    }, TURN_TIME_LIMIT);
    turnTimerRef.current = skipTimer;
  }, [gamePlayers, resetTranscript, clearAllTimers]);

  // Start first turn after mount
  useEffect(() => {
    const timer = setTimeout(() => startTurn(0, []), 500);
    return () => clearTimeout(timer);
  }, [startTurn]);

  const startSelectionPhase = useCallback((turnIdx, newWords) => {
    const vrScene = vrSceneRef.current;
    if (!vrScene) return;

    setShowSelectionPrompt(true);
    const totalSec = SELECTION_TIME_LIMIT / 1000;
    setSelectionCountdown(totalSec);
    vrScene.enableSelection(turnIdx);

    // Selection countdown
    let timeLeft = totalSec;
    selectionCountdownRef.current = setInterval(() => {
      timeLeft = Math.max(0, timeLeft - 0.1);
      setSelectionCountdown(Math.ceil(timeLeft));
      if (timeLeft <= 0) clearInterval(selectionCountdownRef.current);
    }, 100);

    // Auto-select after timeout
    selectionTimerRef.current = setTimeout(() => {
      clearInterval(selectionCountdownRef.current);
      vrScene.disableSelection();
      setShowSelectionPrompt(false);
      setSelectionCountdown(0);
      // Weighted pick
      const next = weightedPickNext(gamePlayers, turnIdx);
      const nextIdx = gamePlayers.findIndex(p => p.id === next.id);
      setRoundNumber(r => r + 1);
      setCurrentTurnIndex(nextIdx);
      startTurn(nextIdx, newWords);
    }, SELECTION_TIME_LIMIT);

    // Manual click
    vrScene.onPlayerSelected = (playerId) => {
      clearTimeout(selectionTimerRef.current);
      clearInterval(selectionCountdownRef.current);
      const nextIdx = gamePlayers.findIndex(p => p.id === playerId);
      if (nextIdx !== -1) {
        vrScene.disableSelection();
        setShowSelectionPrompt(false);
        setSelectionCountdown(0);
        setRoundNumber(r => r + 1);
        setCurrentTurnIndex(nextIdx);
        startTurn(nextIdx, newWords);
      }
    };
  }, [gamePlayers, startTurn]);

  const handleSubmitWord = useCallback((word, playerData, turnIdx, prevWords) => {
    if (!word) return;
    clearAllTimers();

    const vrScene = vrSceneRef.current;
    if (!vrScene) return;

    const newWords = [...prevWords, { word, player: playerData }];

    // Sphere-to-sphere connection line (connect to previous sphere)
    if (vrScene.wordSpheres.length > 0) {
      const prevSphereIdx = vrScene.wordSpheres.length - 1;
      // We'll create the connection after creating the new sphere
    }

    // Word sphere
    const pos = vrScene.getPlayerPosition(turnIdx);
    vrScene.createWordSphere(word, pos, playerData.color);

    // Connect to previous sphere
    if (vrScene.wordSpheres.length > 1) {
      const len = vrScene.wordSpheres.length;
      vrScene.connectSpheres(len - 2, len - 1);
    }

    setCollectedWords(newWords);
    setIsMyTurn(false);
    setSpeakerName('');
    setSpeakerCountdown(0);
    setMyCountdown(0);

    if (playerData.id === 1) {
      setTimeout(() => startSelectionPhase(turnIdx, newWords), 500);
    } else {
      // AI picks next — weighted toward human
      setTimeout(() => {
        const next = weightedPickNext(gamePlayers, turnIdx);
        const nextIdx = gamePlayers.findIndex(p => p.id === next.id);
        setRoundNumber(r => r + 1);
        setCurrentTurnIndex(nextIdx);
        startTurn(nextIdx, newWords);
      }, 1500);
    }
  }, [gamePlayers, startTurn, startSelectionPhase, clearAllTimers]);

  const handleSkipTurn = useCallback((turnIdx, words) => {
    const next = weightedPickNext(gamePlayers, turnIdx);
    const nextIdx = gamePlayers.findIndex(p => p.id === next.id);
    setRoundNumber(r => r + 1);
    setCurrentTurnIndex(nextIdx);
    startTurn(nextIdx, words);
  }, [gamePlayers, startTurn]);

  const handleKeyPress = (e) => {
    if (e.key === 'Enter' && inputValue.trim()) {
      if (isListening) stopListening();
      clearInterval(countdownRef.current);
      handleSubmitWord(inputValue.trim(), gamePlayers[0], currentTurnIndex, wordsRef.current);
      setInputValue('');
    }
  };

  const handleVoiceToggle = () => {
    if (isListening) {
      stopListening();
    } else {
      setInputValue('');
      startListening();
    }
  };

  const handleExitConfirm = () => {
    clearAllTimers();
    onExit();
  };

  return (
    <>
      <div className="vr-container" ref={containerRef} />

      <div className="vr-hud">
        <button className="exit-btn" onClick={() => setShowExitDialog(true)}>
          &larr; Exit Game
        </button>

        <div className={`current-word-display show ${isMyTurn ? 'my-turn' : ''}`}>
          {currentWord}
        </div>

        {isMyTurn && (
          <div className="input-panel active">
            <div className="my-turn-timer">
              <span className="timer-number">{myCountdown}</span>s
            </div>
            <div className="input-container">
              <input
                type="text"
                className="vr-input"
                placeholder="Type first thing..."
                autoComplete="off"
                value={inputValue}
                onChange={e => setInputValue(e.target.value)}
                onKeyPress={handleKeyPress}
                autoFocus
              />
              {supported && (
                <button
                  className={`voice-btn ${isListening ? 'listening' : ''}`}
                  onClick={handleVoiceToggle}
                  title="Voice input"
                >
                  🎤
                </button>
              )}
            </div>
            {isListening && <div className="voice-hint listening">Listening...</div>}
            {transcript && !isListening && (
              <div className="voice-hint">Heard: &quot;{transcript}&quot;</div>
            )}
          </div>
        )}

        <div className="round-info">
          <div className="label">Round</div>
          <div>{roundNumber}</div>
          <div className="label" style={{ marginTop: 10 }}>Words</div>
          <div>{collectedWords.length}</div>
        </div>

        <div className="word-collection">
          <h3>Word Chain</h3>
          <div className="word-chain">
            {collectedWords.map((item, i) => (
              <span
                key={i}
                className="collected-word"
                style={{ borderColor: `#${item.player.color.toString(16)}` }}
              >
                {item.word}
              </span>
            ))}
          </div>
        </div>

        {isMyTurn && (
          <div className="instruction-hint">Press ENTER to submit your word</div>
        )}

        {speakerName && (
          <div className="current-speaker show">
            <span className="name">{speakerName}</span>
            <span className="speaker-timer"> - {speakerCountdown}s</span>
          </div>
        )}

        {showYourTurn && (
          <div className="your-turn-indicator show">
            <div className="your-turn-indicator-text">YOUR TURN</div>
          </div>
        )}

        {showSelectionPrompt && (
          <div className="selection-prompt show">
            Select next player
            <span className="selection-timer"> - {selectionCountdown}s</span>
          </div>
        )}
      </div>

      <ExitDialog
        show={showExitDialog}
        onCancel={() => setShowExitDialog(false)}
        onConfirm={handleExitConfirm}
      />
    </>
  );
}
