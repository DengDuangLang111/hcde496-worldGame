# First Thing VR - Multiplayer

A multiplayer VR word association game built with Three.js + React. Players take turns in an immersive 3D environment saying the first word that comes to mind. Words appear as glowing spheres that converge on a central platform, forming a visual "thought chain."

## Overview

### Gameplay

1. **Choose Avatar** - Select one of 8 available avatars to represent yourself
2. **Waiting Room** - Wait for all players (including AI players) to be ready
3. **Play** - Take turns inputting words (keyboard or voice input), with a 5-second time limit per turn
4. **Pick Next Speaker** - After your turn, click on a player card in the 3D scene to choose the next speaker (auto-selects after 3 seconds)

### Key Features

- Three.js immersive 3D scene (particle system, dynamic lighting, fog)
- Word spheres with force-directed graph layout and sphere-to-sphere connections
- Floating player cards with countdown timer visualization
- Web Speech API voice input support
- Raycasting-based 3D player selection interaction
- AI players with weighted selection (50% chance of picking the human player)

## Tech Stack

| Technology | Purpose |
|------------|---------|
| React 18 | UI components & state management |
| Three.js | 3D scene rendering |
| Vite | Build tool & dev server |
| Web Speech API | Browser-native speech recognition |

## Project Structure

```
first-thing-vr-multiplayer-react/
├── index.html                      # Entry HTML
├── package.json                    # Dependencies & scripts
├── vite.config.js                  # Vite configuration
├── README.md                       # Project documentation
└── src/
    ├── main.jsx                    # React entry point
    ├── App.jsx                     # Root component - game state machine
    ├── App.css                     # Global styles
    ├── utils/
    │   └── constants.js            # Constants, colors, avatars, utilities
    ├── hooks/
    │   └── useSpeechRecognition.js # Speech recognition hook
    ├── three/
    │   └── VRScene.js              # Three.js scene class (all 3D logic)
    └── components/
        ├── AvatarSelection/        # Avatar selection screen
        │   ├── AvatarSelection.jsx
        │   └── AvatarSelection.css
        ├── WaitingRoom/            # Waiting room
        │   ├── WaitingRoom.jsx
        │   └── WaitingRoom.css
        ├── GameView/               # Main game view (Three.js + HUD)
        │   ├── GameView.jsx
        │   └── GameView.css
        └── ExitDialog/             # Exit confirmation dialog
            ├── ExitDialog.jsx
            └── ExitDialog.css
```

## Architecture

### State Management

`App.jsx` serves as the top-level state machine, managing three game phases:

```
avatar_selection → waiting → playing
```

- **avatar_selection**: Renders `<AvatarSelection>`, triggers state transition on avatar confirm
- **waiting**: Renders `<WaitingRoom>`, AI players auto-ready, game starts when all are ready
- **playing**: Renders `<GameView>`, takes over all game logic

### Three.js Integration

`VRScene` is a plain JS class with no React dependency. Its lifecycle is managed in `GameView` via `useRef` + `useEffect`:

```jsx
// GameView.jsx
const containerRef = useRef(null);
const vrSceneRef = useRef(null);

useEffect(() => {
  const vrScene = new VRScene(containerRef.current);
  vrScene.init();
  vrSceneRef.current = vrScene;
  return () => vrScene.dispose();  // cleanup
}, []);
```

Benefits of this approach:
- Three.js render loop runs independently from React's render cycle, avoiding interference
- `dispose()` ensures proper resource cleanup
- Game logic communicates with React state via callbacks (e.g. `onPlayerSelected`)

### Custom Hook

`useSpeechRecognition` wraps the Web Speech API:
- Auto-detects browser support
- Provides `startListening` / `stopListening` controls
- Exposes recognition results via `transcript` state
- Auto-cleanup on component unmount

## Quick Start

```bash
# Install dependencies
npm install

# Start dev server
npm run dev

# Build for production
npm run build

# Preview production build
npm run preview
```

## Browser Requirements

- Chrome / Edge recommended (speech recognition requires Web Speech API)
- WebGL support required (Three.js rendering)

## Comparison with Original Version

| Aspect | Original (single HTML file) | React Version |
|--------|----------------------------|---------------|
| Files | 1 file (~2000 lines) | 17 files, separated by responsibility |
| State Management | Global variables | React useState + props |
| 3D Scene | Global functions | Encapsulated VRScene class |
| Styles | Inline `<style>` | Component-level CSS files |
| Speech Recognition | Inline logic | Standalone hook |
| Maintainability | Low | High - componentized, separation of concerns |
| Extensibility | Low | High - easy to add new components/features |
