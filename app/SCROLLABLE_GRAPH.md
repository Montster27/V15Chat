# Scrollable Graph Visualization

## Overview

The graph visualization canvas now includes scroll bars for easy navigation around large storylet graphs. This enhancement provides:

- **Native scroll bars** for horizontal and vertical navigation
- **Zoom controls** with visual UI and keyboard shortcuts
- **Smart canvas sizing** that adapts to content
- **Smooth scrolling** with keyboard arrow keys
- **Position indicator** showing current scroll position and zoom level

## Features

### 1. Scroll Bars
- Native browser scroll bars for familiar interaction
- Custom styled scroll bars for better visual integration
- Automatic canvas sizing based on node positions
- Minimum canvas size ensures small graphs don't appear cramped

### 2. Zoom Controls
- **Visual controls** in bottom-right corner
  - `+` button: Zoom in (120%)
  - `-` button: Zoom out (80%)
  - `Reset` button: Return to 100%
  - Current zoom percentage display
- **Mouse wheel zoom** with Ctrl/Cmd modifier
- **Zoom range**: 25% to 200%

### 3. Keyboard Navigation
- **Arrow keys**: Scroll the canvas (50px increments)
  - `↑` Scroll up
  - `↓` Scroll down
  - `←` Scroll left
  - `→` Scroll right
- **Zoom shortcuts**:
  - `Ctrl/Cmd + =` or `Ctrl/Cmd + +`: Zoom in
  - `Ctrl/Cmd + -`: Zoom out
  - `Ctrl/Cmd + 0`: Reset zoom to 100%

### 4. Visual Indicators
- **Position indicator** (top-right): Shows X, Y scroll position and zoom %
- **Zoom display**: Current zoom percentage in control panel

## Technical Implementation

### Canvas Sizing
The canvas automatically calculates its size based on:
- All node positions with padding (100px)
- Minimum size of 1000x1000px
- Scales with zoom level

### Scroll Container
```css
/* Custom scroll bar styling */
.graph-scroll-container {
  scrollbar-width: thin;
  scrollbar-color: rgba(0, 0, 0, 0.3) rgba(0, 0, 0, 0.1);
}
```

### Coordinate System
- Scroll position is tracked and used for accurate node placement
- Double-click to add nodes accounts for scroll offset
- Node dragging works seamlessly with scrolling

## User Guide

### Basic Navigation
1. **Scroll with mouse**: Use scroll bars or mouse wheel
2. **Scroll with keyboard**: Use arrow keys
3. **Zoom**: Ctrl/Cmd + scroll wheel or use zoom controls

### Working with Large Graphs
1. Use zoom out (25-50%) to see overview
2. Zoom in (150-200%) for detailed editing
3. Position indicator helps track location
4. Keyboard navigation for precise movement

### Tips
- Double-click still creates nodes at cursor position
- Node dragging is unaffected by scroll position
- Zoom is centered on viewport, not cursor
- Reset button quickly returns to 100% zoom

## Future Enhancements

1. **Mini-map**: Overview navigation widget
2. **Zoom to fit**: Auto-zoom to show all nodes
3. **Smooth zoom**: Animated zoom transitions
4. **Touch support**: Pinch-to-zoom on touchscreens
5. **Scroll momentum**: Inertial scrolling
6. **Focus mode**: Center and zoom on selected node