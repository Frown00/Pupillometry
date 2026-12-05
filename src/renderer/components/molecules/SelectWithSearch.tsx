import { Select } from 'antd';
import type { NavigateFunction } from 'react-router-dom';

const { Option } = Select;
function onChange(baseRoute: string, value: string, navigate: NavigateFunction) {
  if (value) {
    void navigate(`${baseRoute}/${value}`);
  }
}

interface IProps {
  optionNames: string[];
  placeholder: string;
  baseRoute: string;
  width: number;
  navigate: NavigateFunction;
}

const SelectWithSearch = (props: IProps) => {
  const { optionNames, navigate, baseRoute, placeholder, width } = props;
  const options = optionNames.map((n) => (
    <Option key={n} value={n}>
      {n}
    </Option>
  ));
  return (
    <Select
      style={{ width: `${width}px` }}
      showSearch
      placeholder={placeholder}
      optionFilterProp="children"
      onChange={(value) => {
        if (typeof value === 'string') onChange(baseRoute, value, navigate);
      }}
      filterOption={(input, option) =>
        String(option?.props.children ?? '')
          .toLowerCase()
          .includes(input.toLowerCase())
      }
    >
      {options}
    </Select>
  );
};

export default SelectWithSearch;
