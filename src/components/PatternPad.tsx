import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { GridSize } from '../types';
import { getIntermediateNodes, playFeedbackSound, triggerHaptic } from '../utils/patternMath';

export type PadVisualState = 'idle' | 'error' | 'success';

interface PatternPadProps {
  gridSize: GridSize;
  stealthMode?: boolean;
  vibration?: boolean;
  sound?: boolean;
  disabled?: boolean;
  visualState?: PadVisualState;
  resetToken?: number;
  accentHex?: string;
  onStart?: () => void;
  onChange?: (nodes: number[]) => void;
  onComplete: (nodes: number[]) => void;
}

const VIEW_SIZE = 320;

export const PatternPad: React.FC<PatternPadProps> = ({
  gridSize,
  stealthMode = false,
  vibration = true,
  sound = true,
  disabled = false,
  visualState = 'idle',
  resetToken = 0,
  accentHex = '#2DD4BF',
  onStart,
  onChange,
  onComplete,
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [selected, setSelected] = useState<number[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [pointer, setPointer] = useState<{ x: number; y: number } | null>(null);
  const selectedRef = useRef<number[]>([]);
  const visitedRef = useRef<Set<number>>(new Set());

  const nodes = useMemo(() => {
    const pad = 42;
    const usable = VIEW_SIZE - pad * 2;
    const step = usable / (gridSize - 1);
    const list: { index: number; x: number; y: number }[] = [];
    for (let r = 0; r < gridSize; r++) {
      for (let c = 0; c < gridSize; c++) {
        list.push({
          index: r * gridSize + c,
          x: pad + c * step,
          y: pad + r * step,
        });
      }
    }
    return list;
  }, [gridSize]);

  const hitRadius = useMemo(() => {
    if (gridSize === 3) return 38;
    if (gridSize === 4) return 30;
    return 24;
  }, [gridSize]);

  const outerRadius = gridSize === 3 ? 25 : gridSize === 4 ? 20 : 16;
  const innerRadius = gridSize === 3 ? 8 : gridSize === 4 ? 7 : 5.5;
  const inactiveRadius = gridSize === 3 ? 6.5 : gridSize === 4 ? 5.5 : 4.5;

  const clearSelection = useCallback(() => {
    selectedRef.current = [];
    visitedRef.current.clear();
    setSelected([]);
    setPointer(null);
    setIsDragging(false);
  }, []);

  useEffect(() => {
    clearSelection();
  }, [resetToken, gridSize, clearSelection]);

  const toSvgCoords = useCallback((clientX: number, clientY: number) => {
    const el = svgRef.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return null;
    const scaleX = VIEW_SIZE / rect.width;
    const scaleY = VIEW_SIZE / rect.height;
    return {
      x: (clientX - rect.left) * scaleX,
      y: (clientY - rect.top) * scaleY,
    };
  }, []);

  const hitTest = useCallback(
    (x: number, y: number): number => {
      let best = -1;
      let bestDist = hitRadius;
      for (const n of nodes) {
        const d = Math.hypot(x - n.x, y - n.y);
        if (d <= bestDist) {
          bestDist = d;
          best = n.index;
        }
      }
      return best;
    },
    [nodes, hitRadius]
  );

  const appendNode = useCallback(
    (targetIdx: number) => {
      if (visitedRef.current.has(targetIdx)) return;

      const added: number[] = [];
      if (selectedRef.current.length > 0) {
        const last = selectedRef.current[selectedRef.current.length - 1];
        const mids = getIntermediateNodes(last, targetIdx, gridSize, visitedRef.current);
        for (const m of mids) {
          visitedRef.current.add(m);
          selectedRef.current.push(m);
          added.push(m);
        }
      }
      visitedRef.current.add(targetIdx);
      selectedRef.current.push(targetIdx);
      added.push(targetIdx);

      if (added.length > 0) {
        triggerHaptic(18, vibration);
        playFeedbackSound('dot', sound);
        const copy = [...selectedRef.current];
        setSelected(copy);
        onChange?.(copy);
      }
    },
    [gridSize, vibration, sound, onChange]
  );

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (disabled) return;
    e.preventDefault();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore if unsupported
    }

    clearSelection();
    const coords = toSvgCoords(e.clientX, e.clientY);
    if (!coords) return;

    setIsDragging(true);
    setPointer(coords);

    const hit = hitTest(coords.x, coords.y);
    if (hit !== -1) {
      onStart?.();
      appendNode(hit);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!isDragging || disabled) return;
    e.preventDefault();
    const coords = toSvgCoords(e.clientX, e.clientY);
    if (!coords) return;

    setPointer(coords);
    const hit = hitTest(coords.x, coords.y);
    if (hit !== -1 && !visitedRef.current.has(hit)) {
      if (selectedRef.current.length === 0) {
        onStart?.();
      }
      appendNode(hit);
    }
  };

  const finishStroke = (e?: React.PointerEvent<SVGSVGElement>) => {
    if (!isDragging) return;
    if (e) {
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // ignore
      }
    }
    setIsDragging(false);
    setPointer(null);
    if (selectedRef.current.length > 0) {
      onComplete([...selectedRef.current]);
    }
  };

  const showTrail = !stealthMode || visualState === 'error' || visualState === 'success';

  const strokeColor =
    visualState === 'error'
      ? '#E11D48'
      : visualState === 'success'
      ? '#10B981'
      : accentHex;

  const polylinePoints = selected.map((idx) => `${nodes[idx].x},${nodes[idx].y}`).join(' ');
  const lastNode = selected.length > 0 ? nodes[selected[selected.length - 1]] : null;

  return (
    <div
      className={`relative mx-auto w-full max-w-[320px] select-none ${
        visualState === 'error' ? 'animate-shake' : visualState === 'success' ? 'animate-unlock' : ''
      }`}
    >
      <svg
        ref={svgRef}
        viewBox={`0 0 ${VIEW_SIZE} ${VIEW_SIZE}`}
        className={`block w-full h-auto touch-none ${
          disabled ? 'opacity-45 cursor-not-allowed' : 'cursor-crosshair'
        }`}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishStroke}
        onPointerCancel={finishStroke}
        onPointerLeave={(e) => {
          if (isDragging && e.buttons === 0) finishStroke(e);
        }}
        role="application"
        aria-label={`${gridSize}×${gridSize} প্যাটার্ন লক গ্রিড`}
      >
        {/* Connecting trail */}
        {showTrail && selected.length > 0 && (
          <g>
            {selected.length > 1 && (
              <polyline
                points={polylinePoints}
                fill="none"
                stroke={strokeColor}
                strokeWidth={gridSize === 3 ? 6.5 : 5}
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeOpacity={0.85}
              />
            )}
            {isDragging && pointer && lastNode && (
              <line
                x1={lastNode.x}
                y1={lastNode.y}
                x2={pointer.x}
                y2={pointer.y}
                stroke={strokeColor}
                strokeWidth={gridSize === 3 ? 5 : 4}
                strokeLinecap="round"
                strokeOpacity={0.55}
              />
            )}
          </g>
        )}

        {/* Nodes */}
        {nodes.map((node) => {
          const isSelected = selected.includes(node.index);
          const showActive = isSelected && showTrail;
          const orderNum = selected.indexOf(node.index) + 1;

          return (
            <g key={node.index}>
              {/* Invisible expanded hit circle for touch comfort */}
              <circle cx={node.x} cy={node.y} r={hitRadius} fill="transparent" />

              {showActive ? (
                <>
                  <circle
                    cx={node.x}
                    cy={node.y}
                    r={outerRadius}
                    fill={strokeColor}
                    fillOpacity={0.14}
                    stroke={strokeColor}
                    strokeWidth={2.5}
                  />
                  <circle cx={node.x} cy={node.y} r={innerRadius} fill={strokeColor} />
                  {visualState === 'success' && (
                    <title>{orderNum}</title>
                  )}
                </>
              ) : (
                <circle
                  cx={node.x}
                  cy={node.y}
                  r={inactiveRadius}
                  className="fill-slate-400 dark:fill-slate-500 transition-transform duration-150"
                />
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
};
