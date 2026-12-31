import React from 'react';
import { BookStudioData, AudioSynthesisResult } from '../types';
import { DocStudioView } from './DocStudioView';

interface Reader3DViewProps {
  data: BookStudioData;
  viewMode: '3d_page_curl' | 'scroll';
  onUpdateData: (newData: BookStudioData) => void;
  onAudioGenerated: (result: AudioSynthesisResult) => void;
  onNavigateHome?: () => void;
  audioHistory?: AudioSynthesisResult[];
  onDeleteAudioClip?: (id: string) => void;
  onClearAudioLibrary?: () => void;
}

export const Reader3DView: React.FC<Reader3DViewProps> = ({
  data,
  viewMode,
  onUpdateData,
  onAudioGenerated,
  onNavigateHome,
  audioHistory,
  onDeleteAudioClip,
  onClearAudioLibrary,
}) => {
  return (
    <DocStudioView
      data={data}
      initialMode={viewMode === 'scroll' ? 'scroll' : '3d_page_curl'}
      onUpdateData={onUpdateData}
      onAudioGenerated={onAudioGenerated}
      onNavigateHome={onNavigateHome}
      audioHistory={audioHistory}
      onDeleteAudioClip={onDeleteAudioClip}
      onClearAudioLibrary={onClearAudioLibrary}
    />
  );
};

