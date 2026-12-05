import {
  createContext,
  useContext,
  useMemo,
  useState,
  type Dispatch,
  type ReactNode,
  type SetStateAction,
} from 'react';

type StateSetter<T> = Dispatch<SetStateAction<T>>;
type StateTuple<T> = [T, StateSetter<T>];

interface AppState {
  studies: IStudy[];
  activeStudy: IStudy;
  activeGroup: IGroup;
  configs: IConfigMap;
  taskGroups: { [groupName: string]: ITaskGroup[] };
}

type AppStateInitialValues = Partial<AppState>;

interface AppStateContextValue {
  studies: StateTuple<IStudy[]>;
  activeStudy: StateTuple<IStudy>;
  activeGroup: StateTuple<IGroup>;
  configs: StateTuple<IConfigMap>;
  taskGroups: StateTuple<{ [groupName: string]: ITaskGroup[] }>;
}

const AppStateContext = createContext<AppStateContextValue | null>(null);

export function AppStateProvider({
  children,
  initialState,
}: {
  children: ReactNode;
  initialState?: AppStateInitialValues;
}) {
  const [studies, setStudies] = useState<IStudy[]>(
    initialState?.studies ?? []
  );
  const [activeStudy, setActiveStudy] = useState<IStudy>(
    initialState?.activeStudy ?? ({} as IStudy)
  );
  const [activeGroup, setActiveGroup] = useState<IGroup>(
    initialState?.activeGroup ?? ({} as IGroup)
  );
  const [configs, setConfigs] = useState<IConfigMap>(
    initialState?.configs ?? {}
  );
  const [taskGroups, setTaskGroups] = useState<{
    [groupName: string]: ITaskGroup[];
  }>(initialState?.taskGroups ?? {});

  const value = useMemo<AppStateContextValue>(
    () => ({
      studies: [studies, setStudies],
      activeStudy: [activeStudy, setActiveStudy],
      activeGroup: [activeGroup, setActiveGroup],
      configs: [configs, setConfigs],
      taskGroups: [taskGroups, setTaskGroups],
    }),
    [studies, activeStudy, activeGroup, configs, taskGroups]
  );

  return (
    <AppStateContext.Provider value={value}>
      {children}
    </AppStateContext.Provider>
  );
}

function useAppState(): AppStateContextValue {
  const value = useContext(AppStateContext);
  if (!value) {
    throw new Error('App state hooks require AppStateProvider');
  }
  return value;
}

export const useStudiesState = () => useAppState().studies;
export const useActiveStudyState = () => useAppState().activeStudy;
export const useActiveGroupState = () => useAppState().activeGroup;
export const useConfigsState = () => useAppState().configs;
export const useTaskGroupsState = () => useAppState().taskGroups;
