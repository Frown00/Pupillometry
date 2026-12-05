import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, test, vi } from 'vitest';
import Table, { IRecord } from './Table';

interface ITestRecord extends IRecord {
  key: string;
  name: string;
  score: number;
}

describe('Table', () => {
  afterEach(cleanup);

  test('clears sort state and delegates delete actions', () => {
    const handleOnDelete = vi.fn();
    const records: ITestRecord[] = [
      { key: '1', name: 'Alpha', score: 2 },
      { key: '2', name: 'Beta', score: 1 },
    ];

    render(
      <MemoryRouter>
        <Table
          records={records}
          baseRoute="/groups/"
          pageSize={5}
          handleOnDelete={handleOnDelete}
        />
      </MemoryRouter>
    );

    fireEvent.click(screen.getByRole('button', { name: 'Clear sorters' }));
    const deleteButtons = screen.getAllByRole('button', { name: 'Delete' });
    fireEvent.click(deleteButtons[0]);

    expect(handleOnDelete).toHaveBeenCalledWith(records[0]);
  });
});
