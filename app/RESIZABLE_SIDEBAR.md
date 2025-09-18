# Resizable Story Arc Panel

## Overview

The story arc panel (LeftSidebar) is now resizable, allowing users to adjust the width to their preference. The implementation includes:

- **Drag handle** on the right edge of the panel
- **Visual feedback** during resize
- **Persistent width** saved to localStorage
- **Min/Max constraints** (200px - 500px)

## Features

### 1. Visual Resize Handle
- 8px wide invisible handle on the right edge
- Shows subtle visual indicator on hover
- Displays 3 dots when hovering or dragging
- Changes color when actively resizing

### 2. Smooth Resizing
- Real-time width adjustment while dragging
- Constrained between 200px (min) and 500px (max)
- Prevents text selection during drag
- Changes cursor to `col-resize` while dragging

### 3. Persistence
- Width preference saved to localStorage
- Automatically restored on app reload
- Key: `leftSidebarWidth`

## Implementation Details

### State Management
```typescript
// Width state with localStorage persistence
const [width, setWidth] = useState(() => {
  const saved = localStorage.getItem('leftSidebarWidth');
  return saved ? parseInt(saved, 10) : 260;
});

// Resize tracking
const [isResizing, setIsResizing] = useState(false);
```

### Mouse Event Handling
- `mousedown` on handle starts resize
- `mousemove` updates width during drag
- `mouseup` ends resize and saves to localStorage

### Visual Indicators
The resize handle includes:
- Hover effect (shows border)
- Active state (accent color)
- 3-dot grip indicator
- Tooltip "Drag to resize panel"

## User Experience

1. **Hover** over the right edge to see the resize handle
2. **Click and drag** to adjust width
3. **Release** to set the new width
4. Width is **automatically saved** and restored

## Technical Notes

- Uses React refs to track mouse position
- Prevents body text selection during drag
- Flexbox layout auto-adjusts adjacent panels
- No impact on existing functionality

## Future Enhancements

1. **Keyboard shortcuts** for preset widths
2. **Double-click** to collapse/expand
3. **Snap points** at common widths
4. **Animation** for smooth transitions