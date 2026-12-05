import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useRecoilState } from 'recoil';
import { IPupillometryRequest } from '../../../ipc/channels/PupillometryChannel';
import {
  IStudyRequest,
  IStudyResponse,
} from '../../../ipc/channels/StudyChannel';
import { activeGroupState, activeStudyState } from '../../assets/state';
import { Routes } from '../../routes';
import { removeElement } from '../../../util';
import ButtonGroup from '../molecules/ButtonGroup';
import RouteLink from '../atoms/RouteLink';
import Button from '../atoms/Button';
import GroupTable, { IGroupRecord } from '../organisms/table/GroupTable';
import Title from '../atoms/Title';
import ActiveStudy from '../templates/ActiveStudy';
import DefaultLoader from '../atoms/Loader';
import IpcService from '../../IpcService';
import { ChannelNames, State } from '../../../ipc/interfaces';

export default function Study() {
  const [isLoading, setLoading] = useState(false);
  const [activeStudy, setActiveStudy] = useRecoilState(activeStudyState);
  const [activeGroup, setActiveGroup] = useRecoilState(activeGroupState);
  const { studyName = '' } = useParams<{ studyName: string }>();
  const navigate = useNavigate();

  useEffect(() => {
    // activate
    const request: IStudyRequest = {
      method: 'readOne',
      query: {
        name: studyName,
      },
    };
    const responseChannel = IpcService.send('study', request);
    IpcService.on(
      responseChannel,
      (response: IStudyResponse<IStudy | null>) => {
        if (response.state === State.Loading) {
          setLoading(true);
          return;
        }
        setLoading(false);
        if (!response.result) return;
        setActiveStudy(response.result);
        setActiveGroup(response.result.groups?.[0] ?? ({} as IGroup));
      }
    );
    return () => {
      IpcService.removeAllListeners(responseChannel);
    };
  }, [studyName, setActiveStudy, setActiveGroup, activeGroup.name]);

  const handleOnDelete = (record: IGroupRecord) => {
    const { groups } = activeStudy;
    const request: IStudyRequest = {
      method: 'deleteOne',
      query: {
        name: studyName,
        group: record.name,
        select: 'group',
      },
    };
    const responseChannel = IpcService.send('study', request);
    IpcService.on(responseChannel, () => {
      const groupsCopy = [...groups];
      removeElement(groupsCopy, 'name', record.name);
      setActiveStudy((prev) => ({ ...prev, groups: groupsCopy }));
    });
  };

  const loader = isLoading ? <DefaultLoader /> : undefined;

  const exportSamples = () => {
    const request: IPupillometryRequest = {
      method: 'export-samples',
      query: { export: { study: activeStudy } },
    };
    IpcService.send(ChannelNames.PUPILLOMETRY, request);
  };

  return (
    <ActiveStudy Loader={loader}>
      <RouteLink
        to={Routes.NewGroup(studyName)}
        Wrapper={() => <Button type="primary">New Group</Button>}
      />
      <ButtonGroup>
        <Button
          onClick={() => {
            void navigate(Routes.Export(activeStudy.name));
          }}
          type="default"
        >
          Export Metrics
        </Button>
        <Button onClick={exportSamples}>Export Samples</Button>
      </ButtonGroup>
      <Title level={2}>All Groups</Title>
      <GroupTable
        studyName={studyName}
        groups={activeStudy?.groups ?? []}
        handleOnDelete={handleOnDelete}
      />
    </ActiveStudy>
  );
}
