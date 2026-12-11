// Only a room code can become a link. Never navigate to URLs supplied in DMs.
export const invitation = code => 'Join my X and O game! Room ' + code;
export function invitedRoom(text) {
  return /^Join my X and O game! Room ([A-Z0-9]{6})$/.exec(text)?.[1];
}
