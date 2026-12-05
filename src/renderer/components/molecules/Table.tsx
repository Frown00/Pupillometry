/* eslint-disable react/require-default-props */
import { Table as AntdTable, Button, Space } from 'antd';
import { ColumnType, ColumnsType, TableProps } from 'antd/lib/table';
import type { SorterResult } from 'antd/lib/table/interface';
import { useState } from 'react';
import styled from 'styled-components';
import RouteLink from '../atoms/RouteLink';
import color from '../../assets/color';

export interface IRecord {
  [key: string]: number | string;
  key: string;
  name: string;
}

interface IAction<T extends IRecord> {
  name: string;
  handler: (record: T) => void;
}

interface IProps<T extends IRecord> {
  records: T[];
  baseRoute: string;
  pageSize?: number;
  handleOnDelete?: (record: T) => void;
}

const TableLink = styled.div`
  color: ${color.font.dark};
  width: 100%;
  &:hover {
    color: ${color.accent.secondary};
  }
`;

export default function Table<T extends IRecord>(props: IProps<T>) {
  const [sortedInfo, setSortedInfo] = useState<SorterResult<T> | null>(null);
  const { records, pageSize, baseRoute, handleOnDelete } = props;

  const handleChange: NonNullable<TableProps<T>['onChange']> = (
    _pagination,
    _filters,
    sorter
  ) => {
    setSortedInfo(Array.isArray(sorter) ? sorter[0] ?? null : sorter);
  };

  const clearAll = () => {
    setSortedInfo(null);
  };

  const buildTableColumns = (
    record: T,
    route: string,
    actions: IAction<T>[]
  ) => {
    const col: ColumnsType<T> = [];
    const stringSorter = (a: T, b: T, key: string) =>
      String(a[key]).localeCompare(String(b[key]));
    const numberSorter = (a: T, b: T, k: string) =>
      parseFloat(a[k]?.toString()) - parseFloat(b[k]?.toString());

    Object.keys(record).forEach((key) => {
      if (key === 'key') {
        //
      } else {
        const isString = typeof record[key] === 'string';
        const sorter = isString ? stringSorter : numberSorter;
        const c: ColumnType<T> = {
          title: key.charAt(0).toUpperCase() + key.slice(1),
          dataIndex: key,
          key,
          sorter: (a: T, b: T) => sorter(a, b, key),
          sortOrder: sortedInfo?.columnKey === key ? sortedInfo.order : null,
          ellipsis: true,
        };
        if (key.toLowerCase() === 'name') {
          c.render = (text) => {
            return (
              <RouteLink
                to={`${route}${text}`}
                label={text}
                Wrapper={TableLink}
              />
            );
          };
        }
        col.push(c);
      }
    });
    if (!actions?.length) return col;
    const columnActions: ColumnType<T> = {
      title: 'Action',
      dataIndex: 'actions',
      key: 'actions',
    };
    actions.forEach((action) => {
      if (action.name === 'delete') {
        columnActions.render = (_text, rec) => (
          <Button onClick={() => action.handler(rec)}>Delete</Button>
        );
      }
    });
    col.push(columnActions);

    return col;
  };

  const actions: IAction<T>[] = [];
  const record = records?.[0] ?? null;
  if (handleOnDelete)
    actions.push({ name: 'delete', handler: handleOnDelete });
  const columns = record
    ? buildTableColumns(record, baseRoute, actions)
    : [];
  return (
    <>
      <Space style={{ marginBottom: 16 }}>
        <Button onClick={clearAll}>Clear sorters</Button>
      </Space>
      <AntdTable
        columns={columns}
        pagination={{ pageSize }}
        dataSource={records}
        onChange={handleChange}
      />
    </>
  );
}
