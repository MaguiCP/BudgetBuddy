import { screen, fireEvent, within } from '@testing-library/react';
import { describe, test, expect } from 'vitest';

import EvolutionChart, { niceTicks } from './EvolutionChart';
import { renderWithLanguage, eur } from '../test/utils';

const data = [
  { period: '2026-10', incomeTotal: 1000, expenseTotal: 300, balance: 700 },
  { period: '2026-11', incomeTotal: 0, expenseTotal: 0, balance: 0 },
  { period: '2026-12', incomeTotal: 0, expenseTotal: 50, balance: -50 },
];

describe('niceTicks', () => {
  test('uses clean steps and ends at or above the maximum', () => {
    expect(niceTicks(1000)).toEqual([0, 250, 500, 750, 1000]);
    expect(niceTicks(1300)).toEqual([0, 500, 1000, 1500]);
    expect(niceTicks(7)).toEqual([0, 2, 4, 6, 8]);
  });

  test('has a single tick when there is nothing to show', () => {
    expect(niceTicks(0)).toEqual([0]);
  });
});

describe('EvolutionChart', () => {
  test('draws one bar per non-zero value, with a legend and month labels', () => {
    const { container } = renderWithLanguage(<EvolutionChart data={data} />);

    expect(container.querySelectorAll('.chart-column.income')).toHaveLength(1);
    expect(container.querySelectorAll('.chart-column.expense')).toHaveLength(2);
    const legend = screen.getByRole('list');
    expect(within(legend).getByText('Income')).toBeInTheDocument();
    expect(within(legend).getByText('Expense')).toBeInTheDocument();
    expect(screen.getByText('Oct')).toBeInTheDocument();
    expect(screen.getByText('Dec')).toBeInTheDocument();
  });

  test('shows a month in a tooltip on hover and on keyboard focus', () => {
    renderWithLanguage(<EvolutionChart data={data} />);
    const october = screen.getByLabelText(/^October 2026:/);

    fireEvent.mouseEnter(october);
    const tooltip = screen.getByRole('status');
    expect(within(tooltip).getByText('October 2026')).toBeInTheDocument();
    expect(within(tooltip).getByText(`Balance: ${eur(700)}`)).toBeInTheDocument();

    fireEvent.mouseLeave(october);
    expect(screen.queryByRole('status')).not.toBeInTheDocument();

    fireEvent.focus(screen.getByLabelText(/^December 2026:/));
    expect(within(screen.getByRole('status')).getByText(`Balance: ${eur(-50)}`)).toBeInTheDocument();
    fireEvent.blur(screen.getByLabelText(/^December 2026:/));
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  test('switches to a table with every value and back', () => {
    renderWithLanguage(<EvolutionChart data={data} />);

    fireEvent.click(screen.getByRole('button', { name: 'Show as table' }));
    const table = screen.getByRole('table');
    expect(within(table).getAllByRole('row')).toHaveLength(4);
    expect(within(table).getByRole('rowheader', { name: 'November 2026' })).toBeInTheDocument();
    expect(within(table).getByText(eur(-50))).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Show as chart' }));
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  test('says there is no data when every month is empty', () => {
    renderWithLanguage(<EvolutionChart data={[{ period: '2026-12', incomeTotal: 0, expenseTotal: 0, balance: 0 }]} />);

    expect(screen.getByText('No data yet.')).toBeInTheDocument();
    expect(screen.queryByRole('group')).not.toBeInTheDocument();
  });

  test('uses Portuguese month names and amounts', () => {
    renderWithLanguage(<EvolutionChart data={data} />, 'pt');

    fireEvent.click(screen.getByRole('button', { name: 'Ver como tabela' }));

    expect(screen.getByRole('rowheader', { name: /outubro de 2026/i })).toBeInTheDocument();
    expect(screen.getAllByText(eur(1000, 'pt-PT')).length).toBeGreaterThan(0);
  });
});
