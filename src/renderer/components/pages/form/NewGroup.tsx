import { useRecoilState } from 'recoil';
import { useState } from 'react';
import { RouteComponentProps } from 'react-router';
import { message } from 'antd';
import IpcService from '../../../IpcService';
import {
  IStudyRequest,
  IStudyResponse,
} from '../../../../ipc/channels/StudyChannel';
import SwitchItem from '../../molecules/form/SwitchItem';
import FileSelectItem from '../../molecules/form/FileSelectItem';
import TextItem from '../../molecules/form/TextItem';
import SelectItem from '../../molecules/form/SelectItem';
import ActiveStudy from '../../templates/ActiveStudy';
import { activeStudyState, configsState } from '../../../assets/state';
import Form from '../../organisms/Form';
import { ProgressLoader } from '../../atoms/Loader';
import { Routes } from '../../../routes';
import { State } from '../../../../ipc/interfaces';

interface IInitialValues {
  config: string;
  isDependant: 'Dependant' | 'Independant';
}

interface IGroupFormValues {
  name: string;
  isDependant: string;
  files: { name: string; originFileObj: File }[];
  config: string;
}

interface MatchParams {
  studyName: string;
  groupName: string;
}

type MatchProps = RouteComponentProps<MatchParams>;

const NewGroup = (props: MatchProps) => {
  const { history } = props;
  const [isLoading, setLoading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [activeStudy, setActiveStudy] = useRecoilState(activeStudyState);
  const [configs] = useRecoilState(configsState);

  const onFinish = (values: IGroupFormValues) => {
    const files = [];
    for (let i = 0; i < values.files.length; i += 1) {
      const { name, originFileObj } = values.files[i];
      const path = window.api.getPathForFile(originFileObj);
      if (!path) {
        message.error(`Cannot access the path for selected file: ${name}`);
        return;
      }
      files.push({ path, name });
    }
    const request: IStudyRequest = {
      method: 'create',
      query: {
        name: activeStudy.name,
        select: 'group',
        form: {
          groupName: values.name,
          isDependant: values.isDependant === 'Dependant',
          files,
          config: configs[values.config],
        },
      },
    };
    const responseChannel = IpcService.send('study', request);
    IpcService.on(responseChannel, (_, response: IStudyResponse<IGroup>) => {
      if (response.state === State.Loading) {
        const progressPercent = Math.round(response.progress * 100);
        setLoading(true);
        setProgress(progressPercent);
        return;
      }
      if (response.state === State.Done) {
        if (!response.result) return;
        const { groups } = activeStudy;
        const updated = [...groups];
        updated.push(response.result);
        setActiveStudy((prev) => ({
          ...prev,
          groups: updated,
        }));
        setLoading(false);
        setProgress(100);
        IpcService.removeAllListeners(responseChannel);
        history.push(Routes.Group(activeStudy.name, values.name));
        return;
      }
      if (response.state === State.Error) {
        setLoading(false);
        message.error(response.error || 'Cannot create the group');
        IpcService.removeAllListeners(responseChannel);
      }
    });
  };

  const loader = isLoading ? <ProgressLoader progress={progress} /> : undefined;

  const fields = [
    <TextItem
      key="name"
      name="name"
      label="Name"
      required
      reservedValues={activeStudy?.groups.map((g) => g?.name) ?? []}
    />,
    <SwitchItem
      key="isDependant"
      name="isDependant"
      label="Category"
      checkedLabel="Dependant"
      uncheckedLabel="Independant"
    />,
    <SelectItem
      key="config"
      name="config"
      label="Config"
      required
      values={Object.keys(configs)}
    />,
    <FileSelectItem key="file-select" />,
  ];
  const initialValues: IInitialValues = {
    config: 'Recommended',
    isDependant: 'Dependant',
  };

  return (
    <ActiveStudy routerProps={props} Loader={loader}>
      <Form
        initialValues={initialValues}
        items={fields}
        onFinish={onFinish}
        title="Create Group"
      />
    </ActiveStudy>
  );
};

export default NewGroup;
