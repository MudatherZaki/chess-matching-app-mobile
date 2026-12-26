import React from 'react';
import { View } from 'react-native';
import { act, fireEvent, render, within } from '@testing-library/react-native';
import { DialogHost, dismissTopDialog, showAlert, showError, useDialogStore } from '../AppDialog';

jest.mock('react-native-vector-icons/MaterialCommunityIcons', () => 'Icon');
jest.useFakeTimers();

beforeEach(() => {
  act(() => useDialogStore.setState({ queue: [] }));
});

test('shows the title, message and an OK button by default', () => {
  const screen = render(<DialogHost />);
  act(() => {
    showError('Could not send', 'Please try again.');
  });
  expect(screen.getByText('Could not send')).toBeTruthy();
  expect(screen.getByText('Please try again.')).toBeTruthy();
  fireEvent.press(screen.getByText('OK'));
  expect(screen.queryByText('Could not send')).toBeNull();
});

test('runs the pressed button and closes', () => {
  const onYes = jest.fn();
  const onNo = jest.fn();
  const screen = render(<DialogHost />);
  act(() => {
    showAlert('Leave?', 'You can join again later.', [
      { text: 'Not now', style: 'cancel', onPress: onNo },
      { text: 'Yes', style: 'destructive', onPress: onYes },
    ]);
  });
  fireEvent.press(screen.getByText('Yes'));
  expect(onYes).toHaveBeenCalledTimes(1);
  expect(onNo).not.toHaveBeenCalled();
  expect(screen.queryByText('Leave?')).toBeNull();
});

test('back (or tapping outside) picks the cancel button', () => {
  const onNo = jest.fn();
  const onYes = jest.fn();
  render(<DialogHost />);
  act(() => {
    showAlert('Log out?', undefined, [
      { text: 'Cancel', style: 'cancel', onPress: onNo },
      { text: 'Log out', style: 'destructive', onPress: onYes },
    ]);
  });
  let handled = false;
  act(() => {
    handled = dismissTopDialog();
  });
  expect(handled).toBe(true);
  expect(onNo).toHaveBeenCalledTimes(1);
  expect(onYes).not.toHaveBeenCalled();
  expect(useDialogStore.getState().queue).toHaveLength(0);
});

test('a popup with two choices and no cancel cannot be dismissed by back', () => {
  render(<DialogHost />);
  act(() => {
    showAlert('Pick one', undefined, [{ text: 'A' }, { text: 'B' }]);
  });
  act(() => {
    dismissTopDialog();
  });
  expect(useDialogStore.getState().queue).toHaveLength(1);
});

test('popups queue up and show one at a time', () => {
  const screen = render(<DialogHost />);
  act(() => {
    showAlert('First');
    showAlert('Second');
  });
  expect(screen.getByText('First')).toBeTruthy();
  expect(screen.queryByText('Second')).toBeNull();
  fireEvent.press(screen.getByText('OK'));
  expect(screen.getByText('Second')).toBeTruthy();
});

test('the host mounted last (inside an open sheet) draws the popup', () => {
  const Sheet = ({ open }: { open: boolean }) => (
    <View>
      <View testID="root">
        <DialogHost />
      </View>
      {open ? (
        <View testID="sheet">
          <DialogHost />
        </View>
      ) : null}
    </View>
  );
  const screen = render(<Sheet open />);
  act(() => {
    showAlert('Inside');
  });
  expect(screen.getAllByText('Inside')).toHaveLength(1);
  expect(within(screen.getByTestId('sheet')).getByText('Inside')).toBeTruthy();
  // The sheet closes: the popup moves to the root host
  screen.rerender(<Sheet open={false} />);
  expect(within(screen.getByTestId('root')).getByText('Inside')).toBeTruthy();
});
