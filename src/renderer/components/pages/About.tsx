import { Space } from 'antd';
import IpcService from '../../IpcService';
import { IShellRequest } from '../../../ipc/channels/ShellChannel';
import { ChannelNames } from '../../../ipc/interfaces';
import packageJson from '../../../../package.json';
import Title from '../atoms/Title';
import General from '../templates/General';
import ShortInformation from '../molecules/ShortInformation';
import Button from '../atoms/Button';

const ExternalButton = ({ title, href }: { title: string; href: string }) => (
  <Button
    onClick={() => {
      const request: IShellRequest = {
        method: 'open',
        options: {
          href,
        },
      };
      IpcService.send(ChannelNames.SHELL, request);
    }}
  >
    {title}
  </Button>
);

export default function About() {
  return (
    <General>
      <Title level={1}>About</Title>
      <Space orientation="vertical" size="large">
        <ShortInformation
          title="Releases"
          content={
            <ExternalButton
              title="Github"
              href="https://github.com/Frown00/Pupillometry/releases"
            />
          }
        />
        <ShortInformation
          title="Documentation"
          content={
            <ExternalButton
              title="Link to PDFs"
              href="https://drive.google.com/drive/folders/1-fu6QABpgHgjlhiHFkqN9tR0VsDOiCRx"
            />
          }
        />
        <ShortInformation
          title="Current Version"
          content={packageJson.version}
        />
      </Space>
    </General>
  );
}
