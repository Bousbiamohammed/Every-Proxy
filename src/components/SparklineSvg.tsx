import type { TrafficSample } from '../types/project';

interface SparklineSvgProps {
  samples: TrafficSample[];
}

export function SparklineSvg({ samples }: SparklineSvgProps) {
  const width = 300;
  const height = 56;
  const pad = 4;

  const maxVal = Math.max(
    1024,
    ...samples.map((s) => Math.max(s.sentBps, s.recvBps))
  );

  const buildPath = (key: 'sentBps' | 'recvBps') => {
    if (samples.length < 2) return '';
    const usableW = width - pad * 2;
    const usableH = height - pad * 2;
    const step = usableW / (samples.length - 1);
    return samples
      .map((s, idx) => {
        const x = pad + idx * step;
        const y = height - pad - (s[key] / maxVal) * usableH;
        return `${idx === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');
  };

  const sentPath = buildPath('sentBps');
  const recvPath = buildPath('recvBps');

  return (
    <div className="rounded-lg bg-[#F1F5F9] px-1 py-1">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-14 w-full overflow-visible"
        role="img"
        aria-label="Live sent and received throughput sparkline"
      >
        <line
          x1={pad}
          y1={height / 2}
          x2={width - pad}
          y2={height / 2}
          stroke="#CBD5E1"
          strokeDasharray="3 3"
          strokeWidth="1"
        />
        {recvPath && (
          <path
            d={recvPath}
            fill="none"
            stroke="#4338CA"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}
        {sentPath && (
          <path
            d={sentPath}
            fill="none"
            stroke="#00C5D8"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}
      </svg>
    </div>
  );
}
