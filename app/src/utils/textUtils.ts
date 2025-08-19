/**
 * Utility functions for text handling in SVG and other contexts
 */

export interface TextWrapOptions {
  maxWidth: number;
  maxHeight?: number;
  fontSize?: number;
  lineHeight?: number;
  ellipsis?: boolean;
}

export interface WrappedText {
  lines: string[];
  truncated: boolean;
}

/**
 * Wraps text to fit within specified constraints
 * Returns lines and whether text was truncated
 */
export function wrapText(text: string, options: TextWrapOptions): WrappedText {
  const {
    maxWidth,
    maxHeight,
    fontSize = 14,
    lineHeight = 1.2,
    ellipsis = true
  } = options;

  if (!text || text.trim() === '') {
    return { lines: [], truncated: false };
  }

  // Estimate characters per line based on average character width
  // This is approximate - SVG text width depends on font and characters
  // Using a more conservative estimate for better text fitting
  const avgCharWidth = fontSize * 0.55; // slightly more conservative estimate
  const charsPerLine = Math.max(1, Math.floor(maxWidth / avgCharWidth));
  
  // Calculate maximum lines that fit in height
  const lineHeightPx = fontSize * lineHeight;
  const maxLines = maxHeight ? Math.floor(maxHeight / lineHeightPx) : Infinity;
  
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let currentLine = '';
  let truncated = false;

  for (const word of words) {
    const testLine = currentLine ? `${currentLine} ${word}` : word;
    
    // If adding this word would exceed line width
    if (testLine.length > charsPerLine) {
      // If current line is empty, the single word is too long
      if (!currentLine) {
        // Split the long word
        const truncatedWord = word.substring(0, Math.max(1, charsPerLine - 3));
        lines.push(truncatedWord + '...');
        truncated = true;
      } else {
        // Push current line and start new line with this word
        lines.push(currentLine);
        currentLine = word;
      }
    } else {
      currentLine = testLine;
    }
    
    // Check if we've exceeded maximum lines
    if (lines.length >= maxLines) {
      truncated = true;
      break;
    }
  }
  
  // Add the last line if there's content and space
  if (currentLine && lines.length < maxLines) {
    lines.push(currentLine);
  }
  
  // If we have too many lines, truncate and add ellipsis
  if (lines.length > maxLines) {
    lines.splice(maxLines);
    truncated = true;
  }
  
  // Add ellipsis to last line if truncated
  if (truncated && ellipsis && lines.length > 0) {
    const lastLineIndex = lines.length - 1;
    const lastLine = lines[lastLineIndex];
    // Make room for ellipsis
    const maxLastLineChars = charsPerLine - 3;
    if (lastLine.length > maxLastLineChars) {
      lines[lastLineIndex] = lastLine.substring(0, maxLastLineChars) + '...';
    } else {
      lines[lastLineIndex] = lastLine + '...';
    }
  }
  
  return { lines, truncated };
}

/**
 * Creates SVG text elements for wrapped text
 * Returns array of tspan elements with proper positioning
 */
export function createSVGTextLines(
  wrappedText: WrappedText,
  x: number,
  y: number,
  options: { fontSize?: number; lineHeight?: number; className?: string } = {}
): Array<{ text: string; x: number; y: number; dy?: number }> {
  const { fontSize = 14, lineHeight = 1.2 } = options;
  const lineHeightPx = fontSize * lineHeight;
  
  return wrappedText.lines.map((line, index) => ({
    text: line,
    x,
    y: y + (index * lineHeightPx),
    dy: index === 0 ? 0 : lineHeightPx
  }));
}