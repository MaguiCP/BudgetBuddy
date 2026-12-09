import { useEffect, useRef, useState } from 'react';
import { useLanguage } from '../context/LanguageContext';

// Drawing units of the SVG; it scales to the panel width.
const WIDTH = 720;
const HEIGHT = 240;
const MARGIN = { top: 12, right: 8, bottom: 28, left: 64 };
const PLOT_WIDTH = WIDTH - MARGIN.left - MARGIN.right;
const PLOT_HEIGHT = HEIGHT - MARGIN.top - MARGIN.bottom;
const MAX_BAR_WIDTH = 20;
const BAR_GAP = 2; // white gap between the two bars of a month
const RADIUS = 4; // rounded top, square at the baseline

// Axis steps are clean numbers: 1, 2, 2.5 or 5 times a power of ten. The last
// tick is the first one at or above `max`, so the tallest bar always fits.
export const niceTicks = (max, count = 4) => {
  if (!(max > 0)) return [0];
  const rough = max / count;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 2.5, 5, 10].map((multiple) => multiple * power).find((value) => value >= rough);
  const steps = Math.ceil(max / step);
  return Array.from({ length: steps + 1 }, (_, i) => i * step);
};

// A bar with a rounded top and a square bottom, growing up from the baseline.
const barPath = (x, y, width, height) => {
  const r = Math.min(RADIUS, width / 2, height);
  return `M${x},${y + height} V${y + r} A${r},${r} 0 0 1 ${x + r},${y} `
    + `H${x + width - r} A${r},${r} 0 0 1 ${x + width},${y + r} V${y + height} Z`;
};

const SERIES = [
  { key: 'incomeTotal', label: 'income', className: 'income' },
  { key: 'expenseTotal', label: 'expense', className: 'expense' },
];

// Income and expenses per month, side by side, from GET /transaction/report.
function EvolutionChart({ data }) {
  const { t, formatCurrency, formatAxisAmount, formatMonth } = useLanguage();
  const [active, setActive] = useState(null);
  const [showTable, setShowTable] = useState(false);
  const frameRef = useRef(null);

  // On a narrow screen the chart scrolls sideways: start at the latest months.
  useEffect(() => {
    if (frameRef.current) frameRef.current.scrollLeft = frameRef.current.scrollWidth;
  }, [data, showTable]);

  const max = Math.max(0, ...data.flatMap((row) => [row.incomeTotal, row.expenseTotal]));
  if (max === 0) {
    return <p className="chart-empty">{t('noData')}</p>;
  }

  const ticks = niceTicks(max);
  const top = ticks[ticks.length - 1];
  const band = PLOT_WIDTH / data.length;
  const barWidth = Math.min(MAX_BAR_WIDTH, (band * 0.7 - BAR_GAP) / 2);
  const toY = (value) => MARGIN.top + PLOT_HEIGHT - (value / top) * PLOT_HEIGHT;

  const describe = (row) => `${formatMonth(row.period, 'long')}: ${t('income')} ${formatCurrency(row.incomeTotal)}, `
    + `${t('expense')} ${formatCurrency(row.expenseTotal)}, ${t('balance')} ${formatCurrency(row.balance)}`;

  const activeRow = active === null ? null : data[active];
  // The tooltip sits beside the month, never on top of its bars: to the right
  // in the first half of the chart, to the left in the second.
  const toPercent = (x) => `${(x / WIDTH) * 100}%`;
  const tooltipStyle = active === null ? null : (active < data.length / 2
    ? { left: toPercent(MARGIN.left + band * (active + 1)), transform: 'translateX(8px)' }
    : { left: toPercent(MARGIN.left + band * active), transform: 'translateX(calc(-100% - 8px))' });

  return (
    <div className="evolution-chart">
      <div className="chart-toolbar">
        {/* The colours only mean something in the chart; the table has headers. */}
        {showTable ? <span /> : (
          <ul className="chart-legend">
            {SERIES.map((series) => (
              <li key={series.key}>
                <span className={`legend-swatch ${series.className}`} aria-hidden="true" />
                {t(series.label)}
              </li>
            ))}
          </ul>
        )}
        <button
          type="button"
          className="link-button neutral"
          aria-pressed={showTable}
          onClick={() => setShowTable((value) => !value)}
        >
          {showTable ? t('showChart') : t('showTable')}
        </button>
      </div>

      {showTable ? (
        <table className="chart-table">
          <thead>
            <tr>
              <th scope="col">{t('month')}</th>
              <th scope="col">{t('income')}</th>
              <th scope="col">{t('expense')}</th>
              <th scope="col">{t('balance')}</th>
            </tr>
          </thead>
          <tbody>
            {data.map((row) => (
              <tr key={row.period}>
                <th scope="row">{formatMonth(row.period, 'long')}</th>
                <td>{formatCurrency(row.incomeTotal)}</td>
                <td>{formatCurrency(row.expenseTotal)}</td>
                <td>{formatCurrency(row.balance)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <div className="chart-frame" ref={frameRef}>
          <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role="group" aria-label={t('evolutionTitle')}>
            {ticks.map((tick) => (
              <g key={tick} className="chart-grid">
                <line x1={MARGIN.left} x2={WIDTH - MARGIN.right} y1={toY(tick)} y2={toY(tick)} />
                <text x={MARGIN.left - 8} y={toY(tick)} dy="0.32em" textAnchor="end">{formatAxisAmount(tick)}</text>
              </g>
            ))}

            {data.map((row, index) => {
              const groupX = MARGIN.left + band * index + (band - (barWidth * 2 + BAR_GAP)) / 2;
              return (
                <g key={row.period}>
                  {active === index && (
                    <rect className="chart-highlight" x={MARGIN.left + band * index} y={MARGIN.top} width={band} height={PLOT_HEIGHT} />
                  )}
                  {SERIES.map((series, position) => {
                    const value = row[series.key];
                    if (value <= 0) return null;
                    return (
                      <path
                        key={series.key}
                        className={`chart-column ${series.className}`}
                        d={barPath(groupX + position * (barWidth + BAR_GAP), toY(value), barWidth, toY(0) - toY(value))}
                      />
                    );
                  })}
                  <text className="chart-axis-label" x={MARGIN.left + band * (index + 0.5)} y={HEIGHT - 8} textAnchor="middle">
                    {formatMonth(row.period)}
                  </text>
                  {/* The whole month is the hover and focus target, bigger than the bars. */}
                  <rect
                    className="chart-hit"
                    x={MARGIN.left + band * index}
                    y={MARGIN.top}
                    width={band}
                    height={PLOT_HEIGHT}
                    tabIndex={0}
                    aria-label={describe(row)}
                    onMouseEnter={() => setActive(index)}
                    onMouseLeave={() => setActive(null)}
                    onFocus={() => setActive(index)}
                    onBlur={() => setActive(null)}
                  />
                </g>
              );
            })}

            <line className="chart-baseline" x1={MARGIN.left} x2={WIDTH - MARGIN.right} y1={toY(0)} y2={toY(0)} />
          </svg>

          {activeRow && (
            <div
              className="chart-tooltip"
              role="status"
              style={tooltipStyle}
            >
              <strong>{formatMonth(activeRow.period, 'long')}</strong>
              {SERIES.map((series) => (
                <span key={series.key}>
                  <span className={`legend-swatch ${series.className}`} aria-hidden="true" />
                  {t(series.label)}: {formatCurrency(activeRow[series.key])}
                </span>
              ))}
              <span>{t('balance')}: {formatCurrency(activeRow.balance)}</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default EvolutionChart;
