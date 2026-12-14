import { ActionSheetIOS, Alert, Platform } from 'react-native';

import { api, errorMessage } from './api';

export type ReportSubject = 'user' | 'live' | 'story' | 'message' | 'house_post' | 'event' | 'house';

const REASONS = ['Nudity or sexual content', 'Violence or threats', 'Hate or harassment', 'Spam or scam', 'Under 18'];

async function send(subject: ReportSubject, subjectId: string, reason: string) {
  try {
    await api('/reports', { method: 'POST', body: { subject, subjectId, reason } });
    Alert.alert('Thanks for telling us', 'Our team reviews every report.');
  } catch (e) {
    Alert.alert('Report', errorMessage(e));
  }
}

/** Asks why, then files a report. iOS gets every reason; Android alerts fit three buttons. */
export function report(subject: ReportSubject, subjectId: string, title = 'Report') {
  if (Platform.OS === 'ios') {
    ActionSheetIOS.showActionSheetWithOptions(
      { title, message: 'What’s wrong?', options: [...REASONS, 'Cancel'], cancelButtonIndex: REASONS.length, destructiveButtonIndex: [0, 1, 2, 3, 4] },
      (i) => {
        if (i < REASONS.length) void send(subject, subjectId, REASONS[i]!);
      },
    );
    return;
  }
  Alert.alert(title, 'What’s wrong?', [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Spam or harassment', onPress: () => void send(subject, subjectId, 'Spam or harassment') },
    { text: 'Inappropriate or unsafe', onPress: () => void send(subject, subjectId, 'Inappropriate or unsafe') },
  ]);
}
