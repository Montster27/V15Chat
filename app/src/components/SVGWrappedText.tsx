import { useMemo } from 'react';
import { wrapText, createSVGTextLines, type TextWrapOptions } from '../utils/textUtils';

interface SVGWrappedTextProps {
  text: string;
  x: number;
  y: number;
  maxWidth: number;
  maxHeight?: number;
  fontSize?: number;
  lineHeight?: number;
  className?: string;
  style?: React.CSSProperties;
  ellipsis?: boolean;
}

export default function SVGWrappedText({
  text,
  x,
  y,
  maxWidth,
  maxHeight,
  fontSize = 14,
  lineHeight = 1.2,
  className,
  style,
  ellipsis = true
}: SVGWrappedTextProps) {
  const textLines = useMemo(() => {
    const wrapped = wrapText(text, {
      maxWidth,
      maxHeight,
      fontSize,
      lineHeight,
      ellipsis
    });
    
    return createSVGTextLines(wrapped, x, y, {
      fontSize,
      lineHeight,
      className
    });
  }, [text, x, y, maxWidth, maxHeight, fontSize, lineHeight, ellipsis, className]);

  if (textLines.length === 0) {
    return null;
  }

  return (
    <text x={x} y={y} className={className} style={{ fontSize, ...style }}>
      {textLines.map((line, index) => (
        <tspan
          key={index}
          x={line.x}
          dy={index === 0 ? 0 : `${fontSize * lineHeight}px`}
        >
          {line.text}
        </tspan>
      ))}
    </text>
  );
}